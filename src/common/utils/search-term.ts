/**
 * Convierte un texto de búsqueda en un patrón `LIKE` en minúsculas.
 * Se eliminan los comodines (% _ \) en vez de escaparlos porque la sintaxis
 * de ESCAPE cambia entre motores y estas búsquedas deben ser portables.
 * Devuelve null si no queda nada que buscar.
 */
export function toLikePattern(term: string | null | undefined): string | null {
  const cleaned = (term ?? '')
    .replace(/[%_\\]/g, '')
    .trim()
    .toLowerCase();
  return cleaned.length ? `%${cleaned}%` : null;
}
