// Generic HTTP SMS sender. Set SMS_API_URL and SMS_API_KEY for your provider; the request shape below
// (POST JSON {to, message}, Bearer key) must be adapted to the provider you choose.
export async function sendSms(to: string, message: string) {
  const { SMS_API_URL, SMS_PROVIDER_API_KEY } = process.env;
  if (!SMS_API_URL || !SMS_PROVIDER_API_KEY) { console.log("[sms disabled: provider not configured]"); return false; }
  const r = await fetch(SMS_API_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${SMS_PROVIDER_API_KEY}` }, body: JSON.stringify({ to, message }) });
  return r.ok;
}
