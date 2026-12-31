import { ConflictException, NotFoundException } from '@nestjs/common';
import { ClientesRepository } from './clientes.repository';
import { ClientesService, normalizeIdentificacion } from './clientes.service';
import { Cliente } from './entities/cliente.entity';

describe('normalizeIdentificacion', () => {
  it('quita espacios y puntos y pasa a mayúsculas', () => {
    expect(normalizeIdentificacion(' 1.020.345 678 ')).toBe('1020345678');
    expect(normalizeIdentificacion('ab123c')).toBe('AB123C');
  });

  it('conserva el guion del NIT', () => {
    expect(normalizeIdentificacion('900.123.456-7')).toBe('900123456-7');
  });
});

describe('ClientesService', () => {
  let service: ClientesService;
  let repository: jest.Mocked<
    Pick<
      ClientesRepository,
      | 'search'
      | 'findPaginated'
      | 'findById'
      | 'findByIdentificacion'
      | 'create'
      | 'save'
    >
  >;

  const cliente = (over: Partial<Cliente> = {}): Cliente =>
    ({
      id: 'c1',
      nombresApellidos: 'Ana Pérez',
      telefono: '3001234567',
      email: 'ana@x.com',
      ciudad: 'Bogotá',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '123',
      ...over,
    }) as Cliente;

  beforeEach(() => {
    repository = {
      search: jest.fn(),
      findPaginated: jest.fn().mockResolvedValue({ items: [], total: 45 }),
      findById: jest.fn(),
      findByIdentificacion: jest.fn(),
      create: jest.fn((data) =>
        Promise.resolve({ id: 'new', ...data } as Cliente),
      ),
      save: jest.fn((c) => Promise.resolve(c)),
    };
    service = new ClientesService(repository as unknown as ClientesRepository);
  });

  describe('search', () => {
    it('delega en el repositorio', async () => {
      repository.search.mockResolvedValue([cliente()]);
      await expect(service.search('ana')).resolves.toHaveLength(1);
      expect(repository.search).toHaveBeenCalledWith('ana');
    });
  });

  describe('list', () => {
    it('arma la respuesta paginada con totalPages', async () => {
      await expect(
        service.list({ page: 2, limit: 20, search: 'ana' }),
      ).resolves.toEqual({
        items: [],
        total: 45,
        page: 2,
        limit: 20,
        totalPages: 3,
      });
      expect(repository.findPaginated).toHaveBeenCalledWith({
        page: 2,
        limit: 20,
        search: 'ana',
      });
    });

    it('totalPages es al menos 1 sin resultados', async () => {
      repository.findPaginated.mockResolvedValue({ items: [], total: 0 });
      expect((await service.list({ page: 1, limit: 20 })).totalPages).toBe(1);
    });
  });

  describe('findById', () => {
    it('devuelve el cliente', async () => {
      repository.findById.mockResolvedValue(cliente());
      await expect(service.findById('c1')).resolves.toMatchObject({ id: 'c1' });
    });

    it('lanza 404 si no existe', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.findById('x')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('normaliza identificación y email antes de guardar', async () => {
      repository.findByIdentificacion.mockResolvedValue(null);
      await service.create({
        nombresApellidos: 'Ana',
        telefono: '300',
        email: 'ANA@X.COM',
        tipoIdentificacion: 'CC',
        numeroIdentificacion: '1.234.567',
      });
      expect(repository.findByIdentificacion).toHaveBeenCalledWith(
        'CC',
        '1234567',
      );
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'ana@x.com',
          ciudad: null,
          numeroIdentificacion: '1234567',
        }),
      );
    });

    it('guarda email null si no viene', async () => {
      repository.findByIdentificacion.mockResolvedValue(null);
      await service.create({
        nombresApellidos: 'Ana',
        telefono: '300',
        tipoIdentificacion: 'CC',
        numeroIdentificacion: '1',
      });
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: null }),
      );
    });

    it('lanza 409 si la identificación ya existe', async () => {
      repository.findByIdentificacion.mockResolvedValue(cliente());
      await expect(
        service.create({
          nombresApellidos: 'Otra',
          telefono: '1',
          tipoIdentificacion: 'CC',
          numeroIdentificacion: '123',
        }),
      ).rejects.toThrow(ConflictException);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('actualiza campos sin revisar duplicados si la identificación no cambia', async () => {
      repository.findById.mockResolvedValue(cliente());
      const result = await service.update('c1', { ciudad: 'Cali' });
      expect(repository.findByIdentificacion).not.toHaveBeenCalled();
      expect(result.ciudad).toBe('Cali');
      expect(result.email).toBe('ana@x.com');
    });

    it('revisa duplicados si cambia la identificación', async () => {
      repository.findById.mockResolvedValue(cliente());
      repository.findByIdentificacion.mockResolvedValue(
        cliente({ id: 'otro', nombresApellidos: 'Otro' }),
      );
      await expect(
        service.update('c1', { numeroIdentificacion: '999' }),
      ).rejects.toThrow(ConflictException);
    });

    it('permite conservar su propia identificación', async () => {
      repository.findById.mockResolvedValue(cliente());
      repository.findByIdentificacion.mockResolvedValue(cliente());
      await expect(
        service.update('c1', {
          tipoIdentificacion: 'CC',
          numeroIdentificacion: '1.2.3',
        }),
      ).resolves.toMatchObject({ numeroIdentificacion: '123' });
    });

    it('normaliza email y permite borrarlo', async () => {
      repository.findById.mockResolvedValue(cliente());
      await expect(
        service.update('c1', { email: 'NEW@X.COM' }),
      ).resolves.toMatchObject({ email: 'new@x.com' });
      repository.findById.mockResolvedValue(cliente());
      await expect(
        service.update('c1', { email: null }),
      ).resolves.toMatchObject({
        email: null,
      });
    });

    it('lanza 404 si el cliente no existe', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.update('x', {})).rejects.toThrow(NotFoundException);
    });
  });
});
