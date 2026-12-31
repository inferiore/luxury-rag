# Spec 13 — Usuarios y autenticación

## Objetivo

La app web (catálogo RAG + cotizaciones) deja de usar API keys: cada persona
entra con **email y contraseña**. Las API keys quedan solo para integraciones
servidor-a-servidor (`luxury-agent-tour-specialist`) en `/query` y
`/documents`.

## Decisiones

| Tema | Decisión |
|---|---|
| Sesión | Cookie `lh_session` (`httpOnly`, `Secure` en producción, `SameSite=Lax`, 7 días). El valor es un token aleatorio de 32 bytes; en la base solo se guarda su SHA-256 (tabla `sesiones`). Revocable: logout, desactivar usuario o cambiar contraseña borran sesiones. |
| Contraseñas | `scrypt` de Node (sin dependencias nativas), sal aleatoria de 16 bytes, formato `scrypt$N$r$p$sal$hash`. Mínimo 10 caracteres. |
| Alta | Sin registro público. Un **admin** crea usuarios con contraseña inicial. El primer admin se crea con `node dist/cli/create-admin.js` en el servidor. |
| Roles | `admin`: todo (usuarios, subir/reintentar catálogo, editar productos). `asesor`: cotizaciones, clientes, ver productos y documentos, preguntar al catálogo. |
| Recuperación | `POST /auth/password/forgot` responde siempre 204 (no revela si el email existe). Si existe y está activo, envía por Resend un enlace `APP_URL/#reset?token=…` de un solo uso, válido 1 hora. |
| Fuerza bruta | Login limitado a 5 intentos fallidos por email+IP cada 15 minutos (en memoria, igual que el rate limit existente). |
| CSRF | `SameSite=Lax`: el navegador no envía la cookie en POST/PUT/PATCH iniciados desde otro sitio. CORS solo admite los orígenes de `CORS_ORIGINS`. |

## Datos (migración portable `CreateUsuariosAuth`)

- `usuarios`: id, email (único, minúsculas), nombre, password_hash, rol, activo, ultimo_login_at, timestamps.
- `sesiones`: id, usuario_id (FK cascade), token_hash (único), expires_at, created_at.
- `password_reset_tokens`: id, usuario_id (FK cascade), token_hash (único), expires_at, used_at, created_at.

## API

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/auth/login` `{ email, password }` | público |
| POST | `/auth/logout` | sesión |
| GET | `/auth/me` | sesión |
| POST | `/auth/password/change` `{ currentPassword, newPassword }` | sesión |
| POST | `/auth/password/forgot` `{ email }` | público |
| POST | `/auth/password/reset` `{ token, password }` | público |
| GET | `/usuarios` | admin |
| POST | `/usuarios` `{ email, nombre, rol, password }` | admin |
| PATCH | `/usuarios/:id` `{ nombre?, rol?, activo? }` | admin (no puede desactivarse ni quitarse el rol a sí mismo) |
| POST | `/usuarios/:id/password` `{ password }` | admin |

Guard global (`AuthGuard`): `@Public()` → pasa; cookie de sesión válida →
`request.user`; Bearer API key válida **y** ruta marcada `@AllowApiKey()` →
`request.apiClient`; si no, 401. `RolesGuard` aplica `@Roles('admin')`.
`ScopeGuard` / `@RequireScope('quotes')` (spec 12) se eliminan: las
cotizaciones ya solo se acceden con sesión.

## Frontend

Pantalla de login, "olvidé mi contraseña", restablecer (`#reset?token=`),
cambiar contraseña, cerrar sesión y pestaña **Usuarios** (solo admin). Todas
las llamadas usan `credentials: 'include'`; un 401 devuelve al login.
`VITE_API_KEY` deja de existir.

## Variables

`APP_URL` (para el enlace de recuperación, default `https://rag.luxuryhorizon.lat`),
`RESEND_API_KEY`, `QUOTES_EMAIL_FROM` (remitente de todos los emails).
