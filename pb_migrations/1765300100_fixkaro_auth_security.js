/// FixKaro authentication and access-control collections.
/// Requires the existing auth collection "users" created during initial server provisioning.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Expected existing auth collection "users".');
  const has = (c, n) => { try { c.fields.getByName(n); return true; } catch (_) { return false; } };
  if (!has(users, "phone")) {
    users.fields.add(new TextField({ name: "phone", required: false, max: 24 }));
    app.save(users);
  }
  const uid = users.id;
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const add = (name, fields, rules, indexes) => {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    app.save(new Collection({ type: "base", name, fields, indexes: indexes || [],
      listRule: rules.list ?? null, viewRule: rules.view ?? null,
      createRule: rules.create ?? null, updateRule: rules.update ?? null, deleteRule: rules.delete ?? null }));
  };
  add("auth_challenges", [
    {name:"phone",type:"text",required:true,max:24},
    {name:"purpose",type:"select",required:true,values:["login","signup","password_reset"],maxSelect:1},
    {name:"codeHash",type:"text",required:true,max:128},
    {name:"expiresAt",type:"date",required:true},
    {name:"attempts",type:"number",required:true},
    {name:"consumed",type:"bool",required:true}
  ], {list:null,view:null,create:null,update:null,delete:null},
  ["CREATE INDEX idx_auth_challenges_phone_purpose ON auth_challenges (phone, purpose, consumed)"]);

  add("mechanic_kyc_documents", [
    {name:"mechanic",type:"relation",collectionId:uid,maxSelect:1,required:true},
    {name:"documentType",type:"select",required:true,values:["identity","address","qualification","other"],maxSelect:1},
    {name:"documentFile",type:"file",required:true,maxSelect:1,maxSize:10485760,mimeTypes:["image/jpeg","image/png","image/webp","application/pdf"]},
    {name:"reviewStatus",type:"select",required:true,values:["pending","approved","rejected"],maxSelect:1},
    {name:"reviewedBy",type:"text",required:false,max:80},
    {name:"reviewReason",type:"text",required:false,max:1000}
  ], {list:owner,view:owner,create:null,update:null,delete:null},
  ["CREATE INDEX idx_mechanic_kyc_mechanic_status ON mechanic_kyc_documents (mechanic, reviewStatus)"]);

  // Lock role assignment and employee provisioning to trusted admin/hooks.
  users.createRule = '@request.body.role = "customer"';
  users.updateRule = '@request.auth.id != "" && id = @request.auth.id && @request.body.role = @request.auth.role';
  app.save(users);
}, (app) => {
  // No destructive rollback: auth/KYC records may already exist.
});
