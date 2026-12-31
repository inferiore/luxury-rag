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
