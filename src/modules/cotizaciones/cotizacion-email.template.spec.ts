import {
  AGENCY_WHATSAPP,
  buildCotizacionEmail,
  escapeHtml,
  formatFecha,
  formatMoney,
  formatNumero,
  ordenarItems,
} from './cotizacion-email.template';
import type { Cotizacion } from './entities/cotizacion.entity';
import type { CotizacionItem } from './entities/cotizacion-item.entity';

const item = (over: Partial<CotizacionItem>): CotizacionItem =>
  ({
    id: 'i',
    orden: 0,
    nombre: 'Pao Pao',
    descripcion: null,
    fechaServicio: null,
    cantidad: 1,
    precioUnitario: 390000,
    subtotal: 390000,
    productoId: null,
    producto: null,
    ...over,
  }) as CotizacionItem;

const cotizacion = (over: Partial<Cotizacion> = {}): Cotizacion =>
  ({
    id: 'q1',
    numero: 7,
    tipo: 'cotizacion',
    estado: 'borrador',
    moneda: 'COP',
    fechaEmision: '2027-01-10',
    subtotal: 780000,
    descuento: 0,
    total: 780000,
    observaciones: null,
    cliente: {
      nombresApellidos: 'Ana Pérez',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '123',
      telefono: '300',
      ciudad: 'Bogotá',
      email: 'ana@x.com',
    },
    items: [item({ cantidad: 2, subtotal: 780000 })],
    ...over,
  }) as Cotizacion;

describe('helpers de formato', () => {
  it('escapeHtml escapa los caracteres peligrosos y tolera null', () => {
    expect(escapeHtml(`<b a="1">'x' & y</b>`)).toBe(
      '&lt;b a=&quot;1&quot;&gt;&#39;x&#39; &amp; y&lt;/b&gt;',
    );
    expect(escapeHtml(null)).toBe('');
  });

  it('formatMoney usa pesos sin decimales y USD con decimales', () => {
    expect(formatMoney(390000)).toMatch(/390\.000/);
    expect(formatMoney(12.5, 'USD')).toMatch(/12,50/);
  });

  it('formatFecha no se corre de día por zona horaria', () => {
    expect(formatFecha('2027-01-10')).toMatch(/10/);
    expect(formatFecha('2027-01-10')).toMatch(/ene/);
    expect(formatFecha(null)).toBe('');
    expect(formatFecha('basura')).toBe('basura');
  });

  it('formatNumero rellena a 3 dígitos', () => {
    expect(formatNumero(7)).toBe('007');
    expect(formatNumero(1234)).toBe('1234');
  });

  it('ordenarItems ordena por fecha (sin fecha al final) solo si se pide', () => {
    const items = [
      item({ orden: 0, nombre: 'sin fecha' }),
      item({ orden: 1, nombre: 'b', fechaServicio: '2027-01-12' }),
      item({ orden: 2, nombre: 'a', fechaServicio: '2027-01-11' }),
    ];
    expect(ordenarItems(items, true).map((i) => i.nombre)).toEqual([
      'a',
      'b',
      'sin fecha',
    ]);
    expect(ordenarItems(items, false).map((i) => i.nombre)).toEqual([
      'sin fecha',
      'b',
      'a',
    ]);
  });
});

describe('buildCotizacionEmail', () => {
  it('arma asunto con tipo y número', () => {
    expect(buildCotizacionEmail(cotizacion()).subject).toBe(
      'Cotización N.º 007 — Luxury Horizon',
    );
    expect(
      buildCotizacionEmail(cotizacion({ tipo: 'itinerario' })).subject,
    ).toBe('Itinerario N.º 007 — Luxury Horizon');
  });

  it('incluye cliente, líneas, total y enlace de WhatsApp', () => {
    const { html, text } = buildCotizacionEmail(cotizacion());
    expect(html).toContain('Ana Pérez');
    expect(html).toContain('CC 123');
    expect(html).toContain('Pao Pao');
    expect(html).toMatch(/780\.000/);
    expect(html).toContain(`https://wa.me/${AGENCY_WHATSAPP}?text=`);
    expect(text).toContain('Pao Pao · 2 ×');
  });

  it('menciona el PDF adjunto en HTML y texto', () => {
    const { html, text } = buildCotizacionEmail(cotizacion());
    expect(html).toContain('También la adjuntamos en PDF.');
    expect(text).toContain('Adjuntamos tu cotización en PDF.');
  });

  it('escapa contenido del usuario (sin inyección HTML)', () => {
    const { html } = buildCotizacionEmail(
      cotizacion({
        observaciones: '<script>alert(1)</script>',
        items: [item({ nombre: '<img src=x onerror=1>' })],
      }),
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });

  it('muestra descuento y observaciones solo si existen', () => {
    const sin = buildCotizacionEmail(cotizacion());
    expect(sin.html).not.toContain('Descuento');
    expect(sin.html).not.toContain('Observaciones');
    const con = buildCotizacionEmail(
      cotizacion({
        descuento: 80000,
        total: 700000,
        observaciones: 'Pago 50%',
      }),
    );
    expect(con.html).toContain('Descuento');
    expect(con.html).toContain('Pago 50%');
    expect(con.text).toContain('Descuento:');
  });

  it('en itinerario agrega embarque e incluye del producto', () => {
    const { html } = buildCotizacionEmail(
      cotizacion({
        tipo: 'itinerario',
        items: [
          item({
            fechaServicio: '2027-01-11',
            producto: {
              lugarEmbarque: 'Muelle La Bodeguita',
              metadata: { includes: { es: ['Almuerzo'], en: ['Lunch'] } },
            } as CotizacionItem['producto'],
          }),
        ],
      }),
    );
    expect(html).toContain('Muelle La Bodeguita');
    expect(html).toContain('<li>Almuerzo</li>');
  });

  it('en cotización no agrega el detalle del producto', () => {
    const { html } = buildCotizacionEmail(
      cotizacion({
        items: [
          item({
            producto: {
              lugarEmbarque: 'Muelle X',
              metadata: { includes: { es: ['Almuerzo'], en: [] } },
            } as CotizacionItem['producto'],
          }),
        ],
      }),
    );
    expect(html).not.toContain('Muelle X');
  });

  it('muestra el horario de la línea bajo la fecha y en el texto (spec 16)', () => {
    const email = buildCotizacionEmail(
      cotizacion({
        items: [
          item({
            nombre: 'City Tour',
            fechaServicio: '2027-01-10',
            horaInicio: '13:00',
            horaFin: '17:00',
          }),
          item({ orden: 1, nombre: 'Sin hora', fechaServicio: null }),
        ],
      }),
    );
    expect(email.html).toContain('13:00–17:00');
    expect(email.text).toMatch(/2027 13:00–17:00 · City Tour/);
    expect(email.text).toContain('- Sin fecha · Sin hora');
  });

  it('agrega la sección extra (recordatorios) antes del botón de WhatsApp', () => {
    const email = buildCotizacionEmail(cotizacion(), {
      html: '<div id="extra">Recordatorios</div>',
      text: ['', 'Recordatorios de calendario'],
    });
    expect(email.html.indexOf('id="extra"')).toBeGreaterThan(0);
    expect(email.html.indexOf('id="extra"')).toBeLessThan(
      email.html.indexOf('Confirmar por WhatsApp'),
    );
    expect(email.text).toContain('Recordatorios de calendario');
    expect(buildCotizacionEmail(cotizacion()).html).not.toContain('id="extra"');
  });
});
