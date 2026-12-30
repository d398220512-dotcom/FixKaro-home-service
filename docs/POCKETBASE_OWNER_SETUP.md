# PocketBase setup — Owner Control Center

## Required environment
Copy `.env.example` to `.env.local` and set `VITE_POCKETBASE_URL` to the HTTPS URL of the FixKaro PocketBase instance. Never put a PocketBase superuser token or admin credential in a `VITE_*` variable.

## Required authenticated account model
The authenticated Owner account must expose a `role` field with the exact value `owner`. Do not provide public Owner signup. Create the first Owner account through a trusted server-side/admin setup process, then use the normal authenticated session in the app.

## Owner access-control deployment checklist

- Keep the `users` auth collection closed to public self-registration. Create exactly one Owner account manually through a trusted PocketBase admin/server process; do not add a public Owner signup route or UI.
- Do not allow clients to change their own `role` field. Lock role updates to a trusted admin process. The Owner account must have the exact server-side role value `owner`.
- Configure the Owner auth collection's list/view rules to expose only the minimum required account data. Do not grant general users the ability to list Owner accounts. Configure create/update/delete rules to prevent public account creation, privilege escalation, or deletion of the Owner account.
- Every Owner API route must call `$apis.requireAuth()` and independently check `e.auth.get("role") === "owner"` on the server. The React route/hostname check and client-side `authorized` state are navigation conveniences, not security boundaries. Verify this for settings, finance, payout, deposit, cash reconciliation and price-management routes.
- Put `owner.fixkaro.store` behind Cloudflare Access with an allow policy for the Owner's verified identity only. Require MFA/passkey at the identity provider and block bypass paths to the origin; verify direct-origin access is not publicly reachable.
- Configure rate limiting and abuse protection for PocketBase auth endpoints at the edge/server. Use generic login errors, HTTPS only, secure session/token handling, and a tested recovery procedure. The current Owner login screen is email/password only; it does not implement passkey/2FA or rate limiting.
- Keep offline recovery codes in a secure location accessible to the Owner only. Test account recovery and emergency lockout without weakening the one-Owner policy.
- Before production, test unauthenticated, Customer, Service Partner, and Owner sessions against every Owner endpoint; attempt role-field self-promotion and direct collection writes; verify all are denied. Also test Cloudflare Access bypass and login rate limits.

## Collections used by the Owner settings service

### `app_settings`
Fields:
- `key`: text, required, unique; the global record uses `global`.
- `config`: JSON, required.
- `revision`: number, required.
- `updatedBy`: text (authenticated Owner record ID).

Rules for list and view:
`@request.auth.id != "" && @request.auth.role = "owner"`

Create/update/delete rules: locked (null). The browser must not write this collection directly. The trusted `POST /api/fixkaro/owner/settings/save` route is the only settings writer; it validates the Owner role, allowed configuration keys, commission split and deposit target, checks the expected revision again inside a transaction, and appends the audit entry in the same transaction.

### `audit_logs`
Fields:
- `actor`: text, required.
- `action`: text, required.
- `entity`: text, required.
- `entityId`: text.
- `revision`: number.
- `summary`: text.

Rules:
- List/view: Owner-only using the same rule above.
- Create: Owner-only using the same rule above.
- Update/delete: locked (null), so audit entries are append-only from the client.

## Owner settings save API

Install `pb_hooks/owner_settings.pb.js` alongside the other PocketBase hooks. The `app_settings` and `audit_logs` collections described above must exist before loading the hook. The route is Owner-role protected on the server; it does not replace Cloudflare Access, rate limiting, MFA or collection API rules. Verify that direct client create/update/delete requests to `app_settings` are denied, while the route can save settings and append the audit row in one transaction. Verify stale revisions are rejected without changing either record.

## Owner finance summary limits

`GET /api/fixkaro/owner/finance/summary` returns the company wallet balance, the currently configured company/Service Partner commission percentages, and Service Partner wallet balances aggregated from up to 10,000 finance-ledger rows. It reports `servicePartnerLedgerMayBeTruncated: true` when the query reaches that limit. The Owner dashboard must display a warning and must not present capped totals as a complete financial report. Before launch or when the ledger approaches the cap, implement server-side pagination or a maintained, transactionally updated balance summary and reconcile it against the immutable ledger. Company balance calculation currently has the same 10,000-row cap in `fkFinanceBalance`; add an equivalent completeness signal/pagination before treating company totals as complete at scale.

## Service Partner refundable security deposit ledger

Create a PocketBase collection named `mechanic_deposit_ledger` (legacy internal collection name). This is a separate refundable liability ledger; never combine it with Service Partner job earnings, the 80% wallet balance, FixKaro's 20% commission, or payout balance.

Suggested fields:
- `mechanic`: relation to the mechanic/user record, required.
- `entryType`: select, required; allowed values `deposit` and `refund`.
- `amountPaise`: number, required, positive integer paise (₹2,000 = 200000 paise).
- `reason`: text, required.
- `reference`: text, required and unique for each collection/refund event.
- Add a database-level unique index on `mechanic_deposit_ledger.reference`; the route-level duplicate lookup is not sufficient protection against simultaneous requests.
- `recordedBy`: relation/text for the trusted Owner or server actor.
- `created`: PocketBase creation timestamp.

Access rules:
- Mechanic list/view: only records where `mechanic = @request.auth.id` (adapt relation path if mechanics use a separate profile collection).
- Owner list/view: Owner role only.
- Client-side create/update/delete: locked. Deposit collections and refunds must be written by a trusted server-side process or an authorized Owner operation after verifying payment/refund status. Never let a mechanic edit their own ledger.
- No update/delete of ledger entries; corrections use a separately audited compensating entry through a trusted server process.

Business rules:
- The Owner entry route trims and validates the reason and receipt reference, limits the reason to 900 characters and the reference to 150 characters, rejects control characters in the reference, and accepts only positive integer paise amounts.
- The route recalculates the refundable balance inside a transaction, rejects refunds above the current balance, rejects deposits above the current configured target, and rejects a duplicate receipt reference. A unique database index is still required to protect against concurrent duplicate submissions; transaction re-reads alone are not a substitute for the index.
- Test concurrent duplicate deposit requests, concurrent refunds that together exceed the refundable balance, deposits that together exceed the configured target, invalid/oversized references, and refund-after-deposit balance/outstanding calculations. Confirm only one row is created for a reused reference. The Owner must independently verify the collection or refund receipt; this endpoint records the ledger entry and does not collect or transfer money.
- The required target is read by the trusted finance hook from `app_settings` record `key = "global"`, field `config.securityDeposit`, in whole rupees. The hook converts it to integer paise for ledger checks.
- If the global settings record or `securityDeposit` value is not present, the server falls back to ₹2,000 (200000 paise). A configured value must be a whole number from ₹0 through ₹10,000,000.
- Partial collection may be recorded; outstanding amount is the current target minus the current refundable balance (verified deposits less refunds). A refund therefore increases the amount still outstanding.
- Do not collect more than the currently Owner-configured target. The server re-reads the target during the transaction before accepting a deposit.
- Refunds must be positive and cannot exceed the current refundable balance.
- The deposit remains refundable and is not spendable earnings or payout money.
- Maintain an auditable reference for every deposit/refund; do not infer payment success from a browser button click.
- A Service Partner is deposit-complete only when the verified collected balance reaches the current Owner-configured target. Any operational rule that blocks job acceptance pending deposit must be enforced server-side and explicitly configured.


### Owner deposit ledger API

The finance hook exposes `GET /api/fixkaro/owner/deposits` to authenticated Owner accounts only. It returns the current configured target and per-Service-Partner totals (verified deposits, refunds, refundable balance, outstanding amount) with the ledger entries needed by the Owner dashboard. The endpoint is read-only; collection and refund entries are written through `POST /api/fixkaro/owner/mechanics/{id}/deposit-entry` after the Owner independently verifies the receipt.

The Owner dashboard loads this ledger on entry and provides a manual refresh. It does not invent a Service Partner ID or show local sample ledger entries. The API returns internal relation IDs because the current ledger schema only guarantees a relation to the user record; a display name can be joined only after the actual account/profile schema is confirmed.

For the `mechanic_deposit_ledger` collection, create a unique database index on `reference` (for example, a unique index over the `reference` field) in addition to the field's required validation. The hook also checks for an existing reference inside its transaction, but the database unique index is the final protection against simultaneous duplicate submissions. Keep Owner list/view access restricted to Owner accounts and lock all client-side create/update/delete rules.

The Owner deposit endpoint currently reads up to 10,000 ledger rows per request. If the ledger grows beyond that, add server-side pagination or a summary collection before that threshold; do not silently treat a truncated ledger as a complete financial history. The Service Partner deposit endpoint returns only the latest 500 entry details, but calculates the balance separately from up to 10,000 ledger rows so older entries are not omitted from the displayed balance. Add pagination or a maintained summary before either ledger exceeds its read cap.

### Payout completion duplicate protection

For `payout_requests`, require a positive integer `amountPaise`, a valid Service Partner relation, and a controlled status transition. The completion route accepts only `approved` or `processing`, validates the payout amount and a 1–150 character transfer reference, checks that the reference is not already used, reserves other open requests, then records one deterministic finance-ledger reference (`payout:<payout-id>:debit`) and marks the payout paid in the same transaction.

Add a unique database index on `finance_ledger.reference` (as above) and a unique index for non-empty `payout_requests.providerReference` values, so concurrent completion requests cannot reuse a transfer reference. If the database/index strategy cannot support a partial unique index, use a nullable field for unrecorded provider references and verify that the chosen PocketBase/SQLite index permits multiple nulls. Keep payout request create/update/delete locked to clients; only trusted routes may write these records.

Test two simultaneous completion requests for one payout, two different payouts using the same transfer reference, insufficient unreserved balance, invalid amount, and retry after a successful completion. Confirm only one debit ledger row and one paid transition exist. The route records a transfer after the Owner independently verifies the bank/UPI payment; it does not initiate a transfer.

### Finance settlement collections and duplicate protection

Create `finance_ledger` with the fields used by the finance hook: `user` (relation), `walletType`, `entryType`, `amountPaise` (positive integer), `currency`, `reference`, `sourceType`, `sourceId`, `description`, and `effectiveAt`. Lock client-side create/update/delete. Add a **unique database index on `finance_ledger.reference`**. The hook's lookup-before-create makes repeated sequential requests idempotent, while the unique index is the final protection against concurrent duplicate credits/debits.

Create `cash_reconciliations` with a required `booking` relation, `mechanic` relation, `recordedBy`, `grossAmountPaise`, `companyCommissionPaise`, `mechanicSharePaise`, `companyRemittedPaise`, `status`, unique `reference`, `note`, and `reconciledAt`. Add a **unique database index on `booking`** and another on `reference`. Lock client-side create/update/delete; only the trusted finance hook should create or update these records. The settlement hook rejects a second cash settlement for the same booking and stores the commission amounts calculated at the original settlement, so later Owner commission changes do not rewrite an existing cash due.

Before launch, verify that the unique indexes exist in the actual PocketBase database and run concurrent duplicate-settlement and duplicate-remittance tests. A source-code check alone does not prove database-level protection. The remittance route also accepts entries only while a reconciliation is pending or partially remitted, validates the stored commission/remitted totals as safe integer paise, and rejects an amount above the remaining due. A completed reconciliation cannot accept another remittance.

## Important security notes
- PocketBase collection rules are the security boundary; hiding buttons in React is not authorization.
- Keep payment credentials, SMS secrets, admin credentials and server tokens out of browser code and environment variables prefixed with `VITE_`.
- Owner settings saves use the trusted `POST /api/fixkaro/owner/settings/save` hook. It validates allowed config keys, requires company and Service Partner shares to total 100%, validates the whole-rupee security deposit, checks the expected revision inside a transaction, and appends an audit entry atomically. The frontend must not have direct create/update access to `app_settings`. Version rollback and live integration tests remain separate work.
- The trusted finance hook reads `app_settings.config.companyShare` when settling completed bookings, defaults to 20% only when no global setting exists, validates the configured whole-number percentage from 0 through 100, and calculates the Service Partner share as the remainder. Deposit/refund ledger bounds are enforced server-side. This does not collect payments automatically; an Owner must independently verify the receipt before recording a ledger entry. Live PocketBase collection configuration and end-to-end tests are still required.
- The UI must not be treated as production-ready until the collections, auth role, HTTPS endpoint and collection rules have been configured and tested.


## Pricing records and safe approval workflow

Create a collection named `price_records` with these fields:
- `categoryId`: required text; stable service category key.
- `serviceId`: required text; stable subcategory/service key.
- `amountPaise`: required number; positive integer paise (never floating-point rupees).
- `source`: required select: `catalog` or `mechanic`.
- `status`: required select: `pending`, `approved`, `rejected`, `superseded`.
- `mechanic`: optional relation to the mechanic/user record; required for mechanic proposals.
- `reason`: optional text; required by the application for mechanic proposals.
- `approvedBy`: optional relation/text identifying the approving Owner.
- `effectiveAt`: optional date; required for approved records.
- PocketBase `created` timestamp.

Access rules (adapt relation names to the actual account schema):
- List/view: Owner can read all records; a mechanic can read only records where `mechanic = @request.auth.id`; customer reads should be limited to approved records by the trusted customer pricing API or a carefully tested public rule.
- Create: mechanics may create only their own pending mechanic proposals. Enforce `@request.auth.role = "mechanic" && mechanic = @request.auth.id && source = "mechanic" && status = "pending"`; deny client-supplied `approvedBy` and `effectiveAt` values with field validation/hooks where available.
- Update/delete: locked for browser clients. Do not let the browser set `status = "approved"`, change an active price, or supersede another record.

Trusted server-side Owner approval operation:
1. Authenticate and authorize the Owner on the server (do not trust a client-supplied role or Owner ID).
2. Validate that the proposal is pending and amount/category/service are valid.
3. In one transaction, create the Owner-approved active price (global or mechanic-specific), record the Owner and effective date, and supersede the prior active record for the same scope when the new record takes effect.
4. Append an immutable audit entry with old/new amount, scope, actor, timestamp and approval outcome.
5. Reject proposals by changing status only through the same trusted operation and record the reason.
6. Customer pricing must resolve the latest effective approved record; a mechanic-specific record takes precedence over the global catalog price. Never expose superseded prices as current.
7. At booking confirmation, the trusted booking API copies the selected approved amount and price record ID into an immutable booking price snapshot. Later catalog changes must not alter that booking.

`src/services/pricing.ts` now calls the trusted routes listed below for Service Partner proposals, Owner price changes and proposal review. The booking price-snapshot function is available for integration with a real confirmed-booking flow; the current demo booking form is not yet that flow. The frontend service is not a substitute for PocketBase collection rules, server hooks, transactions or integration tests.


## Pricing API collections — required before enabling live pricing

The trusted routes in `pb_hooks/pricing.pb.js` require these PocketBase collections. Create them before deploying the hook. Use the exact collection and field names below; relation targets must match the actual authenticated user collection in this installation.

### `price_records` (base collection)
- `categoryId`: text, required.
- `serviceId`: text, required.
- `amountPaise`: number, required; positive integer only.
- `source`: select, required: `catalog`, `mechanic`.
- `status`: select, required: `pending`, `approved`, `rejected`, `superseded`.
- `mechanic`: relation to the authenticated users/mechanics collection, optional, single relation.
- `reason`: text, optional.
- `approvedBy`: text (Owner record ID), optional.
- `effectiveAt`: date, optional.
- Index: `(categoryId, serviceId, status, effectiveAt)`; add an index for `(mechanic, status)`.

Lock all built-in create/update/delete rules for this collection. The custom routes create proposals and make approval/price changes. Do not let clients write approved records directly. For direct reads, Owner can list all; mechanics can list only their own proposals; customers should use `GET /api/fixkaro/prices/active`.

### `booking_price_snapshots` (base collection)
- `booking`: required single relation to `bookings`, unique (one snapshot per booking).
- `priceRecord`: required single relation to `price_records`.
- `customer`: required relation to authenticated users.
- `mechanic`: required relation to authenticated users/mechanics.
- `categoryId`, `serviceId`: required text.
- `amountPaise`: required number (positive integer).
- `agreedAt`: required date.
- Index/unique constraint: one row per `booking`.

Lock create/update/delete/list/view built-in API rules. The custom snapshot route is the only writer. The hook rejects all built-in update/delete requests, and a transaction prevents duplicate snapshots. The booking record must expose `customer`, `mechanic`, `categoryId`, `serviceId` and `status`; the status must be exactly `confirmed` before a snapshot is created. The route verifies that the authenticated customer owns the booking, the assigned mechanic matches, and the approved price matches the booking category/service. Adapt the hook only if the real booking schema uses different names, and test ownership checks before launch.

### `audit_logs` additions
The existing collection must allow the trusted hook to append `actor`, `action`, `entity`, `entityId`, and `summary`. Keep update/delete locked. Owner-only list/view. The `summary` field stores structured JSON text containing the price scope, old/new amount, effective date and outcome. Do not expose this history on the customer catalogue.

## Routes provided by `pb_hooks/pricing.pb.js`
- `POST /api/fixkaro/prices/propose` — authenticated mechanic submits a pending proposal; server derives mechanic identity.
- `POST /api/fixkaro/prices/owner-change` — authenticated Owner creates a global or mechanic-specific approved price; prior price is superseded in the same database transaction.
- `POST /api/fixkaro/prices/{id}/approve` and `/reject` — authenticated Owner reviews pending proposals; changes and audit records are transactional.
- `GET /api/fixkaro/prices/active` — returns effective approved records only; never pending, rejected or superseded records.
- `POST /api/fixkaro/bookings/price-snapshot` — the customer owning a confirmed booking freezes the currently approved applicable price; duplicate snapshots are rejected and snapshots cannot be updated/deleted through record APIs.

The web client now calls these routes for Owner price changes, mechanic proposals and approval/rejection. Customer booking UI reads only the active approved price endpoint. The snapshot client function is ready for the booking confirmation flow, but the existing demo booking form is not yet a real confirmed-booking flow.

## Deployment and verification sequence
1. Confirm the deployed PocketBase server version and the actual auth collection/relation IDs. The frontend dependency version does not establish the server version.
2. Create the collections/fields/indexes above and set restrictive API rules.
3. Back up the PocketBase database.
4. Copy `pb_hooks/pricing.pb.js` beside the PocketBase executable into `pb_hooks/`.
5. Restart PocketBase and inspect server logs for hook parse/load errors.
6. Configure `VITE_POCKETBASE_URL` and test with separate Owner, Service Partner (legacy role value `mechanic`) and Customer accounts.
7. Test Owner global price change, mechanic-specific price change, mechanic proposal, approval, rejection, customer filtering, superseding and immutable confirmed-booking snapshots.
8. Verify that direct browser CRUD attempts against price_records and booking_price_snapshots are denied.
9. Verify audit rows for every price change and review.
10. Do not enable live customer bookings until these checks pass.

**Important:** The repository code and build do not create the live PocketBase collections or deploy `pb_hooks`. This project does not currently have the PocketBase instance URL, account schema, or server access configured in the repo. Live persistence becomes active only after the setup above is applied and integration-tested.
