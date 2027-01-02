import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import * as fs from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  CATALOGO_ARCHIVO,
  CatalogoArchivoPublisher,
  mismoContenido,
  sha256,
} from './catalogo-archivo.publisher';

/** Pruebas sobre un directorio temporal propio (nunca la carpeta real). */
describe('CatalogoArchivoPublisher (spec 20)', () => {
  let dir: string;

  function publisher(publishDir: string | undefined) {
    const config = {
      get: jest.fn((key: string) =>
        key === 'catalog.publishDir' ? publishDir : undefined,
      ),
    };
    return new CatalogoArchivoPublisher(config as unknown as ConfigService);
  }

  const esRoot = typeof process.getuid === 'function' && process.getuid() === 0;

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'catalogo-pub-'));
  });

  afterEach(async () => {
    await fs.chmod(dir, 0o755).catch(() => undefined);
    await fs.rm(dir, { recursive: true, force: true });
  });

  const contenido = '{\n  "meta": {},\n  "destinations": []\n}\n';

  it('mismoContenido compara el JSON parseado', () => {
    expect(mismoContenido('{"a":1}', '{\n  "a": 1\n}\n')).toBe(true);
    expect(mismoContenido('{"a":1}', '{"a":2}')).toBe(false);
    expect(mismoContenido('no json', '{"a":1}')).toBe(false);
  });

  it('sha256 es el hex del contenido', () => {
    expect(sha256('x')).toBe(createHash('sha256').update('x').digest('hex'));
  });

  it('verificarCarpeta: disponible si existe y se puede escribir', async () => {
    await expect(publisher(dir).verificarCarpeta()).resolves.toEqual({
      disponible: true,
      motivo: null,
    });
  });

  it('verificarCarpeta: sin configurar', async () => {
    const r = await publisher('').verificarCarpeta();
    expect(r.disponible).toBe(false);
    expect(r.motivo).toMatch(/CATALOG_PUBLISH_DIR/);
  });

  it('verificarCarpeta: carpeta inexistente o que es un archivo', async () => {
    const r = await publisher(join(dir, 'no-existe')).verificarCarpeta();
    expect(r.disponible).toBe(false);
    expect(r.motivo).toMatch(/no existe/);
    await fs.writeFile(join(dir, 'archivo'), 'x');
    const r2 = await publisher(join(dir, 'archivo')).verificarCarpeta();
    expect(r2.disponible).toBe(false);
  });

  (esRoot ? it.skip : it)(
    'verificarCarpeta: carpeta sin permiso de escritura',
    async () => {
      await fs.chmod(dir, 0o555);
      const r = await publisher(dir).verificarCarpeta();
      expect(r.disponible).toBe(false);
      expect(r.motivo).toMatch(/no puede escribir/);
    },
  );

  it('publicar escribe catalogo.json (0644) sin dejar temporales', async () => {
    const r = await publisher(dir).publicar(contenido);
    expect(r).toEqual({
      estado: 'publicado',
      hash: sha256(contenido),
      bytes: Buffer.byteLength(contenido),
    });
    await expect(
      fs.readFile(join(dir, CATALOGO_ARCHIVO), 'utf8'),
    ).resolves.toBe(contenido);
    expect(await fs.readdir(dir)).toEqual([CATALOGO_ARCHIVO]);
    const stat = await fs.stat(join(dir, CATALOGO_ARCHIVO));
    expect(stat.mode & 0o777).toBe(0o644);
  });

  it('publicar reemplaza el archivo existente con rename (inodo nuevo)', async () => {
    await fs.writeFile(join(dir, CATALOGO_ARCHIVO), '{"viejo":true}');
    const antes = await fs.stat(join(dir, CATALOGO_ARCHIVO));
    await expect(publisher(dir).publicar(contenido)).resolves.toMatchObject({
      estado: 'publicado',
    });
    const despues = await fs.stat(join(dir, CATALOGO_ARCHIVO));
    expect(despues.ino).not.toBe(antes.ino);
    await expect(
      fs.readFile(join(dir, CATALOGO_ARCHIVO), 'utf8'),
    ).resolves.toBe(contenido);
  });

  it('publicar responde sin-cambios si el JSON es igual (aunque cambie el formato)', async () => {
    await fs.writeFile(
      join(dir, CATALOGO_ARCHIVO),
      '{"meta":{},"destinations":[]}',
    );
    const r = await publisher(dir).publicar(contenido);
    expect(r.estado).toBe('sin-cambios');
    await expect(
      fs.readFile(join(dir, CATALOGO_ARCHIVO), 'utf8'),
    ).resolves.toBe('{"meta":{},"destinations":[]}');
  });

  it('publicar sobrescribe un archivo actual que no es JSON válido', async () => {
    await fs.writeFile(join(dir, CATALOGO_ARCHIVO), 'roto');
    await expect(publisher(dir).publicar(contenido)).resolves.toMatchObject({
      estado: 'publicado',
    });
  });

  it('publicar con carpeta inexistente → 503 sin crearla', async () => {
    const destino = join(dir, 'no-existe');
    await expect(publisher(destino).publicar(contenido)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(fs.stat(destino)).rejects.toThrow();
  });

  (esRoot ? it.skip : it)(
    'publicar en carpeta no escribible → 503',
    async () => {
      await fs.chmod(dir, 0o555);
      await expect(publisher(dir).publicar(contenido)).rejects.toThrow(
        /no puede escribir/,
      );
    },
  );

  it('si el rename falla responde 503 y borra el temporal', async () => {
    // catalogo.json es una carpeta: el rename del archivo temporal falla.
    await fs.mkdir(join(dir, CATALOGO_ARCHIVO));
    await fs.writeFile(join(dir, CATALOGO_ARCHIVO, 'x'), 'x');
    await expect(publisher(dir).publicar(contenido)).rejects.toThrow(
      /No se pudo escribir el catálogo/,
    );
    expect(await fs.readdir(dir)).toEqual([CATALOGO_ARCHIVO]);
  });
});
