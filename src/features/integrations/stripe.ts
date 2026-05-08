// Stripe integration stub. Wire when STRIPE_SECRET_KEY is added via Lovable secrets.
// Recommended: enable_stripe_payments tool, then implement createDepositCheckout
// as a server function and a webhook at /api/public/stripe-webhook.
export async function createDepositCheckout(_invoiceId: string): Promise<{ url: string }> {
  throw new Error("Stripe not configured. Enable payments and add STRIPE_SECRET_KEY.");
}
