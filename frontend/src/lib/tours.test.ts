import { describe, expect, it } from 'vitest';
import type { ProductoDto } from '../api/cotizaciones-types';
import {
  PRICE_UNIT_DEFAULT,
  esUrlImagenValida,
  etiquetaHorario,
  horaCorta,
  textoHorario,
  margenTour,
  moverItem,
  parseMonto,
  primeraImagen,
  tourFormInicial,
  tourPayload,
  validarTourForm,
  type TourForm,
  fechaHoraColombia,
  mensajePublicacion,
  motivoSinPublicar,
  textoUltimaPublicacion,
} from './tours';

const producto: ProductoDto = {
  id: 'p1',
  slug: 'pao-pao',
  nombre: 'Pao Pao',
  destino: 'Cartagena',
  neto: 300000,
  costoMuelle: 25000,
  precioPublico: 390000,
  precioDolar: null,
  moneda: 'COP',
  descripcion: 'Experiencia Premium',
  lugarEmbarque: null,
  horaInicio: null,
  horaFin: null,
  proveedorId: null,
  activo: true,
  metadata: {
    catalog_id: 'cartagena',
    price_unit: 'COP / persona',
    highlights: { es: ['Snorkel'], en: ['Snorkeling'] },
    includes: { es: ['Almuerzo'], en: ['Lunch'] },
    images: ['https://luxuryhorizon.lat/a.webp', 'https://luxuryhorizon.lat/b.webp'],
    price_options: [{ price_cop: 450000, label_es: 'VIP', label_en: 'VIP' }],
    upsell: { es: 'Langosta', en: 'Lobster' },
    description_en: 'Premium',
  },
};

describe('tourFormInicial', () => {
  it('crea un formulario vacío con defaults', () => {
    const form = tourFormInicial();
    expect(form).toMatchObject({
      nombre: '',
      activo: true,
      moneda: 'COP',
      priceUnit: PRICE_UNIT_DEFAULT,
      priceOptions: [],
      images: [],
      highlights: { es: [], en: [] },
    });
  });

  it('carga los datos del tour (montos como texto, null como vacío)', () => {
    const form = tourFormInicial(producto);
    expect(form).toMatchObject({
      nombre: 'Pao Pao',
      precioPublico: '390000',
      neto: '300000',
      precioDolar: '',
      lugarEmbarque: '',
      priceUnit: 'COP / persona',
      priceOptions: [{ price: '450000', labelEs: 'VIP', labelEn: 'VIP' }],
      notIncludes: { es: [], en: [] },
      upsellEn: 'Lobster',
      descriptionEn: 'Premium',
      embarkationEn: '',
    });
  });

  it('copia las listas para no mutar el producto', () => {
    const form = tourFormInicial(producto);
    form.highlights.es.push('Otro');
    form.images.pop();
    expect(producto.metadata?.highlights?.es).toEqual(['Snorkel']);
    expect(producto.metadata?.images).toHaveLength(2);
  });

  it('tour sin metadata no inventa la unidad de precio', () => {
    expect(tourFormInicial({ ...producto, metadata: null }).priceUnit).toBe('');
  });
});

describe('parseMonto', () => {
  it('vacío es null', () => {
    expect(parseMonto('  ')).toBeNull();
  });

  it('acepta enteros, decimales con punto o coma y miles con punto', () => {
    expect(parseMonto('390000')).toBe(390000);
    expect(parseMonto('390.000')).toBe(390000);
    expect(parseMonto('1.250.000,50')).toBe(1250000.5);
    expect(parseMonto('99,9')).toBe(99.9);
    expect(parseMonto('120.5')).toBe(120.5);
    expect(parseMonto(' 1 000 ')).toBe(1000);
  });

  it('NaN para negativos, letras o más de 2 decimales', () => {
    expect(parseMonto('-5')).toBeNaN();
    expect(parseMonto('abc')).toBeNaN();
    expect(parseMonto('1.234')).toBe(1234);
    expect(parseMonto('1.2345')).toBeNaN();
  });
});

describe('esUrlImagenValida', () => {
  it('solo acepta https', () => {
    expect(esUrlImagenValida('https://x.com/a.jpg')).toBe(true);
    expect(esUrlImagenValida('http://x.com/a.jpg')).toBe(false);
    expect(esUrlImagenValida('images/a.jpg')).toBe(false);
  });
});

describe('validarTourForm', () => {
  const valido = (): TourForm => tourFormInicial(producto);

  it('un tour completo no tiene errores', () => {
    expect(validarTourForm(valido())).toEqual([]);
  });

  it('exige nombre, destino y precio al público', () => {
    const form = { ...tourFormInicial(), nombre: ' ' };
    expect(validarTourForm(form)).toEqual([
      'El nombre es obligatorio.',
      'El destino es obligatorio.',
      'El precio al público es obligatorio.',
    ]);
  });

  it('detecta montos, moneda, opciones e imágenes inválidas', () => {
    const form: TourForm = {
      ...valido(),
      precioPublico: 'abc',
      neto: '-1',
      moneda: 'PESOS',
      priceOptions: [
        { price: 'x', labelEs: '', labelEn: '' },
        { price: '', labelEs: '', labelEn: '' },
      ],
      images: ['http://inseguro.com/a.jpg', ''],
    };
    expect(validarTourForm(form)).toEqual([
      'El precio al público no es un monto válido.',
      'El neto no es un monto válido.',
      'La moneda debe tener 3 letras (ej. COP).',
      'Opción de precio 1: el precio no es válido.',
      'Opción de precio 1: falta la etiqueta en español.',
      'Imágenes con URL inválida (deben empezar por https://): http://inseguro.com/a.jpg',
    ]);
  });
});

describe('tourPayload', () => {
  it('recorta, convierte montos y descarta ítems vacíos', () => {
    const form: TourForm = {
      ...tourFormInicial(producto),
      nombre: ' Pao Pao VIP ',
      precioPublico: '400.000',
      neto: '',
      moneda: 'cop',
      lugarEmbarque: '  ',
      highlights: { es: ['Snorkel ', ' '], en: [''] },
      priceOptions: [
        { price: '450000', labelEs: ' VIP ', labelEn: 'VIP' },
        { price: '', labelEs: '', labelEn: '' },
      ],
      images: [' https://x.com/1.jpg ', ''],
      descriptionEn: '',
    };
    const payload = tourPayload(form);
    expect(payload).toMatchObject({
      nombre: 'Pao Pao VIP',
      precioPublico: 400000,
      neto: null,
      costoMuelle: 25000,
      moneda: 'COP',
      lugarEmbarque: null,
      activo: true,
    });
    expect(payload.metadata).toEqual({
      price_unit: 'COP / persona',
      price_options: [{ price_cop: 450000, label_es: 'VIP', label_en: 'VIP' }],
      highlights: { es: ['Snorkel'], en: [] },
      includes: { es: ['Almuerzo'], en: ['Lunch'] },
      not_includes: { es: [], en: [] },
      upsell: { es: 'Langosta', en: 'Lobster' },
      description_en: null,
      embarkation_en: null,
      images: ['https://x.com/1.jpg'],
    });
    expect(payload.metadata).not.toHaveProperty('catalog_id');
  });
});

describe('margenTour', () => {
  it('precio − neto − muelle, con porcentaje sobre el precio', () => {
    expect(margenTour(390000, 300000, 25000)).toEqual({ valor: 65000, porcentaje: 16.7 });
    expect(margenTour(100, 80, null)).toEqual({ valor: 20, porcentaje: 20 });
  });

  it('null sin precio o sin neto, o con montos inválidos', () => {
    expect(margenTour(null, 1, 0)).toBeNull();
    expect(margenTour(100, null, 0)).toBeNull();
    expect(margenTour(100, Number.NaN, 0)).toBeNull();
  });

  it('margen negativo y precio cero', () => {
    expect(margenTour(0, 10, 0)).toEqual({ valor: -10, porcentaje: null });
  });
});

describe('moverItem', () => {
  it('sube y baja sin mutar la lista', () => {
    const lista = ['a', 'b', 'c'];
    expect(moverItem(lista, 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moverItem(lista, 1, 1)).toEqual(['a', 'c', 'b']);
    expect(lista).toEqual(['a', 'b', 'c']);
  });

  it('ignora movimientos fuera de rango', () => {
    const lista = ['a', 'b'];
    expect(moverItem(lista, 0, -1)).toBe(lista);
    expect(moverItem(lista, 1, 1)).toBe(lista);
    expect(moverItem(lista, 5, -1)).toBe(lista);
  });
});

describe('primeraImagen', () => {
  it('devuelve la primera URL no vacía o null', () => {
    expect(primeraImagen(producto)).toBe('https://luxuryhorizon.lat/a.webp');
    expect(primeraImagen({ ...producto, metadata: { images: [' ', 'https://b'] } })).toBe(
      'https://b',
    );
    expect(primeraImagen({ ...producto, metadata: null })).toBeNull();
  });
});

describe('horario del tour', () => {
  const city = { nombre: 'City Tour', horaInicio: null, horaFin: null };

  it('horaCorta quita el cero a la izquierda', () => {
    expect(horaCorta('08:00')).toBe('8:00');
    expect(horaCorta('13:30')).toBe('13:30');
    expect(horaCorta('00:15')).toBe('0:15');
  });

  it('etiquetaHorario: sin horas solo el nombre', () => {
    expect(etiquetaHorario(city)).toBe('City Tour');
    expect(textoHorario(city)).toBeNull();
  });

  it('etiquetaHorario: con inicio y fin', () => {
    expect(etiquetaHorario({ ...city, horaInicio: '08:00', horaFin: '12:00' })).toBe(
      'City Tour · 8:00–12:00',
    );
    expect(etiquetaHorario({ ...city, horaInicio: '13:00', horaFin: '17:00' })).toBe(
      'City Tour · 13:00–17:00',
    );
  });

  it('etiquetaHorario: solo inicio o solo fin', () => {
    expect(etiquetaHorario({ ...city, horaInicio: '07:30' })).toBe('City Tour · desde 7:30');
    expect(etiquetaHorario({ ...city, horaFin: '12:00' })).toBe('City Tour · hasta 12:00');
  });

  it('el formulario carga, valida y envía el horario', () => {
    const form = tourFormInicial({ ...producto, horaInicio: '08:00', horaFin: null });
    expect(form).toMatchObject({ horaInicio: '08:00', horaFin: '' });
    expect(tourPayload(form)).toMatchObject({ horaInicio: '08:00', horaFin: null });
    expect(validarTourForm({ ...form, horaFin: '07:00' })).toEqual([
      'La hora de fin debe ser posterior a la hora de inicio.',
    ]);
    expect(validarTourForm({ ...form, horaInicio: '8:00', horaFin: '25:00' })).toEqual([
      'La hora de inicio debe tener el formato HH:MM (24 h).',
      'La hora de fin debe tener el formato HH:MM (24 h).',
    ]);
    expect(validarTourForm({ ...form, horaFin: '12:00' })).toEqual([]);
  });
});

describe('operador del tour (spec 19)', () => {
  it('se carga del tour y se envía (vacío = null)', () => {
    const form = tourFormInicial({ ...producto, proveedorId: 'op1' });
    expect(form.proveedorId).toBe('op1');
    expect(tourPayload(form).proveedorId).toBe('op1');
    expect(tourFormInicial().proveedorId).toBe('');
    expect(tourPayload({ ...form, proveedorId: '' }).proveedorId).toBeNull();
  });
});

describe('catálogo del sitio (spec 20)', () => {
  const publicacion = {
    publicadoAt: '2027-01-02T20:05:00.000Z',
    publicadoPor: { id: 'u1', nombre: 'Eder Barrios' },
    tours: 28,
    bytes: 41000,
    hash: 'h'.repeat(64),
  };

  it('mensajePublicacion según el estado', () => {
    expect(mensajePublicacion({ estado: 'publicado', productos: 28 })).toBe(
      'Publicado: el sitio ya muestra la versión nueva (28 tours).',
    );
    expect(mensajePublicacion({ estado: 'sin-cambios', productos: 1 })).toBe(
      'Sin cambios: el sitio ya muestra este catálogo (1 tour).',
    );
  });

  it('motivoSinPublicar: cargando, carpeta no disponible y habilitado', () => {
    expect(motivoSinPublicar(undefined)).toBe('Consultando la carpeta del catálogo…');
    expect(
      motivoSinPublicar({ disponible: false, motivo: 'La carpeta no existe', ultimaPublicacion: null }),
    ).toBe('La carpeta no existe');
    expect(motivoSinPublicar({ disponible: false, motivo: null, ultimaPublicacion: null })).toMatch(
      /no está disponible/,
    );
    expect(motivoSinPublicar({ disponible: true, motivo: null, ultimaPublicacion: publicacion })).toBeNull();
  });

  it('fechaHoraColombia convierte a la hora de Bogotá (UTC-5) en 24 h', () => {
    expect(fechaHoraColombia('2027-01-02T20:05:00.000Z')).toBe('02/01/2027 15:05');
    expect(fechaHoraColombia('2027-01-03T03:30:00.000Z')).toBe('02/01/2027 22:30');
  });

  it('textoUltimaPublicacion: con autor, sin autor y sin publicaciones', () => {
    expect(textoUltimaPublicacion(publicacion)).toBe(
      'Última publicación: 02/01/2027 15:05 por Eder Barrios (28 tours).',
    );
    expect(textoUltimaPublicacion({ ...publicacion, publicadoPor: null, tours: 1 })).toBe(
      'Última publicación: 02/01/2027 15:05 (1 tour).',
    );
    expect(textoUltimaPublicacion(null)).toMatch(/Aún no se ha publicado/);
    expect(textoUltimaPublicacion(undefined)).toMatch(/catalogo.json del repositorio/);
  });
});
