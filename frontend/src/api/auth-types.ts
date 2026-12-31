// Contratos de rag/specs/13-usuarios-autenticacion.md.

export const ROLES = ['admin', 'asesor'] as const;
export type Rol = (typeof ROLES)[number];

export interface UsuarioDto {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  ultimoLoginAt: string | null;
  createdAt: string;
}

export interface CreateUsuarioPayload {
  email: string;
  nombre: string;
  rol: Rol;
  password: string;
}

export interface UpdateUsuarioPayload {
  nombre?: string;
  rol?: Rol;
  activo?: boolean;
}

export const MIN_PASSWORD_LENGTH = 10;
