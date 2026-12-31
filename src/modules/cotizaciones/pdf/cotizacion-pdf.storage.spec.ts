import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  CotizacionPdfStorage,
  PdfPathOutsideStorageError,
  resolveInside,
} from './cotizacion-pdf.storage';

describe('resolveInside', () => {
  const base = '/srv/pdfs';

  it('resuelve rutas relativas dentro del directorio base', () => {
    expect(resolveInside(base, 'q1/Cotizacion-001.pdf')).toBe(
      '/srv/pdfs/q1/Cotizacion-001.pdf',
    );
    expect(resolveInside(base, 'q1/../q2/a.pdf')).toBe('/srv/pdfs/q2/a.pdf');
    // Un nombre que empieza con ".." pero no sale del directorio es válido.
    expect(resolveInside(base, '..q1.pdf')).toBe('/srv/pdfs/..q1.pdf');
  });

  it.each([
    ['../etc/passwd'],
    ['q1/../../etc/passwd'],
    ['/etc/passwd'],
    ['..'],
    ['.'],
    [''],
    ['q1/\0.pdf'],
  ])('rechaza %j', (ruta) => {
    expect(() => resolveInside(base, ruta)).toThrow(PdfPathOutsideStorageError);
  });

  it('rechaza un directorio hermano con el mismo prefijo', () => {
    expect(() => resolveInside(base, '../pdfs-otro/a.pdf')).toThrow(
      PdfPathOutsideStorageError,
    );
  });
});

describe('CotizacionPdfStorage (directorio temporal)', () => {
  let dir: string;
  let storage: CotizacionPdfStorage;

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'rag-pdf-test-'));
    const config = {
      getOrThrow: jest.fn().mockReturnValue(dir),
    } as unknown as ConfigService;
    storage = new CotizacionPdfStorage(config);
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('write crea subcarpetas y read devuelve el contenido', async () => {
    await storage.write('q1/Cotizacion-001.pdf', Buffer.from('%PDF-1'));
    await expect(storage.read('q1/Cotizacion-001.pdf')).resolves.toEqual(
      Buffer.from('%PDF-1'),
    );
    // Sin temporales sueltos tras el rename atómico.
    expect(await fs.readdir(join(dir, 'q1'))).toEqual(['Cotizacion-001.pdf']);
  });

  it('write sobrescribe un PDF existente', async () => {
    await storage.write('q1/a.pdf', Buffer.from('v1'));
    await storage.write('q1/a.pdf', Buffer.from('v2'));
    await expect(storage.read('q1/a.pdf')).resolves.toEqual(Buffer.from('v2'));
  });

  it('read devuelve null si el archivo no existe', async () => {
    await expect(storage.read('q1/no.pdf')).resolves.toBeNull();
  });

  it('read propaga errores distintos de ENOENT', async () => {
    await fs.mkdir(join(dir, 'q1', 'carpeta.pdf'), { recursive: true });
    await expect(storage.read('q1/carpeta.pdf')).rejects.toMatchObject({
      code: 'EISDIR',
    });
  });

  it('remove borra y no falla si ya no existe', async () => {
    await storage.write('q1/a.pdf', Buffer.from('x'));
    await storage.remove('q1/a.pdf');
    await expect(storage.read('q1/a.pdf')).resolves.toBeNull();
    await expect(storage.remove('q1/a.pdf')).resolves.toBeUndefined();
  });

  it('no lee ni escribe fuera del directorio base', async () => {
    await expect(storage.read('../fuera.pdf')).rejects.toThrow(
      PdfPathOutsideStorageError,
    );
    await expect(
      storage.write('../../fuera.pdf', Buffer.from('x')),
    ).rejects.toThrow(PdfPathOutsideStorageError);
    expect(() => storage.resolve('/etc/passwd')).toThrow(
      PdfPathOutsideStorageError,
    );
  });

  it('baseDir es la ruta absoluta configurada', () => {
    expect(storage.baseDir()).toBe(dir);
  });
});
