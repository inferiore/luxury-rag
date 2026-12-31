import { writeFileSync } from 'fs';
import { join } from 'path';
import { catalogToProductoRows } from '../src/database/seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from '../src/database/seeds/catalogo.snapshot';

/**
 * Genera db/sql/12-cotizaciones.sql: el mismo esquema y carga de productos
 * que las migraciones de spec 12, en SQL de Postgres (Supabase), para
 * ejecutarlo desde cualquier cliente SQL (editor de Supabase, psql, DBeaver)
 * sin pasar por TypeORM. Uso: npm run cotizaciones:sql
 */
function sqlString(value: string | null): string {
  return value === null ? 'NULL' : `'${value.replace(/'/g, "''")}'`;
}
function sqlNumber(value: number | null): string {
  return value === null ? 'NULL' : String(value);
}

const schema = `-- ARCHIVO GENERADO por scripts/generate-cotizaciones-sql.ts — no editar a mano.
-- Spec 12: clientes, productos, cotizaciones. Dialecto: PostgreSQL (Supabase).
-- Equivalente a las migraciones TypeORM:
--   1798676700000-AddScopesToApiClients
--   1798676800000-CreateCotizacionesSchema
--   1798676900000-SeedProductosCatalogo
-- Si usas este archivo en vez de \`npm run migration:run\`, TypeORM no sabrá que
-- ya se aplicó: usa uno u otro camino, no ambos.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE api_clients ADD COLUMN IF NOT EXISTS scopes VARCHAR(200) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombres_apellidos VARCHAR(200) NOT NULL,
  telefono VARCHAR(30) NOT NULL,
  email VARCHAR(200),
  ciudad VARCHAR(120),
  tipo_identificacion VARCHAR(20) NOT NULL,
  numero_identificacion VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UQ_clientes_identificacion" UNIQUE (tipo_identificacion, numero_identificacion)
);
CREATE INDEX IF NOT EXISTS "IDX_clientes_nombres_apellidos" ON clientes (nombres_apellidos);
CREATE INDEX IF NOT EXISTS "IDX_clientes_numero_identificacion" ON clientes (numero_identificacion);

CREATE TABLE IF NOT EXISTS productos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(80) NOT NULL UNIQUE,
  nombre VARCHAR(200) NOT NULL,
  destino VARCHAR(80) NOT NULL,
  neto DECIMAL(14,2),
  costo_muelle DECIMAL(14,2),
  precio_publico DECIMAL(14,2) NOT NULL DEFAULT 0,
  precio_dolar DECIMAL(14,2),
  moneda VARCHAR(3) NOT NULL DEFAULT 'COP',
  descripcion TEXT,
  lugar_embarque TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "IDX_productos_nombre" ON productos (nombre);
CREATE INDEX IF NOT EXISTS "IDX_productos_destino" ON productos (destino);

CREATE TABLE IF NOT EXISTS cotizaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero INT NOT NULL UNIQUE,
  tipo VARCHAR(20) NOT NULL DEFAULT 'cotizacion',
  estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
  cliente_id UUID NOT NULL,
  moneda VARCHAR(3) NOT NULL DEFAULT 'COP',
  fecha_emision DATE NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  descuento DECIMAL(14,2) NOT NULL DEFAULT 0,
  total DECIMAL(14,2) NOT NULL DEFAULT 0,
  observaciones TEXT,
  enviada_at TIMESTAMPTZ,
  enviada_a VARCHAR(200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FK_cotizaciones_cliente" FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IDX_cotizaciones_cliente" ON cotizaciones (cliente_id);

CREATE TABLE IF NOT EXISTS cotizacion_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cotizacion_id UUID NOT NULL,
  producto_id UUID,
  orden INT NOT NULL DEFAULT 0,
  nombre VARCHAR(200) NOT NULL,
  descripcion TEXT,
  fecha_servicio DATE,
  cantidad INT NOT NULL DEFAULT 1,
  precio_unitario DECIMAL(14,2) NOT NULL DEFAULT 0,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  CONSTRAINT "FK_cotizacion_items_cotizacion" FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id) ON DELETE CASCADE,
  CONSTRAINT "FK_cotizacion_items_producto" FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "IDX_cotizacion_items_cotizacion" ON cotizacion_items (cotizacion_id);
`;

const inserts = catalogToProductoRows(CATALOGO_SNAPSHOT)
  .map(
    (r) =>
      `INSERT INTO productos (slug, nombre, destino, neto, costo_muelle, precio_publico, precio_dolar, moneda, descripcion, lugar_embarque, activo, metadata) VALUES (${[
        sqlString(r.slug),
        sqlString(r.nombre),
        sqlString(r.destino),
        sqlNumber(r.neto),
        sqlNumber(r.costo_muelle),
        sqlNumber(r.precio_publico),
        sqlNumber(r.precio_dolar),
        sqlString(r.moneda),
        sqlString(r.descripcion),
        sqlString(r.lugar_embarque),
        r.activo ? 'true' : 'false',
        `${sqlString(JSON.stringify(r.metadata))}::jsonb`,
      ].join(', ')}) ON CONFLICT (slug) DO NOTHING;`,
  )
  .join('\n');

const target = join(__dirname, '..', 'db', 'sql', '12-cotizaciones.sql');
writeFileSync(
  target,
  `${schema}\n-- Productos desde website/catalogo.json\n${inserts}\n\nCOMMIT;\n`,
);
console.log(`SQL escrito en ${target}`);
