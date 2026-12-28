// FixKaro email OTP authentication. Uses PocketBase's configured SMTP mailer.
// OTPs are hashed at rest, expire in 5 minutes, and are rate/attempt limited.
function fkEmailOtpBody(e, defaults) {
  const data = new DynamicModel(defaults);
  e.bindBody(data);
  return data;
}
function fkEmailOtpNormalize(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestError("Enter a valid email address.");
  }
  return email;
}
function fkEmailOtpHash(email, otp, purpose) {
  const pepper = $os.getenv("FIXKARO_OTP_PEPPER");
  if (!pepper) throw new InternalServerError("Authentication service is not configured.");
  return $security.sha256(email + ":" + purpose + ":" + otp + ":" + pepper);
}
function fkEmailOtpCode() {
  return String(parseInt($security.sha256($security.randomString(32)).slice(0, 8), 16) % 1000000).padStart(6, "0");
}
function fkEmailOtpChallenge(app, email, purpose) {
  const rows = app.findRecordsByFilter("auth_challenges",
    "email = {:email} && purpose = {:purpose} && consumed = false",
    "-created", 1, 0, { email: email, purpose: purpose });
  return rows.length ? rows[0] : null;
}
function fkEmailOtpSend(app, email, otp) {
  const settings = app.settings();
  const message = new MailerMessage({
    from: { address: settings.meta.senderAddress, name: settings.meta.senderName },
    to: [{ address: email }],
    subject: "Your FixKaro verification code",
    text: "Your FixKaro OTP is " + otp + ". It expires in 5 minutes. Do not share this code.",
    html: "<div style=\"font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px\"><h2 style=\"color:#f07824\">FixKaro verification</h2><p>Your one-time verification code is:</p><p style=\"font-size:32px;font-weight:700;letter-spacing:8px\">" + otp + "</p><p>This code expires in 5 minutes. Never share it with anyone.</p></div>"
  });
  app.newMailClient().send(message);
}
routerAdd("POST", "/api/fixkaro/auth/email-otp/request", (e) => {
  const data = fkEmailOtpBody(e, { email: "", purpose: "login", role: "customer", fullName: "" });
  const email = fkEmailOtpNormalize(data.email);
  const purpose = String(data.purpose || "login");
  const role = String(data.role || "customer");
  const fullName = String(data.fullName || "").trim().slice(0, 120);
  if (["login", "signup"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  if (purpose === "signup" && ["customer", "mechanic"].indexOf(role) < 0) throw new BadRequestError("Invalid account type.");
  if (purpose === "signup" && fullName.length < 2) throw new BadRequestError("Enter your full name.");
  const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
  if (purpose === "signup" && users.length) throw new BadRequestError("An account already exists. Please log in.");
  if (purpose === "login" && !users.length) throw new BadRequestError("No account found. Please sign up first.");
  const now = Date.now();
  const recent = e.app.findRecordsByFilter("auth_challenges",
    "email = {:email} && created >= {:since}", "-created", 10, 0,
    { email: email, since: new Date(now - 15 * 60 * 1000).toISOString() });
  if (recent.length >= 5) throw new BadRequestError("Too many OTP requests. Try again after 15 minutes.");
  const previous = fkEmailOtpChallenge(e.app, email, purpose);
  if (previous && now - new Date(previous.get("created")).getTime() < 30 * 1000) {
    throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  }
  const otp = fkEmailOtpCode();
  // Send first; persist the challenge only after SMTP accepts the message.
  fkEmailOtpSend(e.app, email, otp);
  e.app.runInTransaction((txApp) => {
    const old = fkEmailOtpChallenge(txApp, email, purpose);
    if (old) { old.set("consumed", true); txApp.save(old); }
    const r = new Record(txApp.findCollectionByNameOrId("auth_challenges"));
    r.set("email", email);
    r.set("purpose", purpose);
    r.set("codeHash", fkEmailOtpHash(email, otp, purpose));
    r.set("expiresAt", new Date(now + 5 * 60 * 1000).toISOString());
    r.set("attempts", 0);
    r.set("consumed", false);
    r.set("role", purpose === "signup" ? role : "");
    r.set("fullName", purpose === "signup" ? fullName : "");
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
});
routerAdd("POST", "/api/fixkaro/auth/email-otp/verify", (e) => {
  const data = fkEmailOtpBody(e, { email: "", purpose: "login", otp: "" });
  const email = fkEmailOtpNormalize(data.email);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  if (["login", "signup"].indexOf(purpose) < 0 || !/^\d{6}$/.test(otp)) throw new BadRequestError("Enter the six-digit OTP.");
  const challenge = fkEmailOtpChallenge(e.app, email, purpose);
  if (!challenge || new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) {
    throw new BadRequestError("OTP expired or invalid. Request a new code.");
  }
  if (String(challenge.get("codeHash")) !== fkEmailOtpHash(email, otp, purpose)) {
    challenge.set("attempts", challenge.get("attempts") + 1);
    e.app.save(challenge);
    throw new BadRequestError("OTP is incorrect.");
  }
  const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
  let user = users.length ? users[0] : null;
  if (purpose === "signup") {
    if (user) throw new BadRequestError("An account already exists. Please log in.");
    const role = String(challenge.get("role") || "");
    const fullName = String(challenge.get("fullName") || "");
    if (["customer", "mechanic"].indexOf(role) < 0 || fullName.length < 2) throw new BadRequestError("Signup details are invalid. Request a new OTP.");
    user = new Record(e.app.findCollectionByNameOrId("users"));
    user.setEmail(email);
    user.setEmailVisibility(true);
    user.setVerified(true);
    user.set("role", role);
    user.set("name", fullName);
    user.setRandomPassword();
    e.app.runInTransaction((txApp) => {
      txApp.save(user);
      const collectionName = role === "mechanic" ? "mechanic_profiles" : "customer_profiles";
      const profile = new Record(txApp.findCollectionByNameOrId(collectionName));
      profile.set("user", user.id);
      profile.set("fullName", fullName);
      if (role === "mechanic") {
        profile.set("approvalStatus", "pending");
        profile.set("kycStatus", "pending");
        profile.set("profilePhotoApproved", false);
        profile.set("isAvailable", false);
      }
      txApp.save(profile);
      challenge.set("consumed", true);
      txApp.save(challenge);
    });
  } else {
    if (!user) throw new BadRequestError("No account found. Please sign up first.");
    challenge.set("consumed", true);
    e.app.save(challenge);
  }
  return $apis.recordAuthResponse(e, user, "email_otp");
});
