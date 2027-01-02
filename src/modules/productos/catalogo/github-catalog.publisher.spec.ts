import {
  BadGatewayException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CATALOG_COMMIT_MESSAGE,
  GITHUB_API_URL,
  GithubCatalogPublisher,
  mismoContenido,
  repoValido,
} from './github-catalog.publisher';

const URL_ARCHIVO = `${GITHUB_API_URL}/repos/inferiore/luxuryhorizon/contents/website/catalogo.json`;

function respuesta(status: number, body: unknown = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

function archivo(contenido: string) {
  return {
    sha: 'sha-actual',
    encoding: 'base64',
    content: Buffer.from(contenido).toString('base64'),
  };
}

describe('GithubCatalogPublisher (spec 20)', () => {
  let config: Record<string, string>;
  let fetchMock: jest.Mock;
  let publisher: GithubCatalogPublisher;
  const nuevo = '{\n  "a": 2\n}\n';

  beforeEach(() => {
    config = {
      'catalog.githubToken': 'tok-prueba',
      'catalog.repo': 'inferiore/luxuryhorizon',
      'catalog.path': 'website/catalogo.json',
    };
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    publisher = new GithubCatalogPublisher({
      get: jest.fn((key: string) => config[key]),
    } as unknown as ConfigService);
  });

  it('isConfigured requiere token y un repo válido', () => {
    expect(publisher.isConfigured()).toBe(true);
    config['catalog.repo'] = 'repo-invalido';
    expect(publisher.isConfigured()).toBe(false);
    config['catalog.repo'] = 'inferiore/luxuryhorizon';
    config['catalog.githubToken'] = '';
    expect(publisher.isConfigured()).toBe(false);
  });

  it('repo y path por defecto y sin barra inicial', () => {
    config['catalog.repo'] = '';
    config['catalog.path'] = '/website/otro.json';
    expect(publisher.repo).toBe('inferiore/luxuryhorizon');
    expect(publisher.path).toBe('website/otro.json');
    config['catalog.path'] = '';
    expect(publisher.path).toBe('website/catalogo.json');
  });

  it('sin token responde 503 y no llama a GitHub', async () => {
    config['catalog.githubToken'] = '';
    await expect(publisher.publish(nuevo)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('archivo existente con cambios: PUT con sha, rama main y mensaje', async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta(200, archivo('{"a":1}')))
      .mockResolvedValueOnce(
        respuesta(200, { commit: { html_url: 'https://github.com/c/1' } }),
      );
    await expect(publisher.publish(nuevo)).resolves.toEqual({
      estado: 'publicado',
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
      commitUrl: 'https://github.com/c/1',
    });

    const [urlGet, initGet] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(urlGet).toBe(`${URL_ARCHIVO}?ref=main`);
    const headers = initGet.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-prueba');
    expect(headers['X-GitHub-Api-Version']).toBe('2022-11-28');

    const [urlPut, initPut] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(urlPut).toBe(URL_ARCHIVO);
    expect(initPut.method).toBe('PUT');
    const body = JSON.parse(initPut.body as string) as Record<string, string>;
    expect(body).toEqual({
      message: CATALOG_COMMIT_MESSAGE,
      content: Buffer.from(nuevo).toString('base64'),
      branch: 'main',
      sha: 'sha-actual',
    });
  });

  it('sin cambios (mismo JSON con otro formato) no hace commit', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(200, archivo('{"a": 2}')));
    await expect(publisher.publish(nuevo)).resolves.toEqual({
      estado: 'sin-cambios',
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('archivo inexistente (404): lo crea sin sha', async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta(404, { message: 'Not Found' }))
      .mockResolvedValueOnce(respuesta(201, {}));
    await expect(publisher.publish(nuevo)).resolves.toEqual({
      estado: 'publicado',
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
    });
    const body = JSON.parse(
      (fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string,
    ) as Record<string, unknown>;
    expect(body.sha).toBeUndefined();
  });

  it('conflicto de sha (409) → ConflictException', async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta(200, archivo('{"a":1}')))
      .mockResolvedValueOnce(respuesta(409, { message: 'sha mismatch' }));
    await expect(publisher.publish(nuevo)).rejects.toThrow(ConflictException);
  });

  it('error de permisos (403) → 502 con explicación del token', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(403, { message: 'Forbidden' }));
    await expect(publisher.publish(nuevo)).rejects.toThrow(
      /GITHUB_CATALOG_TOKEN/,
    );
    fetchMock
      .mockResolvedValueOnce(respuesta(200, archivo('{"a":1}')))
      .mockResolvedValueOnce(respuesta(401, {}));
    await expect(publisher.publish(nuevo)).rejects.toThrow(BadGatewayException);
  });

  it('otros errores de GitHub y de red → 502', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(500, {}));
    await expect(publisher.publish(nuevo)).rejects.toThrow(
      'GitHub respondió 500 al leer el catálogo',
    );
    fetchMock.mockRejectedValueOnce(new Error('ECONNRESET'));
    await expect(publisher.publish(nuevo)).rejects.toThrow(
      'No se pudo conectar con GitHub',
    );
  });
});

describe('mismoContenido / repoValido', () => {
  it('compara el JSON parseado', () => {
    expect(mismoContenido('{"a":1}', '{\n  "a": 1\n}\n')).toBe(true);
    expect(mismoContenido('{"a":1}', '{"a":2}')).toBe(false);
    expect(mismoContenido('no json', '{"a":1}')).toBe(false);
  });

  it('valida owner/nombre', () => {
    expect(repoValido('inferiore/luxuryhorizon')).toBe(true);
    expect(repoValido('inferiore')).toBe(false);
    expect(repoValido('a/b/c')).toBe(false);
  });
});
