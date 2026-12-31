import { SetMetadata } from '@nestjs/common';
import type { Rol } from '../../usuarios/entities/usuario.entity';

export const ROLES_KEY = 'roles';

/** Restringe la ruta a los roles indicados (spec 13). */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
