// FixKaro trusted finance APIs. All amounts are integer paise; no browser-side ledger writes.
function fkFinanceRole(e, roles) {
  if (!e.auth || roles.indexOf(e.auth.get("role")) < 0) throw new ForbiddenError("Not allowed.");
}
function fkFinanceBody(e, defaults) { const d = new DynamicModel(defaults); e.bindBody(d); return d; }
function fkFinancePositive(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new BadRequestError(label + " must be a positive integer amount in paise.");
  return value;
}
function fkFinanceSplit(gross, app) {
  fkFinancePositive(gross, "Gross amount");
  const settings = app.findRecordsByFilter("app_settings", 'key = "global"', "", 1, 0);
  const config = settings.length ? (settings[0].get("config") || {}) : {};
  const configuredShare = config.companyShare === undefined ? 20 : Number(config.companyShare);
  if (!Number.isSafeInteger(configuredShare) || configuredShare < 0 || configuredShare > 100) {
    throw new BadRequestError("Owner commission setting is invalid.");
  }
  const company = Math.round(gross * configuredShare / 100);
  return { gross: gross, company: company, mechanic: gross - company, companyShare: configuredShare, mechanicShare: 100 - configuredShare };
}
function fkFinanceLedger(app, userId, walletType, entryType, amount, reference, sourceType, sourceId, description) {
  const existing = app.findRecordsByFilter("finance_ledger", "reference = {:r}", "", 1, 0, {r:reference});
  if (existing.length) return existing[0].id;
  const row = new Record(app.findCollectionByNameOrId("finance_ledger"));
  row.set("user",userId); row.set("walletType",walletType); row.set("entryType",entryType);
  row.set("amountPaise",amount); row.set("currency","INR"); row.set("reference",reference);
  row.set("sourceType",sourceType); row.set("sourceId",sourceId); row.set("description",String(description||"").slice(0,900));
  row.set("effectiveAt",new Date().toISOString()); app.save(row); return row.id;
}
function fkFinanceBalance(app,userId,walletType) {
  const rows=app.findRecordsByFilter("finance_ledger","user = {:u} && walletType = {:w}","",10000,0,{u:userId,w:walletType});
  return rows.reduce((sum,r)=>sum+(r.get("entryType")==="credit"?1:-1)*r.get("amountPaise"),0);
}
function fkFinanceDepositBalance(app,mechanicId) {
  const rows=app.findRecordsByFilter("mechanic_deposit_ledger","mechanic = {:m}","",10000,0,{m:mechanicId});
  return rows.reduce((sum,r)=>sum+(r.get("entryType")==="deposit"?1:-1)*r.get("amountPaise"),0);
}
function fkFinanceRequiredDeposit(app) {
  const rows=app.findRecordsByFilter("app_settings", 'key = "global"', "", 1, 0);
  if (!rows.length) return 200000;
  const config = rows[0].get("config") || {};
  const rupees = Number(config.securityDeposit);
  if (!Number.isSafeInteger(rupees) || rupees < 0 || rupees > 10000000) {
    throw new BadRequestError("Owner security deposit setting is invalid.");
  }
  return rupees * 100;
}

// Mechanic sees only their own earning wallet ledger and balance; deposit is deliberately excluded.
routerAdd("GET","/api/fixkaro/finance/wallet/mine",(e)=>{
  fkFinanceRole(e,["mechanic"]);
  const rows=e.app.findRecordsByFilter("finance_ledger","user = {:u} && walletType = 'mechanic'","-effectiveAt",500,0,{u:e.auth.id});
  return e.json(200,{walletType:"mechanic",currency:"INR",balancePaise:fkFinanceBalance(e.app,e.auth.id,"mechanic"),entries:rows.map(r=>({id:r.id,entryType:r.get("entryType"),amountPaise:r.get("amountPaise"),reference:r.get("reference"),sourceType:r.get("sourceType"),sourceId:r.get("sourceId"),description:r.get("description"),created:r.get("created")}))});
},$apis.requireAuth());

// Owner sees company ledger and aggregate wallet balances.
routerAdd("GET","/api/fixkaro/owner/finance/summary",(e)=>{
  fkFinanceRole(e,["owner"]);
  const ownerBalance=fkFinanceBalance(e.app,e.auth.id,"company");
  const rows=e.app.findRecordsByFilter("finance_ledger","walletType = 'mechanic'","-effectiveAt",10000,0);
  const mechanicBalances={};
  rows.forEach(r=>{const id=r.get("user");mechanicBalances[id]=(mechanicBalances[id]||0)+(r.get("entryType")==="credit"?1:-1)*r.get("amountPaise");});
  const settings=e.app.findRecordsByFilter("app_settings", 'key = "global"', "", 1, 0);
  const config=settings.length?(settings[0].get("config")||{}):{};
  const companySharePercent=config.companyShare===undefined?20:Number(config.companyShare);
  if(!Number.isSafeInteger(companySharePercent)||companySharePercent<0||companySharePercent>100)throw new BadRequestError("Owner commission setting is invalid.");
  return e.json(200,{companyBalancePaise:ownerBalance,companySharePercent:companySharePercent,servicePartnerSharePercent:100-companySharePercent,mechanicWallets:Object.keys(mechanicBalances).map(id=>({mechanicId:id,balancePaise:mechanicBalances[id]})),servicePartnerLedgerRowsRead:rows.length,servicePartnerLedgerMayBeTruncated:rows.length===10000});
},$apis.requireAuth());

// Owner finalizes a completed, payment-confirmed job using the configured commission split.
// Cash jobs are settled as receivable until the mechanic remits the company's commission.
routerAdd("POST","/api/fixkaro/owner/bookings/{id}/settle",(e)=>{
  fkFinanceRole(e,["owner"]);
  const b=e.app.findRecordById("bookings",e.request.pathValue("id"));
  if(b.get("status")!=="completed")throw new BadRequestError("Only completed bookings can be financially settled.");
  const ps=String(b.get("paymentStatus")||"");
  if(ps!=="customer_confirmed_cash"&&ps!=="paid")throw new BadRequestError("Payment must be verified before settlement.");
  const mechanic=b.get("mechanic");if(!mechanic)throw new BadRequestError("Booking has no assigned mechanic.");
  const split=fkFinanceSplit(b.get("paidAmountPaise")||b.get("agreedAmountPaise"),e.app);
  e.app.runInTransaction(tx=>{
    if(ps==="paid"){
      // Online payment: both shares become ledger balances after confirmed receipt.
      fkFinanceLedger(tx,e.auth.id,"company","credit",split.company,"booking:"+b.id+":company","booking",b.id,split.companyShare + "% FixKaro commission");
      fkFinanceLedger(tx,mechanic,"mechanic","credit",split.mechanic,"booking:"+b.id+":mechanic","booking",b.id,split.mechanicShare + "% Service Partner earning");
    }
    if(ps==="customer_confirmed_cash"){
      const existing=tx.findRecordsByFilter("cash_reconciliations","booking = {:b}","",1,0,{b:b.id});
      if(existing.length)throw new BadRequestError("This cash booking has already been settled.");
      const c=new Record(tx.findCollectionByNameOrId("cash_reconciliations"));
      c.set("booking",b.id);c.set("mechanic",mechanic);c.set("recordedBy",e.auth.id);
      c.set("grossAmountPaise",split.gross);c.set("companyCommissionPaise",split.company);
      c.set("mechanicSharePaise",split.mechanic);c.set("companyRemittedPaise",0);
      c.set("status","pending");c.set("reference","cash:"+b.id);c.set("note","Customer confirmed cash; Service Partner commission remittance pending.");tx.save(c);
    }
  });
  return e.json(200,{bookingId:b.id,grossAmountPaise:split.gross,companyCommissionPaise:split.company,mechanicSharePaise:split.mechanic,companySharePercent:split.companyShare,servicePartnerSharePercent:split.mechanicShare,settled:true,cashReconciliation:ps==="customer_confirmed_cash"?"pending":"not_required"});
},$apis.requireAuth());

// Owner records cash commission remittance against a previously settled cash booking.
routerAdd("POST","/api/fixkaro/owner/cash-reconciliation/{id}/record",(e)=>{
  fkFinanceRole(e,["owner"]);const d=fkFinanceBody(e,{amountPaise:0,note:""});
  const amount=fkFinancePositive(d.amountPaise,"Remittance");
  const c=e.app.findRecordById("cash_reconciliations",e.request.pathValue("id"));
  let result;
  e.app.runInTransaction(tx=>{
    // Re-read and validate inside the transaction so concurrent remittance requests
    // cannot both spend the same outstanding commission balance.
    const row=tx.findRecordById("cash_reconciliations",c.id);
    const commission=row.get("companyCommissionPaise"),remitted=row.get("companyRemittedPaise");
    if(row.get("status")!=="pending"&&row.get("status")!=="partially_remitted") {
      throw new BadRequestError("Only pending or partially remitted cash reconciliations can accept another remittance.");
    }
    if(!Number.isSafeInteger(commission)||commission<=0||!Number.isSafeInteger(remitted)||remitted<0||remitted>=commission) {
      throw new BadRequestError("Cash reconciliation totals are invalid or already fully remitted.");
    }
    const due=commission-remitted;
    if(amount>due)throw new BadRequestError("Remittance cannot exceed the outstanding company commission.");
    const next=remitted+amount;
    if(!Number.isSafeInteger(next)||next>commission)throw new BadRequestError("Remittance total is invalid.");
    row.set("companyRemittedPaise",next);
    row.set("status",next===row.get("companyCommissionPaise")?"reconciled":"partially_remitted");
    row.set("note",String(d.note||"").slice(0,900));if(next===row.get("companyCommissionPaise"))row.set("reconciledAt",new Date().toISOString());
    tx.save(row);
    // Recognize the commission in the company wallet only when cash is actually received.
    fkFinanceLedger(tx,e.auth.id,"company","credit",amount,
      "cash-remittance:"+row.id+":"+next,"cash_reconciliation",row.id,"Cash commission remittance received");
    result={id:row.id,companyRemittedPaise:next,outstandingPaise:due-amount,status:next===row.get("companyCommissionPaise")?"reconciled":"partially_remitted"};
  });
  return e.json(200,result);
},$apis.requireAuth());

// Owner-only view of the complete refundable deposit ledger. No browser-side collection writes.
routerAdd("GET","/api/fixkaro/owner/deposits",(e)=>{
  fkFinanceRole(e,["owner"]);
  const rows=e.app.findRecordsByFilter("mechanic_deposit_ledger","","-created",10000,0);
  const requiredPaise=fkFinanceRequiredDeposit(e.app);
  const balances={};
  rows.forEach(r=>{
    const id=r.get("mechanic");
    if(!balances[id])balances[id]={servicePartnerId:id,paidPaise:0,refundedPaise:0,balancePaise:0,entries:[]};
    const item=balances[id],amount=r.get("amountPaise"),type=r.get("entryType");
    if(type==="deposit")item.paidPaise+=amount;else item.refundedPaise+=amount;
    item.balancePaise=item.paidPaise-item.refundedPaise;
    item.entries.push({id:r.id,entryType:type,amountPaise:amount,reason:r.get("reason"),reference:r.get("reference"),created:r.get("created")});
  });
  return e.json(200,{requiredPaise,items:Object.keys(balances).map(id=>({
    ...balances[id],outstandingPaise:Math.max(0,requiredPaise-balances[id].balancePaise)
  }))});
},$apis.requireAuth());

// Owner records deposit only after independently verifying the collection/refund receipt.
// Deposit ledger is separate from both wallets and is immutable.
routerAdd("POST","/api/fixkaro/owner/mechanics/{id}/deposit-entry",(e)=>{
  fkFinanceRole(e,["owner"]);const d=fkFinanceBody(e,{entryType:"deposit",amountPaise:0,reason:"",reference:""});
  const mechanic=e.request.pathValue("id"),amount=fkFinancePositive(d.amountPaise,"Deposit amount");
  const reason=String(d.reason||"").trim(),reference=String(d.reference||"").trim();
  if(["deposit","refund"].indexOf(d.entryType)<0||!reason||reason.length>900||!reference||reference.length>150||/[\\r\\n\\u0000-\\u001f]/.test(reference))throw new BadRequestError("A valid entry type, reason (1-900 characters) and verified receipt reference (1-150 characters) are required.");
  let result;
  e.app.runInTransaction(tx=>{
    // Recalculate the refundable balance and check duplicate receipt references
    // inside the transaction to avoid stale-balance collection/refund decisions.
    const current=fkFinanceDepositBalance(tx,mechanic);
    const requiredPaise=fkFinanceRequiredDeposit(tx);
    if(!Number.isSafeInteger(current)||current<0)throw new BadRequestError("Current refundable deposit balance is invalid.");
    if(d.entryType==="deposit"&&(!Number.isSafeInteger(current+amount)||current+amount>requiredPaise))throw new BadRequestError("Total security deposit cannot exceed the Owner-configured required amount.");
    if(d.entryType==="refund"&&amount>current)throw new BadRequestError("Refund cannot exceed the refundable deposit balance.");
    const duplicate=tx.findRecordsByFilter("mechanic_deposit_ledger","reference = {:r}","",1,0,{r:reference});
    if(duplicate.length)throw new BadRequestError("This deposit reference has already been recorded.");
    const row=new Record(tx.findCollectionByNameOrId("mechanic_deposit_ledger"));
    row.set("mechanic",mechanic);row.set("entryType",d.entryType);row.set("amountPaise",amount);
    row.set("reason",reason);row.set("reference",reference);row.set("recordedBy",e.auth.id);tx.save(row);
    result={id:row.id,entryType:d.entryType,balancePaise:current+(d.entryType==="deposit"?amount:-amount),requiredPaise:requiredPaise};
  });
  return e.json(200,result);
},$apis.requireAuth());

// Mechanic requests payout only from positive earned wallet balance; refundable deposit is never considered.
routerAdd("POST","/api/fixkaro/mechanic/payouts/request",(e)=>{
  fkFinanceRole(e,["mechanic"]);const d=fkFinanceBody(e,{amountPaise:0});
  const amount=fkFinancePositive(d.amountPaise,"Payout amount");
  let result;
  e.app.runInTransaction(tx=>{
    // Recheck wallet balance and reserved requests atomically with request creation.
    const balance=fkFinanceBalance(tx,e.auth.id,"mechanic");
    const pending=tx.findRecordsByFilter("payout_requests",'mechanic = {:m} && (status = "requested" || status = "approved" || status = "processing")',"",1000,0,{m:e.auth.id});
    const reserved=pending.reduce((sum,r)=>sum+r.get("amountPaise"),0);
    if(amount>balance-reserved)throw new BadRequestError("Payout exceeds available mechanic wallet balance.");
    const row=new Record(tx.findCollectionByNameOrId("payout_requests"));
    row.set("mechanic",e.auth.id);row.set("amountPaise",amount);row.set("currency","INR");row.set("provider","manual");
    row.set("status","requested");row.set("requestedAt",new Date().toISOString());tx.save(row);
    result={id:row.id,status:"requested",amountPaise:amount};
  });
  return e.json(200,result);
},$apis.requireAuth());

// Owner-only payout queue. Never expose another partner's private payout details to partners.
routerAdd("GET","/api/fixkaro/owner/payouts",(e)=>{
  fkFinanceRole(e,["owner"]);
  const rows=e.app.findRecordsByFilter("payout_requests","", "-requestedAt",500,0);
  return e.json(200,{items:rows.map(r=>({
    id:r.id,servicePartnerId:r.get("mechanic"),amountPaise:r.get("amountPaise"),
    currency:r.get("currency"),provider:r.get("provider"),status:r.get("status"),
    providerReference:r.get("providerReference"),failureReason:r.get("failureReason"),
    requestedAt:r.get("requestedAt"),paidAt:r.get("paidAt")
  }))});
},$apis.requireAuth());

// Owner approves or rejects a payout request. Actual bank/UPI transfer is not claimed here.
routerAdd("POST","/api/fixkaro/owner/payouts/{id}/review",(e)=>{
  fkFinanceRole(e,["owner"]);const d=fkFinanceBody(e,{decision:"",reason:""});
  if(d.decision!=="approve"&&d.decision!=="reject")throw new BadRequestError("Decision must be approve or reject.");
  let result;
  e.app.runInTransaction(tx=>{
    // Re-read the request in the transaction and permit only one requested -> reviewed transition.
    const row=tx.findRecordById("payout_requests",e.request.pathValue("id"));
    if(row.get("status")!=="requested")throw new BadRequestError("Only new payout requests can be reviewed.");
    row.set("status",d.decision==="approve"?"approved":"rejected");row.set("reviewedBy",e.auth.id);
    if(d.decision==="reject")row.set("failureReason",String(d.reason||"Rejected by Owner").slice(0,900));
    tx.save(row);result={id:row.id,status:row.get("status")};
  });
  return e.json(200,result);
},$apis.requireAuth());


// Owner records a payout only after independently confirming the bank/UPI transfer.
routerAdd("POST","/api/fixkaro/owner/payouts/{id}/complete",(e)=>{
  fkFinanceRole(e,["owner"]);const d=fkFinanceBody(e,{transferReference:"",note:""});
  const transferReference=String(d.transferReference||"").trim();
  if(!transferReference||transferReference.length>150||/[\\r\\n\\u0000-\\u001f]/.test(transferReference))throw new BadRequestError("A valid verified bank/UPI transfer reference (1-150 characters) is required.");
  let result;
  e.app.runInTransaction(tx=>{
    const row=tx.findRecordById("payout_requests",e.request.pathValue("id"));
    if(row.get("status")!=="approved"&&row.get("status")!=="processing")throw new BadRequestError("Only approved or processing payouts can be completed.");
    const amount=row.get("amountPaise");
    if(!Number.isSafeInteger(amount)||amount<=0)throw new BadRequestError("Payout amount is invalid.");
    if(!row.get("mechanic"))throw new BadRequestError("Payout has no Service Partner account.");
    const duplicate=tx.findRecordsByFilter("payout_requests","providerReference = {:r} && id != {:id}","",1,0,{r:transferReference,id:row.id});
    if(duplicate.length)throw new BadRequestError("This transfer reference has already been used.");
    const mechanic=row.get("mechanic"),amount=row.get("amountPaise");
    // Keep other open payout requests reserved before debiting this transfer.
    // This prevents one payout from consuming funds already committed to another request.
    const balance=fkFinanceBalance(tx,mechanic,"mechanic");
    const otherOpen=tx.findRecordsByFilter("payout_requests",'mechanic = {:m} && id != {:id} && (status = "requested" || status = "approved" || status = "processing")',"",1000,0,{m:mechanic,id:row.id});
    const reservedElsewhere=otherOpen.reduce((sum,p)=>sum+p.get("amountPaise"),0);
    if(balance-reservedElsewhere<amount)throw new BadRequestError("Insufficient unreserved Service Partner wallet balance for this payout.");
    fkFinanceLedger(tx,mechanic,"mechanic","debit",amount,"payout:"+row.id+":debit","payout",row.id,"Payout transferred: "+transferReference);
    row.set("status","paid");row.set("providerReference",transferReference);
    row.set("paidAt",new Date().toISOString());row.set("reviewedBy",e.auth.id);
    row.set("failureReason","");
    tx.save(row);result={id:row.id,status:"paid",amountPaise:amount,transferReference:transferReference};
  });
  return e.json(200,result);
},$apis.requireAuth());

routerAdd("GET","/api/fixkaro/mechanic/deposit/mine",(e)=>{
 fkFinanceRole(e,["mechanic"]);const rows=e.app.findRecordsByFilter("mechanic_deposit_ledger","mechanic = {:m}","-created",500,0,{m:e.auth.id});
 const balance=fkFinanceDepositBalance(e.app,e.auth.id);
 return e.json(200,{balancePaise:balance,requiredPaise:fkFinanceRequiredDeposit(e.app),entries:rows.map(r=>({id:r.id,entryType:r.get("entryType"),amountPaise:r.get("amountPaise"),reason:r.get("reason"),reference:r.get("reference"),created:r.get("created")}))});
},$apis.requireAuth());
