// Trusted Owner settings API. Settings and audit entry are committed atomically.
function fkOwnerSettingsRequireOwner(e) {
  if (!e.auth || e.auth.get("role") !== "owner") throw new ForbiddenError("Owner access required.");
}
function fkOwnerSettingsBody(e) {
  const data = new DynamicModel({ config: {}, expectedRevision: 0 });
  e.bindBody(data); return data;
}
function fkOwnerSettingsValidate(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new BadRequestError("A settings object is required.");
  const allowed = ["brandName","tagline","primary","secondary","background","text","companyShare","servicePartnerShare","securityDeposit","visitingCharge","taxRate","bookingWindow","cancellationHours","supportEmail","supportPhone","currency","defaultCity","defaultCountry","languages","allowCash","allowOnline","requireServicePartnerApproval","requireArrivalOtp","requireCompletionOtp"];
  const keys = Object.keys(config);
  if (keys.length > allowed.length || keys.some(key => allowed.indexOf(key) < 0)) throw new BadRequestError("Settings contain an unsupported field.");
  const textLimits = { brandName: 100, tagline: 200, supportEmail: 254, supportPhone: 40, currency: 30, defaultCity: 100, defaultCountry: 100, languages: 200 };
  for (const key in textLimits) {
    if (Object.prototype.hasOwnProperty.call(config, key) &&
        (typeof config[key] !== "string" || config[key].length > textLimits[key])) {
      throw new BadRequestError("Invalid text value for " + key + ".");
    }
  }
  for (const key of ["primary", "secondary", "background", "text"]) {
    if (Object.prototype.hasOwnProperty.call(config, key) &&
        (typeof config[key] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(config[key]))) {
      throw new BadRequestError("Color settings must use six-digit hexadecimal values.");
    }
  }
  for (const key of ["allowCash", "allowOnline", "requireServicePartnerApproval", "requireArrivalOtp", "requireCompletionOtp"]) {
    if (Object.prototype.hasOwnProperty.call(config, key) && typeof config[key] !== "boolean") {
      throw new BadRequestError("Invalid boolean value for " + key + ".");
    }
  }
  for (const key of ["visitingCharge", "bookingWindow", "cancellationHours"]) {
    if (Object.prototype.hasOwnProperty.call(config, key) &&
        (!Number.isSafeInteger(config[key]) || config[key] < 0 || config[key] > 10000000)) {
      throw new BadRequestError("Invalid whole-number value for " + key + ".");
    }
  }
  if (Object.prototype.hasOwnProperty.call(config, "taxRate") &&
      (typeof config.taxRate !== "number" || !Number.isFinite(config.taxRate) || config.taxRate < 0 || config.taxRate > 100)) {
    throw new BadRequestError("Tax rate must be a number from 0 to 100.");
  }
  if (!Number.isSafeInteger(config.companyShare) || config.companyShare < 0 || config.companyShare > 100 || !Number.isSafeInteger(config.servicePartnerShare) || config.servicePartnerShare < 0 || config.servicePartnerShare > 100 || config.companyShare + config.servicePartnerShare !== 100) throw new BadRequestError("Company and Service Partner commission shares must be whole numbers totaling 100%.");
  if (!Number.isSafeInteger(config.securityDeposit) || config.securityDeposit < 0 || config.securityDeposit > 10000000) throw new BadRequestError("Security deposit must be a whole rupee amount from ₹0 to ₹10,000,000.");
  if (JSON.stringify(config).length > 64000) throw new BadRequestError("Settings payload is too large.");
}
routerAdd("POST", "/api/fixkaro/owner/settings/save", (e) => {
  fkOwnerSettingsRequireOwner(e);
  const data = fkOwnerSettingsBody(e);
  fkOwnerSettingsValidate(data.config);
  if (!Number.isSafeInteger(data.expectedRevision) || data.expectedRevision < 0) throw new BadRequestError("A valid expected settings revision is required.");
  let result;
  e.app.runInTransaction((tx) => {
    const rows = tx.findRecordsByFilter("app_settings", 'key = "global"', "", 1, 0);
    const existing = rows.length ? rows[0] : null;
    const currentRevision = existing ? Number(existing.get("revision") || 0) : 0;
    if (currentRevision !== data.expectedRevision) throw new BadRequestError("Settings changed in another session. Reload before saving.");
    const record = existing || new Record(tx.findCollectionByNameOrId("app_settings"));
    record.set("key", "global"); record.set("config", data.config);
    record.set("revision", currentRevision + 1); record.set("updatedBy", e.auth.id);
    tx.save(record);
    const audit = new Record(tx.findCollectionByNameOrId("audit_logs"));
    audit.set("actor", e.auth.id); audit.set("action", "owner_settings.updated");
    audit.set("entity", "app_settings"); audit.set("entityId", record.id);
    audit.set("revision", currentRevision + 1); audit.set("summary", "Owner updated global application settings");
    tx.save(audit);
    result = { id: record.id, key: "global", config: data.config, revision: currentRevision + 1, updatedBy: e.auth.id };
  });
  return e.json(200, result);
}, $apis.requireAuth());
