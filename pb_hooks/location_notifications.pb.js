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
routerAdd("POST","/api/fixkaro/mechanic/location",(e)=>{
 fkOpsRole(e,["mechanic"]);const d=fkOpsBody(e,{bookingId:"",latitude:0,longitude:0,accuracyMeters:0,heading:0,speedMps:0});
 if(!Number.isFinite(d.latitude)||d.latitude < -90||d.latitude>90||!Number.isFinite(d.longitude)||d.longitude < -180||d.longitude>180)throw new BadRequestError("Invalid GPS coordinates.");
 if(d.accuracyMeters&&(!Number.isFinite(d.accuracyMeters)||d.accuracyMeters<0||d.accuracyMeters>10000))throw new BadRequestError("Invalid GPS accuracy.");
 const b=e.app.findRecordById("bookings",d.bookingId);
 if(b.get("mechanic")!==e.auth.id||["on_the_way","arrived","work_started"].indexOf(b.get("status"))<0)throw new ForbiddenError("Live location is allowed only for your active assigned job.");
 const row=new Record(e.app.findCollectionByNameOrId("mechanic_locations"));
 row.set("mechanic",e.auth.id);row.set("bookingId",b.id);row.set("latitude",d.latitude);row.set("longitude",d.longitude);
 row.set("accuracyMeters",d.accuracyMeters||0);row.set("heading",d.heading||0);row.set("speedMps",d.speedMps||0);row.set("recordedAt",new Date().toISOString());e.app.save(row);
 return e.json(200,{ok:true,recordedAt:row.get("recordedAt")});
},$apis.requireAuth());
routerAdd("GET","/api/fixkaro/bookings/{id}/mechanic-location",(e)=>{
 if(!e.auth)throw new UnauthorizedError("Sign in required.");
 const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
 const role=e.auth.get("role");
 if(role!=="owner"&&b.get("customer")!==e.auth.id&&b.get("mechanic")!==e.auth.id)throw new ForbiddenError("Booking not found.");
 if(!b.get("mechanic")||["assigned","requested","completed","cancelled"].indexOf(b.get("status"))>=0)return e.json(200,{available:false});
 const rows=e.app.findRecordsByFilter("mechanic_locations","mechanic = {:m} && bookingId = {:b}","-recordedAt",1,0,{m:b.get("mechanic"),b:b.id});
 if(!rows.length)return e.json(200,{available:false});
 const r=rows[0];if(Date.now()-Date.parse(r.get("recordedAt"))>5*60*1000)return e.json(200,{available:false,stale:true});
 return e.json(200,{available:true,latitude:r.get("latitude"),longitude:r.get("longitude"),accuracyMeters:r.get("accuracyMeters"),recordedAt:r.get("recordedAt")});
},$apis.requireAuth());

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
