/** Règles de prix partagées par le site, le panier et la création de commande. */

type Priced = {
  price: number;
  compare_at_price: number | null;
  price_cad?: number | null;
  compare_at_cad?: number | null;
  promo_ends_at?: Date | string | null;
};

/** La promo est terminée : la date de fin est passée. */
export function promoExpired(p: Priced, now = new Date()) {
  return Boolean(p.promo_ends_at && new Date(p.promo_ends_at) <= now);
}

/**
 * Prix réellement appliqué : à la fin d'une promo, le produit revient au prix barré
 * (son prix normal) et n'affiche plus de remise, en DA comme en dollars canadiens.
 */
export function withEffectivePrice<T extends Priced>(p: T, now = new Date()): T {
  if (!promoExpired(p, now)) return p;
  const normal = p.compare_at_price && p.compare_at_price > p.price ? p.compare_at_price : p.price;
  const cad =
    p.price_cad == null ? p.price_cad : p.compare_at_cad && p.compare_at_cad > p.price_cad ? p.compare_at_cad : p.price_cad;
  return { ...p, price: normal, compare_at_price: null, price_cad: cad, compare_at_cad: null, promo_ends_at: null };
}

export type Vitrine = "dz" | "diaspora";
export type Currency = "DZD" | "CAD";

/** Prix affiché selon la vitrine : DA (entiers) ou dollars canadiens (cents). */
export function displayPrice(p: Priced, vitrine: Vitrine) {
  const currency: Currency = vitrine === "diaspora" ? "CAD" : "DZD";
  const amount = vitrine === "diaspora" ? (p.price_cad ?? 0) : p.price;
  const rawCompare = vitrine === "diaspora" ? p.compare_at_cad : p.compare_at_price;
  const compare = rawCompare && rawCompare > amount ? rawCompare : null;
  const off = compare ? Math.round((1 - amount / compare) * 100) : 0;
  return { amount, compare, off, currency };
}

/** Livraison diaspora : tarif en DA converti en cents de $ CA, arrondi au 0,50 $ supérieur. */
export function shippingToCad(da: number, daPerCad: number) {
  if (!da || da <= 0) return 0;
  if (!daPerCad || daPerCad <= 0) return 0;
  return Math.ceil((da / daPerCad) * 2) * 50;
}
