import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Copia website/catalogo.json a src/database/seeds/catalogo.snapshot.ts para
 * que la migración SeedProductosCatalogo sea autocontenida: el contexto de
 * build de Docker es rag/, así que la migración no puede leer ../website en
 * producción. Uso: npm run catalogo:snapshot [ruta-al-json]
 */
const source =
  process.argv[2] ?? join(__dirname, '..', '..', 'website', 'catalogo.json');
const target = join(
  __dirname,
  '..',
  'src',
  'database',
  'seeds',
  'catalogo.snapshot.ts',
);

const catalog: unknown = JSON.parse(readFileSync(source, 'utf8'));

const content = `/* eslint-disable */
// ARCHIVO GENERADO por scripts/generate-catalogo-snapshot.ts — no editar a mano.
// Fuente: website/catalogo.json
import type { Catalog } from './catalogo.types';

export const CATALOGO_SNAPSHOT: Catalog = ${JSON.stringify(catalog, null, 2)};
`;

writeFileSync(target, content);
console.log(`Snapshot escrito en ${target}`);
