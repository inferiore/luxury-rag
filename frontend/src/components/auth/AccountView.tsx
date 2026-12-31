import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { changePassword } from '../../api/auth';
import { ApiError } from '../../api/types';
import { useAuthStore } from '../../store/authStore';
import { passwordError } from '../../lib/password';
import { FirmaSection } from './FirmaSection';
import { PasswordFields } from './PasswordFields';

export function AccountView() {
  const user = useAuthStore((s) => s.user);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => changePassword(current, password),
    onSuccess: () => {
      setCurrent('');
      setPassword('');
      setConfirm('');
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const error = passwordError(password, confirm);
    setLocalError(error);
    mutation.reset();
    if (!error) mutation.mutate();
  }

  if (!user) return null;

  return (
    <section className="panel">
      <h2>Mi cuenta</h2>
      <dl className="account-info">
        <dt>Nombre</dt>
        <dd>{user.nombre}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Rol</dt>
        <dd>{user.rol}</dd>
      </dl>

      <form onSubmit={submit} className="auth-form">
        <h3>Cambiar contraseña</h3>
        <label className="field-label">
          Contraseña actual
          <input
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <PasswordFields
          password={password}
          confirm={confirm}
          onPassword={setPassword}
          onConfirm={setConfirm}
        />
        {(localError || mutation.isError) && (
          <p className="status status-error" role="alert">
            {localError ??
              (mutation.error instanceof ApiError
                ? mutation.error.message
                : 'No se pudo cambiar la contraseña.')}
          </p>
        )}
        {mutation.isSuccess && (
          <p className="status status-success" role="status">
            Contraseña actualizada. Se cerraron tus otras sesiones abiertas.
          </p>
        )}
        <button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
      </form>

      <FirmaSection />
    </section>
  );
}
