import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cleanEnv } from "./env";

/** Jeton lié à un numéro de commande : seul le client qui a passé la commande peut l'annuler. */
export function orderToken(number: string) {
  const secret = cleanEnv(process.env.ADMIN_SESSION_SECRET) || "boutique514";
  return createHmac("sha256", secret).update(`order:${number}`).digest("hex").slice(0, 24);
}

export function checkOrderToken(number: string, token: string | undefined | null) {
  if (!token) return false;
  const a = Buffer.from(orderToken(number));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
