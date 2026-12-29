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

  const entropy = $security.randomString(48);\n  let code = "";\n  for (let i = 0; i < 6; i++) code += String(entropy.charCodeAt(i) % 10);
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
  if (!accounts.length) return e.json(200, { ok: true, verified: true, registrationRequired: true });
  const account = accounts[0];
  if (account.get("accountStatus") === "blocked") throw new ForbiddenError("This Service Partner account is blocked.");
  const token = $tokens.newRecordAuthToken(e.app, account);
  return e.json(200, {
    ok: true, verified: true, registrationRequired: false,
    token: token, record: account.publicExport()
  });
});
