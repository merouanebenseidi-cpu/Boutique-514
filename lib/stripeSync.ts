import "server-only";
import { db } from "./db";
import { ensureSchema } from "./migrate";
import { applyPaymentResult } from "./orders";
import { expireSession, retrieveSession, stripeEnabled } from "./stripe";

/**
 * Met une commande diaspora à jour d'après l'état réel de son paiement chez Stripe.
 * - payé → commande payée
 * - expiré → commande annulée (stock remis)
 * - encore ouvert et `forceCancel` → la page de paiement est fermée puis la commande annulée
 */
export async function syncStripeOrder(ref: string, opts: { forceCancel?: boolean } = {}) {
  const s = await retrieveSession(ref);
  if (s.payment_status === "paid") return applyPaymentResult(ref, "paid", s.amount_total ?? undefined);
  if (s.status === "expired") return applyPaymentResult(ref, "failed");
  if (opts.forceCancel && s.status === "open") {
    const closed = await expireSession(ref).catch(() => null);
    // Si le client a payé entre-temps, Stripe refuse de fermer : on relit l'état.
    if (!closed) return syncStripeOrder(ref);
    return applyPaymentResult(ref, "failed");
  }
  return "en attente";
}

/** Tâche quotidienne : rattrape les paiements Stripe dont la confirmation n'est pas arrivée. */
export async function reconcileStripeOrders(staleHours = 24) {
  if (!stripeEnabled()) return 0;
  await ensureSchema();
  const pending = await db()<{ payment_ref: string; old: boolean }[]>`
    select payment_ref, created_at < now() - make_interval(hours => ${staleHours}) as old
    from orders
    where payment_method = 'card_intl' and payment_status = 'pending' and payment_ref is not null`;
  let n = 0;
  for (const o of pending) {
    try {
      await syncStripeOrder(o.payment_ref, { forceCancel: o.old });
      n++;
    } catch (e) {
      console.error("reconcileStripeOrders", o.payment_ref, e);
    }
  }
  return n;
}
