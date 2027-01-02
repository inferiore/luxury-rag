import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  createProveedor,
  updateProveedor,
  type ProveedorDto,
  type ProveedorPayload,
} from '../../api/proveedores';
import { ApiError } from '../../api/types';
import {
  TIPOS_CUENTA,
  proveedorFormInicial,
  proveedorPayload,
  validarProveedorForm,
  type ProveedorForm as ProveedorFormState,
} from '../../lib/proveedores';
import { PhoneInput } from '../clientes/PhoneInput';

interface ProveedorFormProps {
  initial: ProveedorDto | null;
  onSaved: (proveedor: ProveedorDto) => void;
  onCancel: () => void;
}

/** Crear o editar un proveedor / operador logístico (spec 19, solo admin). */
export function ProveedorForm({ initial, onSaved, onCancel }: ProveedorFormProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProveedorFormState>(() => proveedorFormInicial(initial));
  const [errores, setErrores] = useState<string[]>([]);
  const mutation = useMutation({
    mutationFn: (payload: ProveedorPayload) =>
      initial ? updateProveedor(initial.id, payload) : createProveedor(payload),
    onSuccess: (proveedor) => {
      // Cubre el listado, el resumen, el detalle y los selects de operador.
      void queryClient.invalidateQueries({ queryKey: ['proveedores'] });
      onSaved(proveedor);
    },
  });

  const set = <K extends keyof ProveedorFormState>(key: K, value: ProveedorFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const encontrados = validarProveedorForm(form);
    setErrores(encontrados);
    if (!encontrados.length) mutation.mutate(proveedorPayload(form));
  }

  const texto = (key: keyof ProveedorFormState, label: string, extra = {}) => (
    <label className="field-label">
      {label}
      <input
        value={form[key] as string}
        onChange={(e) => set(key, e.target.value as never)}
        {...extra}
      />
    </label>
  );

  return (
    <form className="cliente-form" onSubmit={submit} noValidate>
      <h3>{initial ? 'Editar proveedor' : 'Nuevo proveedor'}</h3>
      <div className="form-grid">
        <label className="field-label span-2">
          Nombre *
          <input
            required
            maxLength={200}
            value={form.nombre}
            onChange={(e) => set('nombre', e.target.value)}
          />
        </label>
        {texto('nit', 'NIT', { maxLength: 30 })}
        {texto('contactoNombre', 'Persona de contacto', { maxLength: 200 })}
        <PhoneInput
          label="Teléfono"
          value={form.telefono}
          onChange={(telefono) => set('telefono', telefono)}
        />
        {texto('email', 'Email', { type: 'email', maxLength: 200 })}
        {texto('banco', 'Banco', { maxLength: 120 })}
        <label className="field-label">
          Tipo de cuenta
          <select value={form.tipoCuenta} onChange={(e) => set('tipoCuenta', e.target.value)}>
            <option value="">—</option>
            {[...new Set([...TIPOS_CUENTA, form.tipoCuenta].filter(Boolean))].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {texto('numeroCuenta', 'Número de cuenta', { maxLength: 40, inputMode: 'numeric' })}
        {texto('titularCuenta', 'Titular de la cuenta', { maxLength: 200 })}
        <label className="field-label span-2">
          Notas
          <textarea rows={2} value={form.notas} onChange={(e) => set('notas', e.target.value)} />
        </label>
        <label className="checkbox-label span-2">
          <input
            type="checkbox"
            checked={form.activo}
            onChange={(e) => set('activo', e.target.checked)}
          />
          Activo (se puede elegir como operador en tours y cotizaciones)
        </label>
      </div>

      {errores.length > 0 && (
        <ul className="status status-error" role="alert">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {mutation.isError && (
        <p className="status status-error" role="alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : 'No se pudo guardar el proveedor.'}
        </p>
      )}

      <div className="actions-row">
        <button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : initial ? 'Guardar cambios' : 'Crear proveedor'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
