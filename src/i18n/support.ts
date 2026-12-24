import { DEFAULT_SUPPORT, type LocaleSupport } from "./registry.js";

/** Flag keys that switch a language on (catalogue: `platform.i18n_fr`, `platform.i18n_es`; Module, default ON since 2.5.0 (founder decision 24 Dec 2026); first added in 1.91.0). */
export const I18N_LANGUAGE_FLAGS = Object.freeze({ fr: "platform.i18n_fr", es: "platform.i18n_es" } as const);

export interface SupportFromFlagsOptions {
  /**
   * Also allow outbound messages in a language whose flag is on. Default false: turning a language on makes it selectable in the UI only. Messaging
   * additionally needs a HUMAN_REVIEWED template translation (enforced by the notify layer), so this stays a separate, explicit switch.
   */
  messaging?: boolean;
  /** Also allow hreflang and sitemap entries. Default false: indexing needs human-reviewed public pages. */
  indexable?: boolean;
}

/**
 * Computes the LocaleSupport rollout map from the evaluated flags. `isOn` is the product's flag evaluator for the current scope (global, market or
 * organisation); an unknown or failing evaluation must return false, so the result fails closed to the DEFAULT_SUPPORT (ar and en only). ar and en are
 * never affected by a flag.
 */
export function localeSupportFromFlags(isOn: (flagKey: string) => boolean, opts: SupportFromFlagsOptions = {}): LocaleSupport {
  const on = (key: string): boolean => { try { return isOn(key) === true; } catch { return false; } };
  const next: Record<string, LocaleSupport[string]> = { ...DEFAULT_SUPPORT };
  for (const id of ["fr", "es"] as const) {
    if (!on(I18N_LANGUAGE_FLAGS[id])) continue;
    next[id] = Object.freeze({ selectable: true, indexable: opts.indexable === true, messaging: opts.messaging === true });
  }
  return Object.freeze(next);
}
