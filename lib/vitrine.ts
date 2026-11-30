import "server-only";
import { cookies } from "next/headers";
import { stripeEnabled } from "./stripe";
import type { Vitrine } from "./pricing";

export const VITRINE_COOKIE = "vitrine";

/** La vitrine diaspora n'existe que si le paiement Stripe est configuré. */
export function diasporaEnabled() {
  return stripeEnabled();
}

/** Vitrine choisie par le visiteur (null s'il n'a pas encore choisi). */
export async function chosenVitrine(): Promise<Vitrine | null> {
  const v = (await cookies()).get(VITRINE_COOKIE)?.value;
  if (v === "diaspora") return diasporaEnabled() ? "diaspora" : "dz";
  if (v === "dz") return "dz";
  return null;
}

/** Vitrine à utiliser pour afficher les prix (Algérie par défaut). */
export async function currentVitrine(): Promise<Vitrine> {
  return (await chosenVitrine()) ?? "dz";
}
