import type { Locale } from "@/lib/i18n";
import { fixDashesDeep } from "@/lib/typography";
import { en } from "./en";
import { ru } from "./ru";
import type { Dictionary } from "./types";

const dictionaries: Record<Locale, Dictionary> = { ru, en };

const cache = new Map<Locale, Dictionary>();

export function getDictionary(locale: Locale): Dictionary {
  let dict = cache.get(locale);
  if (!dict) {
    // Типографика применяется один раз на локаль: тире не переносится на новую строку.
    dict = fixDashesDeep(dictionaries[locale]);
    cache.set(locale, dict);
  }
  return dict;
}
