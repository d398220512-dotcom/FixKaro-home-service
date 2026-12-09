# FixKaro authentication, KYC and access-control setup

## Authentication architecture

- Auth collection: `users`; roles: `customer`, `mechanic`, `owner`, `employee`.
- No public Owner or Employee signup. Owner provisions those accounts using a trusted admin process.
- Customer phone OTP endpoints are in `pb_hooks/auth_security.pb.js`. OTPs expire after 5 minutes, are single-use, limited to 5 attempts, and have a 30-second resend cooldown plus a maximum of 5 requests per phone in 15 minutes.
- OTP values are never returned by the API. The code hash is stored with a server-only pepper. SMS delivery uses a server-side webhook adapter configured with `FIXKARO_SMS_WEBHOOK_URL`, `FIXKARO_SMS_WEBHOOK_TOKEN` and `FIXKARO_OTP_PEPPER`. Configure an approved Indian SMS provider/transactional route behind that adapter; do not put credentials in Vite variables.
- The current OTP verification route proves phone possession only. It deliberately does not mint a PocketBase auth token or silently create an account. Complete the account provisioning/auth-token exchange only after the auth collection's email/phone identity configuration and SMS provider are confirmed.
- Login and signup OTP request: `POST /api/fixkaro/auth/otp/request` with `{phone:"+91...", purpose:"login"|"signup"}`. Resend calls the same endpoint after cooldown. Verify: `POST /api/fixkaro/auth/otp/verify` with `{phone,purpose,otp}`.
- Password reset uses PocketBase's built-in `users.requestPasswordReset(email)` flow. Configure SMTP and verify the reset email/template and single-use token. If the product later chooses phone-only passwordless auth, do not expose email reset as a substitute.

## Mechanic KYC and Owner approval

- Store KYC document files in a dedicated private collection, not in public mechanic profile file fields.
- Do not store Aadhaar/PAN numbers, full identity document values, or sensitive KYC contents in audit summaries. Collect only legally necessary data and restrict retention.
- Owner review route: `POST /api/fixkaro/mechanics/{profileId}/kyc/review`, body `{decision:"approved"|"rejected"|"pending", reason:"..." }`.
- Only Owner can decide. The route records an audit event and resets public profile-photo approval. A rejected or pending mechanic must not receive jobs or appear as an approved public profile.
- This first implementation records review status only. Private document upload, verification vendor, retention/deletion policy and KYC compliance review remain to be integrated.

## Employee roles

Employee departments are Owner-assigned: `bookings`, `support`, `mechanic_operations`, `finance`, `marketing`. Employees cannot self-assign departments or grant permissions.
`GET /api/fixkaro/employee/access` returns server-derived permissions only for active employee profiles. Finance staff are read/reconciliation only; payout approval remains Owner-only.
Every business API must enforce the department permission server-side; a role menu or hidden button is not a security boundary.

## Password reset and SMTP

Use PocketBase built-in auth password reset. Configure SMTP from PocketBase Admin UI/server configuration, use a branded template, and test expiry, single-use behavior, unknown-email response behavior and rate limits. Never expose SMTP credentials to browser code.

## Required collection migration

The auth migration adds:
- `users.phone` (unique, verified phone identity)
- `auth_challenges` (phone, purpose, codeHash, expiresAt, attempts, consumed)
- `mechanic_kyc_documents` (private files and review status; Owner-only access)
- `employee_profiles` remains Owner-managed and role assignment is trusted-server only.

Before applying: verify the actual `users` auth collection fields, existing phone field, PocketBase version, and SMTP/SMS provider setup. Back up first. The migration fails if the auth schema conflicts.

## Server-side access control

- `users.role` is server/admin managed. Clients cannot change their own role.
- `mechanic_profiles.approvalStatus`, `kycStatus`, and `profilePhotoApproved` are Owner-controlled.
- Employee profile creation/department/status are Owner-controlled.
- Booking writes remain locked to ordinary clients until the trusted booking API is implemented.
- KYC documents are private; Owner-only list/view and no client update/delete.
- Audit logs are append-only and Owner-readable.
- All privileged writes go through authenticated hooks; test cross-user record IDs and role escalation attempts.

## Deployment and verification

1. Confirm PocketBase version, auth collection and fields, and server timezone.
2. Take a verified backup.
3. Configure SMS webhook adapter and secrets on the server only.
4. Configure SMTP and test PocketBase password reset.
5. Review and apply migration; install both `pricing.pb.js` and `auth_security.pb.js` in `pb_hooks/`.
6. Restart PocketBase and inspect hook/migration logs.
7. Test Customer, Mechanic, Owner and Employee accounts separately.
8. Verify OTP expiry, resend cooldown, attempt limit, no plaintext OTP, no token leakage, password reset, KYC approval, employee department scopes and direct API denial.
9. Do not enable live login until OTP account provisioning and token exchange have been implemented and tested end-to-end.
