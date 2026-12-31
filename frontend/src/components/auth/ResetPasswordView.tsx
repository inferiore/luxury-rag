import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { resetPassword } from '../../api/auth';
import { ApiError } from '../../api/types';
import { passwordError } from '../../lib/password';
import { PasswordFields } from './PasswordFields';

interface ResetPasswordViewProps {
  token: string;
  onDone: () => void;
}

export function ResetPasswordView({ token, onDone }: ResetPasswordViewProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const mutation = useMutation({ mutationFn: () => resetPassword(token, password) });

  function submit(e: FormEvent) {
    e.preventDefault();
    const error = passwordError(password, confirm);
    setLocalError(error);
    if (!error) mutation.mutate();
  }

  return (
    <section className="panel auth-panel">
      <h2>Crear contraseña nueva</h2>
      {mutation.isSuccess ? (
        <div className="auth-form">
          <p className="status status-success" role="status">
            Listo, tu contraseña cambió. Ya puedes iniciar sesión.
          </p>
          <button type="button" onClick={onDone}>
            Ir a iniciar sesión
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="auth-form">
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
                  : 'No se pudo restablecer la contraseña.')}
            </p>
          )}
          <button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Guardando…' : 'Guardar contraseña'}
          </button>
          <button type="button" className="link-button" onClick={onDone}>
            Cancelar
          </button>
        </form>
      )}
    </section>
  );
}
