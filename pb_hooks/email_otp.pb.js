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
  return $security.randomStringWithAlphabet(6, "0123456789");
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
  const data = fkEmailOtpBody(e, { email: "", purpose: "login", role: "mechanic", fullName: "" });
  const email = fkEmailOtpNormalize(data.email);
  const purpose = String(data.purpose || "login");
  const role = String(data.role || "customer");
  const fullName = String(data.fullName || "").trim().slice(0, 120);
  if (["login", "signup"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  if (purpose !== "login" || role !== "mechanic") throw new BadRequestError("This email login route is only for registered Service Partners.");
  const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
  const now = Date.now();
  const recent = e.app.findRecordsByFilter("auth_challenges",
    "email = {:email} && created >= {:since}", "-created", 10, 0,
    { email: email, since: new Date(now - 15 * 60 * 1000).toISOString() });
  if (recent.length >= 5) throw new BadRequestError("Too many OTP requests. Try again after 15 minutes.");
  const previous = fkEmailOtpChallenge(e.app, email, purpose);
  if (previous && now - new Date(previous.get("created")).getTime() < 30 * 1000) {
    throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  }
  // Return the same outward response for unknown emails and non-partner accounts.
  // Do not send a code unless the email belongs to a Service Partner account.
  if (!users.length || String(users[0].get("role") || "") !== "mechanic") {
    return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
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
    r.set("role", "mechanic");
    r.set("fullName", "");
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
});
routerAdd("POST", "/api/fixkaro/auth/email-otp/verify", (e) => {
  const data = fkEmailOtpBody(e, { email: "", purpose: "login", otp: "", role: "mechanic" });
  const email = fkEmailOtpNormalize(data.email);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  const role = String(data.role || "");
  if (purpose !== "login" || role !== "mechanic" || !/^\d{6}$/.test(otp)) throw new BadRequestError("OTP is invalid or expired. Request a new code.");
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
  if (!user || String(user.get("role") || "") !== role || String(challenge.get("role") || "") !== role) {
    throw new BadRequestError("OTP is invalid or expired. Request a new code.");
  }
  challenge.set("consumed", true);
  e.app.save(challenge);
  return $apis.recordAuthResponse(e, user, "email_otp");
});
