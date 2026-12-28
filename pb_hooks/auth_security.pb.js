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
function fkAuthRequirePartnerOps(e) {
  if (!e.auth) throw new ForbiddenError('Not allowed.');
  if (e.auth.get('role') === 'owner') return;
  if (e.auth.get('role') !== 'employee') throw new ForbiddenError('Not allowed.');
  const rows=e.app.findRecordsByFilter('employee_profiles', "user = {:u} && employmentStatus = 'active' && department = 'mechanic_operations'", '', 1, 0, {u:e.auth.id});
  if (!rows.length) throw new ForbiddenError('Service Partner operations permission required.');
}
// Review one KYC document. The document must belong to the selected Service Partner profile.
routerAdd("POST", "/api/fixkaro/owner/service-partners/{profileId}/kyc-documents/{documentId}/review", (e) => {
  fkAuthRequirePartnerOps(e);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid document review decision.");
  const reason = String(data.reason || "").trim().slice(0, 1000);
  if (data.decision === "rejected" && reason.length < 3) throw new BadRequestError("Please provide a short reason when rejecting a document.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("profileId"));
  const doc = e.app.findRecordById("mechanic_kyc_documents", e.request.pathValue("documentId"));
  if (doc.get("mechanic") !== profile.get("user")) throw new NotFoundError("KYC document not found for this Service Partner.");
  doc.set("reviewStatus", data.decision);
  doc.set("reviewReason", reason);
  e.app.runInTransaction((txApp) => {
    txApp.save(doc);
    const docs = txApp.findRecordsByFilter("mechanic_kyc_documents", "mechanic = {:u} && reviewStatus = 'approved' && (documentType = 'aadhaar' || documentType = 'pan')", "", 1, 0, {u:profile.get("user")});
    const p = txApp.findRecordById("mechanic_profiles", profile.id);
    p.set("kycStatus", docs.length ? "approved" : "pending");
    if (!docs.length && p.get("approvalStatus") === "approved") p.set("approvalStatus", "pending");
    txApp.save(p);
    fkAuthAudit(txApp, e.auth.id, "service_partner.kyc_document_" + data.decision, "mechanic_kyc_documents", doc.id, JSON.stringify({ profileId:profile.id, documentType:doc.get("documentType"), reason:reason }));
  });
  return e.json(200, { id:doc.id, reviewStatus:data.decision, reviewReason:reason });
}, $apis.requireAuth());

// Owner-controlled Service Partner approval. KYC document bytes remain private; this endpoint only changes review state.
routerAdd("POST", "/api/fixkaro/mechanics/{id}/kyc/review", (e) => {
  fkAuthRequirePartnerOps(e);
  const data = fkAuthBody(e, { decision: "", reason: "" });
  if (["approved", "rejected", "pending"].indexOf(data.decision) < 0) throw new BadRequestError("Invalid KYC decision.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("id"));
  if (data.decision === "approved") {
    const approvedDocs = e.app.findRecordsByFilter(
      "mechanic_kyc_documents",
      "mechanic = {:mechanic} && reviewStatus = 'approved' && (documentType = 'aadhaar' || documentType = 'pan')",
      "", 1, 0, { mechanic: profile.get("user") }
    );
    if (!approvedDocs.length) throw new BadRequestError("Approve at least one Aadhaar Card or PAN Card document before approving this Service Partner.");
  }
  profile.set("approvalStatus", data.decision);
  if (data.decision === "rejected") profile.set("kycStatus", "rejected");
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

// Authenticated Service Partner session check. The client never decides approval from cached profile data.
routerAdd("GET", "/api/fixkaro/service-partner/session", (e) => {
  fkAuthRequireRole(e, ["mechanic"]);
  const rows = e.app.findRecordsByFilter("mechanic_profiles", "user = {:u}", "", 1, 0, {u:e.auth.id});
  if (!rows.length) throw new NotFoundError("Service Partner profile not found.");
  const p = rows[0];
  return e.json(200, {
    profileId:p.id,
    approvalStatus:p.get("approvalStatus") || "pending",
    kycStatus:p.get("kycStatus") || "pending"
  });
}, $apis.requireAuth());

// Owner-only Service Partner registration review queue.
// Returns submitted profile/contact fields and KYC review status; never exposes document file URLs.
routerAdd("GET", "/api/fixkaro/owner/service-partners/pending", (e) => {
  fkAuthRequirePartnerOps(e);
  const rows = e.app.findRecordsByFilter(
    "mechanic_profiles",
    "approvalStatus = 'pending'",
    "-created",
    100,
    0
  );
  const result = rows.map((p) => {
    let email = "";
    try {
      const user = e.app.findRecordById("users", p.get("user"));
      email = user.get("email") || "";
    } catch (_) {}
    let documents = [];
    try {
      const docs = e.app.findRecordsByFilter(
        "mechanic_kyc_documents",
        "mechanic = {:mechanic}",
        "-created",
        20,
        0,
        { mechanic: p.get("user") }
      );
      documents = docs.map((d) => ({
        id: d.id,
        documentType: d.get("documentType"),
        reviewStatus: d.get("reviewStatus"),
        reviewReason: d.get("reviewReason") || ""
      }));
    } catch (_) {}
    return {
      id: p.id,
      userId: p.get("user"),
      email: email,
      fullName: p.get("fullName") || "",
      mobileNumber: p.get("phone") || "",
      address: p.get("address") || "",
      city: p.get("city") || "",
      pincode: p.get("pincode") || "",
      serviceAreas: p.get("serviceAreas") || "",
      skills: p.get("skills") || "",
      experienceYears: p.get("experienceYears") || 0,
      approvalStatus: p.get("approvalStatus"),
      kycStatus: p.get("kycStatus") || "pending",
      documents: documents,
      created: p.get("created")
    };
  });
  return e.json(200, { items: result, count: result.length });
}, $apis.requireAuth());


// Public Service Partner application: email OTP only; mobile is captured for Owner contact.
// A user and pending profile are created ONLY after the email challenge is verified.
routerAdd("POST", "/api/fixkaro/service-partner/register/request-code", (e) => {
  const d = fkAuthBody(e, {
    email:"", fullName:"", phone:"", address:"", city:"", pincode:"",
    serviceAreas:"", skills:"", experienceYears:0
  });
  const email = String(d.email || "").trim().toLowerCase();
  const fullName = String(d.fullName || "").trim();
  const phone = String(d.phone || "").trim();
  const address = String(d.address || "").trim();
  const city = String(d.city || "").trim();
  const pincode = String(d.pincode || "").trim();
  const skills = String(d.skills || "").trim();
  const experienceYears = Number(d.experienceYears);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      fullName.length < 2 || fullName.length > 120 ||
      !/^\+?[0-9\s-]{10,16}$/.test(phone) ||
      address.length < 8 || address.length > 500 ||
      !city || city.length > 100 || !/^\d{6}$/.test(pincode) ||
      !skills || skills.length > 2000 ||
      !Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 60 ||
      String(d.serviceAreas || "").length > 2000) {
    throw new BadRequestError("Please complete all required registration fields correctly.");
  }

  // Same generic response for existing emails prevents account enumeration.
  const existing = e.app.findRecordsByFilter("users", "email = {:email}", "", 1, 0, { email: email });
  if (existing.length) return e.json(200, { ok:true, message:"If this email can be registered, a verification code will be sent." });

  const now = new Date().toISOString();
  const active = e.app.findRecordsByFilter(
    "auth_challenges",
    "email = {:email} && purpose = 'signup' && consumed = false && expiresAt > {:now}",
    "-created", 1, 0, { email: email, now: now }
  );
  if (active.length) return e.json(200, { ok:true, message:"A verification code was recently sent. Please check your inbox before requesting another." });
  const cooldownSince = new Date(Date.now() - 60 * 1000).toISOString();
  const recent = e.app.findRecordsByFilter(
    "auth_challenges",
    "email = {:email} && purpose = 'signup' && created > {:since}",
    "-created", 1, 0, {email:email, since:cooldownSince}
  );
  if (recent.length) return e.json(200, {ok:true, message:"Please wait 60 seconds before requesting another verification code."});

  const code = $security.randomStringWithAlphabet(6, "0123456789");
  const challenge = new Record(e.app.findCollectionByNameOrId("auth_challenges"));
  challenge.set("email", email);
  challenge.set("phone", "");
  challenge.set("purpose", "signup");
  challenge.set("codeHash", "pending");
  challenge.set("expiresAt", new Date(Date.now() + 5 * 60 * 1000).toISOString());
  challenge.set("attempts", 0);
  challenge.set("consumed", false);
  challenge.set("applicationJson", JSON.stringify({
    fullName:fullName, phone:phone, address:address, city:city, pincode:pincode,
    serviceAreas:String(d.serviceAreas || "").trim(), skills:skills, experienceYears:experienceYears
  }));
  e.app.save(challenge);
  challenge.set("codeHash", $security.sha256(email + ":" + challenge.id + ":" + code));
  e.app.save(challenge);

  try {
    const settings = e.app.settings();
    const message = new MailerMessage({
      from: { address: settings.meta.senderAddress, name: settings.meta.senderName },
      to: [{ address: email }],
      subject: "FixKaro Service Partner email verification",
      text: "Your FixKaro registration verification code is " + code + ". It expires in 5 minutes. Do not share this code.",
      html: "<p>Your FixKaro Service Partner registration code is:</p><h2 style='letter-spacing:4px'>" + code + "</h2><p>It expires in 5 minutes. Do not share this code.</p>"
    });
    e.app.newMailClient().send(message);
  } catch (err) {
    challenge.set("consumed", true);
    e.app.save(challenge);
    throw new InternalServerError("Email could not be sent. Please try again later.");
  }
  return e.json(200, { ok:true, message:"If this email can be registered, a verification code will be sent." });
}, $apis.bodyLimit(1048576));

routerAdd("POST", "/api/fixkaro/service-partner/register/verify-code", (e) => {
  const d = fkAuthBody(e, { email:"", code:"" });
  const email = String(d.email || "").trim().toLowerCase();
  const code = String(d.code || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    throw new BadRequestError("Enter the registered email and 6-digit verification code.");
  }
  const now = new Date().toISOString();
  const rows = e.app.findRecordsByFilter(
    "auth_challenges",
    "email = {:email} && purpose = 'signup' && consumed = false && expiresAt > {:now}",
    "-created", 1, 0, { email:email, now:now }
  );
  if (!rows.length) throw new BadRequestError("The code is invalid or expired. Request a new code.");
  const challenge = rows[0];
  if (challenge.getInt("attempts") >= 5) {
    challenge.set("consumed", true);
    e.app.save(challenge);
    throw new BadRequestError("Too many attempts. Request a new code.");
  }
  const expected = $security.sha256(email + ":" + challenge.id + ":" + code);
  if (!$security.equal(expected, challenge.getString("codeHash"))) {
    challenge.set("attempts", challenge.getInt("attempts") + 1);
    if (challenge.getInt("attempts") >= 5) challenge.set("consumed", true);
    e.app.save(challenge);
    throw new BadRequestError("The code is incorrect or expired.");
  }

  const application = JSON.parse(challenge.getString("applicationJson") || "{}");
  const duplicate = e.app.findRecordsByFilter("users", "email = {:email}", "", 1, 0, { email:email });
  if (duplicate.length) {
    challenge.set("consumed", true);
    e.app.save(challenge);
    throw new BadRequestError("This email is already registered. Please use Service Partner Login.");
  }

  e.app.runInTransaction((txApp) => {
    const user = new Record(txApp.findCollectionByNameOrId("users"));
    user.setEmail(email);
    user.setEmailVisibility(false);
    user.setVerified(true);
    user.setRandomPassword();
    user.set("role", "mechanic");
    txApp.save(user);

    const profile = new Record(txApp.findCollectionByNameOrId("mechanic_profiles"));
    profile.set("user", user.id);
    profile.set("fullName", application.fullName);
    profile.set("phone", application.phone);
    profile.set("address", application.address);
    profile.set("city", application.city);
    profile.set("pincode", application.pincode);
    profile.set("serviceAreas", application.serviceAreas || "");
    profile.set("skills", application.skills);
    profile.set("experienceYears", application.experienceYears);
    profile.set("approvalStatus", "pending");
    profile.set("kycStatus", "pending");
    profile.set("isAvailable", false);
    txApp.save(profile);

    const storedChallenge = txApp.findRecordById("auth_challenges", challenge.id);
    storedChallenge.set("consumed", true);
    txApp.save(storedChallenge);
    fkAuthAudit(txApp, user.id, "service_partner.application_submitted", "mechanic_profiles", profile.id, "Email verified; application awaiting Owner review.");
  });
  return e.json(201, { ok:true, registered:true, approvalStatus:"pending", message:"Email verified. Your application has been sent to FixKaro Owner for review. Login and job access will be available after approval." });
}, $apis.bodyLimit(1048576));

routerAdd("GET","/api/fixkaro/service-partner/payout-profile",(e)=>{
  fkAuthRequireRole(e,["mechanic"]);
  const rows=e.app.findRecordsByFilter("mechanic_payout_profiles","user = {:u}","",1,0,{u:e.auth.id});
  if(!rows.length)return e.json(200,{accountHolderName:"",bankAccountNumber:"",ifsc:"",upiId:"",payoutMethod:"upi"});
  const p=rows[0];
  return e.json(200,{accountHolderName:p.get("accountHolderName"),bankAccountNumber:p.get("bankAccountNumber"),ifsc:p.get("ifsc"),upiId:p.get("upiId"),payoutMethod:p.get("payoutMethod")});
},$apis.requireAuth());
routerAdd("POST","/api/fixkaro/service-partner/payout-profile",(e)=>{
  fkAuthRequireRole(e,["mechanic"]);
  const d=fkAuthBody(e,{accountHolderName:"",bankAccountNumber:"",ifsc:"",upiId:"",payoutMethod:""});
  const name=String(d.accountHolderName||"").trim(),account=String(d.bankAccountNumber||"").trim(),ifsc=String(d.ifsc||"").trim().toUpperCase(),upi=String(d.upiId||"").trim(),method=String(d.payoutMethod||"");
  if(method==="bank"&&(!name||account.length<8||account.length>34||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)))throw new BadRequestError("Enter valid account holder name, account number and IFSC.");
  if(method==="upi"&&!/^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9]{2,64}$/.test(upi))throw new BadRequestError("Enter a valid UPI ID.");
  if(method!=="bank"&&method!=="upi")throw new BadRequestError("Choose Bank or UPI payout.");
  const rows=e.app.findRecordsByFilter("mechanic_payout_profiles","user = {:u}","",1,0,{u:e.auth.id});
  const p=rows.length?rows[0]:new Record(e.app.findCollectionByNameOrId("mechanic_payout_profiles"));
  p.set("user",e.auth.id);p.set("accountHolderName",name);p.set("bankAccountNumber",method==="bank"?account:"");p.set("ifsc",method==="bank"?ifsc:"");p.set("upiId",method==="upi"?upi:"");p.set("payoutMethod",method);
  e.app.save(p);
  fkAuthAudit(e.app,e.auth.id,"service_partner.payout_details_updated","mechanic_payout_profiles",p.id,"Private payout details updated.");
  return e.json(200,{ok:true,payoutMethod:method});
},$apis.requireAuth());
