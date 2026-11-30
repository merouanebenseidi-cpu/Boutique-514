import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listShippingRates } from "@/lib/catalog";
import { DICTS, isLang } from "@/lib/i18n";
import { enabledPaymentMethods } from "@/lib/payments";
import { shippingToCad } from "@/lib/pricing";
import { getDaPerCad } from "@/lib/settings";
import { currentVitrine } from "@/lib/vitrine";
import { CheckoutClient } from "./CheckoutClient";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: DICTS[lang].cart } : {};
}

export default async function CartPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const rates = await listShippingRates();
  const diaspora = (await currentVitrine()) === "diaspora";
  const daPerCad = diaspora ? await getDaPerCad() : 0;
  // Vitrine diaspora : tarifs de livraison convertis en cents de $ CA.
  const conv = (da: number) => (diaspora ? shippingToCad(da, daPerCad) : da);
  return (
    <CheckoutClient
      lang={lang}
      rates={rates.map((r) => ({
        code: r.code,
        name: `${String(r.code).padStart(2, "0")} - ${lang === "ar" ? r.name_ar : r.name_fr}`,
        home: conv(r.price_home),
        desk: conv(r.price_desk),
      }))}
      payments={enabledPaymentMethods()}
      diaspora={diaspora}
    />
  );
}
