# FixKaro Owner security deployment checklist

Status: implementation guidance only. These controls are NOT active until applied to the connected PocketBase and Cloudflare accounts and tested.

## 1. PocketBase owner identity

- Keep the existing `users` auth collection only if it is the verified account collection used by the application.
- Add/verify a server-managed `role` field. Only an administrator using PocketBase superuser/admin access may assign `owner`.
- Do not allow an authenticated user to create, update, or promote their own role. Do not expose role changes through public signup or profile update endpoints.
- Create exactly one Owner account manually in PocketBase. Do not add public Owner registration.
- Store no Owner password, token, recovery code, or MFA secret in this repository.

## 2. PocketBase API rules

For every Owner-only collection and every Owner-only custom endpoint, enforce authorization on the server. A client-side React check is not an access control.

For collection API rules, use the equivalent of:

```
@request.auth.id != "" && @request.auth.role = "owner"
```

Apply this restriction separately to list, view, create, update, and delete rules for Owner-private collections. Keep public/customer/service-partner collection rules unchanged; do not widen them for the Owner dashboard.

For records that need additional scope checks, combine the Owner condition with the relevant record/tenant constraints. Verify that a non-owner token receives 403 from direct API calls even if it manually calls the endpoint without opening the website.

## 3. Brute-force protection

- Put rate limiting at the reverse proxy/WAF or a server-side auth endpoint in front of PocketBase. Do not rely on browser timers or local storage.
- Suggested starting policy: 5 failed attempts per account within 15 minutes, plus IP-based throttling and progressive cooldown. Avoid permanent lockout that can be abused to deny service.
- Return generic login errors; log security events without logging passwords or tokens.
- Confirm successful sign-in resets the relevant failure counter and that trusted recovery is possible.

## 4. MFA and Cloudflare Access

- Require Cloudflare Access for `owner.fixkaro.store`, with an explicit allowlist for the Owner identity and an enforced MFA policy.
- Protect the PocketBase administrative interface separately; never expose the superuser console publicly.
- If app-level MFA/passkeys are required in addition to Cloudflare Access, configure and verify a supported PocketBase-compatible MFA provider before enabling production access. The current React login page does not implement passkeys or a second factor.
- Test that a direct origin/PocketBase URL cannot bypass the intended Owner access boundary.

## 5. Verification before production

1. Anonymous request to every Owner API: denied.
2. Customer account request to every Owner API: denied.
3. Service Partner account request to every Owner API: denied.
4. Owner account request: permitted only for intended Owner operations.
5. Customer and Service Partner login, booking, and portal flows: unchanged.
6. Repeated failed login attempts: throttled server-side.
7. Cloudflare Access: blocks non-allowlisted identities and requires MFA.
8. Logout and session revocation: verified.
9. Review PocketBase audit logs and Cloudflare Access logs.

## 6. Current implementation boundary

The React Owner Login checks the refreshed PocketBase auth record for `role === "owner"`. This is a user-interface gate only. It does not secure PocketBase APIs by itself. Do not merge or deploy the Owner dashboard as production-secure until the server-side rules and access controls above are actually configured and tested.
