import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  MIN_PASSWORD_LENGTH,
  ROLES,
  type CreateUsuarioPayload,
  type Rol,
  type UsuarioDto,
} from '../../api/auth-types';
import { ApiError } from '../../api/types';
import {
  createUsuario,
  listUsuarios,
  setUsuarioPassword,
  updateUsuario,
} from '../../api/usuarios';
import { useAuthStore } from '../../store/authStore';

const EMPTY: CreateUsuarioPayload = { email: '', nombre: '', rol: 'asesor', password: '' };

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function formatFecha(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString('es-CO') : 'Nunca';
}

function UsuarioRow({ usuario, esYo }: { usuario: UsuarioDto; esYo: boolean }) {
  const queryClient = useQueryClient();
  const [nuevaPassword, setNuevaPassword] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['usuarios'] });

  const update = useMutation({
    mutationFn: (payload: { rol?: Rol; activo?: boolean }) => updateUsuario(usuario.id, payload),
    onSuccess: refresh,
  });
  const password = useMutation({
    mutationFn: (value: string) => setUsuarioPassword(usuario.id, value),
    onSuccess: () => setNuevaPassword(null),
  });

  return (
    <tr className={usuario.activo ? undefined : 'row-inactive'}>
      <td>
        <strong>{usuario.nombre}</strong>
        {esYo && <span className="badge badge-info">tú</span>}
        <div className="cliente-card-meta">{usuario.email}</div>
      </td>
      <td>
        <select
          aria-label={`Rol de ${usuario.nombre}`}
          value={usuario.rol}
          disabled={esYo || update.isPending}
          onChange={(e) => update.mutate({ rol: e.target.value as Rol })}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </td>
      <td>
        <span className={`badge ${usuario.activo ? 'badge-success' : 'badge-error'}`}>
          {usuario.activo ? 'activo' : 'inactivo'}
        </span>
      </td>
      <td className="cliente-card-meta">{formatFecha(usuario.ultimoLoginAt)}</td>
      <td className="usuario-acciones">
        {!esYo && (
          <button
            type="button"
            className="secondary"
            disabled={update.isPending}
            onClick={() => update.mutate({ activo: !usuario.activo })}
          >
            {usuario.activo ? 'Desactivar' : 'Activar'}
          </button>
        )}
        {nuevaPassword === null ? (
          <button type="button" className="secondary" onClick={() => setNuevaPassword('')}>
            Nueva contraseña
          </button>
        ) : (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              password.mutate(nuevaPassword);
            }}
          >
            <input
              type="password"
              autoComplete="new-password"
              placeholder={`Mín. ${MIN_PASSWORD_LENGTH} caracteres`}
              aria-label={`Nueva contraseña para ${usuario.nombre}`}
              value={nuevaPassword}
              onChange={(e) => setNuevaPassword(e.target.value)}
            />
            <button
              type="submit"
              disabled={nuevaPassword.length < MIN_PASSWORD_LENGTH || password.isPending}
            >
              Guardar
            </button>
            <button type="button" className="secondary" onClick={() => setNuevaPassword(null)}>
              ✕
            </button>
          </form>
        )}
        {password.isSuccess && <span className="ok-text">Contraseña cambiada</span>}
        {(update.isError || password.isError) && (
          <div className="chunk-error">
            {errorText(update.error ?? password.error, 'No se pudo guardar.')}
          </div>
        )}
      </td>
    </tr>
  );
}

export function UsuariosView() {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const [form, setForm] = useState<CreateUsuarioPayload>(EMPTY);
  const query = useQuery({ queryKey: ['usuarios'], queryFn: listUsuarios });
  const create = useMutation({
    mutationFn: () => createUsuario({ ...form, email: form.email.trim() }),
    onSuccess: () => {
      setForm(EMPTY);
      void queryClient.invalidateQueries({ queryKey: ['usuarios'] });
    },
  });

  const set = <K extends keyof CreateUsuarioPayload>(key: K, value: CreateUsuarioPayload[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate();
  }

  return (
    <div className="cotizaciones">
      <section className="panel">
        <h2>Nuevo usuario</h2>
        <p className="panel-hint">
          Comparte la contraseña inicial con la persona; puede cambiarla en "Mi cuenta" o
          recuperarla por email.
        </p>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="field-label">
              Nombre
              <input required value={form.nombre} onChange={(e) => set('nombre', e.target.value)} />
            </label>
            <label className="field-label">
              Email
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </label>
            <label className="field-label">
              Rol
              <select value={form.rol} onChange={(e) => set('rol', e.target.value as Rol)}>
                <option value="asesor">asesor — cotizaciones y consultas</option>
                <option value="admin">admin — todo, incluido usuarios</option>
              </select>
            </label>
            <label className="field-label">
              Contraseña inicial (mín. {MIN_PASSWORD_LENGTH})
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
              />
            </label>
          </div>
          {create.isError && (
            <p className="status status-error" role="alert">
              {errorText(create.error, 'No se pudo crear el usuario.')}
            </p>
          )}
          {create.isSuccess && (
            <p className="status status-success" role="status">
              Usuario creado.
            </p>
          )}
          <div className="actions-row">
            <button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Creando…' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Usuarios</h2>
        {query.isError && (
          <p className="status status-error" role="alert">
            {errorText(query.error, 'No se pudo cargar la lista.')}
          </p>
        )}
        <div className="table-scroll">
          <table className="data-table usuarios-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Último acceso</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && (
                <tr>
                  <td colSpan={5} className="empty-row">
                    Cargando…
                  </td>
                </tr>
              )}
              {query.data?.map((u) => (
                <UsuarioRow key={u.id} usuario={u} esYo={u.id === me?.id} />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
