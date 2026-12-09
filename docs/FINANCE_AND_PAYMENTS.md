# FixKaro finance, wallets and payment integration

All amounts are stored as integer paise (₹1 = 100 paise). The finance ledger is append-only from clients and the refundable mechanic deposit is a separate liability ledger.

## Business split
- FixKaro commission: 20% (2,000 basis points).
- Mechanic earning: 80%.
- Split is calculated on the verified paid booking amount using integer paise.
- Historical ledger entries are not recalculated when a future commission rule changes.
- Company and mechanic wallet entries are separate records in `finance_ledger`.
- A mechanic's refundable ₹2,000 deposit stays in `mechanic_deposit_ledger` and is never included in earnings or payout balance.

## Code added
- `pb_migrations/1765300400_fixkaro_finance_ledger.js`: creates immutable finance ledger, cash reconciliation, payment order, payout request and provider webhook inbox collections. Existing core migration owns `mechanic_deposit_ledger`.
- `pb_hooks/finance_operations.pb.js`: mechanic wallet read, Owner finance summary, 20/80 settlement, cash commission remittance recording, Owner deposit/refund ledger entries and mechanic payout requests with Owner review.
- `pb_hooks/payment_gateway.pb.js`: server-side Cashfree and Razorpay order creation and authoritative provider API status fetch. Credentials are read only from server environment.
- `src/services/finance.ts`: authenticated client helpers for wallets, payout requests, settlement, deposit entries and cash reconciliation.
- `src/services/bookings.ts`: customer payment-order and payment-verification helpers.
- Mechanic Earnings screen reads the trusted mechanic wallet ledger and can submit a payout request.

## Server environment (never use VITE_ prefixes)
Set these on the PocketBase server:
- `FIXKARO_PUBLIC_URL=https://fixkaro.in` (or the actual HTTPS public site URL)
- `FIXKARO_CASHFREE_APP_ID`
- `FIXKARO_CASHFREE_SECRET`
- `FIXKARO_CASHFREE_ENV=sandbox` (use `production` only after Owner approval and merchant activation)
- `FIXKARO_RAZORPAY_KEY_ID`
- `FIXKARO_RAZORPAY_KEY_SECRET`
- Existing booking OTP delivery also needs `FIXKARO_SMS_WEBHOOK_URL`, `FIXKARO_SMS_WEBHOOK_TOKEN`, and `FIXKARO_OTP_PEPPER`.

## Finance routes
- `GET /api/fixkaro/finance/wallet/mine`: mechanic's own 80% earning wallet.
- `GET /api/fixkaro/owner/finance/summary`: Owner company ledger balance and mechanic wallet totals.
- `POST /api/fixkaro/owner/bookings/{id}/settle`: Owner settles a completed, payment-confirmed booking into the two wallets.
- `POST /api/fixkaro/owner/cash-reconciliation/{id}/record`: Owner records actual commission remittance received from a mechanic.
- `POST /api/fixkaro/owner/mechanics/{id}/deposit-entry`: Owner records a deposit/refund only after verifying the external payment/refund receipt.
- `POST /api/fixkaro/mechanic/payouts/request`: mechanic requests a payout from positive wallet balance only.
- `POST /api/fixkaro/owner/payouts/{id}/review`: Owner approves/rejects a payout request; approval does not itself transfer money.

## Payment routes
- `POST /api/fixkaro/bookings/{id}/payment-order`: customer-owned booking only; creates a server-side Cashfree or Razorpay order using the server-calculated booking amount.
- `POST /api/fixkaro/bookings/{id}/payment-verify`: server fetches payment/order status from the provider and confirms exact amount before marking the booking paid. Successful verification issues the second completion OTP.

Cashfree uses the documented server Create Order API and Fetch Payments API (API version 2025-01-01). Razorpay uses its Orders API and fetches the order to verify `status=paid` and the exact `amount_paid`. A browser redirect or client-supplied status never proves payment. Sources: Cashfree official Dev Studio, https://www.cashfree.com/devstudio/preview/pg/web/checkout and https://www.cashfree.com/devstudio/preview/pg/tools/webhookVerification; Razorpay Orders API, https://razorpay.com/docs/api/orders/create/ and webhook validation guidance, https://razorpay.com/docs/webhooks/validate-test/.

## Not yet live / not yet implemented
- PocketBase migration and hooks have not been applied or executed against the actual server. Verify the PocketBase JSVM APIs and schema compatibility before enabling these routes.
- Customer-facing Cashfree JS checkout / Razorpay Checkout launch UI is not yet connected to these order helpers.
- Signed Cashfree and Razorpay webhook receivers and durable idempotent event processing are not yet implemented. The current payment verification route fetches status from the provider API when the customer returns.
- Automatic split settlement to bank accounts is not implemented. The current split creates internal wallet ledger credits only. Marketplace/sub-merchant onboarding and provider-specific split settlement require an approved provider product/account.
- Payout execution is not implemented: requests and Owner approval are stored, but bank/UPI transfers remain manual.
- Refund API execution, partial refunds, dispute/reversal handling and refund webhooks are not implemented.
- Cash reconciliation UI is not connected in Owner dashboard. The trusted API exists; Owner must verify and record actual commission remittance.
- Deposit UI is still preview-only. The trusted ledger endpoint exists, but Owner dashboard is not yet connected to it and does not collect money. Deposit collection/refund receipt must be independently verified before the endpoint is used.
- No sandbox, concurrency, signature, migration, security or end-to-end test has passed for this finance work yet.

## Required rollout order
1. Back up PocketBase and apply migrations on a staging copy.
2. Deploy hooks and inspect PocketBase startup logs.
3. Configure sandbox credentials and HTTPS return URL.
4. Add checkout launch UI and signed webhook processing.
5. Test successful, failed, pending, duplicate, wrong-amount, refund and retry cases.
6. Test 20/80 ledgers, cash remittance, duplicate settlement prevention, deposit over-collection prevention and payout balance protection.
7. Obtain provider marketplace/payout product approval and Owner approval before live keys, split settlement, refunds or automatic payouts.
