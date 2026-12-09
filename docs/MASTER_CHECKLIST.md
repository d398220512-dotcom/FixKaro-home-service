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
- [x] Mechanic portal includes a local custom-price proposal form and proposal history; server submission and Owner notification remain pending
- [ ] Owner / Super Admin portal screens
- [ ] Employee / Manager portal screens
- [ ] Accessible, responsive layouts and interactions

## 2. Owner customization center
- [ ] Branding, logo, favicon and tagline manager
- [ ] Theme and dashboard color manager
- [ ] Homepage section builder and ordering
- [ ] Banner, service and category photo upload/replace/delete manager
- [ ] Mechanic profile photo approval and upload/replace/delete manager
- [ ] Category, subcategory and service manager
- [x] Owner dashboard supports local preview edits for service/subcategory base prices; persistent active catalog price replacement remains pending
- [ ] On a price change, replace the active catalog price: the old price must no longer appear as the current price for new bookings
- [x] Owner dashboard preview supports sample mechanic price proposal review/approve/reject and Owner-specific price overrides; live mechanic-to-Owner proposal sync remains pending
- [ ] Owner-approved mechanic-specific price becomes the active applicable price for that mechanic; superseded price is no longer offered for new bookings
- [ ] Customer sees only the latest applicable Owner-approved price before booking, not superseded prices
- [ ] Lock the agreed price on confirmed bookings; later price edits must not alter that already-confirmed booking
- [ ] Retain old/new price in internal audit/history only for accountability; do not show it as an active customer price
- [ ] Price change history: old/new price, actor, timestamp and approval status
- [ ] Pricing, fees and tax manager
- [ ] Commission rules with validation/effective dates
- [ ] Booking, time-slot and assignment rules
- [ ] Cancellation and refund policies
- [ ] Location and service-area manager
- [ ] Mechanic approval and management
- [ ] Employee accounts, roles and permissions
- [ ] Coupons, offers and referrals
- [ ] Notification and message templates
- [ ] CMS pages, language and support settings
- [ ] Reports, dashboard widgets and app settings
- [ ] Save / Preview / Cancel / Restore version controls
- [ ] Audit logs, rollback and sensitive-change confirmation

## 3. Backend and database
- [ ] Inspect and select/confirm PocketBase architecture
- [ ] Collections, relations, indexes and validation
- [ ] Database access rules and server-side authorization
- [ ] Persist services, active pricing, mechanic-specific approved prices, price history, photos and owner settings (pricing service interface added; PocketBase collections/rules and trusted approval endpoint remain pending)
- [ ] Persist users, addresses, bookings and job events
- [ ] Store a confirmed-booking price snapshot for invoice/settlement records; never use it as the active catalog price for future bookings
- [ ] Backups and restore procedure

## 4. Authentication and security
- [ ] Customer mobile OTP signup/login and resend
- [ ] Password reset email flow where applicable
- [ ] Mechanic onboarding, document review and approval
- [ ] Owner-only account provisioning; no public owner signup
- [ ] Employee invite and permission assignment
- [ ] Protected APIs and role-based access controls
- [ ] Server-side authorization for price edits, mechanic price proposals/approvals and photo moderation (client proposal submission/read service coded; trusted approval endpoint pending)
- [ ] Session expiry, rate limits and secure password handling
- [ ] Audit logs and re-authentication for sensitive actions
- [ ] Security testing

## 5. Booking and job lifecycle
- [ ] Service/problem/address/time booking flow
- [ ] Mechanic availability and service-area matching
- [ ] Accept/reject job requests
- [ ] Customer receives assigned mechanic details
- [ ] First arrival OTP verified on backend before work starts
- [ ] Extra-work request and customer approval
- [ ] Second completion OTP verified on backend
- [ ] Completion invoice, payment record and rating
- [ ] Cancellation, complaints and dispute handling

## 6. Finance and payment
- [ ] 20% company / 80% mechanic calculations
- [ ] Separate company and mechanic ledgers
- [ ] Separate refundable ₹2,000 mechanic security deposit ledger (PocketBase persistence and trusted collection/refund processing pending)
- [ ] Cash payment reconciliation
- [ ] Razorpay or Cashfree integration (Owner/provider approval)
- [ ] Server-side payment verification and webhooks
- [ ] Split settlement where provider supports it
- [ ] Mechanic payouts, refunds and failed-payment handling
- [ ] Immutable transaction records and receipts

## 7. Location, notifications and operations
- [ ] All-India geography and pincode coverage
- [ ] GPS permission and mechanic live tracking
- [ ] Maps/navigation integration
- [ ] Booking and status notifications
- [ ] SMS/email/WhatsApp providers as approved
- [ ] Support, complaints, ratings and feedback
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
- [ ] Mechanic proposal-to-Owner shared workflow and persistent pricing writes (client read/submit service committed; PocketBase schema/rules and trusted approval transaction pending).
- [ ] Backend, authentication, OTP, pricing persistence/approval, photo storage, mechanic deposit ledger persistence/payment verification, payment and GPS integrations.
- [ ] Production security and end-to-end testing.

## Owner approvals required before external integrations
- Payment provider/account and commercial activation.
- SMS/WhatsApp/email provider and approved templates/credentials.
- Maps/GPS provider and applicable billing.
- Production deployment and public launch.
