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
function fkNormalizeEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  if (value.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) {
    throw new BadRequestError("Enter a valid email address.");
  }
  return value;
}
function fkOtpHash(email, otp, purpose) {
  const pepper = $os.getenv("FIXKARO_OTP_PEPPER");
  if (!pepper) throw new InternalServerError("Email verification is not configured. Please try again later.");
  return $security.sha256(email + ":" + purpose + ":" + otp + ":" + pepper);
}
function fkSendOtp(app, email, otp, purpose) {
  const settings = app.settings();
  const senderAddress = settings.meta.senderAddress;
  const senderName = settings.meta.senderName || "FixKaro";
  if (!senderAddress || !$os.getenv("FIXKARO_OTP_PEPPER")) {
    throw new InternalServerError("Email verification is not configured. Please try again later.");
  }
  const message = new MailerMessage({
    from: { address: senderAddress, name: senderName },
    to: [{ address: email }],
    subject: "Your FixKaro verification code",
    text: "Your FixKaro " + purpose.replace("_", " ") + " OTP is " + otp + ". It expires in 5 minutes. Do not share this code with anyone.",
    html: "<p>Your FixKaro verification code is:</p><p style='font-size:28px;font-weight:bold;letter-spacing:6px'>" + otp + "</p><p>This code expires in 5 minutes. Do not share it with anyone.</p>"
  });
  app.newMailClient().send(message);
}
function fkMakeOtp() {
  const seed = $security.sha256($security.randomString(32));
  return String(parseInt(seed.slice(0, 8), 16) % 1000000).padStart(6, "0");
}
function fkFindChallenge(app, email, purpose) {
  const rows = app.findRecordsByFilter(
    "auth_challenges",
    "email = {:email} && purpose = {:purpose} && consumed = false",
    "-created", 1, 0, { email: email, purpose: purpose }
  );
  return rows.length ? rows[0] : null;
}

// Email OTP request/resend. SMTP must be configured in PocketBase Mail settings.
routerAdd("POST", "/api/fixkaro/auth/otp/request", (e) => {
  const data = fkAuthBody(e, { email: "", purpose: "login" });
  const email = fkNormalizeEmail(data.email);
  const purpose = String(data.purpose || "login");
  if (["login", "signup", "password_reset"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  const now = Date.now();
  const recent = e.app.findRecordsByFilter(
    "auth_challenges", "email = {:email} && created >= {:since}",
    "-created", 10, 0, { email: email, since: new Date(now - 15 * 60 * 1000).toISOString() }
  );
  if (recent.length >= 5) throw new BadRequestError("Too many OTP requests. Try again after 15 minutes.");
  const previous = fkFindChallenge(e.app, email, purpose);
  if (previous && now - new Date(previous.get("created")).getTime() < 30 * 1000) {
    throw new BadRequestError("Please wait 30 seconds before requesting another OTP.");
  }
  const otp = fkMakeOtp();
  fkSendOtp(e.app, email, otp, purpose);
  e.app.runInTransaction((txApp) => {
    const old = fkFindChallenge(txApp, email, purpose);
    if (old) { old.set("consumed", true); txApp.save(old); }
    const r = new Record(txApp.findCollectionByNameOrId("auth_challenges"));
    r.set("email", email);
    r.set("purpose", purpose);
    r.set("codeHash", fkOtpHash(email, otp, purpose));
    r.set("expiresAt", new Date(now + 5 * 60 * 1000).toISOString());
    r.set("attempts", 0);
    r.set("consumed", false);
    txApp.save(r);
  });
  return e.json(200, { ok: true, expiresInSeconds: 300, resendAfterSeconds: 30, delivery: "email" });
});

// Verify email OTP. Account provisioning remains a separate trusted workflow.
routerAdd("POST", "/api/fixkaro/auth/otp/verify", (e) => {
  const data = fkAuthBody(e, { email: "", purpose: "login", otp: "" });
  const email = fkNormalizeEmail(data.email);
  const purpose = String(data.purpose || "login");
  const otp = String(data.otp || "");
  if (["login", "signup", "password_reset"].indexOf(purpose) < 0) throw new BadRequestError("Unsupported OTP purpose.");
  if (!/^\\d{6}$/.test(otp)) throw new BadRequestError("Enter the six-digit OTP.");
  const challenge = fkFindChallenge(e.app, email, purpose);
  if (!challenge || new Date(challenge.get("expiresAt")).getTime() <= Date.now() || challenge.get("attempts") >= 5) {
    throw new BadRequestError("OTP expired or invalid. Request a new code.");
  }
  const expected = String(challenge.get("codeHash"));
  const actual = fkOtpHash(email, otp, purpose);
  if (expected !== actual) {
    challenge.set("attempts", challenge.get("attempts") + 1);
    e.app.save(challenge);
    throw new BadRequestError("OTP is incorrect.");
  }
  challenge.set("consumed", true);
  e.app.save(challenge);
  const users = e.app.findRecordsByFilter("users", "email = {:email}", "", 2, 0, { email: email });
  if (purpose === "login" && users.length !== 1) {
    return e.json(200, { verified: true, accountExists: false, next: "signup" });
  }
  if (purpose === "signup" && users.length > 0) {
    throw new BadRequestError("An account already exists for this email address. Please log in.");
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


// Mechanic self-service profile: only onboarding fields are writable by the mechanic.
// Approval, KYC decision, payout reference and availability remain server/Owner controlled.
routerAdd("GET", "/api/fixkaro/mechanic/onboarding/profile", (e) => {
  fkAuthRequireRole(e, ["mechanic"]);
  const rows = e.app.findRecordsByFilter("mechanic_profiles", "user = {:u}", "", 1, 0, {u:e.auth.id});
  if (!rows.length) throw new NotFoundError("Mechanic profile not found. Ask FixKaro support to provision your account.");
  const p = rows[0];
  return e.json(200, {
    id:p.id, fullName:p.get("fullName"), phone:p.get("phone"), address:p.get("address"),
    city:p.get("city"), pincode:p.get("pincode"), serviceAreas:p.get("serviceAreas"),
    skills:p.get("skills"), experienceYears:p.get("experienceYears"),
    approvalStatus:p.get("approvalStatus"), kycStatus:p.get("kycStatus")
  });
}, $apis.requireAuth());

routerAdd("POST", "/api/fixkaro/mechanic/onboarding/profile", (e) => {
  fkAuthRequireRole(e, ["mechanic"]);
  const d = fkAuthBody(e, {fullName:"", phone:"", address:"", city:"", pincode:"", serviceAreas:"", skills:"", experienceYears:0});
  const rows = e.app.findRecordsByFilter("mechanic_profiles", "user = {:u}", "", 1, 0, {u:e.auth.id});
  if (!rows.length) throw new NotFoundError("Mechanic profile not found. Ask FixKaro support to provision your account.");
  if (!String(d.fullName||"").trim() || !String(d.phone||"").trim() || !String(d.address||"").trim() ||
      !String(d.city||"").trim() || !/^\\d{6}$/.test(String(d.pincode||"")) ||
      !String(d.skills||"").trim() || !Number.isFinite(d.experienceYears) || d.experienceYears < 0 || d.experienceYears > 60) {
    throw new BadRequestError("Complete name, phone, address, city, six-digit PIN code, skills and valid experience.");
  }
  const p=rows[0];
  p.set("fullName",String(d.fullName).trim().slice(0,120));
  p.set("phone",String(d.phone).trim().slice(0,30));
  p.set("address",String(d.address).trim().slice(0,500));
  p.set("city",String(d.city).trim().slice(0,100));
  p.set("pincode",String(d.pincode));
  p.set("serviceAreas",String(d.serviceAreas||"").trim().slice(0,2000));
  p.set("skills",String(d.skills).trim().slice(0,2000));
  p.set("experienceYears",d.experienceYears);
  e.app.save(p);
  fkAuthAudit(e.app,e.auth.id,"mechanic.onboarding_profile_updated","mechanic_profiles",p.id,"Mechanic updated onboarding profile");
  return e.json(200,{ok:true,id:p.id});
}, $apis.requireAuth());

routerAdd("GET", "/api/fixkaro/mechanic/onboarding/kyc", (e) => {
  fkAuthRequireRole(e, ["mechanic"]);
  const rows=e.app.findRecordsByFilter("mechanic_kyc_documents","mechanic = {:u}","-created",50,0,{u:e.auth.id});
  return e.json(200,rows.map(r=>({id:r.id,documentType:r.get("documentType"),reviewStatus:r.get("reviewStatus"),reviewReason:r.get("reviewReason"),created:r.get("created")})));
}, $apis.requireAuth());
