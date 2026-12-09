// FixKaro location tracking and notification outbox schema.
migrate((app) => {
 const users=app.findCollectionByNameOrId("users");if(!users||users.type!=="auth")throw new Error("Requires users auth collection.");
 const rel=(name,required=false)=>({name,type:"relation",collectionId:users.id,maxSelect:1,required});
 const num=(name,required=false)=>({name,type:"number",required});
 const txt=(name,required=false,max=0)=>({name,type:"text",required,max});
 const sel=(name,values,required=false)=>({name,type:"select",values,maxSelect:1,required});
 const date=(name,required=false)=>({name,type:"date",required});
 function add(name,fields,rules,indexes=[]){try{app.findCollectionByNameOrId(name);return;}catch(_){}app.save(new Collection({type:"base",name,fields,indexes,listRule:rules.list??null,viewRule:rules.view??null,createRule:null,updateRule:null,deleteRule:null}));}
 const owner='@request.auth.id != "" && @request.auth.role = "owner"';
 add("mechanic_locations",[
  rel("mechanic",true),txt("bookingId",false,80),num("latitude",true),num("longitude",true),
  num("accuracyMeters"),num("heading"),num("speedMps"),date("recordedAt",true)
 ],{list:owner},["CREATE INDEX idx_mechanic_locations_latest ON mechanic_locations (mechanic,recordedAt)"]);
 add("notification_outbox",[
  rel("recipient",true),txt("recipientPhone",false,30),txt("recipientEmail",false,200),
  sel("channel",["sms","whatsapp","email"],true),txt("template",true,100),
  txt("subject",false,200),txt("message",true,3000),txt("referenceType",false,60),txt("referenceId",false,100),
  sel("status",["queued","sent","failed"],true),txt("providerMessageId",false,200),
  txt("failureReason",false,1000),date("sentAt")
 ],{list:owner},["CREATE INDEX idx_notification_outbox_recipient ON notification_outbox (recipient,status)"]);
},(app)=>{ /* Financial and location audit history is retained; no destructive rollback. */ });
