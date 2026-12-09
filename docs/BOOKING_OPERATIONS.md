# FixKaro booking, dispatch, two-OTP and after-service workflow

## Implemented server routes (code-level)
- Customer: `POST /api/fixkaro/bookings/create`, `GET /api/fixkaro/bookings/mine`.
- Owner dispatch: `POST /api/fixkaro/bookings/{id}/assign` only to an approved and available mechanic.
- Mechanic decision: `POST /api/fixkaro/mechanic/jobs/{id}/decision` with accept/reject.
- First OTP: mechanic requests arrival OTP using `/arrival-otp`; code is sent to customer's registered phone. Mechanic submits it to `/arrive`; work-start route rejects until arrival verified.
- Completion/payment: mechanic requests completion; customer confirms exact agreed cash amount; second OTP is sent to customer. Mechanic submits it to `/complete`; server verifies OTP, completes booking and creates one invoice.
- Customer rating: `POST /api/fixkaro/bookings/{id}/rating`, once per completed booking.
- Complaints: `POST /api/fixkaro/bookings/{id}/complaint`, restricted to booking participants.
- Invoice: scoped `GET /api/fixkaro/bookings/{id}/invoice`.

## Security and business rules
- Customer identity, mechanic identity, service and address ownership are checked server-side.
- Customer cannot set price or assign mechanic. Server loads current Owner-approved service price.
- Owner dispatch only selects approved and available mechanic profiles.
- Mechanic can act only on jobs assigned to their auth user.
- OTPs are purpose- and booking-bound, hashed with server pepper, expire in 5 minutes, single-use and limited to 5 attempts. SMS adapter uses the same server-only webhook secrets as auth OTP.
- Customer cash confirmation is not a verified digital payment. Online payment is deliberately rejected until a payment provider webhook with signature validation is implemented.
- Invoice is created only after completion OTP verification and payment confirmation. Rating only after completed booking. Complaints are participant-scoped.
- Operational collections have no direct client CRUD rules; use these trusted routes.

## Important prerequisites / not yet live
- Apply the new migration after a verified PocketBase backup; deploy this hook beside existing hooks.
- Ensure customer_profiles.phone is populated and verified. SMS webhook secrets and OTP pepper must be configured on server.
- Ensure active `services`, `service_categories`, `price_records`, `customer_addresses`, `bookings`, `job_events`, `audit_logs` schemas match existing migrations.
- Customer must have a saved address record; booking form needs authenticated customer session and address creation.
- Online payments, payment gateway webhooks, real invoice PDF/tax/GST details, complaint investigation/resolution UI, notification delivery and GPS tracking are not implemented by these routes.
- No live server runtime, migration, SMS, or end-to-end test has been performed in this repository-only change. Do not treat as production enabled.
