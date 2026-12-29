/// One-time, short-lived handoffs between Service Partner email OTP verification and registration.
/// This collection is independent of Customer authentication.
migrate((app) => {
  try { app.findCollectionByNameOrId("service_partner_registration_handoffs"); return; } catch (_) {}
  app.save(new Collection({
    type: "base",
    name: "service_partner_registration_handoffs",
    fields: [
      {name:"email",type:"email",required:true},
      {name:"tokenHash",type:"text",required:true,max:128},
      {name:"expiresAt",type:"date",required:true},
      {name:"consumed",type:"bool",required:true}
    ],
    indexes: [
      "CREATE INDEX idx_sp_handoff_email_created ON service_partner_registration_handoffs (email, created)",
      "CREATE UNIQUE INDEX idx_sp_handoff_token_hash ON service_partner_registration_handoffs (tokenHash)"
    ],
    listRule:null, viewRule:null, createRule:null, updateRule:null, deleteRule:null
  }));
}, (app) => {
  // Forward-only: retain handoff audit records during rollback.
});
