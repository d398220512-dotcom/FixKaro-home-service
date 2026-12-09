# FixKaro location, GPS tracking and notifications

## Location selection
- `src/IndiaLocationFields.tsx` offers all 28 States and 8 Union Territories, known major-city suggestions, free city entry, area/locality and strict six-digit PIN input.
- The customer booking form now uses this shared selector. City suggestions are conveniences, not a complete authoritative city/district or PIN database. Area and PIN coverage must be validated against an official postal dataset/service before launch.

## Mechanic GPS and maps
- `pb_migrations/1765300500_fixkaro_location_notifications.js` creates private `mechanic_locations` and `notification_outbox` collections.
- Mechanic can explicitly start/stop browser GPS sharing for an active job. Coordinates are posted to a trusted API and stored with timestamp and accuracy.
- Customer can see the latest mechanic coordinate only for their own assigned active booking. The customer view refreshes every 15 seconds and opens the coordinate in Google Maps.
- GPS sharing requires HTTPS, browser permission, location services and the PocketBase migration/hook deployment. Browser background tracking may pause when the tab is suspended; this is not a native always-on tracker.
- Route guidance is via Google Maps link. In-app turn-by-turn navigation, ETA/routing service and geocoding are not yet implemented.

## Notifications
- Booking lifecycle audit events now queue SMS, WhatsApp and email notification records in `notification_outbox`.
- If channel webhooks are configured, the server attempts delivery; provider outcomes are recorded. Notification failure is best-effort and must not block booking changes.
- Configure server-only secrets:
  - `FIXKARO_NOTIFY_SMS_WEBHOOK_URL` and `FIXKARO_NOTIFY_SMS_WEBHOOK_TOKEN`
  - `FIXKARO_NOTIFY_WHATSAPP_WEBHOOK_URL` and `FIXKARO_NOTIFY_WHATSAPP_WEBHOOK_TOKEN`
  - `FIXKARO_NOTIFY_EMAIL_WEBHOOK_URL` and `FIXKARO_NOTIFY_EMAIL_WEBHOOK_TOKEN`
- Each webhook should accept authenticated JSON with `to`, `channel`, `template`, `subject`, `message`, `bookingId`, and `brand`. Return HTTP 2xx only after accepting the message. Use approved WhatsApp templates and compliant sender/consent configuration.
- Booking OTP continues to use the separate `FIXKARO_SMS_WEBHOOK_URL` / `FIXKARO_SMS_WEBHOOK_TOKEN` adapter. Do not reuse notification webhook credentials for OTP delivery.

## Not yet live / not yet verified
- Apply migration and deploy hooks on the actual PocketBase server.
- Verify all India PIN codes and area/city mapping against authoritative postal records; current suggestions are not a complete nationwide directory.
- Configure and test SMS, WhatsApp Business and email provider webhooks and templates.
- Add delivery retry worker, failed-message dashboard and user notification preferences/consent.
- Add in-app notification center and push notifications.
- Add Google Maps directions/ETA/geocoding API if an embedded map and route calculation are required.
- Test GPS permissions, accuracy, stale location, customer privacy, mechanic reassignment, job completion and concurrent location requests.
- No background/always-on location tracking after mechanic stops sharing or job becomes inactive.
