/**
 * Pseudo-localisation: turns a source string into a visibly different, longer one so layout, truncation, missing-key and hard-coded-string problems
 * show up BEFORE real translations exist. Placeholders and markup are never altered, so the pseudo string still renders and interpolates.
 *
 *   mode "expand": accented Latin look-alikes + about 35-40% extra length (French and Spanish run 20-35% longer than English; German-style 40%)
 *   mode "rtl":    the text wrapped in a bidi override, to see what mirroring does to icons, numbers and punctuation
 */
export interface PseudoOptions {
  mode?: "expand" | "rtl";
  /** Extra length as a fraction of the source length (expand mode). Default 0.4. */
  expansion?: number;
  /** Wrap the result in [ and ] so truncation at either end is visible. Default true. */
  brackets?: boolean;
}

/** Tokens that must pass through untouched: {{i18next}}, {icu}, {0}, %s %d %1$s, <tags>, &entities;, $t(key) nesting. */
const PROTECTED = /\{\{[^}]*\}\}|\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|%(?:\d+\$)?[sdif]|<\/?[A-Za-z][^>]*>|&[#A-Za-z0-9]+;|\$t\([^)]*\)/g;

const MAP: Readonly<Record<string, string>> = Object.freeze({
  a: "à", b: "ƀ", c: "ç", d: "ď", e: "é", f: "ƒ", g: "ğ", h: "ĥ", i: "î", j: "ĵ", k: "ķ", l: "ľ", m: "ɱ", n: "ñ", o: "ö", p: "þ", q: "ǫ", r: "ŕ", s: "š", t: "ť", u: "ü", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "À", B: "Ɓ", C: "Ç", D: "Ď", E: "É", F: "Ƒ", G: "Ğ", H: "Ĥ", I: "Î", J: "Ĵ", K: "Ķ", L: "Ľ", M: "Ṁ", N: "Ñ", O: "Ö", P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Š", T: "Ť", U: "Ü", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
});
const FILLER = "·";
const RLO = "‮", PDF = "‬", RLM = "‏";

export function pseudoLocalize(source: string, opts: PseudoOptions = {}): string {
  const mode = opts.mode ?? "expand";
  const brackets = opts.brackets ?? true;
  if (mode === "rtl") return `${RLM}${RLO}${source}${PDF}`;
  const expansion = Math.max(0, opts.expansion ?? 0.4);
  let visible = 0;
  let out = "";
  let last = 0;
  const transform = (seg: string): string => { visible += seg.length; return [...seg].map((ch) => MAP[ch] ?? ch).join(""); };
  for (const m of source.matchAll(PROTECTED)) {
    out += transform(source.slice(last, m.index)) + m[0];
    last = (m.index ?? 0) + m[0].length;
  }
  out += transform(source.slice(last));
  const pad = Math.ceil(visible * expansion);
  if (pad > 0) out += FILLER.repeat(pad);
  return brackets ? `[${out}]` : out;
}

/** Recursively pseudo-localises every string leaf of a catalogue; keys and structure are kept. Plural and context suffix keys are preserved. */
export function pseudoLocalizeTree<T>(tree: T, opts: PseudoOptions = {}): T {
  if (typeof tree === "string") return pseudoLocalize(tree, opts) as unknown as T;
  if (Array.isArray(tree)) return tree.map((v) => pseudoLocalizeTree(v, opts)) as unknown as T;
  if (tree && typeof tree === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(tree as Record<string, unknown>)) o[k] = pseudoLocalizeTree(v, opts);
    return o as T;
  }
  return tree;
}

/** The placeholder multiset of a string; two strings are interchangeable only if these match. */
export function placeholdersOf(s: string): string[] {
  return [...s.matchAll(PROTECTED)].map((m) => m[0]).filter((t) => !t.startsWith("<") && !t.startsWith("&")).sort();
}
