// Países con su indicativo telefónico internacional (ITU-T E.164) para el
// selector de teléfono de clientes. El backend guarda "+<indicativo> <número>",
// ej. "+57 3001234567" (ver TELEFONO_REGEX en rag/src/modules/clientes/dto).

export interface Pais {
  /** Código ISO 3166-1 alfa-2, ej. "CO". */
  iso: string;
  /** Indicativo sin "+", ej. "57". Varios países comparten indicativo (+1, +7, +44…). */
  codigo: string;
  /** Nombre en español. */
  nombre: string;
  /** Bandera como emoji (regional indicator symbols), sin imágenes externas. */
  bandera: string;
}

/** Máximo de dígitos del número nacional (E.164 permite 15 en total). */
export const MAX_DIGITOS_TELEFONO = 15;

export const PAIS_POR_DEFECTO_ISO = 'CO';

/** Favoritos de la agencia, mostrados justo después de Colombia. */
export const PAISES_FRECUENTES_ISO = [
  'US',
  'MX',
  'ES',
  'AR',
  'CL',
  'PE',
  'EC',
  'VE',
  'PA',
  'BR',
  'CA',
  'GB',
  'FR',
  'DE',
  'IT',
] as const;

/**
 * País que se asume al leer un teléfono guardado cuyo indicativo comparten
 * varios países (el texto "+1 …" no dice si es EE. UU. o Canadá).
 */
const PAIS_PREFERIDO_POR_CODIGO: Record<string, string> = {
  '1': 'US',
  '7': 'RU',
  '39': 'IT',
  '44': 'GB',
  '47': 'NO',
  '61': 'AU',
  '64': 'NZ',
  '212': 'MA',
  '262': 'RE',
  '358': 'FI',
  '500': 'FK',
  '590': 'GP',
  '599': 'CW',
  '672': 'NF',
};

// ISO:indicativo de todos los países y territorios con indicativo propio.
const DATOS =
  'AF:93 AX:358 AL:355 DZ:213 AS:1 AD:376 AO:244 AI:1 AQ:672 AG:1 AR:54 AM:374 AW:297 ' +
  'AU:61 AT:43 AZ:994 BS:1 BH:973 BD:880 BB:1 BY:375 BE:32 BZ:501 BJ:229 BM:1 BT:975 ' +
  'BO:591 BQ:599 BA:387 BW:267 BR:55 IO:246 VG:1 BN:673 BG:359 BF:226 BI:257 KH:855 ' +
  'CM:237 CA:1 CV:238 KY:1 CF:236 TD:235 CL:56 CN:86 CX:61 CC:61 CO:57 KM:269 CG:242 ' +
  'CD:243 CK:682 CR:506 CI:225 HR:385 CU:53 CW:599 CY:357 CZ:420 DK:45 DJ:253 DM:1 DO:1 ' +
  'EC:593 EG:20 SV:503 GQ:240 ER:291 EE:372 SZ:268 ET:251 FK:500 FO:298 FJ:679 FI:358 ' +
  'FR:33 GF:594 PF:689 GA:241 GM:220 GE:995 DE:49 GH:233 GI:350 GR:30 GL:299 GD:1 ' +
  'GP:590 GU:1 GT:502 GG:44 GN:224 GW:245 GY:592 HT:509 VA:39 HN:504 HK:852 HU:36 ' +
  'IS:354 IN:91 ID:62 IR:98 IQ:964 IE:353 IM:44 IL:972 IT:39 JM:1 JP:81 JE:44 JO:962 ' +
  'KZ:7 KE:254 KI:686 KP:850 KR:82 XK:383 KW:965 KG:996 LA:856 LV:371 LB:961 LS:266 ' +
  'LR:231 LY:218 LI:423 LT:370 LU:352 MO:853 MG:261 MW:265 MY:60 MV:960 ML:223 MT:356 ' +
  'MH:692 MQ:596 MR:222 MU:230 YT:262 MX:52 FM:691 MD:373 MC:377 MN:976 ME:382 MS:1 ' +
  'MA:212 MZ:258 MM:95 NA:264 NR:674 NP:977 NL:31 NC:687 NZ:64 NI:505 NE:227 NG:234 ' +
  'NU:683 NF:672 MK:389 MP:1 NO:47 OM:968 PK:92 PW:680 PS:970 PA:507 PG:675 PY:595 ' +
  'PE:51 PH:63 PN:64 PL:48 PT:351 PR:1 QA:974 RE:262 RO:40 RU:7 RW:250 BL:590 SH:290 ' +
  'KN:1 LC:1 MF:590 PM:508 VC:1 WS:685 SM:378 ST:239 SA:966 SN:221 RS:381 SC:248 ' +
  'SL:232 SG:65 SX:1 SK:421 SI:386 SB:677 SO:252 ZA:27 GS:500 SS:211 ES:34 LK:94 ' +
  'SD:249 SR:597 SJ:47 SE:46 CH:41 SY:963 TW:886 TJ:992 TZ:255 TH:66 TL:670 TG:228 ' +
  'TK:690 TO:676 TT:1 TN:216 TR:90 TM:993 TC:1 TV:688 UG:256 UA:380 AE:971 GB:44 US:1 ' +
  'UY:598 UZ:998 VI:1 VU:678 VE:58 VN:84 WF:681 EH:212 YE:967 ZM:260 ZW:263';

/** "CO" → 🇨🇴 (dos regional indicator symbols). */
export function banderaEmoji(iso: string): string {
  return String.fromCodePoint(
    ...iso
      .toUpperCase()
      .split('')
      .map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}

function nombreEnEspanol(iso: string): string {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' }).of(iso) ?? iso;
  } catch {
    return iso;
  }
}

/** Minúsculas y sin tildes, para comparar en el buscador. */
export function normalizarTexto(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function construirPaises(): Pais[] {
  const todos = DATOS.split(' ').map((par) => {
    const [iso, codigo] = par.split(':');
    return { iso, codigo, nombre: nombreEnEspanol(iso), bandera: banderaEmoji(iso) };
  });
  const porIso = new Map(todos.map((p) => [p.iso, p]));
  const primeros = [PAIS_POR_DEFECTO_ISO, ...PAISES_FRECUENTES_ISO];
  const resto = todos
    .filter((p) => !primeros.includes(p.iso))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [...primeros.map((iso) => porIso.get(iso)!), ...resto];
}

/** Colombia, luego los frecuentes y luego el resto en orden alfabético. */
export const PAISES: readonly Pais[] = construirPaises();

const PAISES_POR_ISO = new Map(PAISES.map((p) => [p.iso, p]));

export function paisPorIso(iso: string | null | undefined): Pais | undefined {
  return iso ? PAISES_POR_ISO.get(iso.toUpperCase()) : undefined;
}

export const PAIS_POR_DEFECTO: Pais = paisPorIso(PAIS_POR_DEFECTO_ISO)!;

/** País para un indicativo: el preferido si es compartido, si no el único. */
export function paisPorCodigo(codigo: string): Pais | undefined {
  const preferido = PAIS_PREFERIDO_POR_CODIGO[codigo];
  if (preferido) return paisPorIso(preferido);
  return PAISES.find((p) => p.codigo === codigo);
}

/** Solo dígitos, máximo 15. */
export function soloDigitos(text: string): string {
  return text.replace(/\D/g, '').slice(0, MAX_DIGITOS_TELEFONO);
}

/** (Colombia, "300 123 4567") → "+57 3001234567". Con número vacío: "+57 ". */
export function formatTelefono(pais: Pais, numero: string): string {
  return `+${pais.codigo} ${soloDigitos(numero)}`;
}

export interface TelefonoParseado {
  pais: Pais;
  numero: string;
}

/**
 * "+57 3001234567" → { Colombia, "3001234567" }. Acepta también el indicativo
 * pegado al número ("+573001234567", se toma el prefijo conocido más largo).
 * Si no reconoce el formato (ej. teléfonos viejos sin indicativo), asume
 * Colombia y deja los dígitos del texto como número.
 */
export function parseTelefono(value: string | null | undefined): TelefonoParseado {
  const text = (value ?? '').trim();
  const conEspacio = /^\+(\d{1,4})(?:\s+(.*))?$/.exec(text);
  if (conEspacio) {
    const pais = paisPorCodigo(conEspacio[1]);
    if (pais) return { pais, numero: soloDigitos(conEspacio[2] ?? '') };
  }
  const pegado = /^\+(\d+)$/.exec(text.replace(/[\s\-().]/g, ''));
  if (pegado) {
    for (let len = Math.min(4, pegado[1].length - 1); len >= 1; len--) {
      const pais = paisPorCodigo(pegado[1].slice(0, len));
      if (pais) return { pais, numero: soloDigitos(pegado[1].slice(len)) };
    }
  }
  return { pais: PAIS_POR_DEFECTO, numero: soloDigitos(text) };
}

/**
 * Buscador del desplegable: por nombre (sin importar tildes), código ISO o
 * indicativo ("+1", "57"). Conserva el orden de PAISES.
 */
export function filtrarPaises(query: string, paises: readonly Pais[] = PAISES): Pais[] {
  const q = normalizarTexto(query);
  if (!q) return [...paises];
  const digitos = q.replace(/^\+/, '');
  if (/^\d+$/.test(digitos)) return paises.filter((p) => p.codigo.startsWith(digitos));
  return paises.filter(
    (p) => normalizarTexto(p.nombre).includes(q) || p.iso.toLowerCase() === q,
  );
}
