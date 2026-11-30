"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { VITRINE_COOKIE } from "@/lib/vitrine";

/** Enregistre la vitrine choisie (un an) puis renvoie vers l'accueil. */
export async function chooseVitrine(form: FormData) {
  const v = form.get("vitrine") === "diaspora" ? "diaspora" : "dz";
  const lang = String(form.get("lang") ?? "fr");
  (await cookies()).set(VITRINE_COOKIE, v, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  });
  redirect(`/${isLang(lang) ? lang : "fr"}`);
}
