# Exhibition release acceptance — 17–18 December 2026

Use only an authorized fictional hospital workspace. Do not show real patient records, credentials, private ticket links or subscription endpoints to judges. The following is a test procedure, not a claim that tests have passed.

## Physical normal-ticket smoke test

- On the reception laptop, sign in and issue three fictional tickets in one doctor queue. Scan the last QR on an Android phone using the ordinary ticket URL (no notificationTest parameter).
- Tap the navbar bell, enable alerts and check for a confirmed registration. Lock the phone; advance the queue until near-turn, call the ticket, mark it missed and recall it. Confirm each notification title on the actual device. Do not treat an HTTP response alone as physical delivery.
- Call and complete the same ticket. Confirm completed state on the phone, public board and owner archive; verify removal of the test subscription using aggregate-only diagnostics. Check opt-out on another fictional ticket.
- Repeat with a second physical device. If testing iOS, use a compatible Home Screen web app and verify that the private QR ticket can be reopened. Record unsupported behavior rather than promising it works.
- Measure actual ticket issue and QR-to-visible-ticket times on the exhibition Wi-Fi or hotspot, using at least five fictional tickets. Record median and slowest sample, not a guaranteed latency. Verify reconnect and backup hotspot. Clean up only fictional test records using existing controls.

## Automated acceptance

Run Quality checks, Security tests, Browser tests and Notification build/integration tests. Browser fixtures use synthetic data and intercepted backend/provider responses, not a live Firebase write or physical notification. Check narrow mobile viewport, light/dark themes, bell dialog, QR PDF, keyboard access, reception and anonymous board. Record local browser timing separately from live network latency.

## Demonstration fallback

The existing interactive product tour (`demo.html`) is an in-browser simulation, not a live hospital workspace. Keep a local recording and printed demonstration QR handout available if the venue network is unreliable. Never change production configuration or security rules for the exhibition.
