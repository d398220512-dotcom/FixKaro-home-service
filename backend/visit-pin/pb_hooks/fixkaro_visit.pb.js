// Customer cancels a booking, and the emails about any cancelled booking. Handlers are self-contained: PocketBase isolates them.
routerAdd("POST", "/api/fixkaro/bookings/{id}/cancel", (e) => {
  if (e.auth.getString("role") !== "customer") throw new ForbiddenError("Customer account se login karein.");
  const reason = String((e.requestInfo().body || {}).reason || "").trim().slice(0, 300);
  if (!reason) throw new BadRequestError("Cancel karne ka karan chunein.");
  e.app.runInTransaction((tx) => {
    let b;
    try { b = tx.findRecordById("bookings", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Booking nahi mili."); }
    if (b.getString("customer") !== e.auth.id) throw new NotFoundError("Booking nahi mili.");
    const status = b.getString("status");
    if (status === "cancelled") throw new BadRequestError("Yeh booking pehle hi cancel ho chuki hai.");
    if (["requested", "assigned", "accepted", "on_the_way"].indexOf(status) < 0) throw new BadRequestError("Partner pahunch chuke hain, isliye ab yahan se cancel nahi hoga. FixKaro ko WhatsApp karein.");
    b.set("status", "cancelled"); b.set("cancellationReason", reason); b.set("cancelledBy", "customer");
    tx.save(b);
  });
  return e.json(200, { id: e.request.pathValue("id"), status: "cancelled" });
}, $apis.requireAuth("users"));

// Checked every minute and retried until sent: the Owner hears about a customer's cancellation, the partner about any cancelled job of theirs.
cronAdd("fixkaro_cancel_emails", "* * * * *", () => {
  let owner = "";
  try { owner = String(JSON.parse(toString($os.readFile(__hooks + "/../fixkaro_alert.json"))).to || ""); } catch (_) { return; }
  if (!owner) return;
  const meta = $app.settings().meta, esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const ist = (v) => {
    const d = new Date(Date.parse(String(v).replace(" ", "T")) + 330 * 60000), two = (n) => (n < 10 ? "0" : "") + n;
    return two(d.getUTCDate()) + "/" + two(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + ", " + (d.getUTCHours() % 12 || 12) + ":" + two(d.getUTCMinutes()) + (d.getUTCHours() < 12 ? " AM" : " PM");
  };
  const send = (to, subject, lines, link) => $app.newMailClient().send(new MailerMessage({
    from: { address: meta.senderAddress, name: meta.senderName }, to: [{ address: to }], subject: subject,
    html: lines.map((l) => "<p>" + esc(l) + "</p>").join("") + '<p><a href="' + link + '">' + link + "</a></p>",
  }));
  const each = (filter, mark, work) => {
    for (const b of $app.findRecordsByFilter("bookings", filter, "", 20, 0)) {
      try {
        work(b, ["Booking: " + b.getString("bookingCode"), "Service: " + b.getString("serviceId"), "Samay: " + ist(b.getString("scheduledAt"))]);
        const fresh = $app.findRecordById("bookings", b.id);
        fresh.set(mark, true); $app.save(fresh);
      } catch (err) { $app.logger().error("Cancel email failed, will retry", "booking", b.id, "error", String(err)); }
    }
  };
  each("status = 'cancelled' && cancelledBy = 'customer' && cancelOwnerAlerted = false", "cancelOwnerAlerted", (b, lines) =>
    send(owner, "Booking cancel hui: " + b.getString("bookingCode"), ["Customer ne booking cancel kar di."].concat(lines, ["Customer: " + b.getString("contactName") + ", " + b.getString("contactPhone"), "Partner: " + (b.getString("mechanicName") || "abhi nahi tha"), "Karan: " + b.getString("cancellationReason")]), "https://fixkaro.store/owner"));
  each("status = 'cancelled' && cancelledBy != '' && mechanic != '' && cancelPartnerAlerted = false", "cancelPartnerAlerted", (b, lines) =>
    send($app.findRecordById("users", b.getString("mechanic")).getString("email"), "Job cancel ho gayi: " + b.getString("bookingCode"), ["Yeh job cancel ho gayi hai. Customer ke ghar na jaayein."].concat(lines), "https://fixkaro.store/partner"));
});
