// Replaces the file of the same name from backend/service-details: the map location, while the job is active.
// Since backend/service-details: list of services and the rating.
// Since backend/visit-pin: the partner reports arrival, and the customer's PIN starts the work.
// Since backend/partner-payments: no new job is accepted above the unpaid limit.
// Since backend/money: jobs now carry the partner's share and how they were paid.
// Service partner routes and emails. Handlers are self-contained: PocketBase isolates them.

// A partner who corrects an application always goes back to the Owner for review.
onRecordUpdateRequest((e) => {
  if (e.auth && e.auth.getString("role") === "mechanic") {
    e.record.set("status", "pending"); e.record.set("reviewNote", ""); e.record.set("ownerAlertedAt", ""); e.record.set("decisionAlerted", "");
  }
  e.next();
}, "partners");

routerAdd("GET", "/api/fixkaro/owner/partners", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const rows = e.app.findRecordsByFilter("partners", "id != ''", "-created", 500, 0);
  return e.json(200, rows.map((p) => {
    let email = "";
    try { email = e.app.findRecordById("users", p.getString("user")).getString("email"); } catch (_) {}
    return {
      id: p.id, user: p.getString("user"), email: email, fullName: p.getString("fullName"), phone: p.getString("phone"), city: p.getString("city"), skills: p.getString("skills"),
      experienceYears: p.getInt("experienceYears"), documentType: p.getString("documentType"), document: p.getString("document"), status: p.getString("status"), reviewNote: p.getString("reviewNote"),
      created: p.getString("created").replace(" ", "T"),
    };
  }));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/fixkaro/owner/partners/{id}", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const body = e.requestInfo().body || {}, action = String(body.action || ""), note = String(body.note || "").trim().slice(0, 1000);
  let p;
  try { p = e.app.findRecordById("partners", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Partner nahi mila."); }
  const next = { approve: "approved", reject: "rejected", suspend: "suspended" }[action], now = p.getString("status");
  const allowed = { approve: ["pending", "rejected", "suspended"], reject: ["pending"], suspend: ["approved"] };
  if (!next || allowed[action].indexOf(now) < 0) throw new BadRequestError("Yeh badlav abhi nahi ho sakta. Page refresh karein.");
  if (action !== "approve" && !note) throw new BadRequestError("Karan likhein.");
  if (action === "suspend") {
    const open = e.app.findRecordsByFilter("bookings", "mechanic = {:u} && status != 'completed' && status != 'cancelled'", "", 1, 0, { u: p.getString("user") });
    if (open.length) throw new BadRequestError("Is partner ke paas chalu booking hai. Pehle woh kisi aur ko dein.");
  }
  p.set("status", next); p.set("reviewNote", action === "approve" ? "" : note);
  e.app.save(p);
  return e.json(200, { id: p.id, status: next });
}, $apis.requireAuth("users"));

// A partner sees only their own jobs. Customer name, phone and full address are shared only while the job is active.
routerAdd("GET", "/api/fixkaro/partner/jobs", (e) => {
  if (e.auth.getString("role") !== "mechanic" || !e.app.findRecordsByFilter("partners", "user = {:u} && status = 'approved'", "", 1, 0, { u: e.auth.id }).length) throw new ForbiddenError("Partner account approved nahi hai.");
  const rows = e.app.findRecordsByFilter("bookings", "mechanic = {:u}", "-scheduledAt", 200, 0, { u: e.auth.id });
  const lib = require(`${__hooks}/fixkaro_money_lib.js`), percent = lib.settings(e.app).getInt("commissionPercent"), paid = {};
  for (const r of lib.entriesOf(e.app, e.auth.id)) if (r.getString("booking")) paid[r.getString("booking")] = r;
  return e.json(200, rows.map((b) => {
    const entry = paid[b.id], amount = b.getInt("agreedAmountPaise");
    const status = b.getString("status"), active = ["accepted", "on_the_way", "arrived", "work_started"].indexOf(status) >= 0;
    let area = "";
    try { const a = e.app.findRecordById("customer_addresses", b.getString("address")); area = a.getString("city") + " - " + a.getString("pincode"); } catch (_) {}
    return {
      id: b.id, bookingCode: b.getString("bookingCode"), serviceId: b.getString("serviceId"), categoryId: b.getString("categoryId"), scheduledAt: b.getString("scheduledAt").replace(" ", "T"),
      status: status, amountPaise: amount, sharePaise: entry ? lib.share(entry) : amount - lib.commission(amount, percent), paymentStatus: b.getString("paymentStatus"), paymentMethod: entry ? entry.getString("method") : "", customerIssue: b.getString("customerIssue"), area: area, items: b.getString("items") ? JSON.parse(b.getString("items")) : [], rating: b.getInt("rating"), review: b.getString("review"),
      contactName: active ? b.getString("contactName") : "", contactPhone: active ? b.getString("contactPhone") : "", addressText: active ? b.getString("addressText") : "", geo: active ? b.getString("geo") : "",
    };
  }));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/fixkaro/partner/jobs/{id}", (e) => {
  const found = e.auth.getString("role") === "mechanic" ? e.app.findRecordsByFilter("partners", "user = {:u} && status = 'approved'", "", 1, 0, { u: e.auth.id }) : [];
  if (!found.length) throw new ForbiddenError("Partner account approved nahi hai.");
  const body = e.requestInfo().body || {}, action = String(body.action || "");
  const steps = { accept: ["assigned", "accepted"], decline: ["assigned", "requested"], travel: ["accepted", "on_the_way"], arrive: ["on_the_way", "arrived"], start: ["arrived", "work_started"], complete: ["work_started", "completed"] };
  const step = steps[action];
  if (!step) throw new BadRequestError("Galat action.");
  const payment = String(body.payment || "");
  if (action === "complete" && payment && ["cash", "upi"].indexOf(payment) < 0) throw new BadRequestError("Cash ya UPI chunein.");
  if (action === "accept" && require(`${__hooks}/fixkaro_money_lib.js`).overLimit(e.app, e.auth.id)) throw new BadRequestError("FixKaro ka baaki commission limit se upar hai. Kamai mein jaakar pehle payment karein, phir job accept hogi.");
  const pin = String(body.pin || "").trim();
  if (action === "start" && !/^[0-9]{4}$/.test(pin)) throw new BadRequestError("Customer se 4 ank ka PIN poochkar likhein.");
  let status = "", refused = "";
  e.app.runInTransaction((tx) => {
    let b;
    try { b = tx.findRecordById("bookings", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Job nahi mili."); }
    if (b.getString("mechanic") !== e.auth.id) throw new NotFoundError("Job nahi mili.");
    if (b.getString("status") !== step[0]) throw new BadRequestError("Is job ka status badal chuka hai. Page refresh karein.");
    if (action === "arrive") {
      b.set("visitPin", $security.randomStringWithAlphabet(4, "0123456789")); b.set("pinTries", 0); b.set("pinLockedUntil", "");
    }
    if (action === "start") {
      // A wrong PIN is counted and saved, so the refusal is thrown only after this transaction. Five wrong ones change the PIN and lock it for 10 minutes.
      const until = Date.parse(b.getString("pinLockedUntil").replace(" ", "T"));
      if (until > Date.now()) refused = "Bahut baar galat PIN dala gaya. " + Math.ceil((until - Date.now()) / 60000) + " minute baad customer se naya PIN lekar daalein.";
      else if (pin !== b.getString("visitPin")) {
        const tries = b.getInt("pinTries") + 1;
        refused = "PIN galat hai. Customer se dobara poochein.";
        b.set("pinTries", tries);
        if (tries >= 5) {
          b.set("pinTries", 0); b.set("visitPin", $security.randomStringWithAlphabet(4, "0123456789")); b.set("pinLockedUntil", new Date(Date.now() + 600000).toISOString());
          refused = "5 baar galat PIN dala gaya. 10 minute baad customer se naya PIN lekar daalein.";
        }
        tx.save(b);
      }
      if (refused) return;
      b.set("visitPin", "");
    }
    if (action === "decline") {
      const reason = String(body.reason || "").trim().slice(0, 300);
      if (!reason) throw new BadRequestError("Mana karne ka karan likhein.");
      b.set("declineNote", found[0].getString("fullName") + ": " + reason); b.set("declineAlerted", false);
      b.set("mechanic", ""); b.set("mechanicName", ""); b.set("mechanicPhone", ""); b.set("partnerAlertedFor", "");
    }
    if (action === "complete") {
      b.set("completedAt", new Date().toISOString());
      // Without an answer (older page) the job waits in the Owner's list of payments to record.
      if (payment) require(`${__hooks}/fixkaro_money_lib.js`).recordJob(tx, b, payment, payment === "cash");
    }
    b.set("status", step[1]);
    tx.save(b);
    status = step[1];
  });
  if (refused) throw new BadRequestError(refused);
  return e.json(200, { id: e.request.pathValue("id"), status: status });
}, $apis.requireAuth("users"));

// Emails, checked every minute and retried until sent: new application and declined job to the Owner, decision and new job to the partner.
cronAdd("fixkaro_partner_emails", "* * * * *", () => {
  let owner = "";
  try { owner = String(JSON.parse(toString($os.readFile(__hooks + "/../fixkaro_alert.json"))).to || ""); } catch (_) { return; }
  if (!owner) return;
  const site = "https://fixkaro.store", meta = $app.settings().meta;
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const ist = (v) => {
    const d = new Date(Date.parse(String(v).replace(" ", "T")) + 330 * 60000), two = (n) => (n < 10 ? "0" : "") + n;
    return two(d.getUTCDate()) + "/" + two(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + ", " + (d.getUTCHours() % 12 || 12) + ":" + two(d.getUTCMinutes()) + (d.getUTCHours() < 12 ? " AM" : " PM");
  };
  const send = (to, subject, lines, link) => $app.newMailClient().send(new MailerMessage({
    from: { address: meta.senderAddress, name: meta.senderName }, to: [{ address: to }], subject: subject,
    html: lines.map((l) => "<p>" + esc(l) + "</p>").join("") + '<p><a href="' + link + '">' + link + "</a></p>",
  }));
  const emailOf = (id) => $app.findRecordById("users", id).getString("email");
  const each = (collection, filter, work) => {
    for (const r of $app.findRecordsByFilter(collection, filter, "", 20, 0)) {
      // Sending takes seconds, so the mark goes on a fresh copy: the partner may have pressed Accept meanwhile.
      try {
        const mark = work(r), fresh = $app.findRecordById(collection, r.id);
        fresh.set(mark[0], mark[1]); $app.save(fresh);
      } catch (err) { $app.logger().error("Partner email failed, will retry", "record", r.id, "error", String(err)); }
    }
  };
  each("partners", "status = 'pending' && ownerAlertedAt = ''", (p) => {
    send(owner, "Naya service partner: " + p.getString("fullName"), ["Naye partner ki request aayi hai.", "Naam: " + p.getString("fullName"), "Mobile: " + p.getString("phone"), "Shehar: " + p.getString("city"), "Kaam: " + p.getString("skills"), "Document jaanchkar Approve ya Reject karein."], site + "/owner");
    return ["ownerAlertedAt", new Date().toISOString()];
  });
  each("partners", "status != 'pending' && decisionAlerted != status", (p) => {
    const s = p.getString("status"), note = p.getString("reviewNote");
    const text = s === "approved" ? ["Badhai ho! Aapka FixKaro partner account approve ho gaya hai.", "Login karke apni jobs dekhein."]
      : s === "rejected" ? ["Aapki partner request abhi approve nahi hui.", "Karan: " + note, "Login karke jaankari theek karein aur dobara bhejein."] : ["Aapka partner account abhi rok diya gaya hai.", "Karan: " + note];
    send(emailOf(p.getString("user")), s === "approved" ? "FixKaro partner account approve ho gaya" : "FixKaro partner account ki jaankari", ["Namaste " + p.getString("fullName") + ","].concat(text), site + "/partner");
    return ["decisionAlerted", s];
  });
  each("bookings", "status = 'assigned' && mechanic != '' && partnerAlertedFor != mechanic", (b) => {
    send(emailOf(b.getString("mechanic")), "Nayi job: " + b.getString("serviceId") + " (" + b.getString("bookingCode") + ")", ["Aapko nayi job mili hai.", "Service: " + b.getString("serviceId"), "Samay: " + ist(b.getString("scheduledAt")), "Daam: Rs " + b.getInt("agreedAmountPaise") / 100, "Login karke Accept karein. Customer ka pata aur number Accept ke baad dikhega."], site + "/partner");
    return ["partnerAlertedFor", b.getString("mechanic")];
  });
  each("bookings", "declineNote != '' && declineAlerted = false && status = 'requested'", (b) => {
    send(owner, "Job mana ki gayi: " + b.getString("bookingCode"), ["Partner ne job lene se mana kiya. Kisi aur ko assign karein.", "Service: " + b.getString("serviceId"), "Samay: " + ist(b.getString("scheduledAt")), b.getString("declineNote")], site + "/owner");
    return ["declineAlerted", true];
  });
});
