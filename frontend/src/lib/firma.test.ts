import { describe, expect, it } from 'vitest';
import {
  bytesDataUrl,
  escalarFirma,
  MAX_ARCHIVO_FIRMA,
  MAX_FIRMA_BYTES,
  validarArchivoFirma,
  validarDataUrlFirma,
} from './firma';

describe('lib/firma (spec 18)', () => {
  it('validarArchivoFirma acepta PNG/JPG hasta 5 MB', () => {
    expect(validarArchivoFirma({ type: 'image/png', size: 1000 })).toBeNull();
    expect(validarArchivoFirma({ type: 'image/jpeg', size: MAX_ARCHIVO_FIRMA })).toBeNull();
    expect(validarArchivoFirma({ type: 'image/gif', size: 10 })).toMatch(/PNG o JPG/);
    expect(validarArchivoFirma({ type: 'image/svg+xml', size: 10 })).toMatch(/PNG o JPG/);
    expect(validarArchivoFirma({ type: 'image/png', size: MAX_ARCHIVO_FIRMA + 1 })).toMatch(/5 MB/);
  });

  it('escalarFirma reduce sin deformar y nunca agranda', () => {
    expect(escalarFirma(1200, 400)).toEqual({ width: 600, height: 200 });
    expect(escalarFirma(1000, 1000)).toEqual({ width: 200, height: 200 });
    expect(escalarFirma(300, 100)).toEqual({ width: 300, height: 100 });
    expect(escalarFirma(5000, 10)).toEqual({ width: 600, height: 1 });
    expect(escalarFirma(0, 10)).toEqual({ width: 0, height: 0 });
  });

  it('bytesDataUrl calcula los bytes del base64', () => {
    expect(bytesDataUrl('data:image/png;base64,QUJD')).toBe(3);
    expect(bytesDataUrl('data:image/png;base64,QUI=')).toBe(2);
    expect(bytesDataUrl('data:image/png;base64,QQ==')).toBe(1);
  });

  it('validarDataUrlFirma respeta el máximo del backend', () => {
    const chico = 'data:image/png;base64,' + 'A'.repeat(100);
    const grande = 'data:image/png;base64,' + 'A'.repeat(Math.ceil((MAX_FIRMA_BYTES * 4) / 3) + 8);
    expect(validarDataUrlFirma(chico)).toBeNull();
    expect(validarDataUrlFirma(grande)).toMatch(/pesando demasiado/);
  });
});
