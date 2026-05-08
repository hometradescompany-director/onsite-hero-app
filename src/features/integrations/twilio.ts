# Twilio integration stub. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM via secrets.
// Implement as a createServerFn that POSTs to Twilio's Messages API.
export async function sendSms(_to: string, _body: string): Promise<void> {
  throw new Error("Twilio not configured. Add TWILIO_* secrets.");
}
