import { resolve } from 'path';

/**
 * Spec 12: carpeta de PDFs de cotizaciones si PDF_STORAGE_DIR no está
 * definida. En el contenedor (cwd /app) queda en /app/storage/cotizaciones,
 * montada como volumen; en dev, rag/storage/cotizaciones (en .gitignore).
 */
export const DEFAULT_PDF_STORAGE_DIR = resolve(
  process.cwd(),
  'storage',
  'cotizaciones',
);

/**
 * Spec 20: carpeta donde se publica catalogo.json si CATALOG_PUBLISH_DIR no
 * está definida. En dev queda en rag/storage/catalogo-publicado (en
 * .gitignore); la app NO la crea: hay que crearla para probar la publicación.
 * En la VM es /app/catalogo-publicado, montada desde /srv/luxury/catalogo.
 */
export const DEFAULT_CATALOG_PUBLISH_DIR = resolve(
  process.cwd(),
  'storage',
  'catalogo-publicado',
);

export default () => {
  const llmProviderName = process.env.LLM_PROVIDER ?? 'ollama';

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3000', 10),
    database: {
      host: process.env.POSTGRES_HOST,
      port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
      username: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,
      ssl: process.env.POSTGRES_SSL === 'true',
    },
    llm: {
      provider: llmProviderName,
      baseUrl: process.env.BASE_URL ?? 'http://localhost:11434',
      apiKey: process.env.LLM_API_KEY ?? '',
      chatModel: process.env.CHAT_MODEL ?? 'qwen3:8b',
      embeddingModel: process.env.EMBEDDING_MODEL ?? 'qwen3-embedding',
    },
    vectorDim: parseInt(process.env.VECTOR_DIM ?? '1536', 10),
    upload: {
      maxItems: parseInt(process.env.MAX_UPLOAD_ITEMS ?? '2000', 10),
      maxItemDepth: parseInt(process.env.MAX_ITEM_DEPTH ?? '6', 10),
      maxItemSizeBytes: parseInt(
        process.env.MAX_ITEM_SIZE_BYTES ?? '100000',
        10,
      ),
    },
    query: {
      defaultTopK: parseInt(process.env.DEFAULT_TOP_K ?? '5', 10),
      similarityThreshold: parseFloat(
        process.env.SIMILARITY_THRESHOLD ?? '0.4',
      ),
    },
    langfuse: {
      publicKey: process.env.LANGFUSE_PUBLIC_KEY ?? '',
      secretKey: process.env.LANGFUSE_SECRET_KEY ?? '',
      host:
        process.env.LANGFUSE_HOST ??
        process.env.LANGFUSE_BASE_URL ??
        'https://cloud.langfuse.com',
      usingDeprecatedHostAlias:
        !process.env.LANGFUSE_HOST && !!process.env.LANGFUSE_BASE_URL,
    },
    boldPayments: {
      apiKey: process.env.BOLD_API_KEY ?? '',
      baseUrl: process.env.BOLD_BASE_URL ?? 'https://integrations.api.bold.co',
      maxAmountCop: parseInt(process.env.BOLD_MAX_AMOUNT_COP ?? '30000000', 10),
      minAmountCop: parseInt(process.env.BOLD_MIN_AMOUNT_COP ?? '1000', 10),
      linkExpirationHours: parseInt(
        process.env.BOLD_LINK_EXPIRATION_HOURS ?? '24',
        10,
      ),
      // Spec 17: llave secreta con la que Bold firma los webhooks. Vacía →
      // el webhook rechaza todas las notificaciones.
      webhookSecret: process.env.BOLD_WEBHOOK_SECRET ?? '',
    },
    // Spec 13: URL pública de la app (enlaces de recuperación de contraseña
    // y flag Secure de la cookie de sesión cuando es https).
    app: {
      url: process.env.APP_URL ?? 'https://rag.luxuryhorizon.lat',
    },
    // Spec 12: envío de cotizaciones por email.
    resend: {
      apiKey: process.env.RESEND_API_KEY ?? '',
      from: process.env.QUOTES_EMAIL_FROM ?? '',
      replyTo: process.env.QUOTES_EMAIL_REPLY_TO ?? '',
      bcc: process.env.QUOTES_EMAIL_BCC ?? '',
    },
    // Spec 20: carpeta compartida con el sitio donde se publica catalogo.json.
    catalog: {
      publishDir:
        process.env.CATALOG_PUBLISH_DIR || DEFAULT_CATALOG_PUBLISH_DIR,
    },
    // Spec 12: PDFs de cotizaciones persistidos en disco (volumen Docker).
    pdf: {
      storageDir: process.env.PDF_STORAGE_DIR || DEFAULT_PDF_STORAGE_DIR,
    },
  };
};
