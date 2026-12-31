// VITE_API_BASE_URL es configurable vía rag/frontend/.env (ver .env.example).
// No hardcodear el host del backend en ningún otro lugar del código.
// En producción queda vacío: frontend y API comparten origen.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

// Spec 13: la sesión viaja en una cookie httpOnly. 'include' hace que el
// navegador la envíe también en dev, donde Vite (:5173) y la API (:3000) son
// orígenes distintos. Ya no hay API keys en el frontend.
export const CREDENTIALS: RequestCredentials = 'include';
