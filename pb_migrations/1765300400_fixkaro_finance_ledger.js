/// FixKaro finance ledger schema. All amounts are integer paise; no client-side financial writes.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Finance migration requires the users auth collection.');
  const uid = users.id;
  const rel = (name, required=false) => ({name,type:"relation",collectionId:uid,maxSelect:1,required});
  const text = (name,required=false,max=0) => ({name,type:"text",required,max});
  const number = (name,required=false) => ({name,type:"number",required});
  const select = (name,values,required=false) => ({name,type:"select",values,maxSelect:1,required});
  const date = (name,required=false) => ({name,type:"date",required});
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const mechanicOrOwner = owner + ' || (@request.auth.role = "mechanic" && mechanic = @request.auth.id)';
  function add(name,fields,rules,indexes=[]) {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    app.save(new Collection({type:"base",name,fields,indexes,
      listRule:rules.list??null,viewRule:rules.view??null,
      createRule:rules.create??null,updateRule:rules.update??null,deleteRule:rules.delete??null}));
  }
  add("finance_ledger",[
    rel("user",true),select("walletType",["company","mechanic"],true),
    select("entryType",["credit","debit"],true),number("amountPaise",true),
    text("currency",true,3),text("reference",true,160),text("sourceType",true,40),
    text("sourceId",true,80),text("description",false,1000),date("effectiveAt",true)
  ],{list:owner+' || user = @request.auth.id',view:owner+' || user = @request.auth.id',create:null,update:null,delete:null},
  ["CREATE UNIQUE INDEX idx_finance_ledger_reference ON finance_ledger (reference)","CREATE INDEX idx_finance_ledger_user_type ON finance_ledger (user,walletType)"]);
  add("cash_reconciliations",[
    rel("booking",true),rel("mechanic",true),rel("recordedBy",true),
    number("grossAmountPaise",true),number("companyCommissionPaise",true),
    number("mechanicSharePaise",true),number("companyRemittedPaise"),
    select("status",["pending","partially_remitted","reconciled","disputed"],true),
    text("reference",true,160),text("note",false,1000),date("reconciledAt")
  ],{list:owner+' || mechanic = @request.auth.id',view:owner+' || mechanic = @request.auth.id',create:null,update:null,delete:null},
  ["CREATE UNIQUE INDEX idx_cash_reconciliation_reference ON cash_reconciliations (reference)","CREATE UNIQUE INDEX idx_cash_reconciliation_booking ON cash_reconciliations (booking)"]);
  add("payment_orders",[
    rel("booking",true),rel("customer",true),text("provider",true,20),
    text("providerOrderId",true,160),text("providerPaymentId",false,160),
    number("amountPaise",true),text("currency",true,3),
    select("status",["created","pending","paid","failed","refunded","partially_refunded"],true),
    text("checkoutUrl",false,2000),text("paymentSessionId",false,2000),
    text("idempotencyKey",true,160),date("paidAt"),date("verifiedAt")
  ],{list:owner+' || customer = @request.auth.id',view:owner+' || customer = @request.auth.id',create:null,update:null,delete:null},
  ["CREATE UNIQUE INDEX idx_payment_orders_provider_order ON payment_orders (provider,providerOrderId)","CREATE UNIQUE INDEX idx_payment_orders_idempotency ON payment_orders (idempotencyKey)","CREATE INDEX idx_payment_orders_booking ON payment_orders (booking)"]);
  add("payout_requests",[
    rel("mechanic",true),number("amountPaise",true),text("currency",true,3),
    select("provider",["cashfree","razorpay","manual"],true),
    select("status",["requested","approved","processing","paid","failed","rejected"],true),
    text("providerReference",false,160),text("failureReason",false,1000),
    rel("reviewedBy"),date("requestedAt",true),date("paidAt")
  ],{list:owner+' || mechanic = @request.auth.id',view:owner+' || mechanic = @request.auth.id',create:null,update:null,delete:null},
  ["CREATE INDEX idx_payout_requests_mechanic_status ON payout_requests (mechanic,status)"]);
  add("provider_webhook_events",[
    text("provider",true,20),text("eventId",true,200),text("eventType",true,120),
    text("orderId",false,160),text("payloadHash",true,128),
    select("processingStatus",["received","processed","ignored","failed"],true),
    text("failureReason",false,1000),date("processedAt")
  ],{list:owner,view:owner,create:null,update:null,delete:null},
  ["CREATE UNIQUE INDEX idx_provider_webhook_event ON provider_webhook_events (provider,eventId)"]);
  // Existing mechanic_deposit_ledger is owned by the core migration. Keep it immutable and separate.
}, (app) => {
  // No destructive rollback for financial records.
});
