// FixKaro authentication and authorization hooks.
// WhatsApp delivery is intentionally fail-closed until the official WhatsApp Cloud API adapter is configured.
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
  const url = $os.getenv("FIXKARO_WHATSAPP_OTP_WEBHOOK_URL");
  const token = $os.getenv("FIXKARO_WHATSAPP_OTP_WEBHOOK_TOKEN");
  if (!url || !token || !$os.getenv("FIXKARO_OTP_PEPPER")) {
    throw new InternalServerError("WhatsApp OTP is not configured. Please try again later.");
  }
  const response = $http.send({
    url: url,
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ phone: phone, otp: otp, purpose: purpose, channel: "whatsapp", template: "fixkaro_authentication", brand: "FixKaro" }),
    timeout: 15
  });
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new InternalServerError("WhatsApp OTP delivery failed. Please request a new code.");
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
  if (purpose !== "signup") throw new BadRequestError("WhatsApp OTP is only used once during signup. Use password login.");
  const now = Date.now();
  const recent = e.app.findRecordsByFilter(
    "auth_challenges", "phone = {:phone} && created >= {:since}",
    "-created", 10, 0, { phone: phone, since: new Date(now - 15 * 60 * 1000).toISOString() }
  );
  if (recent.length >= 3) throw new BadRequestError("You have used all 3 OTP requests. Try again after 15 minutes.");
  const recentForResend = e.app.findRecordsByFilter("auth_challenges", "phone = {:phone} && purpose = {:purpose} && created >= {:since}", "-created", 1, 0, { phone: phone, purpose: purpose, since: new Date(now - 30 * 1000).toISOString() });
  if (recentForResend.length) {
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
    r.set("expiresAt", new Date(now + 60 * 1000).toISOString());
    r.set("attempts", 0);
    r.set("consumed", false);
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 60, resendAfterSeconds: 30 });
});

// Verify OTP. Signup/account provisioning is separate and requires a trusted account-provisioning policy.
routerAdd("POST", "/api/fixkaro/auth/otp/verify", (e) => {
  const data = fkAuthBody(e, { phone: "", purpose: "login", otp: "" });
  const phone = fkNormalizePhone(data.phone);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  if (purpose !== "signup") throw new BadRequestError("WhatsApp OTP is only used once during signup. Use password login.");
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

// Owner-controlled mechanic approval. KYC document bytes remain private; this endpoint only changes review state.
routerAdd("POST", "/api/fixkaro/mechanics/{id}/kyc/review", (e) => {
  fkAuthRequireRole(e, ["owner"]);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid KYC decision.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("id"));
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

// Password reset email is provided by PocketBase's built-in auth flow.
// The client must call collection("users").requestPasswordReset(email) over HTTPS;
// configure SMTP in PocketBase settings and keep reset tokens single-use.


// Mechanic registration email OTP. Configure a trusted transactional-email webhook;
// requests fail closed when provider credentials are absent.
function fkNormalizeEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new BadRequestError("Enter a valid email address.");
  return value;
}
function fkSendEmailOtp(email, otp) {
  const url = $os.getenv("FIXKARO_EMAIL_OTP_WEBHOOK_URL");
  const token = $os.getenv("FIXKARO_EMAIL_OTP_WEBHOOK_TOKEN");
  if (!url || !token || !$os.getenv("FIXKARO_OTP_PEPPER")) {
    throw new InternalServerError("Email OTP is not configured. Please try again later.");
  }
  const response = $http.send({
    url: url, method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ email: email, otp: otp, purpose: "mechanic_signup", brand: "FixKaro" }),
    timeout: 15
  });
  if (response.statusCode < 200 || response.statusCode >= 300) throw new InternalServerError("Email OTP delivery failed. Please request a new code.");
}
routerAdd("POST", "/api/fixkaro/auth/email-otp/request", (e) => {
  const data = fkAuthBody(e, { email: "" });
  const email = fkNormalizeEmail(data.email);
  const now = Date.now();
  const recent = e.app.findRecordsByFilter("email_auth_challenges", "email = {:email} && created >= {:since}", "-created", 5, 0, {
    email: email, since: new Date(now - 15 * 60 * 1000).toISOString()
  });
  if (recent.length >= 3) throw new BadRequestError("You have used all 3 OTP requests. Try again after 15 minutes.");
  const recentForResend = e.app.findRecordsByFilter("email_auth_challenges", "email = {:email} && created >= {:since}", "-created", 1, 0, { email: email, since: new Date(now - 30 * 1000).toISOString() });
  if (recentForResend.length) throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  const otp = fkMakeOtp();
  fkSendEmailOtp(email, otp);
  e.app.runInTransaction((txApp) => {
    const old = txApp.findRecordsByFilter("email_auth_challenges", "email = {:email} && consumed = false", "-created", 1, 0, { email: email });
    if (old.length) { old[0].set("consumed", true); txApp.save(old[0]); }
    const r = new Record(txApp.findCollectionByNameOrId("email_auth_challenges"));
    r.set("email", email); r.set("codeHash", $security.sha256(email + ":mechanic_signup:" + otp + ":" + $os.getenv("FIXKARO_OTP_PEPPER")));
    r.set("expiresAt", new Date(now + 5 * 60 * 1000).toISOString()); r.set("attempts", 0); r.set("consumed", false);
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30 });
});
routerAdd("POST", "/api/fixkaro/auth/email-otp/verify", (e) => {
  const data = fkAuthBody(e, { email: "", otp: "" });
  const email = fkNormalizeEmail(data.email); const otp = String(data.otp || "");
  if (!/^\d{6}$/.test(otp)) throw new BadRequestError("Enter the six-digit OTP.");
  const rows = e.app.findRecordsByFilter("email_auth_challenges", "email = {:email} && consumed = false", "-created", 1, 0, { email: email });
  if (!rows.length) throw new BadRequestError("OTP expired or invalid. Request a new code.");
  const challenge = rows[0];
  if (new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) throw new BadRequestError("OTP expired or invalid. Request a new code.");
  const expected = String(challenge.get("codeHash"));
  const actual = $security.sha256(email + ":mechanic_signup:" + otp + ":" + $os.getenv("FIXKARO_OTP_PEPPER"));
  if (expected !== actual) { challenge.set("attempts", challenge.get("attempts") + 1); e.app.save(challenge); throw new BadRequestError("OTP is incorrect."); }
  challenge.set("consumed", true); e.app.save(challenge);
  return e.json(200, { verified: true });
});
