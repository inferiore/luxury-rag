/** Hora "HH:MM" en 24 h (spec 15: horario del tour). */
export const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const HORA_MESSAGE =
  'debe tener el formato HH:MM en 24 horas (ej. 08:00)';

/** Minutos desde medianoche de una hora "HH:MM" válida. */
export function minutosDelDia(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

/**
 * ¿El horario es coherente? Sin una de las dos horas siempre lo es; con las
 * dos, el fin debe ser posterior al inicio (no se admiten tours que crucen
 * la medianoche).
 */
export function horarioValido(
  inicio: string | null | undefined,
  fin: string | null | undefined,
): boolean {
  if (!inicio || !fin) return true;
  return minutosDelDia(fin) > minutosDelDia(inicio);
}

/**
 * Primera hora que aparece en un texto libre de embarque, como "HH:MM" 24 h:
 * "Muelle · 7:30 a.m." → "07:30", "4:40 p.m." → "16:40", "8:00–11:00 a.m."
 * → "08:00" (el meridiano del rango aplica a ambas), "12:15 a. m." → "00:15",
 * "14:30" → "14:30". null si no hay una hora reconocible.
 */
export function parseHoraDeTexto(
  texto: string | null | undefined,
): string | null {
  if (!texto) return null;
  const match =
    /(\d{1,2}):([0-5]\d)(?:\s*[–—-]\s*\d{1,2}:[0-5]\d)?(?:\s*([ap])\.?\s*m(?![a-z]))?/i.exec(
      texto,
    );
  if (!match) return null;
  let hora = Number(match[1]);
  const minutos = match[2];
  const meridiano = match[3]?.toLowerCase();
  if (meridiano) {
    if (hora < 1 || hora > 12) return null;
    if (meridiano === 'a' && hora === 12) hora = 0;
    if (meridiano === 'p' && hora !== 12) hora += 12;
  } else if (hora > 23) {
    return null;
  }
  return `${String(hora).padStart(2, '0')}:${minutos}`;
}

/** "08:00" → "8:00" (sin cero a la izquierda en la hora). */
export function horaCorta(hora: string): string {
  return hora.replace(/^0(\d)/, '$1');
}

/**
 * Texto del horario para mostrar (spec 16, igual que el frontend):
 * "8:00–12:00", "desde 7:30", "hasta 12:00" o null si no hay horas.
 */
export function textoHorario(
  inicio: string | null | undefined,
  fin: string | null | undefined,
): string | null {
  if (inicio && fin) return `${horaCorta(inicio)}–${horaCorta(fin)}`;
  if (inicio) return `desde ${horaCorta(inicio)}`;
  if (fin) return `hasta ${horaCorta(fin)}`;
  return null;
}
