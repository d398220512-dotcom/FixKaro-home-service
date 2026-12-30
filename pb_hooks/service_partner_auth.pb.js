// Independent Service Partner email OTP endpoints.
// OTPs are generated and verified server-side; plaintext codes are never persisted or returned.
function spBody(e, defaults) {
  const data = new DynamicModel(defaults);
  e.bindBody(data);
  return data;
}
function spPepper() {
  const value = $os.getenv("FIXKARO_SERVICE_PARTNER_OTP_PEPPER");
  if (!value || value.length < 32) throw new Error("Service Partner OTP secret is not configured.");
  return value;
}
function spHash(code) {
  return $security.sha256(code + ":" + spPepper());
}
function spEmail(value) {
  return String(value || "").trim().toLowerCase();
}
function spSendCode(app, email, code) {
  const message = new MailerMessage({
    from: { address: app.settings().meta.senderAddress, name: app.settings().meta.senderName },
    to: [{ address: email }],
    subject: "Your FixKaro Service Partner verification code",
    html: "<p>Your FixKaro Service Partner verification code is <strong>" + code + "</strong>.</p><p>It expires in 5 minutes. Do not share this code.</p>"
  });
  app.newMailClient().send(message);
}

// Request OTP for both first-time registration and existing Service Partner login.
// Generic response avoids revealing whether an email is registered.
routerAdd("POST", "/api/fixkaro/service-partner/auth/request-otp", (e) => {
  const data = spBody(e, { email: "" });
  const email = spEmail(data.email);
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) throw new BadRequestError("Enter a valid email address.");

  const app = e.app;
  const now = new Date();
  const recent = app.findRecordsByFilter(
    "service_partner_otp_challenges",
    "email = {:email} && created >= {:since}",
    "-created", 6, 0,
    { email: email, since: new Date(now.getTime() - 60 * 60 * 1000).toISOString() }
  );
  if (recent.length >= 5) throw new TooManyRequestsError("Too many codes requested. Try again later.");
  if (recent.length && (now.getTime() - new Date(recent[0].get("sentAt")).getTime()) < 60000) {
    throw new TooManyRequestsError("Please wait 60 seconds before requesting another code.");
  }

  const entropy = $security.randomString(48);
  let code = "";
  for (let i = 0; i < 6; i++) code += String(entropy.charCodeAt(i) % 10);
  const challenge = new Record(app.findCollectionByNameOrId("service_partner_otp_challenges"));
  challenge.set("email", email);
  challenge.set("codeHash", spHash(code));
  challenge.set("expiresAt", new Date(now.getTime() + 5 * 60 * 1000).toISOString());
  challenge.set("attempts", 0);
  challenge.set("consumed", false);
  challenge.set("sentAt", now.toISOString());
  app.save(challenge);
  try {
    spSendCode(app, email, code);
  } catch (err) {
    challenge.set("consumed", true);
    app.save(challenge);
    throw new InternalServerError("Could not send the verification email. Please try again later.");
  }
  return e.json(200, { ok: true, message: "If the address is eligible, a verification code has been sent." });
});

// Verify a one-time code. A verified address receives an auth token only if its
// Service Partner account exists; new addresses receive a registration handoff.
routerAdd("POST", "/api/fixkaro/service-partner/auth/verify-otp", (e) => {
  const data = spBody(e, { email: "", code: "" });
  const email = spEmail(data.email);
  const code = String(data.code || "");
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code)) throw new BadRequestError("Enter the email and 6-digit code.");

  const rows = e.app.findRecordsByFilter(
    "service_partner_otp_challenges",
    "email = {:email} && consumed = false",
    "-created", 1, 0, { email: email }
  );
  if (!rows.length) throw new BadRequestError("The code is invalid or expired. Request a new code.");
  const challenge = rows[0];
  if (new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) {
    challenge.set("consumed", true); e.app.save(challenge);
    throw new BadRequestError("The code is invalid or expired. Request a new code.");
  }
  if (spHash(code) !== challenge.get("codeHash")) {
    challenge.set("attempts", challenge.get("attempts") + 1);
    if (challenge.get("attempts") >= 5) challenge.set("consumed", true);
    e.app.save(challenge);
    throw new BadRequestError("The code is invalid or expired. Request a new code.");
  }
  challenge.set("consumed", true);
  e.app.save(challenge);

  const accounts = e.app.findRecordsByFilter(
    "service_partner_accounts", "email = {:email}", "", 1, 0, { email: email }
  );
  if (!accounts.length) {
    // A verified email gets a short-lived, single-use registration handoff.
    // The raw token is returned once; only its SHA-256 hash is stored.
    const rawToken = $security.randomString(64);
    const handoff = new Record(e.app.findCollectionByNameOrId("service_partner_registration_handoffs"));
    handoff.set("email", email);
    handoff.set("tokenHash", $security.sha256(rawToken + ":" + spPepper()));
    handoff.set("expiresAt", new Date(Date.now() + 10 * 60 * 1000).toISOString());
    handoff.set("consumed", false);
    e.app.save(handoff);
    return e.json(200, { ok: true, registrationRequired: true, registrationToken: rawToken, expiresInSeconds: 600 });
  }
  const account = accounts[0];
  if (account.get("accountStatus") === "blocked") throw new ForbiddenError("This Service Partner account is blocked.");
  if (account.get("accountStatus") !== "approved") {
    return e.json(200, { ok: true, registrationRequired: false, accountStatus: "pending", message: "Your registration is awaiting Owner approval. You cannot receive jobs yet." });
  }
  const token = $tokens.newRecordAuthToken(e.app, account);
  return e.json(200, {
    ok: true, verified: true, registrationRequired: false,
    token: token, record: account.publicExport()
  });
});\n
// Complete first-time registration using the one-time handoff issued after email OTP verification.
// All profile fields are validated on the server; Customer collections are not accessed.
routerAdd("POST", "/api/fixkaro/service-partner/auth/register", (e) => {
  const data = spBody(e, { registrationToken: "", fullName: "", mobile: "", address: "", dateOfBirth: "" });
  const rawToken = String(data.registrationToken || "");
  const fullName = String(data.fullName || "").trim();
  const mobile = String(data.mobile || "").replace(/[\\s()-]/g, "");
  const address = String(data.address || "").trim();
  const dobText = String(data.dateOfBirth || "").trim();
  if (rawToken.length < 32 || rawToken.length > 256) throw new BadRequestError("Registration verification expired. Verify your email again.");
  if (fullName.length < 2 || fullName.length > 120) throw new BadRequestError("Enter your full name.");
  if (!/^(?:\\+91)?[6-9]\\d{9}$/.test(mobile)) throw new BadRequestError("Enter a valid Indian mobile number.");
  if (address.length < 8 || address.length > 1000) throw new BadRequestError("Enter your complete address.");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(dobText)) throw new BadRequestError("Enter a valid date of birth.");
  const dob = new Date(dobText + "T00:00:00.000Z");
  if (isNaN(dob.getTime()) || dob.toISOString().slice(0,10) !== dobText) throw new BadRequestError("Enter a valid date of birth.");
  const today = new Date();
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < dob.getUTCDate())) age--;
  if (age < 18 || age > 100) throw new BadRequestError("Service Partner registration is available only to adults aged 18 or above.");

  const tokenHash = $security.sha256(rawToken + ":" + spPepper());
  let createdAccount = null;
  e.app.runInTransaction((txApp) => {
    const handoffs = txApp.findRecordsByFilter(
      "service_partner_registration_handoffs",
      "tokenHash = {:hash} && consumed = false",
      "-created", 1, 0, { hash: tokenHash }
    );
    if (!handoffs.length || new Date(handoffs[0].get("expiresAt")).getTime() <= Date.now()) {
      throw new BadRequestError("Registration verification expired. Verify your email again.");
    }
    const handoff = handoffs[0];
    const existing = txApp.findRecordsByFilter("service_partner_accounts", "email = {:email}", "", 1, 0, { email: handoff.get("email") });
    if (existing.length) throw new BadRequestError("An account already exists. Please sign in.");
    const account = new Record(txApp.findCollectionByNameOrId("service_partner_accounts"));
    account.set("email", handoff.get("email"));
    account.set("emailVisibility", false);
    account.set("verified", true);
    account.set("role", "service_partner");
    account.set("accountStatus", "pending");
    account.set("passkeyRequired", false);
    txApp.save(account);

    const profile = new Record(txApp.findCollectionByNameOrId("service_partner_profiles"));
    profile.set("account", account.id);
    profile.set("fullName", fullName);
    profile.set("mobile", mobile);
    profile.set("address", address);
    profile.set("dateOfBirth", dobText);
    profile.set("profileComplete", true);
    profile.set("approvalStatus", "pending");
    txApp.save(profile);

    handoff.set("consumed", true);
    txApp.save(handoff);
    createdAccount = account;
  });
  return e.json(201, { ok: true, registered: true, accountStatus: "pending", message: "Registration submitted. Owner approval is required before jobs can be received." });
});
