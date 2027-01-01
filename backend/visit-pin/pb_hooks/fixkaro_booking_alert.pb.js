// Replaces the file of the same name from backend/booking-alert: the mark goes on a fresh copy of the booking.
// Emails the Owner about every new booking, within about a minute.
// It runs beside the booking, so a slow or broken mail server never delays or loses a booking; unsent alerts are retried.
// The recipient is in fixkaro_alert.json next to pb_hooks (kept out of the public repository). No file, no emails.
cronAdd("fixkaro_booking_alert", "* * * * *", () => {
  let to = "";
  try { to = String(JSON.parse(toString($os.readFile(__hooks + "/../fixkaro_alert.json"))).to || ""); } catch (_) { return; }
  if (!to) return;
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const ist = (v) => { // PocketBase stores UTC
    const d = new Date(Date.parse(String(v).replace(" ", "T")) + 330 * 60000), two = (n) => (n < 10 ? "0" : "") + n;
    return two(d.getUTCDate()) + "/" + two(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + ", " + (d.getUTCHours() % 12 || 12) + ":" + two(d.getUTCMinutes()) + (d.getUTCHours() < 12 ? " AM" : " PM");
  };
  const meta = $app.settings().meta;
  const rows = $app.findRecordsByFilter("bookings", "ownerAlertedAt = ''", "created", 20, 0);
  for (const b of rows) {
    const code = b.getString("bookingCode");
    const lines = [
      ["Booking number", code], ["Service", b.getString("serviceId") + " (" + b.getString("categoryId") + ")"],
      ["Samay", ist(b.getString("scheduledAt"))], ["Customer", b.getString("contactName")], ["Mobile", b.getString("contactPhone")],
      ["Pata", b.getString("addressText")], ["Daam", "Rs " + b.getInt("agreedAmountPaise") / 100], ["Problem", b.getString("customerIssue") || "-"],
      ["Status", b.getString("status")],
    ];
    try {
      $app.newMailClient().send(new MailerMessage({
        from: { address: meta.senderAddress, name: meta.senderName },
        to: [{ address: to }],
        subject: "Nayi booking " + code + ": " + b.getString("serviceId"),
        html: "<h2>Nayi booking aayi hai</h2><table cellpadding=\"6\">" + lines.map((l) => "<tr><td><b>" + l[0] + "</b></td><td>" + esc(l[1]) + "</td></tr>").join("") + "</table>",
      }));
    } catch (err) {
      $app.logger().error("Booking alert email failed, will retry", "booking", code, "error", String(err));
      return;
    }
    // Sending takes seconds and the customer may have cancelled meanwhile, so never save the copy read before it.
    const fresh = $app.findRecordById("bookings", b.id);
    fresh.set("ownerAlertedAt", new Date().toISOString());
    $app.save(fresh);
  }
});
