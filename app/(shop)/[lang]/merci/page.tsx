import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { DICTS, isLang } from "@/lib/i18n";
import { ensureSchema } from "@/lib/migrate";
import { syncStripeOrder } from "@/lib/stripeSync";

export default async function ThanksPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ n?: string; paiement?: string; session_id?: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { n, paiement, session_id } = await searchParams;
  const number = typeof n === "string" && /^B514-\d+$/.test(n) ? n : null;
  const t = DICTS[lang];

  // Retour de la page de paiement : l'état réel vient de la notification Chargily, pas de l'adresse.
  let paid: boolean | null = null;
  let gift = false;
  if (number && paiement) {
    try {
      await ensureSchema();
      const sql = db();
      const read = async () =>
        (await sql<{ payment_status: string; payment_ref: string | null; is_gift: boolean }[]>`
          select payment_status, payment_ref, is_gift from orders where number = ${number}`)[0];
      let o = await read();
      // Retour de Stripe : on vérifie le paiement directement auprès de Stripe.
      if (o && o.payment_status !== "paid" && session_id && o.payment_ref === session_id) {
        await syncStripeOrder(session_id).catch((e) => console.error("syncStripeOrder", e));
        o = await read();
      }
      paid = o?.payment_status === "paid";
      gift = Boolean(o?.is_gift);
    } catch {
      paid = null;
    }
  }

  return (
    <div className="mx-auto flex max-w-md animate-fade-up flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-100 text-3xl text-brand-700" aria-hidden>
        ✓
      </span>
      <h1 className="font-display text-2xl font-bold text-brand-950">{t.thanks}</h1>
      {number && (
        <p>
          {t.orderNumber} : <strong dir="ltr">{number}</strong>
        </p>
      )}
      {paiement &&
        (paid ? (
          <p className="rounded-full bg-brand-100 px-4 py-1.5 font-semibold text-brand-700">{t.paymentConfirmed}</p>
        ) : (
          <p className="text-sm text-gray-500">{t.paymentPending}</p>
        ))}
      <p className="text-gray-600">{gift ? t.recipientCall : t.thanksText}</p>
      <Link href={`/${lang}`} className="btn-primary mt-4">
        {t.backHome}
      </Link>
    </div>
  );
}
