// FixKaro authentication and authorization hooks.
// SMS delivery is intentionally fail-closed until a trusted SMS provider adapter is configured.
// Never return OTP values from these routes or store them in plaintext.

function fkAuthRequireRole(e, roles) {
  if (!e.auth || roles.indexOf(e.auth.get("role")) < 0) {
    throw new ForbiddenError("This action is not allowed.");
  }
}
function fkAuthBody(e, defaults) {
  const data = new DynamicModel(defaults);
  e.bindBody(data);
  return data;
}
function fkAuthAudit(app, actor, action, entity, entityId, summary) {
  const r = new Record(app.findCollectionByNameOrId("audit_logs"));
  r.set("actor", actor || "system");
  r.set("action", action);
  r.set("entity", entity);
  r.set("entityId", entityId || "");
  r.set("summary", summary || "");
  app.save(r);
}
function fkNormalizePhone(phone) {
  const p = String(phone || "").replace(/[\s()-]/g, "");
  if (!/^\+[1-9][0-9]{7,14}$/.test(p)) throw new BadRequestError("Enter a valid phone number with country code, for example +91XXXXXXXXXX.");
  return p;
}
function fkOtpHash(phone, otp, purpose) {
  return $security.sha256(phone + ":" + purpose + ":" + otp + ":" + $os.getenv("FIXKARO_OTP_PEPPER"));
}
function fkSendOtp(phone, otp, purpose) {
  const url = $os.getenv("FIXKARO_SMS_WEBHOOK_URL");
  const token = $os.getenv("FIXKARO_SMS_WEBHOOK_TOKEN");
  if (!url || !token || !$os.getenv("FIXKARO_OTP_PEPPER")) {
    throw new InternalServerError("SMS verification is not configured. Please try again later.");
  }
  const response = $http.send({
    url: url,
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ phone: phone, otp: otp, purpose: purpose, brand: "FixKaro" }),
    timeout: 15
  });
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new InternalServerError("OTP delivery failed. Please request a new code.");
  }
}
function fkMakeOtp() {
  const seed = $security.sha256($security.randomString(32));
  return String(parseInt(seed.slice(0, 8), 16) % 1000000).padStart(6, "0");
}
function fkFindChallenge(app, phone, purpose) {
  const rows = app.findRecordsByFilter(
    "auth_challenges",
    "phone = {:phone} && purpose = {:purpose} && consumed = false",
    "-created", 1, 0, { phone: phone, purpose: purpose }
  );
  return rows.length ? rows[0] : null;
}

// Request/resend OTP. Rate limits are enforced per phone and purpose; resend invalidates old challenge.
routerAdd("POST", "/api/fixkaro/auth/otp/request", (e) => {
  const data = fkAuthBody(e, { phone: "", purpose: "login" });
  const phone = fkNormalizePhone(data.phone);
  const purpose = String(data.purpose || "login");
  if (["login", "signup", "password_reset"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  const now = Date.now();
  const recent = e.app.findRecordsByFilter(
    "auth_challenges", "phone = {:phone} && created >= {:since}",
    "-created", 10, 0, { phone: phone, since: new Date(now - 15 * 60 * 1000).toISOString() }
  );
  if (recent.length >= 5) throw new BadRequestError("Too many OTP requests. Try again after 15 minutes.");
  const previous = fkFindChallenge(e.app, phone, purpose);
  if (previous && now - new Date(previous.get("created")).getTime() < 30 * 1000) {
    throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  }
  const otp = fkMakeOtp();
  fkSendOtp(phone, otp, purpose);
  e.app.runInTransaction((txApp) => {
    const old = fkFindChallenge(txApp, phone, purpose);
    if (old) { old.set("consumed", true); txApp.save(old); }
    const r = new Record(txApp.findCollectionByNameOrId("auth_challenges"));
    r.set("phone", phone);
    r.set("purpose", purpose);
    r.set("codeHash", fkOtpHash(phone, otp, purpose));
    r.set("expiresAt", new Date(now + 5 * 60 * 1000).toISOString());
    r.set("attempts", 0);
    r.set("consumed", false);
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
});

// Verify OTP. Signup/account provisioning is separate and requires a trusted account-provisioning policy.
routerAdd("POST", "/api/fixkaro/auth/otp/verify", (e) => {
  const data = fkAuthBody(e, { phone: "", purpose: "login", otp: "" });
  const phone = fkNormalizePhone(data.phone);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  if (["login", "signup", "password_reset"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  if (!/^\d{6}$/.test(otp)) throw new BadRequestError("Enter the six-digit OTP.");
  const challenge = fkFindChallenge(e.app, phone, purpose);
  if (!challenge || new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) {
    throw new BadRequestError("OTP expired or invalid. Request a new code.");
  }
  const expected = String(challenge.get("codeHash"));
  const actual = fkOtpHash(phone, otp, purpose);
  if (expected !== actual) {
    challenge.set("attempts", challenge.get("attempts") + 1);
    e.app.save(challenge);
    throw new BadRequestError("OTP is incorrect.");
  }
  challenge.set("consumed", true);
  e.app.save(challenge);
  const users = e.app.findRecordsByFilter("users", "phone = {:phone}", "", 2, 0, { phone: phone });
  if (purpose === "login" && users.length !== 1) {
    return e.json(200, { verified: true, accountExists: false, next: "signup" });
  }
  if (purpose === "signup" && users.length > 0) {
    throw new BadRequestError("An account already exists for this phone number. Please log in.");
  }
  if (purpose === "password_reset" && users.length !== 1) {
    return e.json(200, { verified: true, next: "password_reset" });
  }
  return e.json(200, { verified: true, accountExists: users.length === 1, next: purpose === "signup" ? "account_provisioning_required" : "verified" });
});

// Owner reviews an individual private KYC document. Never put document contents or numbers in audit logs.
routerAdd("POST", "/api/fixkaro/mechanics/kyc-documents/{id}/review", (e) => {
  fkAuthRequireRole(e, ["owner"]);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid document review decision.");
  const doc = e.app.findRecordById("mechanic_kyc_documents", e.request.pathValue("id"));
  doc.set("reviewStatus", data.decision);
  doc.set("reviewedBy", e.auth.id);
  doc.set("reviewReason", String(data.reason || "").trim().slice(0, 1000));
  e.app.runInTransaction((txApp) => {
    txApp.save(doc);
    fkAuthAudit(txApp, e.auth.id, "mechanic.kyc_document_" + data.decision, "mechanic_kyc_documents", doc.id, JSON.stringify({ documentType: doc.get("documentType"), reason: String(data.reason || "").trim().slice(0, 300) }));
  });
  return e.json(200, { id: doc.id, documentType: doc.get("documentType"), reviewStatus: data.decision });
}, $apis.requireAuth());

// Owner-controlled mechanic approval. An approved Aadhaar or PAN record is mandatory.
routerAdd("POST", "/api/fixkaro/mechanics/{id}/kyc/review", (e) => {
  fkAuthRequireRole(e, ["owner"]);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid KYC decision.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("id"));
  if (data.decision === "approved") {
    const identityDocs = e.app.findRecordsByFilter(
      "mechanic_kyc_documents",
      'mechanic = {:uid} && reviewStatus = "approved" && (documentType = "aadhaar" || documentType = "pan")',
      "-created", 1, 0, { uid: profile.get("user") }
    );
    if (!identityDocs.length) throw new BadRequestError("Approve at least one Aadhaar or PAN document before approving this mechanic.");
  }
  profile.set("approvalStatus", data.decision);
  profile.set("kycStatus", data.decision);
  profile.set("profilePhotoApproved", false);
  e.app.runInTransaction((txApp) => {
    txApp.save(profile);
    fkAuthAudit(txApp, e.auth.id, "mechanic.kyc_" + data.decision, "mechanic_profiles", profile.id, JSON.stringify({ reason: String(data.reason || "").slice(0, 1000) }));
  });
  return e.json(200, { id: profile.id, approvalStatus: data.decision });
}, $apis.requireAuth());

// Owner provisions employee department and active status. The target auth user must already exist.
routerAdd("POST", "/api/fixkaro/employees/{id}/role", (e) => {
  fkAuthRequireRole(e, ["owner"]);
  const data = fkAuthBody(e, { department: "", employmentStatus: "active" });
  const allowed = ["bookings", "support", "mechanic_operations", "finance", "marketing"];
  if (allowed.indexOf(data.department) < 0 || ["invited", "active", "suspended"].indexOf(data.employmentStatus) < 0) {
    throw new BadRequestError("Invalid employee role or status.");
  }
  const profile = e.app.findRecordById("employee_profiles", e.request.pathValue("id"));
  const user = e.app.findRecordById("users", profile.get("user"));
  if (user.get("role") !== "employee") throw new BadRequestError("Target account is not an employee account.");
  profile.set("department", data.department);
  profile.set("employmentStatus", data.employmentStatus);
  e.app.runInTransaction((txApp) => {
    txApp.save(profile);
    fkAuthAudit(txApp, e.auth.id, "employee.role_changed", "employee_profiles", profile.id, JSON.stringify({ department: data.department, employmentStatus: data.employmentStatus }));
  });
  return e.json(200, { id: profile.id, department: data.department, employmentStatus: data.employmentStatus });
}, $apis.requireAuth());

// Employee access is checked on the server for every protected operation.
// UI role selection is never authorization.
routerAdd("GET", "/api/fixkaro/employee/access", (e) => {
  fkAuthRequireRole(e, ["employee"]);
  const profiles = e.app.findRecordsByFilter("employee_profiles", "user = {:uid} && employmentStatus = 'active'", "", 1, 0, { uid: e.auth.id });
  if (!profiles.length) throw new ForbiddenError("Employee account is not active.");
  const department = profiles[0].get("department");
  const scopes = {
    bookings: ["bookings:read", "bookings:coordinate"],
    support: ["support:read", "support:respond"],
    mechanic_operations: ["mechanics:read", "kyc:review_queue"],
    finance: ["finance:read", "cash:reconcile"],
    marketing: ["campaigns:read", "campaigns:draft"]
  };
  return e.json(200, { department: department, permissions: scopes[department] || [] });
}, $apis.requireAuth());


// Email OTP authentication. OTPs are hashed, short-lived, rate-limited and single-use.
function fkNormalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestError("Enter a valid email address.");
  }
  return email;
}
function fkEmailOtpHash(email, otp, purpose) {
  const pepper = $os.getenv("FIXKARO_OTP_PEPPER");
  if (!pepper) throw new InternalServerError("Email verification is not configured.");
  return $security.sha256(email + ":" + purpose + ":" + otp + ":" + pepper);
}
function fkFindEmailChallenge(app, email, purpose) {
  const rows = app.findRecordsByFilter(
    "auth_challenges",
    "email = {:email} && purpose = {:purpose} && consumed = false",
    "-created", 1, 0, { email: email, purpose: purpose }
  );
  return rows.length ? rows[0] : null;
}
function fkSendEmailOtp(app, email, otp, purpose) {
  const message = new MailerMessage({
    from: { address: app.settings().meta.senderAddress, name: app.settings().meta.senderName },
    to: [{ address: email }],
    subject: purpose === "signup" ? "Verify your FixKaro account" : "Your FixKaro login code",
    html: '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#252a31"><h2 style="color:#f07824">FixKaro</h2><p>Your verification code is:</p><div style="font-size:30px;font-weight:700;letter-spacing:8px;padding:16px;background:#fff4eb;border-radius:10px">' + otp + '</div><p>This code expires in 5 minutes. Do not share it with anyone.</p><p>If you did not request this code, you can ignore this email.</p></div>'
  });
  app.newMailClient().send(message);
}
routerAdd("POST", "/api/fixkaro/auth/email-otp/request", (e) => {
  const data = fkAuthBody(e, { email: "", purpose: "login", role: "customer", fullName: "", dateOfBirth: "" });
  const email = fkNormalizeEmail(data.email);
  const purpose = String(data.purpose || "login");
  const role = String(data.role || "customer");
  const fullName = String(data.fullName || "").trim().slice(0, 120);
  const dateOfBirth = String(data.dateOfBirth || "").trim();
  if (["login", "signup"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported verification purpose.");
  if (["customer", "mechanic"].indexOf(role) < 0) throw new BadRequestError("Invalid account type.");
  if (purpose === "signup" && fullName.length < 2) throw new BadRequestError("Enter your full name.");
  if (purpose === "signup" && role === "mechanic") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) throw new BadRequestError("Mechanic date of birth is required.");
    const dob = new Date(dateOfBirth + "T00:00:00Z");
    const today = new Date();
    const cutoff = new Date(Date.UTC(today.getUTCFullYear() - 18, today.getUTCMonth(), today.getUTCDate()));
    if (isNaN(dob.getTime()) || dob.toISOString().slice(0, 10) !== dateOfBirth || dob > cutoff) throw new BadRequestError("Mechanics must be at least 18 years old.");
  }
  const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
  if (purpose === "signup" && users.length) throw new BadRequestError("An account already exists for this email. Please log in.");
  if (purpose === "login" && !users.length) throw new BadRequestError("No account found for this email. Please sign up first.");
  if (purpose === "login" && users[0].get("role") !== role) throw new BadRequestError("This email is registered for a different portal.");
  const now = Date.now();
  const recent = e.app.findRecordsByFilter("auth_challenges", "email = {:email} && created >= {:since}", "-created", 10, 0, {
    email: email, since: new Date(now - 15 * 60 * 1000).toISOString()
  });
  if (recent.length >= 5) throw new BadRequestError("Too many OTP requests. Try again after 15 minutes.");
  const previous = fkFindEmailChallenge(e.app, email, purpose);
  if (previous && now - new Date(previous.get("created")).getTime() < 30 * 1000) {
    throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  }
  const otp = fkMakeOtp();
  fkSendEmailOtp(e.app, email, otp, purpose);
  e.app.runInTransaction((txApp) => {
    const old = fkFindEmailChallenge(txApp, email, purpose);
    if (old) { old.set("consumed", true); txApp.save(old); }
    const challenge = new Record(txApp.findCollectionByNameOrId("auth_challenges"));
    challenge.set("email", email);
    challenge.set("role", role);
    challenge.set("fullName", fullName);
    challenge.set("dateOfBirth", dateOfBirth);
    challenge.set("purpose", purpose);
    challenge.set("codeHash", fkEmailOtpHash(email, otp, purpose));
    challenge.set("expiresAt", new Date(now + 5 * 60 * 1000).toISOString());
    challenge.set("attempts", 0);
    challenge.set("consumed", false);
    txApp.save(challenge);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
});
routerAdd("POST", "/api/fixkaro/auth/email-otp/verify", (e) => {
  const data = fkAuthBody(e, { email: "", purpose: "login", otp: "" });
  const email = fkNormalizeEmail(data.email);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  if (["login", "signup"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported verification purpose.");
  if (!/^\d{6}$/.test(otp)) throw new BadRequestError("Enter the six-digit OTP.");
  const challenge = fkFindEmailChallenge(e.app, email, purpose);
  if (!challenge || new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) {
    throw new BadRequestError("OTP expired or invalid. Request a new code.");
  }
  if (String(challenge.get("codeHash")) !== fkEmailOtpHash(email, otp, purpose)) {
    challenge.set("attempts", challenge.get("attempts") + 1);
    e.app.save(challenge);
    throw new BadRequestError("OTP is incorrect.");
  }
  const role = String(challenge.get("role") || "customer");
  let user = null;
  if (purpose === "signup") {
    const existing = e.app.findRecordsByFilter("users", "email = {:email}", "", 1, 0, { email: email });
    if (existing.length) throw new BadRequestError("An account already exists for this email. Please log in.");
    let createdUserId = "";
    e.app.runInTransaction((txApp) => {
      const txChallenge = txApp.findRecordById("auth_challenges", challenge.id);
      if (txChallenge.get("consumed") || new Date(txChallenge.get("expiresAt")).getTime() <= Date.now()) {
        throw new BadRequestError("OTP has already been used or has expired.");
      }
      txChallenge.set("consumed", true);
      txApp.save(txChallenge);
      const createdUser = new Record(txApp.findCollectionByNameOrId("users"));
      createdUser.set("email", email);
      createdUser.set("emailVisibility", true);
      createdUser.set("verified", true);
      createdUser.set("role", role);
      createdUser.set("password", $security.randomString(48));
      txApp.save(createdUser);
      createdUserId = createdUser.id;
      if (role === "mechanic") {
        const profile = new Record(txApp.findCollectionByNameOrId("mechanic_profiles"));
        profile.set("user", createdUser.id);
        profile.set("fullName", String(txChallenge.get("fullName") || ""));
        profile.set("dateOfBirth", String(txChallenge.get("dateOfBirth") || ""));
        profile.set("approvalStatus", "pending");
        profile.set("kycStatus", "pending");
        profile.set("isAvailable", false);
        profile.set("profilePhotoApproved", false);
        txApp.save(profile);
      } else if (role === "customer") {
        const profile = new Record(txApp.findCollectionByNameOrId("customer_profiles"));
        profile.set("user", createdUser.id);
        profile.set("fullName", String(txChallenge.get("fullName") || ""));
        txApp.save(profile);
      }
    });
    user = e.app.findRecordById("users", createdUserId);
  } else {
    const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
    if (users.length !== 1 || users[0].get("role") !== role) throw new BadRequestError("Account not found for this portal.");
    user = users[0];
    challenge.set("consumed", true);
    e.app.save(challenge);
  }
  return e.json(200, { token: user.newAuthToken(), record: user });
});

// Password reset email is provided by PocketBase's built-in auth flow.
// The client must call collection("users").requestPasswordReset(email) over HTTPS;
// configure SMTP in PocketBase settings and keep reset tokens single-use.


// Google mechanic onboarding. OAuth creates/uses a customer auth identity first;
// this authenticated, explicit mechanic-portal action upgrades it server-side and
// creates a pending profile. Clients cannot assign mechanic roles directly.
routerAdd("POST", "/api/fixkaro/mechanics/register-google", (e) => {
  if (!e.auth) throw new ForbiddenError("Sign in with Google before requesting mechanic access.");
  const data = fkAuthBody(e, { fullName: "" });
  const fullName = String(data.fullName || "").trim().slice(0, 120);
  if (!fullName) throw new BadRequestError("A full name is required.");
  const user = e.app.findRecordById("users", e.auth.id);
  if (user.get("role") !== "mechanic") {
    throw new ForbiddenError("Use a separate Google account for the Mechanic portal. Customer accounts cannot be converted.");
  }
  const profiles = e.app.findRecordsByFilter("mechanic_profiles", "user = {:uid}", "", 1, 0, { uid: user.id });
  if (profiles.length) {
    return e.json(200, { ok: true, approvalStatus: profiles[0].get("approvalStatus") });
  }
  e.app.runInTransaction((txApp) => {
    const txUser = txApp.findRecordById("users", user.id);
    const existing = txApp.findRecordsByFilter("mechanic_profiles", "user = {:uid}", "", 1, 0, { uid: txUser.id });
    if (!existing.length) {
      const profile = new Record(txApp.findCollectionByNameOrId("mechanic_profiles"));
      profile.set("user", txUser.id);
      profile.set("fullName", fullName);
      profile.set("approvalStatus", "pending");
      profile.set("profilePhotoApproved", false);
      profile.set("kycStatus", "pending");
      profile.set("isAvailable", false);
      txApp.save(profile);
    }
    fkAuthAudit(txApp, txUser.id, "mechanic.google_registration_requested", "users", txUser.id, "Google OAuth mechanic registration; Owner approval pending.");
  });
  return e.json(200, { ok: true, approvalStatus: "pending" });
}, $apis.requireAuth());


// Mechanic portal status. Pending/rejected/suspended accounts must not enter job tools.
routerAdd("GET", "/api/fixkaro/mechanics/me/status", (e) => {
  fkAuthRequireRole(e, ["mechanic"]);
  const profiles = e.app.findRecordsByFilter("mechanic_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
  if (!profiles.length) throw new ForbiddenError("Mechanic registration profile was not found.");
  const profile = profiles[0];
  return e.json(200, {
    approvalStatus: profile.get("approvalStatus"),
    kycStatus: profile.get("kycStatus") || "pending",
    isAvailable: !!profile.get("isAvailable")
  });
}, $apis.requireAuth());
