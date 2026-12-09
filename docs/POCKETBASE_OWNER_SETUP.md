# PocketBase setup — Owner Control Center

## Required environment
Copy `.env.example` to `.env.local` and set `VITE_POCKETBASE_URL` to the HTTPS URL of the FixKaro PocketBase instance. Never put a PocketBase superuser token or admin credential in a `VITE_*` variable.

## Required authenticated account model
The authenticated Owner account must expose a `role` field with the exact value `owner`. Do not provide public Owner signup. Create the first Owner account through a trusted server-side/admin setup process, then use the normal authenticated session in the app.

## Collections used by the Owner settings service

### `app_settings`
Fields:
- `key`: text, required, unique; the global record uses `global`.
- `config`: JSON, required.
- `revision`: number, required.
- `updatedBy`: text (authenticated Owner record ID).

Rules for list, view, create and update:
`@request.auth.id != "" && @request.auth.role = "owner"`

Delete rule: locked (null). Do not expose delete to the browser.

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

## Mechanic refundable security deposit ledger

Create a PocketBase collection named `mechanic_deposit_ledger`. This is a separate refundable liability ledger; never combine it with mechanic job earnings, the 80% wallet balance, FixKaro's 20% commission, or payout balance.

Suggested fields:
- `mechanic`: relation to the mechanic/user record, required.
- `entryType`: select, required; allowed values `deposit` and `refund`.
- `amountPaise`: number, required, positive integer paise (₹2,000 = 200000 paise).
- `reason`: text, required.
- `reference`: text, required and unique for each collection/refund event.
- `recordedBy`: relation/text for the trusted Owner or server actor.
- `created`: PocketBase creation timestamp.

Access rules:
- Mechanic list/view: only records where `mechanic = @request.auth.id` (adapt relation path if mechanics use a separate profile collection).
- Owner list/view: Owner role only.
- Client-side create/update/delete: locked. Deposit collections and refunds must be written by a trusted server-side process or an authorized Owner operation after verifying payment/refund status. Never let a mechanic edit their own ledger.
- No update/delete of ledger entries; corrections use a separately audited compensating entry through a trusted server process.

Business rules:
- Required target is exactly ₹2,000 per mechanic, stored as 200000 integer paise.
- Partial collection may be recorded; outstanding amount is target minus total collected.
- Do not collect more than ₹2,000 in total unless a future policy is explicitly approved.
- Refunds must be positive and cannot exceed the current refundable balance.
- The deposit remains refundable and is not spendable earnings or payout money.
- Maintain an auditable reference for every deposit/refund; do not infer payment success from a browser button click.
- A mechanic is deposit-complete only when the verified collected balance reaches ₹2,000. Any operational rule that blocks job acceptance pending deposit must be enforced server-side and explicitly configured.

## Important security notes
- PocketBase collection rules are the security boundary; hiding buttons in React is not authorization.
- Keep payment credentials, SMS secrets, admin credentials and server tokens out of browser code and environment variables prefixed with `VITE_`.
- The current frontend settings service is only the first persistence slice. Before production, add server-side validation for allowed config keys, commission totals, immutable finance records, audit consistency and version rollback.
- The deposit domain calculations currently exist in frontend-shared TypeScript only; they are not a payment integration or persisted ledger. The PocketBase collection and trusted write process still need implementation and testing.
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

The current `src/services/pricing.ts` client service supports authenticated reads and mechanic proposal submission only. Approval and booking-snapshot writes intentionally fail closed until a trusted server endpoint is implemented. The frontend service is not a substitute for PocketBase collection rules, server hooks, transactions or integration tests.
