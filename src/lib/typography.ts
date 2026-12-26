/**
 * Базовая типографика текста (шаг 17).
 *
 * Тире (—) не должно начинать строку при переносе: неразрывный пробел
 * ставится перед тире, поэтому оно «прилипает» к предыдущему слову.
 * Правило применяется ко всему тексту сайта: словарь, frontmatter кейсов,
 * проза в MDX.
 */

const NBSP_DASH = "\u00A0—";

export function fixDashes(text: string): string {
  return text.replace(/ —/g, NBSP_DASH);
}

/** Рекурсивно обходит объект/массив и правит тире во всех строках. */
export function fixDashesDeep<T>(value: T): T {
  if (typeof value === "string") {
    return fixDashes(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => fixDashesDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = fixDashesDeep(item);
    }
    return out as unknown as T;
  }
  return value;
}
