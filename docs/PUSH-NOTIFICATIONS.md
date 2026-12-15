# Background and lock-screen notifications

## Current public preview

TurnAhead uses a deployed Cloudflare Web Push Worker (`turnahead-notifications`) with D1 for optional patient alerts. The existing site enables alerts from the patient navbar bell on an ordinary private QR ticket; temporary test UI and isolated pilot delivery are disabled. A compatible browser and explicit permission are required. Live tracking needs neither an account nor push enrollment. iOS/iPadOS Web Push requires a compatible Home Screen web app; installed-app private-ticket navigation still needs physical validation. Reception and live status remain authoritative.

The old Firebase Functions sender is inactive historical code. No Firebase Blaze upgrade is required by the current design. Actual usage and plan limits must still be monitored.

## Delivery and limits

- Generic near-turn, called and recalled messages contain no patient names or clinical details. The encrypted payload links to the private ticket. Never publish real tracking URLs or subscription endpoints.
- Staff signals are authenticated against an existing member-only Firestore control document, and queue/ticket reads use masked fields. Signal processing is detached from reception actions. It is best effort, not a durable event queue.
- The service permits 12 active device subscriptions per hospital. Multiple devices share ticket reads; queue reads are scoped and skipped when unnecessary. The 5,000 direct Firestore read reservation budget per Pacific calendar day does not include other application or rule-dependent reads.
- Atomic milestone claims prevent concurrent duplicate send attempts. Uncertain deliveries are not retried. Provider acceptance is not proof of lock-screen display.
- Subscriptions are removed on detected completion, missing ticket, invalidation or expiry, with hourly expiry cleanup. Enrollment lasts up to 30 hours unless renewed. Patients can disable alerts in the bell dialog or revoke browser permission. See the public privacy notice and [capacity notes](../notifications/CAPACITY.md).

## New installation (disabled by default)

Use an isolated Worker, D1 database and fictional Firebase test project. Apply `notifications/schema.sql` and `notifications/queue-test-schema.sql` (an older database needs `capacity-migration.sql` once). Copy `notifications/wrangler.example.jsonc`, replace placeholder resources and keep ENABLED=false while configuring. Set explicit QUEUE_TEST_ONLY=true for restricted tests; missing or invalid mode fails closed. Install the pinned Web Push package in notifications and run its test suite. Generate a P-256 VAPID pair using a trusted Web Push tool, store the private key only in the Worker secret, and put only the public key in client config. Preserve the existing keys when updating an existing installation.

The repository's `wrangler.staging.jsonc` is the historically named deployment configuration for the current public preview; do not deploy it into an unrelated account. It explicitly sets QUEUE_TEST_ONLY=false and PILOT_TEST_ENABLED=false. It contains the hourly cleanup cron and preserves dashboard-managed settings. Keep public activation disabled in any new installation until its own authorization and physical-device tests pass.

## Verification

Run Notification build, Quality checks, Security tests and Browser tests. Verify an ordinary fictional QR ticket, opt-in and opt-out, near-turn/call/recall, duplicate suppression, completion cleanup, invalid credentials and capacity exhaustion. Use a supported Android device and test iOS separately. Record only timing and aggregate delivery outcomes, never real patient details. The isolated pilot and controlled test modes are historical diagnostics; not needed for regular patient enrollment. No production healthcare readiness or guaranteed push delivery is claimed.
