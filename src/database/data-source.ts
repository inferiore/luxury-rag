import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { Document } from '../modules/documents/entities/document.entity';
import { Chunk } from '../modules/chunks/entities/chunk.entity';
import { Job } from '../modules/jobs/entities/job.entity';
import { ApiClient } from '../modules/auth/entities/api-client.entity';
import { Cliente } from '../modules/clientes/entities/cliente.entity';
import { Producto } from '../modules/productos/entities/producto.entity';
import { Cotizacion } from '../modules/cotizaciones/entities/cotizacion.entity';
import { CotizacionItem } from '../modules/cotizaciones/entities/cotizacion-item.entity';
import { Usuario } from '../modules/usuarios/entities/usuario.entity';
import { Sesion } from '../modules/usuarios/entities/sesion.entity';
import { PasswordResetToken } from '../modules/usuarios/entities/password-reset-token.entity';
import { CotizacionPago } from '../modules/pagos/entities/cotizacion-pago.entity';
import { ReciboCaja } from '../modules/pagos/entities/recibo-caja.entity';
import { BoldWebhookEvento } from '../modules/pagos/webhook/bold-webhook-evento.entity';
import { Proveedor } from '../modules/proveedores/entities/proveedor.entity';
import { ProveedorMovimiento } from '../modules/proveedores/entities/proveedor-movimiento.entity';
import { CatalogoPublicacion } from '../modules/productos/catalogo/catalogo-publicacion.entity';

dotenv.config();

/**
 * DataSource standalone usado solo por el CLI de TypeORM
 * (migration:run / migration:generate / migration:revert), fuera del
 * contexto de Nest — por eso carga el .env directamente con dotenv.
 */
const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  // rejectUnauthorized: false es la opción pragmática estándar para
  // conectarse a Supabase con el driver pg (evita problemas de cadena de
  // CA intermedia); el tráfico sigue cifrado, solo sin validación completa
  // de la cadena. Decisión deliberada y aceptada — no se agrega manejo de
  // CA bundle.
  ssl:
    process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [
    Document,
    Chunk,
    Job,
    ApiClient,
    Cliente,
    Producto,
    Cotizacion,
    CotizacionItem,
    Usuario,
    Sesion,
    PasswordResetToken,
    CotizacionPago,
    ReciboCaja,
    BoldWebhookEvento,
    Proveedor,
    ProveedorMovimiento,
    CatalogoPublicacion,
  ],
  // gen_random_uuid() (pgcrypto, ya habilitada en InitialSchema) en vez de
  // uuid_generate_v4() para las columnas uuid generadas por TypeORM.
  uuidExtension: 'pgcrypto',
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  synchronize: false,
});

export default AppDataSource;
