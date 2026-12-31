import PDFDocument from 'pdfkit';
import {
  drawEncabezado,
  formatFechaLarga,
  registerPdfFonts,
} from './pdf-common';

describe('pdf-common', () => {
  it('formatFechaLarga', () => {
    expect(formatFechaLarga('2026-12-31')).toBe('31 de diciembre de 2026');
    expect(formatFechaLarga(null)).toBe('');
    expect(formatFechaLarga('x')).toBe('x');
  });

  it('drawEncabezado reduce los títulos largos para que quepan en una línea', () => {
    const tamanos = (titulo: string) => {
      const doc = new PDFDocument({ size: 'A4' });
      registerPdfFonts(doc);
      const sizes: number[] = [];
      const original = doc.fontSize.bind(doc);
      jest.spyOn(doc, 'fontSize').mockImplementation((s: number) => {
        sizes.push(s);
        return original(s);
      });
      const textSpy = jest.spyOn(doc, 'text');
      const y = drawEncabezado(doc, {
        titulo,
        numero: '007',
        fecha: '2026-12-31',
      });
      const idx = textSpy.mock.calls.findIndex((c) => c[0] === titulo);
      doc.end();
      return { y, idx, sizes };
    };
    const corto = tamanos('COTIZACIÓN');
    const largo = tamanos('COMPROBANTE DE EGRESO DE CAJA');
    expect(corto.y).toBe(139);
    expect(corto.idx).toBeGreaterThan(-1);
    // Tamaño con el que se dibuja el título: el que sigue a la medición en 19.
    const titulo = (sizes: number[]) => sizes[sizes.indexOf(19) + 1];
    expect(titulo(corto.sizes)).toBe(19);
    expect(titulo(largo.sizes)).toBeLessThan(19);
  });
});
