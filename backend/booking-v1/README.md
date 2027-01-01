# FixKaro booking v1 backend

Customer booking requests: address, server-side price, create booking, My Bookings. Mechanic assignment, OTP and online payment are not included.

- `pb_migrations/` adds `customer_addresses`, `price_records` and `bookings`, and seeds the 77 website prices. Existing collections are not changed.
- `pb_hooks/` adds `prices/active`, `bookings/create`, `bookings/mine` and `prices/owner-change` under `/api/fixkaro/`.
- `install.sh check` only looks. `install.sh install` runs `smoke_test.py` on a copy of the database first, then backs up and installs.

Do not install `pb_hooks/booking_operations.pb.js` or `pb_hooks/pricing.pb.js` from the repository root beside this: they register the same routes, and their handlers call file-level helpers that PocketBase handlers cannot see.

Changing a price: in the PocketBase dashboard, edit `amountPaise` in `price_records` (Rs 499 = 49900). Existing bookings keep their old price.
