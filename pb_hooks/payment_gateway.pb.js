// Server-side Cashfree/Razorpay payment order creation and authoritative status verification.
// Credentials are server environment variables only. Browser redirects never mark a booking paid.
function fkPayRole(e, roles) { if(!e.auth||roles.indexOf(e.auth.get("role"))<0) throw new ForbiddenError("Not allowed."); }
function fkPayBody(e, defaults) { const d=new DynamicModel(defaults); e.bindBody(d); return d; }
function fkPayRequest(url,method,headers,body) {
  const options={url:url,method:method,headers:headers,timeout:25};
  if(body!==null) options.body=JSON.stringify(body);
  return $http.send(options);
}
function fkPayPhone(app,userId,booking) {
  const rows=app.findRecordsByFilter("customer_profiles","user = {:u}","",1,0,{u:userId});
  let phone=rows.length?String(rows[0].get("phone")||""):"";
  if(!phone && booking.get("address")) {
    const address=app.findRecordById("customer_addresses",booking.get("address"));
    if(address.get("customer")===userId) phone=String(address.get("phone")||"");
  }
  if(!phone.trim()) throw new BadRequestError("Add a contact phone number to your saved address before paying.");
  return phone.trim();
}
function fkPayAmount(booking) {
  const amount=booking.get("agreedAmountPaise");
  if(!Number.isSafeInteger(amount)||amount<=0) throw new BadRequestError("Booking has no valid agreed amount.");
  return amount;
}
function fkPayId(prefix){return prefix+"_"+Date.now().toString(36)+"_"+$security.randomString(10).replace(/[^a-zA-Z0-9]/g,"").slice(0,10);}
function fkPayAuthBasic(id,secret){return "Basic "+$security.base64Encode(id+":"+secret);}

routerAdd("POST","/api/fixkaro/bookings/{id}/payment-order",(e)=>{
  fkPayRole(e,["customer"]);const d=fkPayBody(e,{provider:""});
  const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
  if(b.get("customer")!==e.auth.id)throw new ForbiddenError("Booking not found.");
  if(b.get("status")!=="completion_pending")throw new BadRequestError("Online payment is available after the mechanic requests completion.");
  if(b.get("paymentStatus")==="paid")throw new BadRequestError("This booking is already paid.");
  if(["cashfree","razorpay"].indexOf(d.provider)<0)throw new BadRequestError("Choose Cashfree or Razorpay.");
  const amount=fkPayAmount(b),phone=fkPayPhone(e.app,e.auth.id,b),orderId=fkPayId("fk");
  const existing=e.app.findRecordsByFilter("payment_orders","booking = {:b} && status = 'created'","-created",1,0,{b:b.id});
  if(existing.length){
    const open=existing[0];
    if(open.get("provider")!==d.provider)throw new BadRequestError("A payment order is already open with "+open.get("provider")+". Continue with that provider or ask support to close the old order.");
    return e.json(200,{provider:d.provider,providerOrderId:open.get("providerOrderId"),amountPaise:open.get("amountPaise"),paymentSessionId:open.get("paymentSessionId")||"",checkoutUrl:open.get("checkoutUrl")||"",keyId:d.provider==="razorpay"?$os.getenv("FIXKARO_RAZORPAY_KEY_ID"):"",mode:$os.getenv("FIXKARO_CASHFREE_ENV")||"sandbox"});
  }
  let providerOrderId="",checkoutUrl="",sessionId="";
  if(d.provider==="cashfree"){
    const appId=$os.getenv("FIXKARO_CASHFREE_APP_ID"),secret=$os.getenv("FIXKARO_CASHFREE_SECRET"),env=$os.getenv("FIXKARO_CASHFREE_ENV")||"sandbox";
    if(!appId||!secret)throw new InternalServerError("Cashfree server credentials are not configured.");
    const publicUrl=$os.getenv("FIXKARO_PUBLIC_URL");
    if(!publicUrl)throw new InternalServerError("FIXKARO_PUBLIC_URL must be configured before creating payment orders.");
    const base=env==="production"?"https://api.cashfree.com/pg":"https://sandbox.cashfree.com/pg";
    const result=fkPayRequest(base+"/orders","POST",{"Content-Type":"application/json","Accept":"application/json","x-api-version":"2025-01-01","x-client-id":appId,"x-client-secret":secret},{
      order_id:orderId,order_amount:amount/100,order_currency:"INR",
      customer_details:{customer_id:e.auth.id,customer_phone:phone},
      order_meta:{return_url:(publicUrl.replace(/\/$/,""))+"/payment-return?order_id={order_id}"}
    });
    if(result.statusCode<200||result.statusCode>=300)throw new BadGatewayError("Cashfree could not create the payment order.");
    const response=JSON.parse(result.raw||"{}");providerOrderId=response.order_id||orderId;sessionId=response.payment_session_id||"";
    if(!sessionId)throw new BadGatewayError("Cashfree did not return a payment session.");
  } else {
    const key=$os.getenv("FIXKARO_RAZORPAY_KEY_ID"),secret=$os.getenv("FIXKARO_RAZORPAY_KEY_SECRET");
    if(!key||!secret)throw new InternalServerError("Razorpay server credentials are not configured.");
    const result=fkPayRequest("https://api.razorpay.com/v1/orders","POST",{"Content-Type":"application/json","Authorization":fkPayAuthBasic(key,secret)},{
      amount:amount,currency:"INR",receipt:orderId,notes:{fixkaro_booking_id:b.id,customer_id:e.auth.id}
    });
    if(result.statusCode<200||result.statusCode>=300)throw new BadGatewayError("Razorpay could not create the payment order.");
    const response=JSON.parse(result.raw||"{}");providerOrderId=response.id||"";
    if(!providerOrderId)throw new BadGatewayError("Razorpay did not return an order ID.");
  }
  const row=new Record(e.app.findCollectionByNameOrId("payment_orders"));
  row.set("booking",b.id);row.set("customer",e.auth.id);row.set("provider",d.provider);
  row.set("providerOrderId",providerOrderId);row.set("amountPaise",amount);row.set("currency","INR");
  row.set("status","created");row.set("checkoutUrl",checkoutUrl);row.set("paymentSessionId",sessionId);
  row.set("idempotencyKey",d.provider+":"+providerOrderId);e.app.save(row);
  return e.json(200,{provider:d.provider,providerOrderId:providerOrderId,amountPaise:amount,paymentSessionId:sessionId,checkoutUrl:checkoutUrl,keyId:d.provider==="razorpay"?$os.getenv("FIXKARO_RAZORPAY_KEY_ID"):"",mode:$os.getenv("FIXKARO_CASHFREE_ENV")||"sandbox"});
},$apis.requireAuth());

// Customer asks the server to fetch the provider's order status. Never trust query-string or browser success.
routerAdd("POST","/api/fixkaro/bookings/{id}/payment-verify",(e)=>{
  fkPayRole(e,["customer"]);const d=fkPayBody(e,{providerOrderId:""});
  const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
  if(b.get("customer")!==e.auth.id)throw new ForbiddenError("Booking not found.");
  const orders=e.app.findRecordsByFilter("payment_orders","booking = {:b} && providerOrderId = {:o} && customer = {:u}","",1,0,{b:b.id,o:d.providerOrderId,u:e.auth.id});
  if(!orders.length)throw new NotFoundError("Payment order not found.");
  const row=orders[0];
  if(row.get("status")==="paid")return e.json(200,{verified:true,status:"paid",amountPaise:row.get("amountPaise"),provider:row.get("provider")});
  const provider=row.get("provider"),expected=row.get("amountPaise");let paid=false,paymentId="";
  if(provider==="cashfree"){
    const appId=$os.getenv("FIXKARO_CASHFREE_APP_ID"),secret=$os.getenv("FIXKARO_CASHFREE_SECRET"),env=$os.getenv("FIXKARO_CASHFREE_ENV")||"sandbox";
    if(!appId||!secret)throw new InternalServerError("Cashfree server credentials are not configured.");
    const base=env==="production"?"https://api.cashfree.com/pg":"https://sandbox.cashfree.com/pg";
    const result=fkPayRequest(base+"/orders/"+encodeURIComponent(row.get("providerOrderId"))+"/payments","GET",{"Accept":"application/json","x-api-version":"2025-01-01","x-client-id":appId,"x-client-secret":secret},null);
    if(result.statusCode<200||result.statusCode>=300)throw new BadGatewayError("Could not verify payment with Cashfree.");
    const payments=JSON.parse(result.raw||"[]");
    for(let i=0;i<payments.length;i++)if(payments[i].payment_status==="SUCCESS"&&Math.round(Number(payments[i].payment_amount)*100)===expected){paid=true;paymentId=payments[i].cf_payment_id||"";break;}
  } else if(provider==="razorpay"){
    const key=$os.getenv("FIXKARO_RAZORPAY_KEY_ID"),secret=$os.getenv("FIXKARO_RAZORPAY_KEY_SECRET");
    if(!key||!secret)throw new InternalServerError("Razorpay server credentials are not configured.");
    const result=fkPayRequest("https://api.razorpay.com/v1/orders/"+encodeURIComponent(row.get("providerOrderId")),"GET",{"Accept":"application/json","Authorization":fkPayAuthBasic(key,secret)},null);
    if(result.statusCode<200||result.statusCode>=300)throw new BadGatewayError("Could not verify payment with Razorpay.");
    const order=JSON.parse(result.raw||"{}");paid=order.status==="paid"&&order.amount_paid===expected;paymentId=order.id||"";
  }
  if(!paid)return e.json(200,{verified:false,status:"pending_or_unpaid"});
  e.app.runInTransaction(tx=>{
    const p=tx.findRecordById("payment_orders",row.id);const booking=tx.findRecordById("bookings",b.id);
    if(p.get("status")==="paid")return;
    if(booking.get("paymentStatus")==="paid")throw new BadRequestError("Booking is already paid by another payment.");
    p.set("status","paid");p.set("providerPaymentId",paymentId);p.set("paidAt",new Date().toISOString());p.set("verifiedAt",new Date().toISOString());tx.save(p);
    booking.set("paymentStatus","paid");booking.set("paymentMethod",provider);booking.set("paidAmountPaise",expected);booking.set("paidAt",new Date().toISOString());tx.save(booking);
  });
  // Payment is verified server-to-server; mechanic completes with the dashboard swipe, no second OTP.
  return e.json(200,{verified:true,status:"paid",completionOtpSent:false,amountPaise:expected,provider:provider});
},$apis.requireAuth());
