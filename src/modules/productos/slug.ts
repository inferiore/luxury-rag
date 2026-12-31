/** Longitud máxima de `productos.slug` (varchar 80). */
export const SLUG_MAX_LENGTH = 80;

/** Slug por defecto cuando el texto no deja ningún carácter válido. */
export const SLUG_FALLBACK = 'tour';

/**
 * "Tour Bahía & Islas del Rosario (VIP)" → "tour-bahia-islas-del-rosario-vip":
 * minúsculas, sin tildes (la ñ queda como n), solo [a-z0-9] separados por un
 * guion. Devuelve '' si no queda nada.
 */
export function slugify(text: string, maxLength = SLUG_MAX_LENGTH): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Primer slug libre a partir de `base`: `base`, `base-2`, `base-3`…
 * `taken` son los slugs ya usados que empiezan por `base`. El resultado nunca
 * pasa de SLUG_MAX_LENGTH: si hace falta, se recorta la base para el sufijo.
 */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const usados = new Set(taken);
  const root = base || SLUG_FALLBACK;
  if (!usados.has(root)) return root;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const head = root
      .slice(0, SLUG_MAX_LENGTH - suffix.length)
      .replace(/-+$/g, '');
    const candidate = `${head}${suffix}`;
    if (!usados.has(candidate)) return candidate;
  }
}
