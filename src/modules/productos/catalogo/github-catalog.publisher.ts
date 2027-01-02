import {
  BadGatewayException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const GITHUB_API_URL = 'https://api.github.com';
export const CATALOG_COMMIT_MESSAGE =
  'chore: actualizar catálogo desde el administrador de tours';
export const CATALOG_BRANCH = 'main';
const GITHUB_TIMEOUT_MS = 15_000;

export type PublicacionEstado = 'publicado' | 'sin-cambios';

export interface PublicacionResultado {
  estado: PublicacionEstado;
  repo: string;
  path: string;
  /** Enlace al commit creado (solo si se publicó). */
  commitUrl?: string;
}

/**
 * ¿El contenido remoto equivale al nuevo? Compara el JSON parseado (ignora
 * formato y salto final); si el remoto no es JSON válido, se considera distinto.
 */
export function mismoContenido(remoto: string, nuevo: string): boolean {
  try {
    return (
      JSON.stringify(JSON.parse(remoto)) === JSON.stringify(JSON.parse(nuevo))
    );
  } catch {
    return false;
  }
}

/** "owner/repo" válido (sin espacios ni barras extra). */
export function repoValido(repo: string): boolean {
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo);
}

/**
 * Spec 20: publica website/catalogo.json en el repo del sitio con la API de
 * contenidos de GitHub (GET para el sha actual + PUT), sin SDK. El token es
 * un fine-grained PAT con Contents read/write solo sobre ese repo.
 */
@Injectable()
export class GithubCatalogPublisher {
  constructor(private readonly config: ConfigService) {}

  private get token(): string {
    return this.config.get<string>('catalog.githubToken') ?? '';
  }

  get repo(): string {
    return this.config.get<string>('catalog.repo') || 'inferiore/luxuryhorizon';
  }

  get path(): string {
    return (
      this.config.get<string>('catalog.path') || 'website/catalogo.json'
    ).replace(/^\/+/, '');
  }

  isConfigured(): boolean {
    return Boolean(this.token) && repoValido(this.repo);
  }

  private contentsUrl(): string {
    const path = this.path.split('/').map(encodeURIComponent).join('/');
    return `${GITHUB_API_URL}/repos/${this.repo}/contents/${path}`;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'luxury-rag-catalogo',
    };
  }

  private async call(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayException('No se pudo conectar con GitHub');
    }
  }

  private fail(status: number, accion: string): never {
    if (status === 401 || status === 403) {
      throw new BadGatewayException(
        `GitHub rechazó el token al ${accion} (revisa que GITHUB_CATALOG_TOKEN tenga permiso Contents: read/write sobre ${this.repo})`,
      );
    }
    if (status === 409 || status === 422) {
      throw new ConflictException(
        'El catálogo cambió en GitHub mientras se publicaba. Intenta de nuevo.',
      );
    }
    throw new BadGatewayException(
      `GitHub respondió ${status} al ${accion} el catálogo`,
    );
  }

  /** Publica `contenido` si difiere del archivo actual del repo. */
  async publish(contenido: string): Promise<PublicacionResultado> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'La publicación del catálogo no está configurada: define GITHUB_CATALOG_TOKEN',
      );
    }
    const base = { repo: this.repo, path: this.path };

    const actual = await this.call(
      `${this.contentsUrl()}?ref=${CATALOG_BRANCH}`,
      { method: 'GET', headers: this.headers() },
    );
    let sha: string | undefined;
    if (actual.ok) {
      const body = (await actual.json()) as {
        sha?: string;
        content?: string;
        encoding?: string;
      };
      sha = body.sha;
      const remoto =
        body.encoding === 'base64' && body.content
          ? Buffer.from(body.content, 'base64').toString('utf8')
          : '';
      if (remoto && mismoContenido(remoto, contenido)) {
        return { estado: 'sin-cambios', ...base };
      }
    } else if (actual.status !== 404) {
      this.fail(actual.status, 'leer');
    }

    const res = await this.call(this.contentsUrl(), {
      method: 'PUT',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: CATALOG_COMMIT_MESSAGE,
        content: Buffer.from(contenido, 'utf8').toString('base64'),
        branch: CATALOG_BRANCH,
        ...(sha ? { sha } : {}),
      }),
    });
    if (!res.ok) this.fail(res.status, 'publicar');
    const body = (await res.json()) as { commit?: { html_url?: string } };
    return {
      estado: 'publicado',
      ...base,
      ...(body.commit?.html_url ? { commitUrl: body.commit.html_url } : {}),
    };
  }
}
