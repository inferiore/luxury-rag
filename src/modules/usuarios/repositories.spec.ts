import { IsNull, LessThan, Not, Repository } from 'typeorm';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { Sesion } from './entities/sesion.entity';
import { Usuario } from './entities/usuario.entity';
import { ResetTokensRepository } from './reset-tokens.repository';
import { SesionesRepository } from './sesiones.repository';
import { UsuariosRepository } from './usuarios.repository';

function mockTypeorm() {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((d: object) => d),
    save: jest.fn((d: object) => Promise.resolve(d)),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  };
}

describe('UsuariosRepository', () => {
  const orm = mockTypeorm();
  const repo = new UsuariosRepository(orm as unknown as Repository<Usuario>);

  it('findAll ordena por nombre', async () => {
    await repo.findAll();
    expect(orm.find).toHaveBeenCalledWith({ order: { nombre: 'ASC' } });
  });

  it('findById y findByEmail (normaliza el email)', async () => {
    await repo.findById('u1');
    expect(orm.findOne).toHaveBeenCalledWith({ where: { id: 'u1' } });
    await repo.findByEmail(' Ana@X.com ');
    expect(orm.findOne).toHaveBeenCalledWith({ where: { email: 'ana@x.com' } });
  });

  it('create, save y touchLogin', async () => {
    await repo.create({ email: 'a@x.com' });
    expect(orm.save).toHaveBeenCalledWith({ email: 'a@x.com' });
    const u = { id: 'u1' } as Usuario;
    await expect(repo.save(u)).resolves.toBe(u);
    const at = new Date();
    await repo.touchLogin('u1', at);
    expect(orm.update).toHaveBeenCalledWith(
      { id: 'u1' },
      { ultimoLoginAt: at },
    );
  });
});

describe('UsuariosRepository — firma (spec 18)', () => {
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('png'),
  ]);

  function conQueryBuilder(row: Partial<Usuario> | null) {
    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(row),
    };
    const orm = { ...mockTypeorm(), createQueryBuilder: jest.fn(() => qb) };
    return {
      qb,
      orm,
      repo: new UsuariosRepository(orm as unknown as Repository<Usuario>),
    };
  }

  it('guardarFirma guarda base64, tipo y fecha; con null la quita', async () => {
    const { orm, repo } = conQueryBuilder(null);
    const at = new Date('2026-12-31T12:00:00Z');
    await repo.guardarFirma('u1', { mime: 'image/png', content: PNG }, at);
    expect(orm.update).toHaveBeenCalledWith(
      { id: 'u1' },
      {
        firmaImagen: PNG.toString('base64'),
        firmaMime: 'image/png',
        firmaUpdatedAt: at,
      },
    );
    await repo.guardarFirma('u1', null, at);
    expect(orm.update).toHaveBeenLastCalledWith(
      { id: 'u1' },
      { firmaImagen: null, firmaMime: null, firmaUpdatedAt: null },
    );
  });

  it('findFirma selecciona la columna oculta y devuelve imagen y huella', async () => {
    const { qb, repo } = conQueryBuilder({
      id: 'u1',
      firmaMime: 'image/png',
      firmaImagen: PNG.toString('base64'),
    });
    const firma = await repo.findFirma('u1');
    expect(qb.addSelect).toHaveBeenCalledWith('u.firmaImagen');
    expect(qb.where).toHaveBeenCalledWith('u.id = :id', { id: 'u1' });
    expect(firma).toEqual({
      mime: 'image/png',
      content: PNG,
      huella: expect.stringMatching(/^[0-9a-f]{16}$/) as string,
    });
  });

  it('findFirma devuelve null si no hay firma o si no es una imagen válida', async () => {
    await expect(
      conQueryBuilder(null).repo.findFirma('u1'),
    ).resolves.toBeNull();
    await expect(
      conQueryBuilder({ id: 'u1', firmaImagen: null }).repo.findFirma('u1'),
    ).resolves.toBeNull();
    await expect(
      conQueryBuilder({
        id: 'u1',
        firmaImagen: Buffer.from('basura').toString('base64'),
      }).repo.findFirma('u1'),
    ).resolves.toBeNull();
  });
});

describe('SesionesRepository', () => {
  const orm = mockTypeorm();
  const repo = new SesionesRepository(orm as unknown as Repository<Sesion>);

  it('create guarda usuario, hash y vencimiento', async () => {
    const exp = new Date();
    await repo.create('u1', 'hash', exp);
    expect(orm.save).toHaveBeenCalledWith({
      usuarioId: 'u1',
      tokenHash: 'hash',
      expiresAt: exp,
    });
  });

  it('findByTokenHash carga el usuario', async () => {
    await repo.findByTokenHash('hash');
    expect(orm.findOne).toHaveBeenCalledWith({
      where: { tokenHash: 'hash' },
      relations: { usuario: true },
    });
  });

  it('borra por hash, por usuario (con o sin excepción) y vencidas', async () => {
    await repo.deleteByTokenHash('h');
    expect(orm.delete).toHaveBeenCalledWith({ tokenHash: 'h' });
    await repo.deleteByUsuario('u1');
    expect(orm.delete).toHaveBeenCalledWith({ usuarioId: 'u1' });
    await repo.deleteByUsuario('u1', 'actual');
    expect(orm.delete).toHaveBeenCalledWith({
      usuarioId: 'u1',
      tokenHash: Not('actual'),
    });
    const now = new Date();
    await repo.deleteExpired(now);
    expect(orm.delete).toHaveBeenCalledWith({ expiresAt: LessThan(now) });
  });
});

describe('ResetTokensRepository', () => {
  const orm = mockTypeorm();
  const repo = new ResetTokensRepository(
    orm as unknown as Repository<PasswordResetToken>,
  );

  it('create, findByTokenHash, markUsed y deletePendingByUsuario', async () => {
    const exp = new Date();
    await repo.create('u1', 'h', exp);
    expect(orm.save).toHaveBeenCalledWith({
      usuarioId: 'u1',
      tokenHash: 'h',
      expiresAt: exp,
      usedAt: null,
    });
    await repo.findByTokenHash('h');
    expect(orm.findOne).toHaveBeenCalledWith({
      where: { tokenHash: 'h' },
      relations: { usuario: true },
    });
    const at = new Date();
    await repo.markUsed('r1', at);
    expect(orm.update).toHaveBeenCalledWith({ id: 'r1' }, { usedAt: at });
    await repo.deletePendingByUsuario('u1');
    expect(orm.delete).toHaveBeenCalledWith({
      usuarioId: 'u1',
      usedAt: IsNull(),
    });
  });
});
