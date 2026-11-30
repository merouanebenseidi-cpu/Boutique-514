"use client";

import { useActionState } from "react";
import { saveDaPerCad } from "../actions";

/** Taux de change utilisé pour afficher la livraison en dollars dans la vitrine diaspora. */
export function RateForm({ value }: { value: number }) {
  const [msg, action, pending] = useActionState(saveDaPerCad, null);
  return (
    <form action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">🎁 Vitrine « depuis l'étranger » : livraison en dollars</h2>
      <p className="text-sm text-gray-600">
        Les tarifs ci-dessous sont convertis avec ce taux, puis arrondis au 0,50 $ supérieur. Exemple : 600 DA avec 1 $ CA = 98 DA → 6,50 $.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label>
          <span className="label">1 $ CA = … DA</span>
          <input name="da_per_cad" defaultValue={value} inputMode="decimal" className="input w-32" />
        </label>
        <button className="btn-primary" disabled={pending}>Enregistrer le taux</button>
        {msg === "ok" && <span className="text-sm font-semibold text-brand-700">Enregistré ✓</span>}
        {msg && msg !== "ok" && <span role="alert" className="text-sm font-semibold text-promo">{msg}</span>}
      </div>
    </form>
  );
}
