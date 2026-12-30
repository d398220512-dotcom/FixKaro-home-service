/// Independent Service Partner identity store.
/// This migration deliberately does not modify the Customer "users" auth collection.
migrate((app) => {
  const exists = (name) => { try { return app.findCollectionByNameOrId(name); } catch (_) { return null; } };
  let accounts = exists("service_partner_accounts");
  if (!accounts) {
    accounts = new Collection({
      type: "auth",
      name: "service_partner_accounts",
      fields: [
        {name:"role",type:"select",required:true,values:["service_partner"],maxSelect:1},
        {name:"accountStatus",type:"select",required:true,values:["pending","approved","blocked"],maxSelect:1},
        {name:"passkeyRequired",type:"bool",required:true}
      ],
      listRule: '@request.auth.role = "owner"',
      viewRule: '@request.auth.id != "" && (id = @request.auth.id || @request.auth.role = "owner")',
      createRule: null,
      updateRule: null,
      deleteRule: null
    });
    accounts.authRule = 'accountStatus = "approved"';
    accounts.manageRule = '@request.auth.role = "owner"';
    accounts.passwordAuth = { enabled: false };
    accounts.oauth2 = { enabled: false };
    accounts.otp = { enabled: false };
    app.save(accounts);
  }

  const add = (name, fields, indexes) => {
    if (exists(name)) return;
    app.save(new Collection({
      type:"base", name, fields, indexes:indexes || [],
      listRule:null, viewRule:null, createRule:null, updateRule:null, deleteRule:null
    }));
  };

  add("service_partner_profiles", [
    {name:"account",type:"relation",collectionId:accounts.id,maxSelect:1,required:true},
    {name:"fullName",type:"text",required:false,max:120},
    {name:"mobile",type:"text",required:false,max:24},
    {name:"address",type:"text",required:false,max:1000},
    {name:"dateOfBirth",type:"date",required:false},
    {name:"profileComplete",type:"bool",required:true},
    {name:"approvalStatus",type:"select",required:true,values:["pending","approved","rejected"],maxSelect:1}
  ], ["CREATE UNIQUE INDEX idx_service_partner_profiles_account ON service_partner_profiles (account)"]);

  add("service_partner_otp_challenges", [
    {name:"email",type:"email",required:true},
    {name:"codeHash",type:"text",required:true,max:128},
    {name:"expiresAt",type:"date",required:true},
    {name:"attempts",type:"number",required:true},
    {name:"consumed",type:"bool",required:true},
    {name:"sentAt",type:"date",required:true},
    {name:"requestIpHash",type:"text",required:false,max:128}
  ], ["CREATE INDEX idx_sp_otp_email_created ON service_partner_otp_challenges (email, created)"]);

  add("service_partner_devices", [
    {name:"account",type:"relation",collectionId:accounts.id,maxSelect:1,required:true},
    {name:"deviceKeyHash",type:"text",required:true,max:128},
    {name:"status",type:"select",required:true,values:["pending","approved","blocked"],maxSelect:1},
    {name:"lastSeenAt",type:"date",required:false}
  ], ["CREATE INDEX idx_sp_devices_account ON service_partner_devices (account, status)"]);

  add("service_partner_passkeys", [
    {name:"account",type:"relation",collectionId:accounts.id,maxSelect:1,required:true},
    {name:"credentialId",type:"text",required:true,max:1024},
    {name:"publicKey",type:"text",required:true,max:8192},
    {name:"signCount",type:"number",required:true},
    {name:"transports",type:"json",required:false}
  ], ["CREATE UNIQUE INDEX idx_sp_passkey_credential ON service_partner_passkeys (credentialId)"]);
}, (app) => {
  // Forward-only. Never delete independent identity or credential records during rollback.
});
