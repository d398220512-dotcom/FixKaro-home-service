/// Private Service Partner bank/UPI payout profile. Never included in public partner profile.
migrate((app) => {
  const users=app.findCollectionByNameOrId("users");
  try { app.findCollectionByNameOrId("mechanic_payout_profiles"); return; } catch (_) {}
  const owner='@request.auth.id != "" && @request.auth.role = "owner"';
  const own='@request.auth.id != "" && @request.auth.role = "mechanic" && user = @request.auth.id';
  app.save(new Collection({
    type:"base",name:"mechanic_payout_profiles",
    fields:[
      {name:"user",type:"relation",collectionId:users.id,maxSelect:1,required:true},
      {name:"accountHolderName",type:"text",required:false,max:120},
      {name:"bankAccountNumber",type:"text",required:false,max:34},
      {name:"ifsc",type:"text",required:false,max:11},
      {name:"upiId",type:"text",required:false,max:120},
      {name:"payoutMethod",type:"select",values:["bank","upi"],maxSelect:1,required:false}
    ],
    indexes:["CREATE UNIQUE INDEX idx_mechanic_payout_profiles_user ON mechanic_payout_profiles (user)"],
    listRule:owner+" || "+own,viewRule:owner+" || "+own,createRule:own,updateRule:own,deleteRule:owner
  }));
}, (app) => {
  // Preserve financial details; no destructive rollback.
});
