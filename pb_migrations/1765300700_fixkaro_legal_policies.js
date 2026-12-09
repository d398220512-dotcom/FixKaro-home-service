/// Published policy records are public read-only; only authenticated Owners can manage them.
migrate((app) => {
  try { app.findCollectionByNameOrId("legal_policies"); return; } catch (_) {}
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const c = new Collection({
    type: "base", name: "legal_policies",
    fields: [
      {name:"slug",type:"text",required:true,max:120},
      {name:"title",type:"text",required:true,max:180},
      {name:"category",type:"text",required:true,max:80},
      {name:"audience",type:"select",required:true,maxSelect:1,values:["Everyone","Customers","Mechanics","Employees"]},
      {name:"content",type:"editor",required:true},
      {name:"status",type:"select",required:true,maxSelect:1,values:["draft","published","archived"]},
      {name:"version",type:"number",required:true},
      {name:"publishedAt",type:"date"}
    ],
    listRule: 'status = "published" || ' + owner,
    viewRule: 'status = "published" || ' + owner,
    createRule: owner, updateRule: owner, deleteRule: owner,
    indexes: ["CREATE UNIQUE INDEX idx_legal_policies_slug ON legal_policies (slug)"]
  });
  app.save(c);
}, (app) => {
  // Keep legal policy records during rollback to avoid accidental deletion.
});
