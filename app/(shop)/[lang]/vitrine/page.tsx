import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Gift, MapPin } from "lucide-react";
import { Biosphere } from "@/components/Biosphere";
import { DICTS, isLang } from "@/lib/i18n";
import { chosenVitrine, diasporaEnabled } from "@/lib/vitrine";
import { chooseVitrine } from "./actions";

export const metadata: Metadata = { title: "Bienvenue" };

export default async function VitrinePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  if (!diasporaEnabled()) redirect(`/${lang}`);
  const t = DICTS[lang];
  const current = await chosenVitrine();

  const options = [
    { v: "dz", Icon: MapPin, title: t.vitrineDzTitle, text: t.vitrineDzText, tag: t.vitrineDz },
    { v: "diaspora", Icon: Gift, title: t.vitrineDiasporaTitle, text: t.vitrineDiasporaText, tag: t.vitrineDiaspora },
  ] as const;

  return (
    <div className="mx-auto max-w-3xl animate-fade-up py-6 sm:py-12">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <Biosphere variant="icon" className="size-16 text-brand-800" />
        <h1 className="font-display text-3xl font-bold text-brand-950 sm:text-4xl">{t.vitrineTitle}</h1>
        <p className="text-lg text-gray-600">{t.vitrineSubtitle}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {options.map(({ v, Icon, title, text, tag }) => (
          <form key={v} action={chooseVitrine}>
            <input type="hidden" name="vitrine" value={v} />
            <input type="hidden" name="lang" value={lang} />
            <button
              className={`group card flex h-full w-full flex-col items-start gap-4 p-6 text-start transition duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-[0_18px_40px_-18px_rgba(8,44,31,0.35)] ${current === v ? "border-gold-400 ring-2 ring-gold-200" : ""}`}
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-900 text-gold-300 transition group-hover:scale-105">
                <Icon className="size-7" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="font-display text-2xl font-bold text-brand-950">{title}</span>
              <span className="leading-relaxed text-gray-600">{text}</span>
              <span className="mt-auto flex w-full items-center justify-between gap-2 pt-2">
                <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">{tag}</span>
                <span className="btn-primary px-5 py-2 text-sm">{t.vitrineChoose} →</span>
              </span>
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
