import { SetMetadata } from '@nestjs/common';

export type ApiScope = 'quotes';
export const REQUIRED_SCOPE_KEY = 'requiredScope';

/** Exige que el cliente de API tenga el scope indicado (spec 12). */
export const RequireScope = (scope: ApiScope) =>
  SetMetadata(REQUIRED_SCOPE_KEY, scope);
