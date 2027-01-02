import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Catalog } from '../../../database/seeds/catalogo.types';
import type { Usuario } from '../../usuarios/entities/usuario.entity';
import type { Producto } from '../entities/producto.entity';
import { ProductosRepository } from '../productos.repository';
import { CatalogoArchivoPublisher } from './catalogo-archivo.publisher';
import type { CatalogoPublicacion } from './catalogo-publicacion.entity';
import { CatalogoPublicacionesRepository } from './catalogo-publicaciones.repository';
import { CatalogoService, toPublicacionDto } from './catalogo.service';

describe('CatalogoService (spec 20)', () => {
  const producto = {
    slug: 'pao-pao',
    nombre: 'Pao Pao',
    destino: 'Cartagena',
    precioPublico: 390000,
    precioDolar: null,
    neto: 200000,
    costoMuelle: 40000,
    descripcion: null,
    lugarEmbarque: null,
    horaInicio: null,
    horaFin: null,
    activo: true,
    metadata: null,
  } as unknown as Producto;
  const admin = { id: 'u1', nombre: 'Eder' } as Usuario;
  const fecha = new Date('2027-01-02T15:00:00Z');
  const registro = {
    id: 'pub1',
    publicadoAt: fecha,
    publicadoPorId: 'u1',
    publicadoPor: null,
    hash: 'h'.repeat(64),
    tamanoBytes: 900,
    cantidadTours: 1,
  } as CatalogoPublicacion;

  let repository: { findActivos: jest.Mock };
  let archivo: { verificarCarpeta: jest.Mock; publicar: jest.Mock };
  let publicaciones: { registrar: jest.Mock; findUltima: jest.Mock };
  let service: CatalogoService;

  beforeEach(() => {
    repository = { findActivos: jest.fn().mockResolvedValue([producto]) };
    archivo = {
      verificarCarpeta: jest
        .fn()
        .mockResolvedValue({ disponible: true, motivo: null }),
      publicar: jest.fn().mockResolvedValue({
        estado: 'publicado',
        hash: 'h'.repeat(64),
        bytes: 900,
      }),
    };
    publicaciones = {
      registrar: jest.fn().mockResolvedValue(registro),
      findUltima: jest.fn().mockResolvedValue(null),
    };
    service = new CatalogoService(
      repository as unknown as ProductosRepository,
      archivo as unknown as CatalogoArchivoPublisher,
      publicaciones as unknown as CatalogoPublicacionesRepository,
    );
  });

  it('generar usa solo los activos del repositorio', async () => {
    const catalog = await service.generar();
    expect(repository.findActivos).toHaveBeenCalled();
    expect(catalog.destinations[0].products.map((p) => p.id)).toEqual([
      'pao-pao',
    ]);
  });

  it('toPublicacionDto usa el usuario dado o la relación cargada', () => {
    expect(toPublicacionDto(registro, admin)).toEqual({
      publicadoAt: fecha,
      publicadoPor: { id: 'u1', nombre: 'Eder' },
      tours: 1,
      bytes: 900,
      hash: 'h'.repeat(64),
    });
    expect(
      toPublicacionDto({
        ...registro,
        publicadoPor: { id: 'u2', nombre: 'Ana' } as Usuario,
      }).publicadoPor,
    ).toEqual({ id: 'u2', nombre: 'Ana' });
    expect(toPublicacionDto(registro).publicadoPor).toBeNull();
  });

  it('estado: carpeta disponible y sin publicaciones', async () => {
    await expect(service.estado()).resolves.toEqual({
      disponible: true,
      motivo: null,
      ultimaPublicacion: null,
    });
  });

  it('estado: carpeta no disponible y última publicación', async () => {
    archivo.verificarCarpeta.mockResolvedValue({
      disponible: false,
      motivo: 'no existe',
    });
    publicaciones.findUltima.mockResolvedValue({
      ...registro,
      publicadoPor: admin,
    });
    await expect(service.estado()).resolves.toEqual({
      disponible: false,
      motivo: 'no existe',
      ultimaPublicacion: {
        publicadoAt: fecha,
        publicadoPor: { id: 'u1', nombre: 'Eder' },
        tours: 1,
        bytes: 900,
        hash: 'h'.repeat(64),
      },
    });
  });

  it('publicar escribe el JSON serializado (sin neto) y registra quién publicó', async () => {
    await expect(service.publicar(admin)).resolves.toEqual({
      estado: 'publicado',
      productos: 1,
      publicacion: {
        publicadoAt: fecha,
        publicadoPor: { id: 'u1', nombre: 'Eder' },
        tours: 1,
        bytes: 900,
        hash: 'h'.repeat(64),
      },
    });
    const [contenido] = archivo.publicar.mock.calls[0] as [string];
    expect(contenido.endsWith('\n')).toBe(true);
    const publicado = JSON.parse(contenido) as Catalog;
    expect(publicado.destinations[0].products[0].price_cop).toBe(390000);
    expect(contenido).not.toContain('200000');
    expect(contenido).not.toContain('40000');
    expect(publicaciones.registrar).toHaveBeenCalledWith({
      publicadoPorId: 'u1',
      hash: 'h'.repeat(64),
      tamanoBytes: 900,
      cantidadTours: 1,
    });
  });

  it('publicar sin usuario registra publicado_por null', async () => {
    await service.publicar();
    expect(publicaciones.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ publicadoPorId: null }),
    );
  });

  it('sin cambios: no registra y devuelve la última publicación', async () => {
    archivo.publicar.mockResolvedValue({
      estado: 'sin-cambios',
      hash: 'x',
      bytes: 1,
    });
    publicaciones.findUltima.mockResolvedValue(registro);
    const r = await service.publicar(admin);
    expect(r.estado).toBe('sin-cambios');
    expect(r.publicacion?.tours).toBe(1);
    expect(publicaciones.registrar).not.toHaveBeenCalled();
  });

  it('si falla el registro del historial, la publicación igual se reporta', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    publicaciones.registrar.mockRejectedValue(new Error('db caída'));
    await expect(service.publicar(admin)).resolves.toEqual({
      estado: 'publicado',
      productos: 1,
      publicacion: null,
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('db caída'));
    log.mockRestore();
  });

  it('propaga el 503 de la carpeta compartida sin registrar nada', async () => {
    archivo.publicar.mockRejectedValue(
      new ServiceUnavailableException('no existe'),
    );
    await expect(service.publicar(admin)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(publicaciones.registrar).not.toHaveBeenCalled();
  });
});
