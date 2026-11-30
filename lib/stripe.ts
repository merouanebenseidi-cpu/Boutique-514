import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cleanEnv } from "./env";

/**
 * Stripe Checkout : paiement par carte (Visa, Mastercard, Apple Pay, Google Pay)
 * pour la vitrine diaspora, en dollars canadiens.
 * - Clé de test (sk_test_…) : aucun argent réel.
 * - Clé live (sk_live_…) : vrais paiements.
 * Appels directs à l'API REST de Stripe (pas de bibliothèque à installer).
 */

export function stripeKey() {
  return cleanEnv(process.env.STRIPE_SECRET_KEY);
}

export function stripeEnabled() {
  return stripeKey().length > 0 && cleanEnv(process.env.ENABLE_STRIPE_GIFT) !== "false";
}

export function stripeTestMode() {
  return stripeKey().startsWith("sk_test_") || stripeKey().startsWith("rk_test_");
}

function apiBase() {
  // STRIPE_API_URL ne sert qu'aux tests automatisés (faux serveur local).
  return (cleanEnv(process.env.STRIPE_API_URL) || "https://api.stripe.com").replace(/\/$/, "");
}

/** Encode un objet imbriqué au format attendu par Stripe (a[b][0][c]=…). */
function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === "object" ? form(item as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(item))));
    else if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function call<T>(method: "GET" | "POST", path: string, body?: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: body ? form(body).toString() : undefined,
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!res.ok) throw new Error(`Stripe ${res.status} : ${data?.error?.message || res.statusText}`);
  return data as T;
}

export type StripeSession = {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number | null;
  currency: string;
};

export function createCheckoutSession(opts: {
  orderNumber: string;
  email: string;
  locale: "fr" | "ar";
  lines: { name: string; unitAmount: number; quantity: number }[];
  shipping: number;
  successUrl: string;
  cancelUrl: string;
}) {
  const line_items = opts.lines.map((l) => ({
    quantity: l.quantity,
    price_data: { currency: "cad", unit_amount: l.unitAmount, product_data: { name: l.name } },
  }));
  if (opts.shipping > 0) {
    line_items.push({
      quantity: 1,
      price_data: { currency: "cad", unit_amount: opts.shipping, product_data: { name: "Livraison en Algérie" } },
    });
  }
  return call<StripeSession>("POST", "/v1/checkout/sessions", {
    mode: "payment",
    customer_email: opts.email,
    client_reference_id: opts.orderNumber,
    locale: opts.locale === "ar" ? "auto" : "fr-CA",
    line_items,
    success_url: opts.successUrl,
    cancel_url: opts.cancelUrl,
    metadata: { order_number: opts.orderNumber },
    payment_intent_data: { description: `Commande ${opts.orderNumber}`, metadata: { order_number: opts.orderNumber } },
  });
}

export function retrieveSession(id: string) {
  return call<StripeSession>("GET", `/v1/checkout/sessions/${encodeURIComponent(id)}`);
}

/** Ferme une page de paiement encore ouverte (le client a annulé). */
export function expireSession(id: string) {
  return call<StripeSession>("POST", `/v1/checkout/sessions/${encodeURIComponent(id)}/expire`, {});
}

/** Vérifie la clé (diagnostic). */
export function getBalance() {
  return call<{ livemode: boolean }>("GET", "/v1/balance");
}

/**
 * Vérifie l'en-tête « Stripe-Signature » d'une notification (webhook) :
 * t=horodatage, v1=HMAC-SHA256(secret, "t.corps"). Refuse les notifications de plus de 5 minutes.
 */
export function verifyWebhook(raw: string, header: string | null, secret = cleanEnv(process.env.STRIPE_WEBHOOK_SECRET)) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return header
    .split(",")
    .filter((kv) => kv.startsWith("v1="))
    .some((kv) => {
      const a = Buffer.from(kv.slice(3));
      const b = Buffer.from(expected);
      return a.length === b.length && timingSafeEqual(a, b);
    });
}
