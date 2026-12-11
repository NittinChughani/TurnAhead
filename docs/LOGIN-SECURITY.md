# Login security
Cloudflare Turnstile is validated by the TCC Worker before the website submits credentials to Firebase. The Worker receives only challenge tokens and role actions. Shared per-IP verification limit: 12 attempts per 60 seconds per Cloudflare location. Deploy and verify TCC PR #21 before merging this dependent frontend. Existing sessions are unaffected.

This protects the website flow, not direct requests to Firebase Authentication. Configure Firebase Identity Platform reCAPTCHA Enterprise in audit mode and verify all password workflows before enabling native enforcement. Confirm plan and costs before enabling. Keep Firestore authorization rules unchanged. Shared networks may encounter the same rate limit.
