# FixKaro — Security Rules and Access Policy

**Applies to:** Customer, Mechanic, Owner and Employee portals  
**Default:** deny access unless a specific rule below grants it. A hidden button or frontend role check is never security.

## 1. Identity and account creation
- Every user has one server-controlled role: `customer`, `mechanic`, `owner` or `employee`.
- Public registration may create Customer accounts only. No public Owner or Employee registration.
- Mechanic accounts remain pending until Owner approval and required KYC review.
- Employee accounts, department, active/suspended status and permissions are assigned only by Owner through trusted server operations.
- Users cannot edit their own role, approval status, KYC status, employee department or permissions.
- Login sessions must use HTTPS, secure token storage, expiry and revocation. Never place secrets or admin tokens in browser code.

## 2. Role permissions
| Resource/action | Customer | Mechanic | Employee | Owner |
|---|---|---|---|---|
| Own profile/address | Read and edit own | Read own | Read own | Manage |
| Other users' private data | Deny | Deny | Deny unless scoped | Authorized admin access |
| Browse active services/prices | Read | Read | Read | Create/edit/archive |
| Create booking | Own booking only | Deny | Only booking-ops scope | Manage |
| Booking/job records | Own bookings | Assigned jobs only | Department scope | Manage |
| Arrival/completion OTP | Submit only for own booking | Request/verify only for assigned job through server | No override | Audited support override only if explicitly designed |
| KYC documents | Deny | Upload own through private flow; cannot review | No document access by default | Review |
| Mechanic approval/photo approval | Deny | Deny | No | Approve/reject |
| Employee accounts/roles | Deny | Deny | Cannot grant/change | Manage |
| Commission, wallets, payouts | Own statement only when enabled | Own statement only | Finance read/reconcile only | Manage/approve |
| Security deposit ledger | Deny | Read own | Finance read only | Manage via audited trusted API |
| Audit logs | Deny | Deny | Deny | Read; append only |
| System settings/API secrets | Deny | Deny | Deny | Server-side administration only |

## 3. Employee least-privilege scopes
- `bookings`: booking read and coordination; no payment, KYC or role administration.
- `support`: support cases and responses; no payout or KYC document access.
- `mechanic_operations`: mechanic operations and review-queue metadata; no final KYC approval.
- `finance`: finance read and cash reconciliation; no payout approval, ledger editing or refunds.
- `marketing`: campaign read and draft; no customer private records or financial data.
- Suspended/invited employees have no operational access. Every protected API must check department scope server-side.

## 4. Booking and job integrity
- Customer may create a booking only for themselves and may read only their own bookings.
- Mechanic may read only jobs assigned to their authenticated account.
- Booking assignment, status transitions, job events, cancellation decisions and price snapshots are written through trusted server routes.
- Job events and confirmed price snapshots are append-only/immutable; clients cannot create, edit or delete them directly.
- Arrival OTP is required before work starts. Completion OTP is required to confirm completion. Each OTP is booking-bound, purpose-bound, short-lived, single-use, attempt-limited and verified server-side.
- Never accept a booking ID, mechanic ID, customer ID, price, commission or payment status from the client without checking it against trusted records.
- Do not expose a customer's full address/contact to an unassigned mechanic.

## 5. OTP and password rules
- OTP is generated with a cryptographically secure server-side random source, hashed with a server-only pepper, expires in 5 minutes, allows at most 5 attempts, and is single-use.
- Enforce 30-second resend cooldown and no more than 5 requests per phone in 15 minutes; add IP/device throttling and abuse monitoring before launch.
- Never log, return, email, or store OTP plaintext. SMS credentials and pepper exist only in server environment secrets.
- OTP verification alone is not a login session. Only issue an auth token after account lookup/provisioning and role checks.
- Password reset uses a single-use expiring PocketBase reset token over HTTPS; SMTP must be configured and tested.
- Generic responses should avoid revealing whether a phone/email is registered.

## 6. KYC, privacy and file handling
- KYC files stay in a private collection and are never exposed through public profile endpoints or public file URLs.
- Collect only information necessary for verification. Do not place Aadhaar/PAN numbers or document contents in audit logs, URLs, analytics or support notes.
- Validate file type, size and access server-side; scan uploads before review where a suitable scanner is configured.
- Mechanic profile photos are not customer-visible until Owner approval. KYC approval and photo approval are separate decisions.
- Define retention, deletion, grievance and access-request procedures before collecting real KYC documents.

## 7. Money and audit controls
- Store money as integer paise. Calculate 20% FixKaro / 80% mechanic on the server from the confirmed immutable booking amount.
- Keep the refundable ₹2,000 mechanic security deposit in a separate ledger; it is not commission or spendable wallet balance.
- No client may write wallet, commission, deposit, refund, payout or payment status records.
- Finance employees may read/reconcile only. Owner approval is required for payouts, refunds, deposit deductions and sensitive financial corrections.
- Every privileged change records actor, action, entity, timestamp and reason. Audit logs are append-only and must not contain secrets or sensitive identity data.

## 8. Platform and operational safeguards
- HTTPS only; secure CORS allowlist; validate and normalize all inputs; use parameterized filters; rate-limit authentication and public APIs.
- Keep PocketBase admin credentials, SMS/SMTP/payment keys and webhook secrets on the server only.
- Verify payment webhooks using provider signatures and idempotency keys. Never trust browser redirect success.
- Back up database and uploaded files together, encrypt off-site copies, restrict backup access and test restores.
- Log security events without passwords, OTPs, tokens, full payment details or identity-document contents.
- Apply dependency/security updates and review access logs. Maintain incident response and credential-rotation procedures.

## 9. Mandatory launch tests
- Customer A cannot read or modify Customer B's profile, address or booking.
- Mechanic A cannot read Mechanic B's jobs, KYC files or earnings.
- Unapproved/suspended mechanics cannot appear as available or receive assignments.
- Employee cannot access data/actions outside their assigned department; suspended employee is denied.
- No user can self-promote to Owner, Mechanic or Employee or alter approval flags.
- Direct REST/API calls cannot bypass UI restrictions for booking, pricing, job events, KYC, ledger or audit records.
- OTP expiry, resend cooldown, attempt cap, replay rejection, purpose mismatch and rate limiting all pass.
- Price, commission, deposit and payout tampering attempts are rejected server-side.
- Backup restore, file privacy, webhook signature and session revocation tests pass.

## 10. Current implementation boundary
This document defines the target policy. Existing repository code contains partial PocketBase rules, OTP/KYC/employee hooks and pricing controls, but the live PocketBase server has not been deployed/verified here. Booking/job API enforcement, booking OTPs, full per-endpoint employee scopes, account provisioning/session exchange, private KYC upload, security tests, provider configuration and production deployment remain incomplete. Do not describe the system as production-secure until those checks pass.
