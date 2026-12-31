import {
  detectarMimeFirma,
  huellaFirma,
  MAX_FIRMA_BYTES,
  parsearFirmaDataUrl,
} from './firma-imagen';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('resto-del-png'),
]);
const JPG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('jpg'),
]);
const dataUrl = (mime: string, content: Buffer) =>
  `data:${mime};base64,${content.toString('base64')}`;

describe('detectarMimeFirma', () => {
  it('reconoce PNG y JPEG por sus bytes', () => {
    expect(detectarMimeFirma(PNG)).toBe('image/png');
    expect(detectarMimeFirma(JPG)).toBe('image/jpeg');
    expect(detectarMimeFirma(Buffer.from('GIF89a......'))).toBeNull();
    expect(detectarMimeFirma(Buffer.alloc(0))).toBeNull();
  });
});

describe('parsearFirmaDataUrl', () => {
  it('acepta PNG y JPG (también image/jpg) y usa el tipo real', () => {
    expect(parsearFirmaDataUrl(dataUrl('image/png', PNG))).toEqual({
      mime: 'image/png',
      content: PNG,
    });
    expect(parsearFirmaDataUrl(dataUrl('image/jpg', JPG))).toEqual({
      mime: 'image/jpeg',
      content: JPG,
    });
    // El prefijo dice PNG pero el contenido es JPEG: manda el contenido.
    expect(parsearFirmaDataUrl(dataUrl('image/png', JPG))).toMatchObject({
      mime: 'image/jpeg',
    });
  });

  it('rechaza otros formatos, contenido falso, vacío o muy pesado', () => {
    expect(parsearFirmaDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toEqual({
      error: 'La firma debe ser una imagen PNG o JPG',
    });
    expect(parsearFirmaDataUrl('no es un data url')).toHaveProperty('error');
    expect(
      parsearFirmaDataUrl(dataUrl('image/png', Buffer.from('texto plano'))),
    ).toEqual({ error: 'La firma debe ser una imagen PNG o JPG' });
    expect(parsearFirmaDataUrl('data:image/png;base64,')).toHaveProperty(
      'error',
    );
    const grande = Buffer.concat([PNG, Buffer.alloc(MAX_FIRMA_BYTES)]);
    expect(parsearFirmaDataUrl(dataUrl('image/png', grande))).toEqual({
      error: 'La firma pesa demasiado (máximo 200 KB)',
    });
  });
});

describe('huellaFirma', () => {
  it('es estable y cambia con el contenido', () => {
    expect(huellaFirma(PNG)).toBe(huellaFirma(Buffer.from(PNG)));
    expect(huellaFirma(PNG)).not.toBe(huellaFirma(JPG));
    expect(huellaFirma(PNG)).toHaveLength(16);
  });
});
