# FixKaro 2.0 — Master Development Checklist

Source of truth: Owner-provided COMPLETE DEVELOPMENT MASTER PROMPT, including section 13 and subsequent Owner decisions.
Repository: d398220512-dotcom/FixKaro-home-service
Brand: FixKaro — Your Home, Our Care
Primary color: #F07824 | Currency: INR | Target: All India

## Development rules
- Inspect existing files before changing them.
- Build frontend screens first, then backend, auth/security, booking/OTPs, payments/commission, and end-to-end tests.
- Never label demo/local state as production functionality.
- No fake OTP, payment, booking confirmation, tracking, or live metrics.
- Do not publish to production without explicit Owner approval.
- Keep immutable financial transaction records and separately track the refundable ₹2,000 mechanic deposit.
- Complete one task at a time; mark complete only after verification.
- Never expose API secrets in frontend code.
- Do not generate or commission 3D service imagery; Owner-managed photo uploads are the chosen media approach.

## 1. Frontend and design
- [ ] Premium responsive homepage and mobile navigation
- [ ] Owner-managed photo upload/display for services, categories, homepage banners and mechanic profiles (no 3D image generation)
- [ ] Mechanic profile photos require Owner approval before customer visibility
- [ ] Owner can replace or remove mechanic photos; customer view reflects the currently approved photo
- [ ] All 10 service categories and detailed subcategories
- [ ] Service detail and pricing screens
- [ ] India location selector: state, city, district, area, pincode
- [ ] Customer portal screens
- [x] Added `/customer` route and Customer Portal Google sign-in UI; new OAuth account requests the customer role and existing sessions are role-checked. Google provider configuration, live OAuth callback, customer profile/phone onboarding, and end-to-end sign-in/booking tests remain pending.
- [x] Mechanic portal includes a local custom-price proposal form and proposal history; server submission and Owner notification remain pending
- [ ] Owner / Super Admin portal screens
- [ ] Employee / Manager portal screens
- [ ] Accessible, responsive layouts and interactions

## 2. Owner customization center
- [x] Owner dashboard branding name/tagline and theme color controls save through versioned app settings; logo image upload UI added to Owner media library (public-site consumption and favicon support pending)
- [x] Owner theme primary/secondary/background/text color controls and dashboard widget visibility settings save through app_settings; public theme application and live report queries pending
- [x] Owner homepage section ordering/visibility controls save section configuration to app_settings; public homepage must still consume these settings
- [x] Owner-only website media collection and upload/list/activate/deactivate/delete controls added for logo, banners, service and category photos; public homepage/catalog image binding pending
- [x] Owner mechanic profile photo review panel can approve/hide, replace (replacement resets approval) and delete profile photos; deployed PocketBase rules and customer rendering need runtime verification
- [ ] Category, subcategory and service manager
- [x] Owner dashboard supports local preview edits for service/subcategory base prices; persistent active catalog price replacement remains pending
- [ ] On a price change, replace the active catalog price: the old price must no longer appear as the current price for new bookings
- [x] Owner dashboard preview supports sample mechanic price proposal review/approve/reject and Owner-specific price overrides; live mechanic-to-Owner proposal sync remains pending
- [ ] Owner-approved mechanic-specific price becomes the active applicable price for that mechanic; superseded price is no longer offered for new bookings
- [ ] Customer sees only the latest applicable Owner-approved price before booking, not superseded prices
- [ ] Lock the agreed price on confirmed bookings; later price edits must not alter that already-confirmed booking
- [x] Trusted price changes and booking snapshots append audit events; Owner dashboard loads internal price audit history. Customer catalogue endpoint excludes pending/rejected/superseded prices.
- [ ] Price change history: old/new price, actor, timestamp and approval status
- [ ] Pricing, fees and tax manager
- [ ] Commission rules with validation/effective dates
- [ ] Booking, time-slot and assignment rules
- [x] Owner cancellation/refund policy settings (free cutoff, fee type/value, refund target days/method, no-show values and policy text) save to app_settings; booking enforcement and refund execution remain pending
- [ ] Location and service-area manager
- [ ] Mechanic approval and management
- [ ] Employee accounts, roles and permissions
- [x] Owner can save coupon drafts and referral reward settings in app_settings; redemption validation, referral attribution, fraud checks and wallet credits remain pending
- [ ] Notification and message templates
- [ ] CMS pages, language and support settings
- [x] Owner can save report-widget visibility preferences; live reporting aggregation and metrics remain pending
- [ ] Save / Preview / Cancel / Restore version controls
- [ ] Audit logs, rollback and sensitive-change confirmation

## 3. Backend and database
- [ ] Inspect and select/confirm PocketBase architecture
- [x] Drafted versioned PocketBase migration for core collections, relations, indexes and role-scoped API rules; live migration/schema verification remains pending
- [x] Added restrictive collection API rules for profile/address ownership, Owner-managed catalogue, customer-owned booking creation, booking-party reads and immutable job/deposit/audit records; trusted server hooks and adversarial rule tests remain pending
- [x] Pricing client calls trusted PocketBase routes for Owner price changes, mechanic proposals, approval/rejection and customer approved-price lookup; server hook and snapshot route coded. Live PocketBase collections, hook deployment and integration tests remain pending.
- [x] Added persistent profile, address, booking, job-event and booking-media collection definitions; live PocketBase application and UI/API integration remain pending
- [x] Trusted route creates one immutable price snapshot for a confirmed booking and blocks snapshot update/delete. Existing demo booking flow is not yet wired to call this route.
- [x] Added PocketBase backup script and backup/restore runbook; scheduled off-site backups and a successful restore drill remain pending

## 4. Authentication and security
- [x] Added server-side OTP request/resend/verify routes with secure random OTP, hashed storage, expiry, attempt and cooldown limits; SMS delivery and final auth-token/account provisioning remain pending
- [x] Added client helper for PocketBase password reset email; SMTP configuration and end-to-end reset test remain pending
- [x] Added Owner-only mechanic KYC status review endpoint and private KYC document collection schema; secure upload flow and provider/compliance verification remain pending
- [ ] Owner-only account provisioning; no public owner signup
- [x] Added Owner-controlled employee department/status route and server-derived employee permission endpoint; employee invite/token provisioning and per-business-API scope enforcement remain pending
- [x] Added trusted server auth/security hooks, role checks and restrictive role provisioning rules; full endpoint-by-endpoint penetration tests remain pending
- [x] Trusted PocketBase hook enforces Owner/Mechanic/Customer roles for pricing routes; approval/rejection and superseding run in transactions. Live server deployment and rule verification remain pending.
- [x] OTP expiry, resend cooldown, attempt limit and server-only secrets documented/implemented; session policy and rate-limit tests remain pending
- [ ] Audit logs and re-authentication for sensitive actions
- [x] Added centralized role-based security, privacy and launch-test policy in docs/SECURITY_RULES.md; live enforcement and adversarial testing remain pending.

## 5. Booking and job lifecycle
- [x] Added trusted Customer booking-create and own-bookings API routes; customer form now creates a saved address and submits the booking to PocketBase (live server/schema test pending)
- [ ] Mechanic availability and service-area matching; dispatch currently uses Owner-selected approved/available mechanics
- [x] Added Owner-only mechanic assignment endpoint, live Owner dispatch queue/eligible-mechanic APIs and Owner Bookings dispatch UI; live runtime test pending
- [x] Added first arrival OTP issue/verify endpoints; work-start is blocked until arrival OTP passes. SMS secret and live OTP test pending
- [x] Booking completion uses one Customer arrival OTP only; after Customer payment confirmation, Service Partner completes using the dashboard swipe. No second completion OTP
- [x] Added invoice record creation after Service Partner swipe completion and scoped invoice read API; PDF/GST invoice format remains pending
- [x] Added one-rating-per-completed-booking endpoint and Customer rating form
- [x] Added booking-participant complaint creation endpoint and Customer complaint form; Owner investigation/resolution dashboard pending
- [ ] Extra-work request and customer approval
- [ ] Cancellation, refunds and dispute handling

## 6. Finance and payment
- [x] Added trusted server-side integer-paise 20% FixKaro / 80% mechanic settlement calculation and separate immutable company/mechanic wallet ledger entries; live PocketBase validation pending.
- [x] Added mechanic wallet ledger read API and connected Mechanic Earnings screen to its own ledger; actual server access and UI verification pending.
- [x] Added separate refundable ₹2,000 mechanic deposit ledger write endpoint with ₹2,000 cap, refund-balance validation and unique receipt reference; Owner UI still preview-only and external payment verification required before recording.
- [x] Added cash reconciliation records and Owner API to record commission remittance from mechanic; Owner dashboard integration and live testing pending.
- [x] Added Cashfree and Razorpay server-side order creation and provider API status verification; server credentials, checkout launch UI, provider sandbox tests and webhook handling pending.
- [x] Added mechanic payout request and Owner approval/rejection workflow; bank/UPI payout execution is not implemented.
- [ ] Signed Cashfree/Razorpay webhook verification, durable event deduplication and retry processing.
- [ ] Provider marketplace split settlement / automatic bank settlement (requires provider product/account approval).
- [ ] Automatic mechanic payouts, refund API execution and failed/partial refund handling.
- [ ] PDF receipts, GST invoice rules and finance reports.
- [ ] Apply finance migration, deploy hooks, run PocketBase runtime, authorization, concurrency and payment sandbox tests.

## 7. Location, notifications and operations
- [x] Added State/UT selector for all 28 States and 8 Union Territories, city suggestions/free entry, locality and six-digit PIN validation; full authoritative nationwide city/PIN directory remains pending.
- [ ] GPS/live location tracking is intentionally excluded by Owner decision; no customer or Service Partner GPS tracking.
- [ ] No customer live location endpoint or polling; location tracking is not part of FixKaro.
- [ ] No GPS coordinates or live Google Maps tracking are collected or displayed.
- [x] Added booking lifecycle notification outbox for SMS, WhatsApp and email with server webhook adapters and delivery status recording; provider credentials/templates and live tests remain pending.
- [ ] Official India PIN-code validation and serviceability coverage by PIN.
- [ ] SMS/WhatsApp/email provider setup, approved templates, consent and delivery verification.
- [ ] Notification retries, in-app notification center, user preferences and push notifications.
- [ ] GPS tracking, route ETA and live location are excluded. Address-based serviceability remains a separate pending feature.
- [ ] Support, complaints, ratings and feedback.
- [ ] Offers, coupons and referral system

## 8. Quality, deployment and release
- [ ] Frontend build and TypeScript checks
- [ ] Unit/integration tests for critical flows
- [ ] Customer-to-mechanic-to-owner end-to-end tests
- [ ] Authorization and security tests
- [ ] Payment/OTP provider sandbox tests
- [ ] Responsive device testing
- [ ] Hostinger deployment configuration
- [ ] Domain and SSL verification
- [ ] Production readiness review
- [ ] Owner approval before production publish

## Current verified work record
- [x] Inspected current repository files before continuing changes.
- [x] Added central service catalog with 10 main categories and subcategories.
- [x] Added the requested 14 AC subcategories.
- [x] Connected homepage service cards to the central catalog.
- [x] Connected Owner dashboard service list to the central catalog.
- [x] Added integer-paise domain calculations and validation for the refundable ₹2,000 mechanic deposit (not yet connected to persisted records or real payments).\n- [x] Added pricing domain rules for Owner-approved active prices, mechanic-specific overrides, proposal approval validation and immutable confirmed-booking price snapshots (backend persistence and automated tests still pending).

- [ ] Owner Control Center frontend screens: code committed; CI build passed; browser/device verification pending.\n- [ ] Security deposit Owner preview manager and mechanic deposit status card: code committed; CI build passed; still local preview only, no live collection/refund or ledger persistence.
- [x] Owner service catalog now has editable local starting-price preview fields; CI build passed. Values are not yet saved to backend or shown as live customer prices.
- [ ] Mechanic custom-price proposal review/approve/reject UI and Owner-managed photo moderation/upload flows remain pending. Pricing domain rules are coded; backend persistence and automated tests remain pending.

## Not yet verified
- [x] GitHub Actions ran npm install and npm run build successfully on commit 05d4000255e78c1ebffe2c2f22fdc0a12b795709.
- [ ] Browser/device testing and manual interaction verification.
- [x] GitHub Actions frontend TypeScript/Vite build passed after pricing client integration (workflow run 48392662250).
- [x] Mechanic proposals submit to trusted API; Owner dashboard loads pending proposals and can approve/reject through transactional routes. Persistent operation requires the documented PocketBase collections and deployed hook.
- [ ] Backend, authentication, arrival OTP, pricing persistence/approval, photo storage, Service Partner deposit ledger persistence/payment verification and payment integrations.
- [ ] Production security and end-to-end testing.

## Owner approvals required before external integrations
- Payment provider/account and commercial activation.
- SMS/WhatsApp/email provider and approved templates/credentials.
- Location/serviceability data provider, if required for address validation (no GPS tracking).
- Production deployment and public launch.


## Pricing workflow implementation status (code-level)
- [x] Owner global catalog price changes are written as approved price records through a trusted server route.
- [x] Owner mechanic-specific price overrides are written as approved price records through a trusted server route.
- [x] Mechanic custom-price proposals are submitted as pending records with mechanic identity derived by the server.
- [x] Owner proposal queue reads persisted pending mechanic proposals; approval/rejection routes are Owner-only.
- [x] Approval atomically supersedes the previous approved price for the same service and scope.
- [x] Customer price endpoint returns effective approved records only; the Customer booking screen no longer falls back to unapproved local catalog prices.
- [x] Confirmed booking price snapshot endpoint freezes the selected approved price and rejects duplicate snapshots and later update/delete attempts.
- [x] Price change, proposal review and booking snapshot events append internal audit records; Owner dashboard loads price audit history.
- [ ] Create the live PocketBase collections, fields, indexes and restrictive API rules described in docs/POCKETBASE_OWNER_SETUP.md.
- [ ] Deploy pb_hooks/pricing.pb.js beside the PocketBase executable and confirm hooks load without errors (server hook code has not yet been executed against the live PocketBase runtime).
- [ ] Wire the real booking confirmation transaction to create the immutable price snapshot.
- [ ] Run live integration tests with separate Owner, Mechanic and Customer accounts, including direct API permission-denial tests.
- [ ] Verify all workflow paths against the actual production PocketBase auth/booking relation schema before launch.

## Booking workflow implementation status (code-level)
- [x] Added PocketBase migration for booking OTP challenges, invoice, rating and complaint collections and payment/assignment fields.
- [x] Added server-side customer booking creation with saved-address ownership checks and current Owner-approved price lookup.
- [x] Added Owner dispatch route restricted to approved and available mechanics.
- [x] Added mechanic-only job inbox and assigned-job accept/reject routes.
- [x] Added one Customer arrival OTP checkpoint; Service Partner completion uses the swipe action after payment confirmation. OTP uses server-only SMS adapter, hashed code, 5-minute expiry and attempt limit.
- [x] Added Customer cash-payment confirmation gate; digital payment is explicitly blocked until signed provider webhooks are integrated.
- [x] Added completion invoice record after swipe completion, scoped invoice read, one-time rating and booking-participant complaint routes.
- [x] Connected Customer booking form and booking/rating/complaint/payment-confirmation actions to the API client.
- [x] Connected Mechanic job list and accept/reject/arrival/work/completion actions to the API client.
- [ ] Customer booking address history/detail view, invoice PDF/GST, complaint investigation, extra-work approval and cancellation workflows.
- [ ] Apply migration and deploy hooks on the actual PocketBase server; configure verified customer phone and SMS secrets.
- [ ] Run frontend build, PocketBase migration, SMS OTP, authorization, concurrency and full Customer→Owner→Mechanic→Customer end-to-end tests.

- [ ] Latest booking workflow TypeScript/Vite build and PocketBase hook/migration runtime validation; GitHub Actions did not report a run for the latest code commits.


## Owner customization implementation status (code-level)
- [x] Added Owner-only `website_media` PocketBase migration for logo/banner/service/category images (10 MB image uploads, owner-only writes).
- [x] Added Owner media upload/list/rename/activate/deactivate/delete client operations.
- [x] Added Owner mechanic profile photo review: approve/hide, replace (new upload resets approval), delete.
- [x] Added persisted homepage section ordering controls.
- [x] Added persisted coupon draft and referral reward configuration.
- [x] Added persisted cancellation/refund policy configuration.
- [x] Added persisted dashboard report-widget visibility preferences.
- [ ] Apply the new migration to the live PocketBase instance and verify collection rules.
- [ ] Wire uploaded media records to the public homepage, service/category cards and brand logo renderer.
- [ ] Enforce cancellation/refund policy inside trusted booking/payment APIs; no refund is executed by these settings.
- [ ] Implement coupon redemption, referral attribution, eligibility, limits, abuse prevention and ledger credit.
- [ ] Connect report widgets to verified backend aggregates.
- [ ] Run frontend build/TypeScript checks and role-based upload/moderation tests.
