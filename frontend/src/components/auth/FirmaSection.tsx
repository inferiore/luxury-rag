import { useMutation } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { firmaUrl, guardarFirma } from '../../api/auth';
import { ApiError } from '../../api/types';
import { escalarFirma, validarArchivoFirma, validarDataUrlFirma } from '../../lib/firma';
import { useAuthStore } from '../../store/authStore';

/** Reduce la imagen elegida (máx. 600×200) y la devuelve como PNG en data URL. */
async function prepararFirma(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = escalarFirma(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no permite procesar la imagen.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL('image/png');
}

/** Spec 18: firma del usuario para "ELABORADO POR" en los PDF de cotizaciones y recibos. */
export function FirmaSection() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (imagen: string | null) => guardarFirma(imagen),
    onSuccess: (actualizado, imagen) => {
      setUser(actualizado);
      setPreview(null);
      setError(null);
      setAviso(imagen ? 'Firma guardada. Aparecerá en los próximos PDF.' : 'Firma eliminada.');
    },
    onError: (e: unknown) => {
      setAviso(null);
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la firma.');
    },
  });

  async function onArchivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAviso(null);
    if (!file) return;
    const invalido = validarArchivoFirma(file);
    if (invalido) {
      setError(invalido);
      return;
    }
    try {
      const dataUrl = await prepararFirma(file);
      const pesada = validarDataUrlFirma(dataUrl);
      setError(pesada);
      setPreview(pesada ? null : dataUrl);
    } catch {
      setError('No se pudo leer la imagen.');
    }
  }

  if (!user) return null;
  const actual = firmaUrl(user);

  return (
    <div className="auth-form firma-section">
      <h3>Firma para los PDF</h3>
      <p className="hint">
        Se pone sobre “Elaborado por” en las cotizaciones que guardes y en los recibos de los pagos que registres. Usa una
        imagen PNG o JPG con fondo blanco o transparente.
      </p>
      {(preview || actual) && (
        <div className="firma-preview">
          <img src={preview ?? actual ?? undefined} alt="Firma" />
          {preview && <span className="hint">Vista previa (sin guardar)</span>}
        </div>
      )}
      {!preview && !actual && <p className="hint">Aún no tienes una firma cargada.</p>}
      <label className="field-label">
        {actual ? 'Cambiar imagen' : 'Elegir imagen'}
        <input type="file" accept="image/png,image/jpeg" onChange={(e) => void onArchivo(e)} />
      </label>
      {error && (
        <p className="status status-error" role="alert">
          {error}
        </p>
      )}
      {aviso && (
        <p className="status status-success" role="status">
          {aviso}
        </p>
      )}
      <div className="firma-acciones">
        {preview && (
          <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate(preview)}>
            {mutation.isPending ? 'Guardando…' : 'Guardar firma'}
          </button>
        )}
        {preview && (
          <button type="button" className="secondary" onClick={() => setPreview(null)}>
            Cancelar
          </button>
        )}
        {actual && !preview && (
          <button
            type="button"
            className="secondary"
            disabled={mutation.isPending}
            onClick={() => {
              if (window.confirm('¿Quitar tu firma de los próximos PDF?')) mutation.mutate(null);
            }}
          >
            Quitar firma
          </button>
        )}
      </div>
    </div>
  );
}
