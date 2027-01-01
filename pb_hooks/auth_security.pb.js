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
// Owner-controlled mechanic approval. KYC document bytes remain private; this endpoint only changes review state.
routerAdd("POST", "/api/fixkaro/mechanics/{id}/kyc/review", (e) => {
  fkAuthRequireRole(e, ["owner"]);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid KYC decision.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("id"));
  if (data.decision === "approved") {
    const approvedDocs = e.app.findRecordsByFilter(
      "mechanic_kyc_documents",
      "mechanic = {:mechanic} && reviewStatus = 'approved'",
      "", 1, 0, { mechanic: profile.get("user") }
    );
    if (!approvedDocs.length) throw new BadRequestError("Approve at least one Aadhaar Card or PAN Card document before approving this mechanic.");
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


// Customer profile bootstrap is idempotent and scoped to the authenticated customer.
routerAdd("POST", "/api/fixkaro/customer/profile/ensure", (e) => {
  fkAuthRequireRole(e, ["customer"]);
  const rows = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
  let profile = rows.length ? rows[0] : null;
  if (!profile) {
    profile = new Record(e.app.findCollectionByNameOrId("customer_profiles"));
    profile.set("user", e.auth.id);
    const displayName = String(e.auth.get("name") || e.auth.get("email") || "FixKaro Customer").trim();
    profile.set("fullName", displayName.slice(0, 120));
    profile.set("phone", String(e.auth.get("phone") || ""));
    try {
      e.app.save(profile);
    } catch (saveError) {
      const concurrent = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
      if (!concurrent.length) throw saveError;
      profile = concurrent[0];
    }
  }
  return e.json(200, { id: profile.id, fullName: profile.get("fullName"), phone: profile.get("phone") || "", phoneVerified: false });
}, $apis.requireAuth());

// Customer may update only their own profile contact details.
routerAdd("PATCH", "/api/fixkaro/customer/profile", (e) => {
  fkAuthRequireRole(e, ["customer"]);
  const data = fkAuthBody(e, { fullName: "", phone: "" });
  const fullName = String(data.fullName || "").trim();
  const phone = String(data.phone || "").replace(/[\\s()-]/g, "");
  if (!fullName || fullName.length > 120) throw new BadRequestError("Enter a name up to 120 characters.");
  if (phone && !/^\\+?[0-9]{10,15}$/.test(phone)) throw new BadRequestError("Enter a valid phone number with country code.");
  const rows = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
  if (!rows.length) throw new NotFoundError("Customer profile is not provisioned. Sign in again.");
  if (phone) {
    const duplicates = e.app.findRecordsByFilter("customer_profiles", "phone = {:phone}", "", 10, 0, { phone: phone });
    if (duplicates.some(row => row.id !== rows[0].id)) throw new BadRequestError("This mobile number is already linked to another FixKaro customer account.");
  }
  const profile = rows[0];
  profile.set("fullName", fullName);
  profile.set("phone", phone);
  e.app.save(profile);
  fkAuthAudit(e.app, e.auth.id, "customer.profile_updated", "customer_profiles", profile.id, "Customer updated profile details; phone verification remains pending.");
  return e.json(200, { id: profile.id, fullName: profile.get("fullName"), phone: profile.get("phone"), phoneVerified: false });
}, $apis.requireAuth());

 
// Customer profile bootstrap is idempotent and scoped to the authenticated customer.
routerAdd("POST", "/api/fixkaro/customer/profile/ensure", (e) => {
  fkAuthRequireRole(e, ["customer"]);
  const rows = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
  let profile = rows.length ? rows[0] : null;
  if (!profile) {
    profile = new Record(e.app.findCollectionByNameOrId("customer_profiles"));
    profile.set("user", e.auth.id);
    const displayName = String(e.auth.get("name") || e.auth.get("email") || "FixKaro Customer").trim();
    profile.set("fullName", displayName.slice(0, 120));
    profile.set("phone", String(e.auth.get("phone") || ""));
    try {
      e.app.save(profile);
    } catch (saveError) {
      const concurrent = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
      if (!concurrent.length) throw saveError;
      profile = concurrent[0];
    }
  }
  return e.json(200, { id: profile.id, fullName: profile.get("fullName"), phone: profile.get("phone") || "", phoneVerified: false });
}, $apis.requireAuth());

// Customer may update only their own profile contact details.
routerAdd("PATCH", "/api/fixkaro/customer/profile", (e) => {
  fkAuthRequireRole(e, ["customer"]);
  const data = fkAuthBody(e, { fullName: "", phone: "" });
  const fullName = String(data.fullName || "").trim();
  const phone = String(data.phone || "").replace(/[\\s()-]/g, "");
  if (!fullName || fullName.length > 120) throw new BadRequestError("Enter a name up to 120 characters.");
  if (phone && !/^\\+?[0-9]{10,15}$/.test(phone)) throw new BadRequestError("Enter a valid phone number with country code.");
  const rows = e.app.findRecordsByFilter("customer_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
  if (!rows.length) throw new NotFoundError("Customer profile is not provisioned. Sign in again.");
  const profile = rows[0];
  profile.set("fullName", fullName);
  profile.set("phone", phone);
  e.app.save(profile);
  fkAuthAudit(e.app, e.auth.id, "customer.profile_updated", "customer_profiles", profile.id, "Customer updated profile details; phone verification remains pending.");
  return e.json(200, { id: profile.id, fullName: profile.get("fullName"), phone: profile.get("phone"), phoneVerified: false });
}, $apis.requireAuth());
