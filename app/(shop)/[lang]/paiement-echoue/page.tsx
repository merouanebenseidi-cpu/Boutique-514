import Link from "next/link";
import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { DICTS, isLang } from "@/lib/i18n";
import { ensureSchema } from "@/lib/migrate";
import { checkOrderToken } from "@/lib/orderToken";
import { syncStripeOrder } from "@/lib/stripeSync";

export default async function PaymentFailed({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ n?: string; t?: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { n, t: token } = await searchParams;
  const number = typeof n === "string" && /^B514-\d+$/.test(n) ? n : null;

  // Retour « annuler » de Stripe : seul le client (jeton signé) peut annuler sa commande.
  if (number && checkOrderToken(number, token)) {
    let paidMeanwhile = false;
    try {
      await ensureSchema();
      const [o] = await db()<{ payment_ref: string | null; payment_method: string; payment_status: string }[]>`
        select payment_ref, payment_method, payment_status from orders where number = ${number}`;
      if (o?.payment_method === "card_intl" && o.payment_ref && o.payment_status === "pending") {
        await syncStripeOrder(o.payment_ref, { forceCancel: true });
      }
      const [after] = await db()<{ payment_status: string }[]>`select payment_status from orders where number = ${number}`;
      paidMeanwhile = after?.payment_status === "paid";
    } catch (e) {
      console.error("paiement-echoue", e);
    }
    if (paidMeanwhile) redirect(`/${lang}/merci?n=${encodeURIComponent(number)}&paiement=1`);
  }
  const t = DICTS[lang];
  return (
    <div className="mx-auto flex max-w-md animate-fade-up flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-promo/10 text-3xl" aria-hidden>✕</span>
      <h1 className="font-display text-2xl font-bold text-brand-950">{t.paymentFailedTitle}</h1>
      {number && (
        <p className="text-sm text-gray-500">
          {t.orderNumber} : <strong dir="ltr">{number}</strong>
        </p>
      )}
      <p className="text-gray-600">{t.paymentFailedText}</p>
      <Link href={`/${lang}`} className="btn-primary mt-2">
        {t.retryOrder}
      </Link>
    </div>
  );
}
