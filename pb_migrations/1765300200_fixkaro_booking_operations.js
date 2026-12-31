/// FixKaro booking operations: trusted dispatch, two OTP checkpoints, invoices, reviews and complaints.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Expected auth collection "users".');
  const has = (c,n) => { try { c.fields.getByName(n); return true; } catch (_) { return false; } };
  const addFields = (name, fields) => {
    const c = app.findCollectionByNameOrId(name);
    let changed = false;
    for (const f of fields) if (!has(c,f.name)) { c.fields.add(f); changed = true; }
    if (changed) app.save(c);
  };
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const createPrivate = (name, fields, indexes=[]) => {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    app.save(new Collection({type:"base",name,fields,indexes,listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null}));
  };
  addFields("bookings", [
    new TextField({name:"bookingCode",max:32}),
    new SelectField({name:"paymentStatus",maxSelect:1,values:["unpaid","pending","paid","customer_confirmed_cash","failed","refunded"]}),
    new TextField({name:"paymentMethod",max:24}),
    new NumberField({name:"paidAmountPaise"}),
    new DateField({name:"paidAt"}),
    new DateField({name:"assignedAt"}),
    new DateField({name:"acceptedAt"})
  ]);
  createPrivate("booking_otp_challenges",[
    {name:"booking",type:"relation",collectionId:app.findCollectionByNameOrId("bookings").id,maxSelect:1,required:true},
    {name:"purpose",type:"select",values:["arrival","completion"],maxSelect:1,required:true},
    {name:"codeHash",type:"text",required:true,max:128},
    {name:"expiresAt",type:"date",required:true},
    {name:"attempts",type:"number",required:true},
    {name:"consumed",type:"bool",required:true}
  ],["CREATE INDEX idx_booking_otp_lookup ON booking_otp_challenges (booking,purpose,consumed)"]);
  createPrivate("booking_invoices",[
    {name:"booking",type:"relation",collectionId:app.findCollectionByNameOrId("bookings").id,maxSelect:1,required:true},
    {name:"invoiceNumber",type:"text",required:true,max:40},
    {name:"customer",type:"relation",collectionId:users.id,maxSelect:1,required:true},
    {name:"mechanic",type:"relation",collectionId:users.id,maxSelect:1,required:true},
    {name:"serviceName",type:"text",required:true,max:180},
    {name:"amountPaise",type:"number",required:true},
    {name:"paymentMethod",type:"text",required:true,max:24},
    {name:"issuedAt",type:"date",required:true}
  ],["CREATE UNIQUE INDEX idx_invoice_booking ON booking_invoices (booking)","CREATE UNIQUE INDEX idx_invoice_number ON booking_invoices (invoiceNumber)"]);
  createPrivate("booking_ratings",[
    {name:"booking",type:"relation",collectionId:app.findCollectionByNameOrId("bookings").id,maxSelect:1,required:true},
    {name:"customer",type:"relation",collectionId:users.id,maxSelect:1,required:true},
    {name:"mechanic",type:"relation",collectionId:users.id,maxSelect:1,required:true},
    {name:"score",type:"number",required:true},
    {name:"comment",type:"text",max:2000}
  ],["CREATE UNIQUE INDEX idx_rating_booking ON booking_ratings (booking)"]);
  createPrivate("booking_complaints",[
    {name:"booking",type:"relation",collectionId:app.findCollectionByNameOrId("bookings").id,maxSelect:1,required:true},
    {name:"raisedBy",type:"relation",collectionId:users.id,maxSelect:1,required:true},
    {name:"againstUser",type:"relation",collectionId:users.id,maxSelect:1,required:false},
    {name:"category",type:"select",values:["service_quality","payment","mechanic_behavior","customer_behavior","damage","other"],maxSelect:1,required:true},
    {name:"description",type:"text",required:true,max:3000},
    {name:"status",type:"select",values:["open","investigating","resolved","rejected"],maxSelect:1,required:true},
    {name:"resolution",type:"text",max:2000}
  ],["CREATE INDEX idx_complaint_booking ON booking_complaints (booking,status)"]);
}, (app) => {
  // Non-destructive rollback: operational records may already exist.
});
