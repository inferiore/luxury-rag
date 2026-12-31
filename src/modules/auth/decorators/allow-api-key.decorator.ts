import { SetMetadata } from '@nestjs/common';

export const ALLOW_API_KEY = 'allowApiKey';

/**
 * Permite además de la sesión web una API key (Bearer) en la ruta. Solo para
 * integraciones servidor-a-servidor (spec 13): /query y /documents.
 */
export const AllowApiKey = () => SetMetadata(ALLOW_API_KEY, true);
