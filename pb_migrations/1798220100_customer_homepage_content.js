/// Public customer-facing homepage content. Only published content is readable without login.
migrate((app) => {
  try { app.findCollectionByNameOrId("homepage_content"); return; } catch (_) {}
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const c = new Collection({
    type: "base",
    name: "homepage_content",
    fields: [
      {name:"key",type:"text",required:true,max:80},
      {name:"contentJson",type:"text",required:true,max:20000},
      {name:"isPublished",type:"bool"},
      {name:"updatedBy",type:"text",max:80}
    ],
    listRule: 'isPublished = true || ' + owner,
    viewRule: 'isPublished = true || ' + owner,
    createRule: owner,
    updateRule: owner,
    deleteRule: owner,
    indexes: ["CREATE UNIQUE INDEX idx_homepage_content_key ON homepage_content (key)"]
  });
  app.save(c);
}, (app) => {
  // Keep published content on rollback; never delete customer-facing content automatically.
});
