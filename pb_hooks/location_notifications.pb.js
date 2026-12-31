// FixKaro mechanic GPS and notification delivery APIs. Location is shared only with booking parties/Owner.
function fkOpsRole(e,roles){if(!e.auth||roles.indexOf(e.auth.get("role"))<0)throw new ForbiddenError("Not allowed.");}
function fkOpsBody(e,defaults){const d=new DynamicModel(defaults);e.bindBody(d);return d;}
function fkOpsSend(channel,payload){
 const prefix=channel==="sms"?"FIXKARO_SMS":channel==="whatsapp"?"FIXKARO_WHATSAPP":"FIXKARO_EMAIL";
 const url=$os.getenv(prefix+"_WEBHOOK_URL"),token=$os.getenv(prefix+"_WEBHOOK_TOKEN");
 if(!url||!token)throw new InternalServerError(channel+" notification provider is not configured.");
 const result=$http.send({url,method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify(payload),timeout:20});
 if(result.statusCode<200||result.statusCode>=300)throw new InternalServerError(channel+" notification delivery failed.");
 return result;
}
function fkOpsUserContact(app,userId){
 const user=app.findRecordById("users",userId),role=user.get("role");
 let phone=String(user.get("phone")||""),email=String(user.get("email")||"");
 const collection=role==="customer"?"customer_profiles":role==="mechanic"?"mechanic_profiles":role==="employee"?"employee_profiles":"";
 if(collection){const rows=app.findRecordsByFilter(collection,"user = {:u}","",1,0,{u:userId});if(rows.length){phone=String(rows[0].get("phone")||phone);email=String(rows[0].get("email")||email);}}
 return {phone,email};
}
// Owner-triggered transactional notification send; delivery result is recorded in outbox.
routerAdd("POST","/api/fixkaro/owner/notifications/send",(e)=>{
 fkOpsRole(e,["owner"]);const d=fkOpsBody(e,{recipientId:"",channel:"sms",template:"manual",subject:"",message:"",referenceType:"",referenceId:""});
 if(["sms","whatsapp","email"].indexOf(d.channel)<0||!String(d.message||"").trim())throw new BadRequestError("Choose a channel and provide a message.");
 const contact=fkOpsUserContact(e.app,d.recipientId);
 const target=d.channel==="email"?contact.email:contact.phone;
 if(!target)throw new BadRequestError("Recipient does not have a verified contact for this channel.");
 const row=new Record(e.app.findCollectionByNameOrId("notification_outbox"));
 row.set("recipient",d.recipientId);row.set("recipientPhone",d.channel==="email"?"":contact.phone);row.set("recipientEmail",d.channel==="email"?contact.email:"");
 row.set("channel",d.channel);row.set("template",String(d.template).slice(0,90));row.set("subject",String(d.subject||"").slice(0,180));
 row.set("message",String(d.message).slice(0,2800));row.set("referenceType",String(d.referenceType||"").slice(0,50));row.set("referenceId",String(d.referenceId||"").slice(0,90));row.set("status","queued");e.app.save(row);
 try{
  const result=fkOpsSend(d.channel,{to:target,template:d.template,subject:d.subject||"",message:d.message,referenceId:d.referenceId||"",brand:"FixKaro"});
  row.set("status","sent");row.set("providerMessageId",String(result.headers&&result.headers.get?result.headers.get("x-message-id")||"": "").slice(0,180));row.set("sentAt",new Date().toISOString());e.app.save(row);
  return e.json(200,{id:row.id,status:"sent",channel:d.channel});
 }catch(err){row.set("status","failed");row.set("failureReason",String(err).slice(0,900));e.app.save(row);throw err;}
},$apis.requireAuth());
