import { dibujarFirma, FIRMA_ALTO, huellaElaborado } from './firma-pdf';

describe('huellaElaborado', () => {
  it('nombre + huella de la firma; null sin elaborado', () => {
    expect(huellaElaborado(null)).toBeNull();
    expect(huellaElaborado(undefined)).toBeNull();
    expect(huellaElaborado({ nombre: 'Ana', firma: null })).toEqual([
      'Ana',
      null,
    ]);
    expect(
      huellaElaborado({
        nombre: 'Ana',
        firma: { mime: 'image/png', content: Buffer.from('x'), huella: 'h' },
      }),
    ).toEqual(['Ana', 'h']);
  });
});

describe('dibujarFirma', () => {
  it('centra la imagen sobre la línea con alto fijo', () => {
    const doc = { image: jest.fn() } as unknown as PDFKit.PDFDocument;
    const img = Buffer.from('png');
    expect(dibujarFirma(doc, img, 100, 500, 200)).toBe(true);
    expect(doc.image).toHaveBeenCalledWith(img, 130, 500 - FIRMA_ALTO - 2, {
      fit: [140, FIRMA_ALTO],
      align: 'center',
      valign: 'bottom',
    });
  });

  it('limita el ancho y no lanza si pdfkit no puede dibujarla', () => {
    const image = jest.fn<never, [Buffer, number, number, object]>(() => {
      throw new Error('Unknown image format.');
    });
    const doc = { image } as unknown as PDFKit.PDFDocument;
    expect(dibujarFirma(doc, Buffer.from('x'), 0, 100, 400)).toBe(false);
    expect(image.mock.calls[0][3]).toMatchObject({
      fit: [170, FIRMA_ALTO],
    });
  });
});
