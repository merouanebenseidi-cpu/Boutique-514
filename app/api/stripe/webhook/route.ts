import { applyPaymentResult } from "@/lib/orders";
import { verifyWebhook } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Notifications Stripe (facultatives : le site vérifie aussi le paiement au retour du client
 * et chaque jour). Signature vérifiée avec STRIPE_WEBHOOK_SECRET (whsec_…).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"))) {
    return new Response("Signature invalide", { status: 400 });
  }
  let event: { type?: string; data?: { object?: { id?: string; payment_status?: string; amount_total?: number } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("JSON invalide", { status: 400 });
  }
  const s = event.data?.object;
  if (!s?.id) return Response.json({ received: true });

  let result = "ignoré";
  if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") && s.payment_status === "paid") {
    result = await applyPaymentResult(s.id, "paid", s.amount_total);
  } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    result = await applyPaymentResult(s.id, "failed");
  }
  return Response.json({ received: true, result });
}
