// FixKaro trusted booking, dispatch, OTP, payment confirmation, invoice, rating and complaint APIs.
// Install alongside pricing.pb.js and auth_security.pb.js. SMS is fail-closed until server secrets exist.
function fkJobRole(e, roles) {
  if (!e.auth || roles.indexOf(e.auth.get("role")) < 0) throw new ForbiddenError("Not allowed.");
}
function fkJobBody(e, defaults) { const d = new DynamicModel(defaults); e.bindBody(d); return d; }
function fkJobNotificationDispatch(app, booking, action, summary) {
 try {
  const recipients=[];
  if(booking.get("customer"))recipients.push(booking.get("customer"));
  if(booking.get("mechanic"))recipients.push(booking.get("mechanic"));
  const message=("FixKaro update: "+String(summary||action)).slice(0,2500);
  recipients.forEach(userId=>{
   let user=null;try{user=app.findRecordById("users",userId)}catch(_){return;}
   let phone=String(user.get("phone")||""),email=String(user.get("email")||"");
   const role=user.get("role"),collection=role==="customer"?"customer_profiles":role==="mechanic"?"mechanic_profiles":"";
   if(collection){const p=app.findRecordsByFilter(collection,"user = {:u}","",1,0,{u:userId});if(p.length){phone=String(p[0].get("phone")||phone);email=String(p[0].get("email")||email);}}
   ["sms","whatsapp","email"].forEach(channel=>{
    const target=channel==="email"?email:phone;if(!target)return;
    const row=new Record(app.findCollectionByNameOrId("notification_outbox"));
    row.set("recipient",userId);row.set("recipientPhone",channel==="email"?"":phone);row.set("recipientEmail",channel==="email"?email:"");
    row.set("channel",channel);row.set("template","booking_"+action);row.set("subject","FixKaro booking update");
    row.set("message",message);row.set("referenceType","booking");row.set("referenceId",booking.id);row.set("status","queued");app.save(row);
    const prefix="FIXKARO_NOTIFY_"+channel.toUpperCase(),url=$os.getenv(prefix+"_WEBHOOK_URL"),token=$os.getenv(prefix+"_WEBHOOK_TOKEN");
    if(url&&token){try{const response=$http.send({url,method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({to:target,channel:channel,template:"booking_"+action,subject:"FixKaro booking update",message:message,bookingId:booking.id,brand:"FixKaro"}),timeout:15});if(response.statusCode>=200&&response.statusCode<300){row.set("status","sent");row.set("sentAt",new Date().toISOString());}else{row.set("status","failed");row.set("failureReason","Provider returned HTTP "+response.statusCode);}app.save(row);}catch(err){row.set("status","failed");row.set("failureReason",String(err).slice(0,900));app.save(row);}}
   });
  });
 } catch(err) { /* Notifications must never break the booking transaction. */ }
}
function fkJobAudit(app, actor, action, bookingId, summary) {
  const r = new Record(app.findCollectionByNameOrId("job_events"));
  r.set("booking",bookingId); r.set("actor",actor); const eventType = ["assigned","accepted","rejected","on_the_way","arrived","work_started","extra_work_requested","extra_work_approved","completion_requested","completed","cancelled","disputed","note"].indexOf(action)>=0 ? action : "note";
  r.set("eventType",eventType);
  r.set("occurredAt",new Date().toISOString()); r.set("note",String(summary||"").slice(0,1800)); app.save(r);
  const a = new Record(app.findCollectionByNameOrId("audit_logs"));
  a.set("actor",actor); a.set("action",action); a.set("entity","bookings"); a.set("entityId",bookingId); a.set("summary",String(summary||"").slice(0,1800)); app.save(a);
  try { const booking=app.findRecordById("bookings",bookingId); fkJobNotificationDispatch(app,booking,action,summary); } catch (_) {}
}
function fkJobSendOtp(phone, code, purpose) {
  const url=$os.getenv("FIXKARO_SMS_WEBHOOK_URL"), token=$os.getenv("FIXKARO_SMS_WEBHOOK_TOKEN"), pepper=$os.getenv("FIXKARO_OTP_PEPPER");
  if(!url||!token||!pepper) throw new InternalServerError("SMS service is not configured.");
  const res=$http.send({url:url,method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({phone:phone,otp:code,purpose:"booking_"+purpose,brand:"FixKaro"}),timeout:15});
  if(res.statusCode<200||res.statusCode>=300) throw new InternalServerError("OTP delivery failed.");
}
function fkJobOtpHash(booking,purpose,code){return $security.sha256(booking+":"+purpose+":"+code+":"+$os.getenv("FIXKARO_OTP_PEPPER"));}
function fkJobCode(){const s=$security.sha256($security.randomString(32));return String(parseInt(s.slice(0,8),16)%1000000).padStart(6,"0");}
function fkJobOtpIssue(app,booking,purpose,phone){
  const code=fkJobCode(); fkJobSendOtp(phone,code,purpose);
  app.runInTransaction(tx=>{
    const old=tx.findRecordsByFilter("booking_otp_challenges","booking = {:b} && purpose = {:p} && consumed = false","-created",1,0,{b:booking.id,p:purpose});
    if(old.length){old[0].set("consumed",true);tx.save(old[0]);}
    const r=new Record(tx.findCollectionByNameOrId("booking_otp_challenges"));
    r.set("booking",booking.id);r.set("purpose",purpose);r.set("codeHash",fkJobOtpHash(booking.id,purpose,code));
    r.set("expiresAt",new Date(Date.now()+5*60*1000).toISOString());r.set("attempts",0);r.set("consumed",false);tx.save(r);
  });
}
function fkJobVerifyOtp(app,bookingId,purpose,code){
  const rows=app.findRecordsByFilter("booking_otp_challenges","booking = {:b} && purpose = {:p} && consumed = false","-created",1,0,{b:bookingId,p:purpose});
  if(!rows.length)throw new BadRequestError("OTP expired or unavailable.");
  const r=rows[0];
  if(Date.parse(r.get("expiresAt"))<=Date.now()||r.get("attempts")>=5)throw new BadRequestError("OTP expired. Request a new code.");
  if(r.get("codeHash")!==fkJobOtpHash(bookingId,purpose,code)){
    r.set("attempts",r.get("attempts")+1);app.save(r);throw new BadRequestError("Incorrect OTP.");
  }
  r.set("consumed",true);app.save(r);
}
function fkJobCustomerBooking(e,id){
  const b=e.app.findRecordById("bookings",id);
  if(b.get("customer")!==e.auth.id)throw new ForbiddenError("Booking not found.");
  return b;
}
function fkJobMechanicBooking(e,id){
  const b=e.app.findRecordById("bookings",id);
  if(b.get("mechanic")!==e.auth.id)throw new ForbiddenError("This job is not assigned to you.");
  return b;
}

// Public customer catalogue: only Owner-published active categories and services are returned.
routerAdd("GET","/api/fixkaro/services/active",(e)=>{
 const categories=e.app.findRecordsByFilter("service_categories","isActive = true","sortOrder,name",500,0);
 const categoryById={};
 categories.forEach(c=>{categoryById[c.id]={id:c.id,categoryId:c.get("categoryId"),name:c.get("name"),description:c.get("description")||"",photo:c.get("photo")||""};});
 const services=e.app.findRecordsByFilter("services","isActive = true","sortOrder,name",1000,0);
 const published=[];
 services.forEach(s=>{
  const category=categoryById[s.get("category")];
  if(!category)return;
  published.push({id:s.id,serviceId:s.get("serviceId"),name:s.get("name"),description:s.get("description")||"",photo:s.get("photo")||"",categoryId:category.categoryId,categoryName:category.name,categoryPhoto:category.photo});
 });
 return e.json(200,published);
});

// Customer booking request: server derives customer, service and address ownership; no client-selected price.
routerAdd("POST","/api/fixkaro/bookings/create",(e)=>{
  fkJobRole(e,["customer"]);
  const d=fkJobBody(e,{serviceId:"",addressId:"",scheduledAt:"",customerIssue:""});
  if(!d.serviceId||!d.addressId||!Number.isFinite(Date.parse(d.scheduledAt))||Date.parse(d.scheduledAt)<Date.now())throw new BadRequestError("Choose a service, saved address and future appointment time.");
  const serviceRows=e.app.findRecordsByFilter("services",'serviceId = {:sid} && isActive = true',"",1,0,{sid:d.serviceId});
  if(!serviceRows.length)throw new BadRequestError("Selected service is unavailable.");
  const addr=e.app.findRecordById("customer_addresses",d.addressId);
  if(addr.get("customer")!==e.auth.id)throw new ForbiddenError("Select one of your saved addresses.");
  if(!String(addr.get("phone")||"").trim())throw new BadRequestError("Add a contact phone number to the selected saved address.");
  const category=e.app.findRecordById("service_categories",serviceRows[0].get("category"));
  if(category.get("isActive")!==true)throw new BadRequestError("Selected service category is unavailable.");
  const priceRows=e.app.findRecordsByFilter("price_records",'categoryId = {:cat} && serviceId = {:sid} && status = "approved" && mechanic = ""',"-effectiveAt",20,0,{cat:category.get("name"),sid:d.serviceId});
  const now=Date.now();let applicable=null;
  for(const p of priceRows)if(Date.parse(p.get("effectiveAt")||"")<=now){applicable=p;break;}
  if(!applicable)throw new BadRequestError("An Owner-approved active price is not available for this service.");
  const b=new Record(e.app.findCollectionByNameOrId("bookings"));
  b.set("customer",e.auth.id);b.set("service",serviceRows[0].id);b.set("address",addr.id);
  b.set("categoryId",category.get("name"));b.set("serviceId",d.serviceId);b.set("scheduledAt",new Date(d.scheduledAt).toISOString());
  b.set("status","requested");b.set("quotedAmountPaise",applicable.get("amountPaise"));b.set("agreedAmountPaise",applicable.get("amountPaise"));
  b.set("customerIssue",String(d.customerIssue||"").slice(0,3000));b.set("paymentStatus","unpaid");b.set("bookingCode","FK-"+Date.now().toString(36).toUpperCase());
  e.app.save(b);fkJobAudit(e.app,e.auth.id,"booking.requested",b.id,"Customer requested "+d.serviceId);
  return e.json(200,{id:b.id,bookingCode:b.get("bookingCode"),status:"requested",amountPaise:b.get("agreedAmountPaise")});
},$apis.requireAuth());

// Customer booking history includes only safe, minimal booking and assigned-partner details.
routerAdd("GET","/api/fixkaro/bookings/mine",(e)=>{
 fkJobRole(e,["customer"]);
 const rows=e.app.findRecordsByFilter("bookings","customer = {:u}","-created",100,0,{u:e.auth.id});
 return e.json(200,rows.map(b=>{
  let serviceName=b.get("serviceId"),addressText="",city="",state="",pincode="",partner=null,invoice=null;
  try{const s=e.app.findRecordById("services",b.get("service"));serviceName=s.get("name")||serviceName;}catch(_){}
  try{const a=e.app.findRecordById("customer_addresses",b.get("address"));addressText=[a.get("line1"),a.get("line2"),a.get("landmark")].filter(Boolean).join(", ");city=a.get("city")||"";state=a.get("state")||"";pincode=a.get("pincode")||"";}catch(_){}
  if(b.get("mechanic")){try{const ps=e.app.findRecordsByFilter("mechanic_profiles","user = {:u}","",1,0,{u:b.get("mechanic")});if(ps.length)partner={name:ps[0].get("fullName"),phone:ps[0].get("phone")};}catch(_){}}
  try{const inv=e.app.findRecordsByFilter("booking_invoices","booking = {:b}","",1,0,{b:b.id});if(inv.length)invoice={invoiceNumber:inv[0].get("invoiceNumber"),issuedAt:inv[0].get("issuedAt")};}catch(_){}
  return {id:b.id,bookingCode:b.get("bookingCode"),serviceId:b.get("serviceId"),serviceName:serviceName,scheduledAt:b.get("scheduledAt"),status:b.get("status"),amountPaise:b.get("agreedAmountPaise"),mechanicId:b.get("mechanic")||null,servicePartner:partner,address:addressText,city:city,state:state,pincode:pincode,paymentStatus:b.get("paymentStatus")||"unpaid",paymentMethod:b.get("paymentMethod")||"",invoice:invoice};
 }));
},$apis.requireAuth());

// Customer may cancel only before the assigned Service Partner starts travel.
routerAdd("POST","/api/fixkaro/bookings/{id}/cancel",(e)=>{
 fkJobRole(e,["customer"]);const b=fkJobCustomerBooking(e,e.request.pathValue("id"));
 if(["requested","assigned"].indexOf(b.get("status"))<0)throw new BadRequestError("This booking can no longer be cancelled online. Contact FixKaro support.");
 if(b.get("status")==="assigned")b.set("mechanic","");
 b.set("status","cancelled");b.set("cancelledAt",new Date().toISOString());e.app.save(b);
 fkJobAudit(e.app,e.auth.id,"cancelled",b.id,"Customer cancelled booking before Service Partner travel.");
 return e.json(200,{id:b.id,status:"cancelled"});
},$apis.requireAuth());

// Customer may reschedule only before Service Partner travel begins.
routerAdd("POST","/api/fixkaro/bookings/{id}/reschedule",(e)=>{
 fkJobRole(e,["customer"]);const d=fkJobBody(e,{scheduledAt:""});const b=fkJobCustomerBooking(e,e.request.pathValue("id"));
 if(["requested","assigned"].indexOf(b.get("status"))<0)throw new BadRequestError("This booking can no longer be rescheduled online.");
 const when=Date.parse(d.scheduledAt||"");if(!Number.isFinite(when)||when<=Date.now())throw new BadRequestError("Choose a future appointment date and time.");
 b.set("scheduledAt",new Date(when).toISOString());e.app.save(b);
 fkJobAudit(e.app,e.auth.id,"note",b.id,"Customer rescheduled booking to "+new Date(when).toISOString());
 return e.json(200,{id:b.id,scheduledAt:b.get("scheduledAt"),status:b.get("status")});
},$apis.requireAuth());

// Customer can view only their own complaint records and their current review status.
routerAdd("GET","/api/fixkaro/complaints/mine",(e)=>{
 fkJobRole(e,["customer"]);
 const rows=e.app.findRecordsByFilter("booking_complaints","raisedBy = {:u}","-created",100,0,{u:e.auth.id});
 return e.json(200,rows.map(r=>({id:r.id,bookingId:r.get("booking"),category:r.get("category"),description:r.get("description"),status:r.get("status"),created:r.get("created")})));
},$apis.requireAuth());

// Owner dispatches only to approved, available mechanics.
routerAdd("POST","/api/fixkaro/bookings/{id}/assign",(e)=>{
 fkJobRole(e,["owner"]);const d=fkJobBody(e,{mechanicId:""});
 const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
 if(b.get("status")!=="requested"&&b.get("status")!=="assigned")throw new BadRequestError("Booking is not assignable.");
 const ps=e.app.findRecordsByFilter("mechanic_profiles","user = {:u} && approvalStatus = 'approved' && isAvailable = true","",1,0,{u:d.mechanicId});
 if(!ps.length)throw new BadRequestError("Mechanic is not approved or available.");
 b.set("mechanic",d.mechanicId);b.set("status","assigned");b.set("assignedAt",new Date().toISOString());e.app.save(b);
 fkJobAudit(e.app,e.auth.id,"assigned",b.id,"Assigned to mechanic "+d.mechanicId);
 return e.json(200,{id:b.id,status:"assigned",mechanicId:d.mechanicId});
},$apis.requireAuth());



// Owner dispatch queue and eligible mechanic directory.
routerAdd("GET","/api/fixkaro/owner/dispatch-queue",(e)=>{
 fkJobRole(e,["owner"]);
 const rows=e.app.findRecordsByFilter("bookings",'status = "requested" || status = "assigned"',"-created",200,0);
 return e.json(200,rows.map(b=>{
  let serviceName=b.get("serviceId"),categoryName=b.get("categoryId"),city="",district="",state="",pincode="";
  try{const service=e.app.findRecordById("services",b.get("service"));serviceName=service.get("name")||serviceName;const category=e.app.findRecordById("service_categories",service.get("category"));categoryName=category.get("name")||categoryName;}catch(_){}
  try{const address=e.app.findRecordById("customer_addresses",b.get("address"));city=address.get("city")||"";district=address.get("district")||"";state=address.get("state")||"";pincode=address.get("pincode")||"";}catch(_){}
  return {id:b.id,bookingCode:b.get("bookingCode"),serviceId:b.get("serviceId"),serviceName:serviceName,categoryName:categoryName,scheduledAt:b.get("scheduledAt"),status:b.get("status"),customerId:b.get("customer"),city:city,district:district,state:state,pincode:pincode,amountPaise:b.get("agreedAmountPaise"),assignedPartnerId:b.get("mechanic")||null};
 }));
},$apis.requireAuth());
routerAdd("GET","/api/fixkaro/owner/available-mechanics",(e)=>{
 fkJobRole(e,["owner"]);
 const rows=e.app.findRecordsByFilter("mechanic_profiles",'approvalStatus = "approved" && isAvailable = true',"fullName",500,0);
 return e.json(200,rows.map(p=>({id:p.get("user"),profileId:p.id,name:p.get("fullName"),serviceAreas:p.get("serviceAreas"),skills:p.get("skills"),city:p.get("city"),pincode:p.get("pincode"),experienceYears:p.get("experienceYears")})));
},$apis.requireAuth());

// Mechanic inbox: only jobs assigned to the authenticated mechanic.
routerAdd("GET","/api/fixkaro/mechanic/jobs",(e)=>{
 fkJobRole(e,["mechanic"]);
 const rows=e.app.findRecordsByFilter("bookings","mechanic = {:u}","-scheduledAt",100,0,{u:e.auth.id});
 return e.json(200,rows.map(b=>{
  const service=e.app.findRecordById("services",b.get("service"));
  const address=e.app.findRecordById("customer_addresses",b.get("address"));
  const customer=e.app.findRecordsByFilter("customer_profiles","user = {:u}","",1,0,{u:b.get("customer")});
  return {id:b.id,bookingCode:b.get("bookingCode"),service:service.get("name"),serviceId:b.get("serviceId"),customer:customer.length?customer[0].get("fullName"):"Customer",area:address.get("city"),address:address.get("line1"),slot:b.get("scheduledAt"),status:b.get("status"),amountPaise:b.get("agreedAmountPaise"),paymentStatus:b.get("paymentStatus")||"unpaid"};
 }));
},$apis.requireAuth());

// Mechanic accepts or rejects their assigned job. Rejection returns it to Owner dispatch queue.
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/decision",(e)=>{
 fkJobRole(e,["mechanic"]);const d=fkJobBody(e,{decision:""});
 const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="assigned")throw new BadRequestError("This job is no longer awaiting a decision.");
 if(d.decision==="accept"){b.set("status","accepted");b.set("acceptedAt",new Date().toISOString());}
 else if(d.decision==="reject"){b.set("mechanic","");b.set("status","requested");}
 else throw new BadRequestError("Decision must be accept or reject.");
 e.app.save(b);fkJobAudit(e.app,e.auth.id,d.decision==="accept"?"accepted":"rejected",b.id,"Mechanic "+d.decision+"ed job");
 return e.json(200,{id:b.id,status:b.get("status")});
},$apis.requireAuth());

// Mechanic starts travel; server sends first OTP to the booking customer.
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/arrival-otp",(e)=>{
 fkJobRole(e,["mechanic"]);const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="accepted"&&b.get("status")!=="on_the_way")throw new BadRequestError("Accept the job before requesting arrival OTP.");
 const profiles=e.app.findRecordsByFilter("customer_profiles","user = {:u}","",1,0,{u:b.get("customer")});
 let phone=profiles.length?String(profiles[0].get("phone")||""):"";
 if(!phone && b.get("address")){
  const address=e.app.findRecordById("customer_addresses",b.get("address"));
  if(address.get("customer")===b.get("customer"))phone=String(address.get("phone")||"");
 }
 if(!phone.trim())throw new BadRequestError("Customer phone is missing. Ask the customer to update the saved address contact number.");
 fkJobOtpIssue(e.app,b,"arrival",phone.trim());
 b.set("status","on_the_way");e.app.save(b);
 fkJobAudit(e.app,e.auth.id,"on_the_way",b.id,"Arrival OTP issued to customer");
 return e.json(200,{ok:true,status:"on_the_way",expiresInSeconds:300});
},$apis.requireAuth());

// Mechanic enters first OTP at customer's home; work can start only after server verification.
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/arrive",(e)=>{
 fkJobRole(e,["mechanic"]);const d=fkJobBody(e,{otp:""});const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="on_the_way")throw new BadRequestError("Arrival can only be verified after travel starts.");
 fkJobVerifyOtp(e.app,b.id,"arrival",String(d.otp||""));
 b.set("status","arrived");e.app.save(b);fkJobAudit(e.app,e.auth.id,"arrived",b.id,"Customer arrival OTP verified");
 return e.json(200,{id:b.id,status:"arrived"});
},$apis.requireAuth());

// Work start and completion request.
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/work-start",(e)=>{
 fkJobRole(e,["mechanic"]);const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="arrived")throw new BadRequestError("First arrival OTP must be verified.");
 b.set("status","work_started");e.app.save(b);fkJobAudit(e.app,e.auth.id,"work_started",b.id,"Work started");
 return e.json(200,{id:b.id,status:"work_started"});
},$apis.requireAuth());
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/completion-request",(e)=>{
 fkJobRole(e,["mechanic"]);const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="work_started")throw new BadRequestError("Work must be started first.");
 b.set("status","completion_pending");e.app.save(b);fkJobAudit(e.app,e.auth.id,"completion_requested",b.id,"Mechanic requested completion and payment confirmation");
 return e.json(200,{id:b.id,status:"completion_pending"});
},$apis.requireAuth());

// Customer confirms payment method/status; gateway-backed methods must instead be verified by signed provider webhook.
routerAdd("POST","/api/fixkaro/bookings/{id}/payment-confirm",(e)=>{
 fkJobRole(e,["customer"]);const d=fkJobBody(e,{method:"cash",amountPaise:0});
 const b=fkJobCustomerBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="completion_pending")throw new BadRequestError("Mechanic has not requested completion.");
 const due=b.get("agreedAmountPaise");if(d.amountPaise!==due)throw new BadRequestError("Payment amount does not match the agreed booking price.");
 if(d.method!=="cash")throw new BadRequestError("Online payment requires verified payment-provider integration.");
 b.set("paymentStatus","customer_confirmed_cash");b.set("paymentMethod","cash");b.set("paidAmountPaise",due);b.set("paidAt",new Date().toISOString());e.app.save(b);
 fkJobAudit(e.app,e.auth.id,"payment_customer_confirmed",b.id,"Customer confirmed cash payment; mechanic may swipe to complete");
 return e.json(200,{ok:true,completionOtpSent:false,paymentStatus:"customer_confirmed_cash"});
},$apis.requireAuth());

// Mechanic completes with the dashboard swipe after customer payment confirmation; no second OTP.
routerAdd("POST","/api/fixkaro/mechanic/jobs/{id}/complete",(e)=>{
 fkJobRole(e,["mechanic"]);const b=fkJobMechanicBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="completion_pending"||b.get("paymentStatus")!=="customer_confirmed_cash"&&b.get("paymentStatus")!=="paid")throw new BadRequestError("Customer must confirm payment before the mechanic can swipe to complete.");
 b.set("status","completed");b.set("completedAt",new Date().toISOString());e.app.save(b);
 const existing=e.app.findRecordsByFilter("booking_invoices","booking = {:b}","",1,0,{b:b.id});
 let invoiceId="";
 if(!existing.length){
  const service=e.app.findRecordById("services",b.get("service"));const inv=new Record(e.app.findCollectionByNameOrId("booking_invoices"));
  inv.set("booking",b.id);inv.set("invoiceNumber","FKI-"+Date.now().toString(36).toUpperCase());inv.set("customer",b.get("customer"));inv.set("mechanic",e.auth.id);
  inv.set("serviceName",service.get("name"));inv.set("amountPaise",b.get("paidAmountPaise"));inv.set("paymentMethod",b.get("paymentMethod"));inv.set("issuedAt",new Date().toISOString());e.app.save(inv);invoiceId=inv.id;
 }
 fkJobAudit(e.app,e.auth.id,"completed",b.id,"Mechanic swipe completion confirmed; invoice "+invoiceId+" issued");
 return e.json(200,{id:b.id,status:"completed",invoiceId:invoiceId});
},$apis.requireAuth());

// Customer rates a completed booking once.
routerAdd("POST","/api/fixkaro/bookings/{id}/rating",(e)=>{
 fkJobRole(e,["customer"]);const d=fkJobBody(e,{score:0,comment:""});const b=fkJobCustomerBooking(e,e.request.pathValue("id"));
 if(b.get("status")!=="completed"||!Number.isInteger(d.score)||d.score<1||d.score>5)throw new BadRequestError("Rate a completed booking from 1 to 5 stars.");
 const prior=e.app.findRecordsByFilter("booking_ratings","booking = {:b}","",1,0,{b:b.id});if(prior.length)throw new BadRequestError("This booking has already been rated.");
 const r=new Record(e.app.findCollectionByNameOrId("booking_ratings"));r.set("booking",b.id);r.set("customer",e.auth.id);r.set("mechanic",b.get("mechanic"));r.set("score",d.score);r.set("comment",String(d.comment||"").slice(0,2000));e.app.save(r);
 fkJobAudit(e.app,e.auth.id,"rated",b.id,"Customer submitted "+d.score+" star rating");return e.json(200,{id:r.id});
},$apis.requireAuth());

// Customer or assigned mechanic can raise a complaint; Owner-only workflow can investigate via trusted admin tooling.
routerAdd("POST","/api/fixkaro/bookings/{id}/complaint",(e)=>{
 fkJobRole(e,["customer","mechanic"]);const d=fkJobBody(e,{category:"other",description:""});const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
 if(b.get("customer")!==e.auth.id&&b.get("mechanic")!==e.auth.id)throw new ForbiddenError("Only booking participants can raise a complaint.");
 const cats=["service_quality","payment","mechanic_behavior","customer_behavior","damage","other"];
 if(cats.indexOf(d.category)<0||!String(d.description||"").trim())throw new BadRequestError("Choose a complaint category and enter details.");
 const r=new Record(e.app.findCollectionByNameOrId("booking_complaints"));r.set("booking",b.id);r.set("raisedBy",e.auth.id);if(b.get("customer")===e.auth.id&&b.get("mechanic"))r.set("againstUser",b.get("mechanic"));r.set("category",d.category);r.set("description",String(d.description).trim().slice(0,3000));r.set("status","open");e.app.save(r);
 fkJobAudit(e.app,e.auth.id,"complaint_opened",b.id,"Complaint "+r.id+" opened");return e.json(200,{id:r.id,status:"open"});
},$apis.requireAuth());

// Customer and mechanic can read their own invoice/rating/complaints via scoped APIs only.
routerAdd("GET","/api/fixkaro/bookings/{id}/invoice",(e)=>{
 fkJobRole(e,["customer","mechanic"]);const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
 if(b.get("customer")!==e.auth.id&&b.get("mechanic")!==e.auth.id)throw new ForbiddenError("Invoice not available.");
 const rows=e.app.findRecordsByFilter("booking_invoices","booking = {:b}","",1,0,{b:b.id});if(!rows.length)throw new NotFoundError("Invoice not issued.");
 const r=rows[0];return e.json(200,{invoiceNumber:r.get("invoiceNumber"),serviceName:r.get("serviceName"),amountPaise:r.get("amountPaise"),paymentMethod:r.get("paymentMethod"),issuedAt:r.get("issuedAt")});
},$apis.requireAuth());


routerAdd("GET","/api/fixkaro/mechanic/profile",(e)=>{
 fkJobRole(e,["mechanic"]);const rows=e.app.findRecordsByFilter("mechanic_profiles","user = {:u}","",1,0,{u:e.auth.id});
 if(!rows.length)throw new BadRequestError("Mechanic profile not found.");const p=rows[0];
 return e.json(200,{fullName:p.get("fullName"),phone:p.get("phone"),serviceAreas:p.get("serviceAreas"),approvalStatus:p.get("approvalStatus"),kycStatus:p.get("kycStatus"),isAvailable:p.get("isAvailable")});
},$apis.requireAuth());
routerAdd("POST","/api/fixkaro/mechanic/availability",(e)=>{
 fkJobRole(e,["mechanic"]);const d=fkJobBody(e,{isAvailable:false});
 if(typeof d.isAvailable!=="boolean")throw new BadRequestError("Availability must be true or false.");
 const rows=e.app.findRecordsByFilter("mechanic_profiles","user = {:u} && approvalStatus = 'approved'","",1,0,{u:e.auth.id});
 if(!rows.length)throw new ForbiddenError("Only Owner-approved mechanics can change availability.");
 rows[0].set("isAvailable",d.isAvailable);e.app.save(rows[0]);
 return e.json(200,{isAvailable:d.isAvailable});
},$apis.requireAuth());
