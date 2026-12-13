/** General activation stays disabled. Explicit test links use the restricted staging Worker.
 * Only a public VAPID key belongs here. The Worker allows just the designated fictional ticket.
 */
export const turnaheadPushConfig = {
  enabled:false,
  pilotEnabled:true,
  endpoint:'https://turnahead-notifications-staging.turnahead.workers.dev',
  vapidPublicKey:'BIWAiFw1tBN9AmrVtvXwObRFplmq5yZinUMnz6kvkR7TkxYVnVwWn_4fHOJCeWq_4NGRTddiP8-OZyRPbGdlZiw'
};
