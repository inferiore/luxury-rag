import { describe, expect, it } from 'vitest';
import {
  PAIS_POR_DEFECTO,
  PAISES,
  PAISES_FRECUENTES_ISO,
  banderaEmoji,
  filtrarPaises,
  formatTelefono,
  normalizarTexto,
  paisPorCodigo,
  paisPorIso,
  parseTelefono,
  soloDigitos,
} from './paises';

const co = paisPorIso('CO')!;
const us = paisPorIso('US')!;
const ca = paisPorIso('CA')!;

describe('PAISES', () => {
  it('incluye todos los países del mundo, sin duplicados', () => {
    expect(PAISES.length).toBeGreaterThanOrEqual(240);
    expect(new Set(PAISES.map((p) => p.iso)).size).toBe(PAISES.length);
    for (const p of PAISES) {
      expect(p.iso).toMatch(/^[A-Z]{2}$/);
      expect(p.codigo).toMatch(/^\d{1,4}$/);
    }
  });

  it('Colombia primero, luego los frecuentes y el resto alfabético', () => {
    expect(PAISES[0].iso).toBe('CO');
    expect(PAISES.slice(1, 1 + PAISES_FRECUENTES_ISO.length).map((p) => p.iso)).toEqual([
      ...PAISES_FRECUENTES_ISO,
    ]);
    const resto = PAISES.slice(1 + PAISES_FRECUENTES_ISO.length).map((p) => p.nombre);
    expect(resto).toEqual([...resto].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('nombres en español y banderas', () => {
    expect(co).toMatchObject({ nombre: 'Colombia', codigo: '57', bandera: '🇨🇴' });
    expect(us.nombre).toBe('Estados Unidos');
    expect(paisPorIso('DE')!.nombre).toBe('Alemania');
    expect(PAIS_POR_DEFECTO).toBe(co);
  });
});

describe('banderaEmoji', () => {
  it('convierte el ISO en regional indicators', () => {
    expect(banderaEmoji('us')).toBe('🇺🇸');
    expect(banderaEmoji('ES')).toBe('🇪🇸');
  });
});

describe('paisPorIso / paisPorCodigo', () => {
  it('busca por ISO sin importar mayúsculas', () => {
    expect(paisPorIso('mx')!.codigo).toBe('52');
    expect(paisPorIso('ZZ')).toBeUndefined();
    expect(paisPorIso(null)).toBeUndefined();
  });

  it('indicativos compartidos devuelven el país preferido', () => {
    expect(paisPorCodigo('1')!.iso).toBe('US');
    expect(paisPorCodigo('7')!.iso).toBe('RU');
    expect(paisPorCodigo('44')!.iso).toBe('GB');
    expect(paisPorCodigo('57')!.iso).toBe('CO');
    expect(paisPorCodigo('9999')).toBeUndefined();
  });
});

describe('soloDigitos', () => {
  it('quita todo lo que no sea dígito y corta en 15', () => {
    expect(soloDigitos('300 123-4567')).toBe('3001234567');
    expect(soloDigitos('1234567890123456789')).toBe('123456789012345');
  });
});

describe('formatTelefono', () => {
  it('antepone el indicativo con un espacio', () => {
    expect(formatTelefono(co, '300 123 4567')).toBe('+57 3001234567');
    expect(formatTelefono(ca, '4165550123')).toBe('+1 4165550123');
  });

  it('con número vacío deja solo el indicativo', () => {
    expect(formatTelefono(co, '')).toBe('+57 ');
  });
});

describe('parseTelefono', () => {
  it('lee el formato guardado', () => {
    expect(parseTelefono('+57 3001234567')).toEqual({ pais: co, numero: '3001234567' });
    expect(parseTelefono('+34 612345678').pais.iso).toBe('ES');
  });

  it('indicativos compartidos: +1 → EE. UU., +7 → Rusia', () => {
    expect(parseTelefono('+1 2025550123').pais).toBe(us);
    expect(parseTelefono('+7 9161234567').pais.iso).toBe('RU');
  });

  it('acepta el indicativo pegado y separadores', () => {
    expect(parseTelefono('+573001234567')).toEqual({ pais: co, numero: '3001234567' });
    expect(parseTelefono('+52 (55) 1234-5678')).toEqual({
      pais: paisPorIso('MX'),
      numero: '5512345678',
    });
    expect(parseTelefono('+358401234567').pais.iso).toBe('FI');
  });

  it('formato desconocido → Colombia con los dígitos del texto', () => {
    expect(parseTelefono('300 123 4567')).toEqual({ pais: co, numero: '3001234567' });
    expect(parseTelefono('')).toEqual({ pais: co, numero: '' });
    expect(parseTelefono(null)).toEqual({ pais: co, numero: '' });
  });

  it('el número vacío con indicativo conserva el país', () => {
    expect(parseTelefono('+1 ')).toEqual({ pais: us, numero: '' });
  });

  it('es inverso de formatTelefono', () => {
    const mx = paisPorIso('MX')!;
    expect(parseTelefono(formatTelefono(mx, '5512345678'))).toEqual({
      pais: mx,
      numero: '5512345678',
    });
  });
});

describe('normalizarTexto', () => {
  it('quita tildes y pasa a minúsculas', () => {
    expect(normalizarTexto('  Perú ')).toBe('peru');
  });
});

describe('filtrarPaises', () => {
  it('sin texto devuelve todos', () => {
    expect(filtrarPaises('')).toHaveLength(PAISES.length);
  });

  it('por nombre sin tildes', () => {
    expect(filtrarPaises('peru').map((p) => p.iso)).toEqual(['PE']);
    expect(filtrarPaises('Méx').map((p) => p.iso)).toContain('MX');
  });

  it('por código ISO', () => {
    expect(filtrarPaises('co').map((p) => p.iso)).toContain('CO');
    expect(filtrarPaises('us').map((p) => p.iso)).toContain('US');
  });

  it('por indicativo con o sin +', () => {
    const conMas = filtrarPaises('+57').map((p) => p.iso);
    expect(conMas).toEqual(['CO']);
    const uno = filtrarPaises('1').map((p) => p.iso);
    expect(uno.slice(0, 2)).toEqual(['US', 'CA']);
    expect(uno).toContain('PR');
  });
});
