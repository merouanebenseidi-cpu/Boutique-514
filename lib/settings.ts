import "server-only";
import { db } from "./db";
import { ensureSchema } from "./migrate";

/** Taux de change pour convertir la livraison en dollars canadiens (DA pour 1 $ CA). */
export const DEFAULT_DA_PER_CAD = 98;

export async function getSetting(key: string): Promise<string | null> {
  await ensureSchema();
  const [row] = await db()<{ value: string }[]>`select value from settings where key = ${key}`;
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await ensureSchema();
  await db()`insert into settings (key, value) values (${key}, ${value})
             on conflict (key) do update set value = excluded.value`;
}

export async function getDaPerCad() {
  const v = Number(await getSetting("da_per_cad"));
  return Number.isFinite(v) && v > 0 ? v : DEFAULT_DA_PER_CAD;
}
