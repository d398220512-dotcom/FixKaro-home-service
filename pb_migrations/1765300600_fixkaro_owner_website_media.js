/// Owner-managed website media. All writes are restricted to the Owner role.
migrate((app) => {
  try { app.findCollectionByNameOrId("website_media"); return; } catch (_) {}
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const c = new Collection({
    type: "base", name: "website_media",
    fields: [
      {name:"title",type:"text",required:true,max:160},
      {name:"mediaType",type:"select",required:true,maxSelect:1,values:["logo","banner","service","category"]},
      {name:"image",type:"file",required:true,maxSelect:1,maxSize:10485760,mimeTypes:["image/jpeg","image/png","image/webp"]},
      {name:"isActive",type:"bool"},
      {name:"sortOrder",type:"number"},
      {name:"targetPath",type:"text",max:255}
    ],
    listRule: 'isActive = true || ' + owner,
    viewRule: 'isActive = true || ' + owner,
    createRule: owner, updateRule: owner, deleteRule: owner,
    indexes: ["CREATE INDEX idx_website_media_type_active ON website_media (mediaType, isActive, sortOrder)"]
  });
  app.save(c);
}, (app) => {
  // No destructive rollback; preserve uploaded media.
});
