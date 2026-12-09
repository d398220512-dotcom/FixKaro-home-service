# FixKaro PocketBase data model, access control and backup runbook

## Scope and prerequisites

This schema migration adds persistent records for customer, mechanic and employee profiles, addresses, service catalogue, homepage banners/photos, bookings, job events and booking photos. It uses the existing PocketBase auth collection named `users` and its `role` field. Roles are exactly `customer`, `mechanic`, `owner`, `employee`.

**Preflight is mandatory:** confirm the actual PocketBase version, auth collection name, existing collection fields and rules, and take a backup. The migration deliberately stops if `users` is missing or is not an auth collection. It adds a `role` select field only if absent. It does not create public Owner signup or provision Owner accounts.

Run migration from the PocketBase host after reviewing the live schema:
```sh
./pocketbase migrate up
```
PocketBase runs pending JavaScript migrations automatically on `serve` when automigrate is enabled. Prefer an explicit maintenance window and inspect server logs after migration.

## Collections and relations

- `users` (existing auth collection): authentication identity and trusted `role`.
- `customer_profiles.user`, `mechanic_profiles.user`, `employee_profiles.user`: one-to-one profile records related to `users`.
- `customer_addresses.customer` → `users`.
- `service_categories` → `services.category`.
- `bookings.customer`, `bookings.mechanic`, `job_events.actor`, `booking_media.uploadedBy` → `users`.
- `bookings.service` → `services`; `bookings.address` → `customer_addresses`.
- `job_events.booking`, `booking_media.booking` → `bookings`.
- `mechanic_deposit_ledger.mechanic` → `users`.
- Pricing remains in the separately implemented `price_records` and `booking_price_snapshots`; its relations/rules must be reconciled with the live auth collection before deployment.

### Data ownership

- Customers can create/update their own customer profile and addresses; only Owner can delete profile records.
- Mechanics can create their own profile. Owner approves/suspends mechanics and approves profile photos. Public reads are limited to approved mechanic profiles and approved photos.
- Employees cannot self-register; Owner creates/updates employee profiles and assigns department/status.
- Owner alone manages categories, services, banners and employee access.
- Booking create/update/delete are locked to ordinary clients until the trusted booking API is implemented. This intentionally fails closed; the demo booking UI is not live persistence. Booking assignment/status changes must be Owner/server controlled.
- Customer and assigned mechanic can read their booking and job event history. Job events are append-only for clients.
- Deposit ledger and audit log are read-only to clients; only trusted server-side operations write them.
- Booking photos are visible only to the booking parties and Owner. Owner controls deletion.

**Important hardening before launch:** the current migration provides collection-level ownership rules. Role provisioning, mechanic approval, booking assignment, status transitions, photo approval, audit writes, deposit collection/refunds, pricing and booking snapshots must be performed by trusted server hooks. Do not rely on disabled UI controls as security. Test every rule using separate customer, mechanic, employee and owner accounts, including cross-user ID substitution.

## Photos and persistent file storage

PocketBase file fields store metadata in SQLite and file bytes under `pb_data/storage`. This migration adds:
- `service_categories.photo`, `services.photo`
- `homepage_banners.image`
- `mechanic_profiles.profilePhoto` plus Owner approval flag
- `customer_profiles.avatar`
- `booking_media.photos` (up to five images per record)

Do not store image bytes in JSON fields or browser local storage. Restrict MIME types and file size; serve customer-visible mechanic photos only after Owner approval. For multiple photos per service, add a separate media collection after the initial data model is verified.

## Backup policy

1. Enable PocketBase Dashboard → Settings → Backups. Prefer a separate S3-compatible bucket for off-site copies, with encryption and credentials stored only on the server.
2. Schedule daily backups and retain at least 14 daily copies plus weekly/monthly recovery points. Keep backups outside `pb_data`; never commit archives to Git.
3. The included `scripts/pocketbase-backup.sh` stops the PocketBase systemd service, archives the complete `pb_data` directory (database and uploaded files), creates a SHA-256 checksum, restarts the service and retains 14 local archives. Run it with appropriate system permissions and verify the service restarted. Configure a separate encrypted off-site copy; local-only backup is not disaster recovery.
4. Record backup timestamp, archive size, checksum, server version and result. Alert on failures.
5. Perform a restore drill at least quarterly in an isolated staging instance. Confirm record counts, file availability, auth login, booking history, price snapshots, deposit ledger and audit logs.

## Restore procedure

1. Stop the PocketBase service and isolate the target instance. Never overwrite production during a test.
2. Preserve a copy of the current `pb_data` directory before changing anything.
3. Restore the selected ZIP using Dashboard → Settings → Backups → Restore, or restore the full `pb_data` snapshot using the PocketBase documented procedure. Ensure the app is stopped for manual directory replacement.
4. Start PocketBase, inspect logs, verify schema migrations and test login plus critical records/files.
5. Reconcile DNS/proxy and credentials only after the restored instance passes validation. Document the restore point and recovery time.

A backup is not verified until a restore drill succeeds. Never claim a restore capability based only on a successful ZIP creation.

## Known deployment dependencies

This repository does not currently contain the live PocketBase URL, server credentials, confirmed PocketBase version, actual production `users` collection schema, or host-level scheduling permissions. The migration and backup script are repository artifacts only until applied and tested on the actual server. Do not deploy them to production without a verified pre-migration backup and Owner approval.
