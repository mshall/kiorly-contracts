import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const readJson = <T = any>(rel: string): T => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
export const listDir = (rel: string) => readdirSync(join(ROOT, rel));

/** True when `now` is an additive evolution of `old`: every key of `old` survives with the same value (objects recurse, so a property schema may gain optional properties; description text may be refined; `required` and every other scalar must be identical). */
export function additiveOf(old: any, now: any, key = ""): boolean {
  if (key === "description") return true;
  // 1.91.0: a closed value set may only GROW by appending (locale ar|en -> ar|en|fr|es is additive for a tolerant reader; every old value keeps its position and meaning).
  if (key === "enum" && Array.isArray(old)) return Array.isArray(now) && now.length >= old.length && old.every((o, i) => o === now[i]);
  if (Array.isArray(old)) return Array.isArray(now) && old.length === now.length && old.every((o, i) => additiveOf(o, now[i]));
  if (old && typeof old === "object") return !!now && typeof now === "object" && Object.entries(old).every(([k, v]) => additiveOf(v, (now as any)[k], k));
  return old === now;
}
