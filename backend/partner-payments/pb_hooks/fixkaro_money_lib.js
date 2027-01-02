// Replaces the file of the same name from backend/money: adds payments reported by partners and the unpaid limit.
// Shared money rules, loaded with require() inside the handlers.
const settings = (app) => app.findRecordsByFilter("money_settings", "id != ''", "", 1, 0)[0];
const commission = (amount, percent) => Math.round(amount * percent / 100);
const entriesOf = (app, user) => app.findRecordsByFilter("partner_ledger", "partner = {:u}", "-created", 5000, 0, { u: user });
const counts = (r) => r.getBool("confirmed") && !r.getBool("cancelled");
const balance = (rows) => rows.reduce((sum, r) => sum + (counts(r) ? r.getInt("deltaPaise") : 0), 0);
// A payment the partner reported and the Owner has not checked yet. It never changes the balance by itself.
const isClaim = (r) => r.getString("kind") === "collection" && !r.getBool("confirmed") && !r.getBool("cancelled");
const claimed = (rows) => rows.reduce((sum, r) => sum + (isClaim(r) ? r.getInt("amountPaise") : 0), 0);
const overLimit = (app, user) => { const limit = settings(app).getInt("dueLimitPaise"); return limit > 0 && -balance(entriesOf(app, user)) > limit; };
const share = (r) => r.getInt("amountPaise") - r.getInt("commissionPaise");

// Day and month in India, whatever the server clock uses.
const day = (v) => new Date(Date.parse(String(v).replace(" ", "T")) + 330 * 60000).toISOString().slice(0, 10);

const entry = (r) => ({
  id: r.id, partner: r.getString("partner"), bookingCode: r.getString("bookingCode"), title: r.getString("title"), kind: r.getString("kind"), method: r.getString("method"),
  amountPaise: r.getInt("amountPaise"), commissionPercent: r.getInt("commissionPercent"), commissionPaise: r.getInt("commissionPaise"), deltaPaise: r.getInt("deltaPaise"),
  confirmed: r.getBool("confirmed"), cancelled: r.getBool("cancelled"), note: r.getString("note"), utr: r.getString("utr"), proof: r.getString("proof"), booking: r.getString("booking"), created: r.getString("created").replace(" ", "T"),
});

// Records how a finished job was paid. Cash stays with the partner; UPI goes to FixKaro and counts only after the Owner confirms it.
// The commission percent of the first entry is kept, so a later change of the setting never alters old jobs.
function recordJob(app, booking, method, confirmed) {
  const amount = booking.getInt("agreedAmountPaise"), partner = booking.getString("mechanic");
  if (partner) {
    const found = app.findRecordsByFilter("partner_ledger", "booking = {:b}", "", 1, 0, { b: booking.id });
    const row = found.length ? found[0] : new Record(app.findCollectionByNameOrId("partner_ledger"));
    if (!found.length) {
      row.set("partner", partner); row.set("booking", booking.id); row.set("bookingCode", booking.getString("bookingCode")); row.set("title", booking.getString("serviceId"));
      row.set("kind", "job"); row.set("amountPaise", amount);
      const percent = settings(app).getInt("commissionPercent");
      row.set("commissionPercent", percent); row.set("commissionPaise", commission(amount, percent));
    }
    row.set("method", method); row.set("confirmed", confirmed);
    row.set("deltaPaise", method === "cash" ? -row.getInt("commissionPaise") : share(row));
    app.save(row);
  }
  booking.set("paymentStatus", confirmed ? "paid" : "pending");
  booking.set("paidAmountPaise", confirmed ? amount : 0);
}

module.exports = { settings, commission, entriesOf, counts, balance, isClaim, claimed, overLimit, share, day, entry, recordJob };
