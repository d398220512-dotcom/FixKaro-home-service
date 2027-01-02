// Replaces the file of the same name from backend/money: partners can report a payment with a UTR number or screenshot.
// Partner accounts. This keeps the books only: no route here moves real money.
routerAdd("GET", "/api/fixkaro/payment-info", (e) => {
  const s = require(`${__hooks}/fixkaro_money_lib.js`).settings(e.app);
  return e.json(200, { upiId: s.getString("upiId"), upiName: s.getString("upiName") });
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/fixkaro/partner/money", (e) => {
  if (e.auth.getString("role") !== "mechanic" || !e.app.findRecordsByFilter("partners", "user = {:u} && status = 'approved'", "", 1, 0, { u: e.auth.id }).length) throw new ForbiddenError("Partner account approved nahi hai.");
  const lib = require(`${__hooks}/fixkaro_money_lib.js`), s = lib.settings(e.app), rows = lib.entriesOf(e.app, e.auth.id);
  const today = lib.day(new Date().toISOString()), jobs = rows.filter((r) => r.getString("kind") === "job"), sum = (list) => list.reduce((n, r) => n + lib.share(r), 0);
  const done = jobs.filter(lib.counts);
  return e.json(200, {
    commissionPercent: s.getInt("commissionPercent"), upiId: s.getString("upiId"), upiName: s.getString("upiName"), balancePaise: lib.balance(rows), claimedPaise: lib.claimed(rows), dueLimitPaise: s.getInt("dueLimitPaise"), blocked: lib.overLimit(e.app, e.auth.id),
    todayPaise: sum(done.filter((r) => lib.day(r.getString("created")) === today)), monthPaise: sum(done.filter((r) => lib.day(r.getString("created")).slice(0, 7) === today.slice(0, 7))), totalPaise: sum(done),
    checkingPaise: sum(jobs.filter((r) => !r.getBool("confirmed"))), entries: rows.slice(0, 200).map(lib.entry),
  });
}, $apis.requireAuth("users"));

// A partner reports money sent to FixKaro. It counts only after the Owner has found it in the account.
routerAdd("POST", "/api/fixkaro/partner/money/pay", (e) => {
  if (e.auth.getString("role") !== "mechanic" || !e.app.findRecordsByFilter("partners", "user = {:u} && status = 'approved'", "", 1, 0, { u: e.auth.id }).length) throw new ForbiddenError("Partner account approved nahi hai.");
  const field = (name, max) => String(e.request.formValue(name) || "").trim().slice(0, max);
  const amount = Number(field("amountPaise", 12)), key = field("key", 60), utr = field("utr", 40).replace(/\s/g, "").toUpperCase();
  let files = [];
  try { files = e.findUploadedFiles("proof"); } catch (_) {}
  if (!Number.isInteger(amount) || amount < 100) throw new BadRequestError("Sahi rakam likhein.");
  if (!key) throw new BadRequestError("Page refresh karke dobara try karein.");
  if (!utr && !files.length) throw new BadRequestError("UTR number likhein ya payment ka screenshot lagayein.");
  if (utr && !/^(?=.*[0-9])[A-Z0-9]{10,22}$/.test(utr)) throw new BadRequestError("UTR number sahi nahi hai. UPI mein yeh 12 ank ka hota hai.");
  e.app.runInTransaction((tx) => {
    const lib = require(`${__hooks}/fixkaro_money_lib.js`);
    if (tx.findRecordsByFilter("partner_ledger", "clientKey = {:k}", "", 1, 0, { k: key }).length) return; // the same button press sent twice
    const rows = lib.entriesOf(tx, e.auth.id), limit = -lib.balance(rows) - lib.claimed(rows);
    if (amount > limit) throw new BadRequestError(limit > 0 ? "Baaki rakam sirf Rs " + limit / 100 + " hai." : "Abhi koi baaki nahi hai, ya aapki bheji payment ki jaanch chal rahi hai.");
    if (utr && tx.findRecordsByFilter("partner_ledger", "utr = {:t} && cancelled = false", "", 1, 0, { t: utr }).length) throw new BadRequestError("Yeh UTR number pehle hi bheja ja chuka hai.");
    const r = new Record(tx.findCollectionByNameOrId("partner_ledger"));
    r.set("partner", e.auth.id); r.set("kind", "collection"); r.set("method", "upi"); r.set("amountPaise", amount); r.set("deltaPaise", amount);
    r.set("confirmed", false); r.set("utr", utr); r.set("clientKey", key);
    if (files.length) r.set("proof", files[0]);
    tx.save(r);
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/fixkaro/owner/money", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const lib = require(`${__hooks}/fixkaro_money_lib.js`), s = lib.settings(e.app);
  const rows = e.app.findRecordsByFilter("partner_ledger", "id != ''", "-created", 20000, 0), month = lib.day(new Date().toISOString()).slice(0, 7);
  const jobs = rows.filter((r) => r.getString("kind") === "job" && lib.counts(r)), fee = (list) => list.reduce((n, r) => n + r.getInt("commissionPaise"), 0);
  const method = {};
  for (const r of rows) if (r.getString("booking")) method[r.getString("booking")] = r.getString("method");
  const open = e.app.findRecordsByFilter("bookings", "status = 'completed' && paymentStatus != 'paid'", "-created", 300, 0);
  return e.json(200, {
    commissionPercent: s.getInt("commissionPercent"), upiId: s.getString("upiId"), upiName: s.getString("upiName"),
    commissionMonthPaise: fee(jobs.filter((r) => lib.day(r.getString("created")).slice(0, 7) === month)), commissionTotalPaise: fee(jobs),
    dueLimitPaise: s.getInt("dueLimitPaise"), claims: rows.filter(lib.isClaim).map(lib.entry),
    pending: open.map((b) => ({ id: b.id, bookingCode: b.getString("bookingCode"), serviceId: b.getString("serviceId"), customer: b.getString("contactName"), partnerName: b.getString("mechanicName"), amountPaise: b.getInt("agreedAmountPaise"), said: method[b.id] || "" })),
    partners: e.app.findRecordsByFilter("partners", "status = 'approved' || status = 'suspended'", "fullName", 500, 0).map((p) => {
      const own = rows.filter((r) => r.getString("partner") === p.getString("user"));
      return { user: p.getString("user"), name: p.getString("fullName"), phone: p.getString("phone"), balancePaise: lib.balance(own), entries: own.slice(0, 100).map(lib.entry) };
    }),
  });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/fixkaro/owner/money/settings", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const body = e.requestInfo().body || {}, percent = Number(body.commissionPercent), upi = String(body.upiId || "").trim(), name = String(body.upiName || "").trim().slice(0, 80), limit = body.dueLimitPaise === undefined ? -1 : Number(body.dueLimitPaise);
  if (String(body.commissionPercent === undefined ? "" : body.commissionPercent).trim() === "" || !Number.isInteger(percent) || percent < 0 || percent > 90) throw new BadRequestError("Commission 0 se 90 ke beech poora number likhein.");
  if (upi && !/^[A-Za-z0-9._-]{2,80}@[A-Za-z][A-Za-z0-9.-]{1,30}$/.test(upi)) throw new BadRequestError("UPI ID sahi nahi hai. Jaise: naam@okaxis");
  if (limit !== -1 && (!Number.isInteger(limit) || limit < 0 || limit > 100000000)) throw new BadRequestError("Baaki ki limit sahi likhein.");
  const s = require(`${__hooks}/fixkaro_money_lib.js`).settings(e.app);
  if (limit !== -1) s.set("dueLimitPaise", limit);
  s.set("commissionPercent", percent); s.set("upiId", upi); s.set("upiName", name || "FixKaro");
  e.app.save(s);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// The Owner has the last word on how a finished job was paid. Also used to correct a wrong answer.
routerAdd("POST", "/api/fixkaro/owner/money/bookings/{id}", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const method = String((e.requestInfo().body || {}).method || ""), id = e.request.pathValue("id");
  if (["cash", "upi"].indexOf(method) < 0) throw new BadRequestError("Cash ya UPI chunein.");
  e.app.runInTransaction((tx) => {
    let b;
    try { b = tx.findRecordById("bookings", id); } catch (_) { throw new NotFoundError("Booking nahi mili."); }
    if (b.getString("status") !== "completed") throw new BadRequestError("Kaam poora hone ke baad hi payment darj hoga.");
    require(`${__hooks}/fixkaro_money_lib.js`).recordJob(tx, b, method, true);
    tx.save(b);
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// The Owner notes money already handed over: payout = to the partner, collection = from the partner.
routerAdd("POST", "/api/fixkaro/owner/money/entries", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const body = e.requestInfo().body || {}, user = String(body.partner || ""), kind = String(body.kind || ""), amount = Number(body.amountPaise), key = String(body.key || "").slice(0, 60);
  if (["payout", "collection"].indexOf(kind) < 0) throw new BadRequestError("Galat entry.");
  if (!Number.isInteger(amount) || amount < 100) throw new BadRequestError("Sahi rakam likhein.");
  if (!key) throw new BadRequestError("Page refresh karke dobara try karein.");
  e.app.runInTransaction((tx) => {
    const lib = require(`${__hooks}/fixkaro_money_lib.js`);
    if (tx.findRecordsByFilter("partner_ledger", "clientKey = {:k}", "", 1, 0, { k: key }).length) return; // the same button press sent twice
    if (!tx.findRecordsByFilter("partners", "user = {:u}", "", 1, 0, { u: user }).length) throw new NotFoundError("Partner nahi mila.");
    const rows = lib.entriesOf(tx, user), now = lib.balance(rows), limit = kind === "payout" ? now : -now;
    if (kind === "collection" && lib.claimed(rows)) throw new BadRequestError("Is partner ki bheji payment ki jaanch baaki hai. Pehle use dekhein.");
    if (amount > limit) throw new BadRequestError(limit > 0 ? "Baaki rakam sirf Rs " + limit / 100 + " hai." : "Is partner ka abhi aisa koi baaki nahi hai.");
    const r = new Record(tx.findCollectionByNameOrId("partner_ledger"));
    r.set("partner", user); r.set("kind", kind); r.set("amountPaise", amount); r.set("deltaPaise", kind === "payout" ? -amount : amount);
    r.set("confirmed", true); r.set("note", String(body.note || "").trim().slice(0, 300)); r.set("clientKey", key);
    tx.save(r);
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// The Owner checks a payment reported by a partner against the bank or UPI app.
routerAdd("POST", "/api/fixkaro/owner/money/entries/{id}/decide", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const body = e.requestInfo().body || {}, received = body.received === true, note = String(body.note || "").trim().slice(0, 300), id = e.request.pathValue("id");
  if (!received && !note) throw new BadRequestError("Karan likhein.");
  e.app.runInTransaction((tx) => {
    let r;
    try { r = tx.findRecordById("partner_ledger", id); } catch (_) { throw new NotFoundError("Payment nahi mila."); }
    if (!require(`${__hooks}/fixkaro_money_lib.js`).isClaim(r)) throw new BadRequestError("Is payment ka faisla ho chuka hai. Page refresh karein.");
    if (received) r.set("confirmed", true); else { r.set("cancelled", true); r.set("note", note); }
    tx.save(r);
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// A wrong payout or collection is crossed out, never deleted.
routerAdd("POST", "/api/fixkaro/owner/money/entries/{id}/cancel", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  let r;
  try { r = e.app.findRecordById("partner_ledger", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Entry nahi mili."); }
  if (r.getString("kind") === "job") throw new BadRequestError("Job ki entry radd nahi hoti. Cash ya UPI badlein.");
  if (!r.getBool("confirmed")) throw new BadRequestError("Pehle is payment ki jaanch karein.");
  r.set("cancelled", true);
  e.app.save(r);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// Emails, retried every minute until sent: a UPI payment to check goes to the Owner, a payout or collection receipt to the partner.
cronAdd("fixkaro_money_emails", "* * * * *", () => {
  let owner = "";
  try { owner = String(JSON.parse(toString($os.readFile(__hooks + "/../fixkaro_alert.json"))).to || ""); } catch (_) { return; }
  if (!owner) return;
  const meta = $app.settings().meta, esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const send = (to, subject, lines, link) => $app.newMailClient().send(new MailerMessage({
    from: { address: meta.senderAddress, name: meta.senderName }, to: [{ address: to }], subject: subject,
    html: lines.map((l) => "<p>" + esc(l) + "</p>").join("") + '<p><a href="' + link + '">' + link + "</a></p>",
  }));
  const each = (filter, work, mark) => {
    for (const r of $app.findRecordsByFilter("partner_ledger", filter, "", 20, 0)) {
      try {
        work(r, "Rs " + r.getInt("amountPaise") / 100);
        const fresh = $app.findRecordById("partner_ledger", r.id);
        fresh.set(mark || "alertedAt", new Date().toISOString()); $app.save(fresh);
      } catch (err) { $app.logger().error("Money email failed, will retry", "record", r.id, "error", String(err)); }
    }
  };
  each("kind = 'job' && confirmed = false && alertedAt = ''", (r, rs) => send(owner, "UPI payment check karein: " + r.getString("bookingCode"), ["Partner ne bataya ki customer ne " + rs + " UPI se diya.", "Service: " + r.getString("title"), "Apne UPI app mein paisa aaya ya nahi dekhein, phir Owner panel ke Paisa tab mein darj karein."], "https://fixkaro.store/owner"));
  const nameOf = (r) => { const p = $app.findRecordsByFilter("partners", "user = {:u}", "", 1, 0, { u: r.getString("partner") }); return p.length ? p[0].getString("fullName") : "Partner"; };
  each("kind = 'collection' && confirmed = false && cancelled = false && claimAlertedAt = ''", (r, rs) => send(owner, "Partner ne " + rs + " bheje: " + nameOf(r), [nameOf(r) + " ne bataya ki usne commission ke " + rs + " bheje hain.", r.getString("utr") ? "UTR number: " + r.getString("utr") : "Screenshot Paisa tab mein hai.", "Apne UPI app ya bank mein paisa dekhkar hi manzoor karein."], "https://fixkaro.store/owner"), "claimAlertedAt");
  each("kind = 'collection' && confirmed = false && cancelled = true && alertedAt = ''", (r, rs) => send($app.findRecordById("users", r.getString("partner")).getString("email"), "FixKaro: aapka " + rs + " ka payment manzoor nahi hua", ["Karan: " + r.getString("note"), "Kamai tab mein sahi UTR number ya screenshot dobara bhejein."], "https://fixkaro.store/partner"));
  each("kind != 'job' && confirmed = true && cancelled = false && alertedAt = ''", (r, rs) => {
    const paid = r.getString("kind") === "payout", note = r.getString("note");
    send($app.findRecordById("users", r.getString("partner")).getString("email"), paid ? "FixKaro ne aapko " + rs + " diye" : "FixKaro ko aapke " + rs + " mile", [paid ? "Aapki kamai ke " + rs + " ka bhugtan darj hua hai." : "Commission ke " + rs + " mil gaye hain."].concat(note ? ["Note: " + note] : [], ["Poora hisaab Kamai tab mein dekhein. Kuch galat lage to humein batayein."]), "https://fixkaro.store/partner");
  });
});
