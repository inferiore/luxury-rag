import AppDataSource from '../database/data-source';
import {
  hashPassword,
  MIN_PASSWORD_LENGTH,
} from '../modules/usuarios/crypto.util';
import { Usuario } from '../modules/usuarios/entities/usuario.entity';
import { Sesion } from '../modules/usuarios/entities/sesion.entity';

/**
 * Crea (o recupera) un usuario admin — spec 13. Se compila a
 * dist/cli/create-admin.js para correrlo dentro del contenedor:
 *
 *   docker exec -e ADMIN_EMAIL=... -e ADMIN_NAME=... -e ADMIN_PASSWORD=... \
 *     rag-app node dist/cli/create-admin.js
 *
 * Si el email ya existe, lo deja como admin activo con la nueva contraseña y
 * cierra sus sesiones (sirve para recuperar el acceso si nadie más es admin).
 */
export interface AdminInput {
  email: string;
  nombre: string;
  password: string;
}

export function readAdminInput(env: NodeJS.ProcessEnv): AdminInput {
  const email = (env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const nombre = (env.ADMIN_NAME ?? '').trim();
  const password = env.ADMIN_PASSWORD ?? '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL no es un email válido');
  }
  if (!nombre) throw new Error('ADMIN_NAME es obligatorio');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
    );
  }
  return { email, nombre, password };
}

async function main(): Promise<void> {
  const input = readAdminInput(process.env);
  await AppDataSource.initialize();
  try {
    const repo = AppDataSource.getRepository(Usuario);
    const passwordHash = await hashPassword(input.password);
    const existing = await repo.findOne({ where: { email: input.email } });
    if (existing) {
      Object.assign(existing, {
        nombre: input.nombre,
        rol: 'admin',
        activo: true,
        passwordHash,
      });
      await repo.save(existing);
      await AppDataSource.getRepository(Sesion).delete({
        usuarioId: existing.id,
      });
      console.log(
        `Usuario ${input.email} actualizado: admin activo, contraseña nueva.`,
      );
    } else {
      await repo.save(
        repo.create({ ...input, passwordHash, rol: 'admin', activo: true }),
      );
      console.log(`Admin ${input.email} creado.`);
    }
  } finally {
    await AppDataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  });
}
