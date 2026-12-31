import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { forgotPassword, login } from '../../api/auth';
import { ApiError } from '../../api/types';
import { useAuthStore } from '../../store/authStore';

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function LoginView() {
  const setUser = useAuthStore((s) => s.setUser);
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const loginMutation = useMutation({
    mutationFn: () => login(email.trim(), password),
    onSuccess: setUser,
  });
  const forgotMutation = useMutation({
    mutationFn: () => forgotPassword(email.trim()),
  });

  function submitLogin(e: FormEvent) {
    e.preventDefault();
    loginMutation.mutate();
  }

  function submitForgot(e: FormEvent) {
    e.preventDefault();
    forgotMutation.mutate();
  }

  return (
    <section className="panel auth-panel">
      {mode === 'login' ? (
        <form onSubmit={submitLogin} className="auth-form">
          <h2>Iniciar sesión</h2>
          <label className="field-label">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field-label">
            Contraseña
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {loginMutation.isError && (
            <p className="status status-error" role="alert">
              {errorText(loginMutation.error, 'No se pudo iniciar sesión.')}
            </p>
          )}
          <button type="submit" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? 'Entrando…' : 'Entrar'}
          </button>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setMode('forgot');
              forgotMutation.reset();
            }}
          >
            ¿Olvidaste tu contraseña?
          </button>
        </form>
      ) : (
        <form onSubmit={submitForgot} className="auth-form">
          <h2>Recuperar contraseña</h2>
          <p className="panel-hint">
            Te enviaremos un enlace para crear una contraseña nueva. Vence en 1 hora.
          </p>
          <label className="field-label">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {forgotMutation.isSuccess && (
            <p className="status status-success" role="status">
              Si el email está registrado, te enviamos el enlace. Revisa tu bandeja de entrada.
            </p>
          )}
          {forgotMutation.isError && (
            <p className="status status-error" role="alert">
              {errorText(forgotMutation.error, 'No se pudo enviar el enlace.')}
            </p>
          )}
          <button type="submit" disabled={forgotMutation.isPending}>
            {forgotMutation.isPending ? 'Enviando…' : 'Enviar enlace'}
          </button>
          <button type="button" className="link-button" onClick={() => setMode('login')}>
            Volver a iniciar sesión
          </button>
        </form>
      )}
    </section>
  );
}
