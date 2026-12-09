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

## Important security notes
- PocketBase collection rules are the security boundary; hiding buttons in React is not authorization.
- Keep payment credentials, SMS secrets, admin credentials and server tokens out of browser code and environment variables prefixed with `VITE_`.
- The current frontend settings service is only the first persistence slice. Before production, add server-side validation for allowed config keys, commission totals, immutable finance records, audit consistency and version rollback.
- The UI must not be treated as production-ready until the collections, auth role, HTTPS endpoint and collection rules have been configured and tested.
