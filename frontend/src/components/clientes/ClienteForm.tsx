import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { createCliente, updateCliente } from '../../api/clientes';
import {
  TIPOS_IDENTIFICACION,
  type ClienteDto,
  type CreateClientePayload,
} from '../../api/cotizaciones-types';
import { ApiError } from '../../api/types';
import { clienteFormInicial, clientePayload } from '../../lib/clientes';
import { PhoneInput } from './PhoneInput';

interface ClienteFormProps {
  /** Si viene, el formulario edita ese cliente; si no, crea uno nuevo. */
  initial?: ClienteDto | null;
  onSaved: (cliente: ClienteDto) => void;
  onCancel: () => void;
}

/** Formulario de cliente para crear (Cotizaciones y Clientes) y editar (Clientes). */
export function ClienteForm({ initial, onSaved, onCancel }: ClienteFormProps) {
  const queryClient = useQueryClient();
  const editando = Boolean(initial);
  const [form, setForm] = useState<CreateClientePayload>(() => clienteFormInicial(initial));
  const mutation = useMutation({
    mutationFn: (payload: CreateClientePayload) =>
      initial ? updateCliente(initial.id, payload) : createCliente(payload),
    onSuccess: (cliente) => {
      // ['clientes'] cubre el buscador de Cotizaciones y ['clientes', 'listado', …].
      void queryClient.invalidateQueries({ queryKey: ['clientes'] });
      onSaved(cliente);
    },
  });

  const set = <K extends keyof CreateClientePayload>(
    key: K,
    value: CreateClientePayload[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    mutation.mutate(clientePayload(form));
  }

  return (
    <form className="cliente-form" onSubmit={submit}>
      <h3>{editando ? 'Editar cliente' : 'Nuevo cliente'}</h3>
      <div className="form-grid">
        <label className="field-label span-2">
          Nombres y apellidos *
          <input
            required
            value={form.nombresApellidos}
            onChange={(e) => set('nombresApellidos', e.target.value)}
          />
        </label>
        <label className="field-label">
          Tipo de identificación *
          <select
            value={form.tipoIdentificacion}
            onChange={(e) =>
              set('tipoIdentificacion', e.target.value as CreateClientePayload['tipoIdentificacion'])
            }
          >
            {TIPOS_IDENTIFICACION.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Número *
          <input
            required
            value={form.numeroIdentificacion}
            onChange={(e) => set('numeroIdentificacion', e.target.value)}
          />
        </label>
        <PhoneInput
          label="Teléfono"
          required
          value={form.telefono}
          onChange={(telefono) => set('telefono', telefono)}
        />
        <label className="field-label">
          Email
          <input
            type="email"
            value={form.email ?? ''}
            onChange={(e) => set('email', e.target.value)}
          />
        </label>
        <label className="field-label span-2">
          Ciudad
          <input value={form.ciudad ?? ''} onChange={(e) => set('ciudad', e.target.value)} />
        </label>
      </div>

      {mutation.isError && (
        <p className="status status-error" role="alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : 'No se pudo guardar el cliente.'}
        </p>
      )}

      <div className="actions-row">
        <button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear cliente'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
