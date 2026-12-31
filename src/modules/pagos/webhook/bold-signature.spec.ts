import { createHmac } from 'crypto';
import { calcularFirmaBold, verificarFirmaBold } from './bold-signature';

const SECRET = 'llave-secreta-de-prueba';
const BODY = Buffer.from(
  '{"id":"evt-1","type":"SALE_APPROVED","data":{"metadata":{"reference":"LNK_1"},"payer_email":"josé@example.com"}}',
  'utf8',
);

/** Implementación de referencia, paso a paso como la documenta Bold. */
function referencia(body: Buffer, secret: string): string {
  const base64 = Buffer.from(body).toString('base64');
  return createHmac('sha256', secret).update(base64).digest('hex');
}

describe('calcularFirmaBold', () => {
  it('es HMAC-SHA256 (hex) del cuerpo crudo en base64', () => {
    const firma = calcularFirmaBold(BODY, SECRET);
    expect(firma).toBe(referencia(BODY, SECRET));
    expect(firma).toMatch(/^[0-9a-f]{64}$/);
  });

  it('no es el HMAC del cuerpo sin codificar', () => {
    const directo = createHmac('sha256', SECRET).update(BODY).digest('hex');
    expect(calcularFirmaBold(BODY, SECRET)).not.toBe(directo);
  });

  it('cambia con otra llave', () => {
    expect(calcularFirmaBold(BODY, 'otra')).not.toBe(
      calcularFirmaBold(BODY, SECRET),
    );
  });
});

describe('verificarFirmaBold', () => {
  const firma = referencia(BODY, SECRET);

  it('acepta la firma correcta (sin importar mayúsculas ni espacios)', () => {
    expect(verificarFirmaBold(BODY, firma, SECRET)).toBe(true);
    expect(verificarFirmaBold(BODY, ` ${firma.toUpperCase()} `, SECRET)).toBe(
      true,
    );
  });

  it('rechaza una firma inválida o de otro largo', () => {
    const alterada = firma.slice(0, -1) + (firma.endsWith('0') ? '1' : '0');
    expect(verificarFirmaBold(BODY, alterada, SECRET)).toBe(false);
    expect(verificarFirmaBold(BODY, 'abc', SECRET)).toBe(false);
  });

  it('rechaza si falta la firma, el cuerpo o el secreto', () => {
    expect(verificarFirmaBold(BODY, undefined, SECRET)).toBe(false);
    expect(verificarFirmaBold(undefined, firma, SECRET)).toBe(false);
    expect(verificarFirmaBold(BODY, firma, '')).toBe(false);
    expect(verificarFirmaBold(BODY, firma, undefined)).toBe(false);
  });

  it('rechaza el JSON re-serializado (la firma es sobre el cuerpo crudo)', () => {
    const reserializado = Buffer.from(
      JSON.stringify(JSON.parse(BODY.toString('utf8')), null, 1),
    );
    expect(verificarFirmaBold(reserializado, firma, SECRET)).toBe(false);
  });

  it('rechaza una firma hecha con la llave vacía del modo pruebas', () => {
    expect(verificarFirmaBold(BODY, referencia(BODY, ''), SECRET)).toBe(false);
  });
});
