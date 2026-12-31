import { MIN_PASSWORD_LENGTH } from '../../api/auth-types';

interface PasswordFieldsProps {
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
}

export function PasswordFields({ password, confirm, onPassword, onConfirm }: PasswordFieldsProps) {
  return (
    <>
      <label className="field-label">
        Contraseña nueva (mínimo {MIN_PASSWORD_LENGTH} caracteres)
        <input
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => onPassword(e.target.value)}
        />
      </label>
      <label className="field-label">
        Repite la contraseña
        <input
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => onConfirm(e.target.value)}
        />
      </label>
    </>
  );
}
