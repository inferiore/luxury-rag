# Spec 19 — Proveedores (operadores) y cuentas por cobrar / por pagar

## Estado

**Aprobado por Eder (2027-01-01).** Confirmó además: valor por defecto del cobro del operador = caso A, y los asesores ven y editan el neto.

**Implementado (2027-01-01).** Ver "Implementación y decisiones" al final.

## Contexto del negocio

Luxury Horizon es una **agencia intermediaria**: vende tours que ejecutan operadores
logísticos (proveedores) y gana el **excedente sobre el neto**.

- Cada tour tiene un **neto fijo** que cobra el operador. El precio al público lo fija
  la agencia y varía por venta: con neto 50.000 se puede vender en 85.000 o en 70.000.
  No hay porcentaje de comisión fijo.
- **Ganancia de la agencia por servicio** = (precio de venta − neto) × cantidad.
- El cobro al cliente se reparte de distintas formas según la venta:

| Caso | La agencia cobra | El operador cobra en destino | Resultado con el operador |
|---|---|---|---|
| A | Su ganancia | El neto | Saldo 0 |
| B | Su ganancia o nada | El precio al público (o más que el neto) | **El operador le debe** a la agencia la diferencia → cuenta por cobrar |
| C | Todo | Nada | **La agencia le debe** el neto al operador → cuenta por pagar |

Objetivo: administrar, por operador, un **estado de cuenta corriente** con todo lo que
se deben mutuamente y los pagos que lo saldan.

## Decisiones confirmadas por Eder

1. **Un operador fijo por tour.** Se configura en el administrador de tours y se copia a
   cada venta (editable en una venta puntual).
2. **El neto se copia del tour a la venta y es editable** en esa venta, por ejemplo por un
   precio especial del operador, sin cambiar el tour.
3. **Lo que cobra el operador en destino se registra por servicio** (línea de cotización).
   Si el cliente paga distinto el día del tour, se ajusta después.
4. **Liquidación con estado de cuenta y abonos:** cuenta corriente por operador
   (servicios y pagos en ambos sentidos) con saldo. Los pagos se registran cuando se
   hacen o se reciben, parciales o totales.

## Fórmula

Para cada línea de cotización con operador:

- `neto_total = neto_unitario × cantidad`
- `cobro_operador` = lo que el operador cobra directamente al cliente por esa línea
- **`saldo_linea = neto_total − cobro_operador`**
  - `> 0` → la agencia le debe al operador (cobró parte o todo el neto). Caso C: `cobro_operador = 0`.
  - `= 0` → nadie le debe a nadie. Caso A: `cobro_operador = neto_total`.
  - `< 0` → el operador le debe a la agencia (cobró más que su neto). Caso B.

Saldo del operador = Σ `saldo_linea` de los servicios que cuentan − Σ pagos agencia→operador + Σ pagos operador→agencia.

**Convención de signo del saldo:** positivo = **cuenta por pagar** (la agencia debe);
negativo = **cuenta por cobrar** (el operador debe). En pantalla se muestra en palabras
("Le debes $ 120.000" / "Te debe $ 35.000"), no con signo.

### Qué servicios cuentan en el estado de cuenta

Las líneas de cotizaciones **confirmadas**, es decir con al menos un pago confirmado
(pagado > 0), que tengan operador. Una cotización sin pagos es solo una propuesta y no
genera deuda. La línea puede marcarse como **cancelada** para excluirla (un servicio que
no se realizó).

## Modelo de datos (migraciones portables)

### `proveedores` (nueva)
| Columna | Tipo | Notas |
|---|---|---|
| id | uuid | |
| nombre | varchar(200) | obligatorio |
| nit | varchar(30) | opcional |
| contacto_nombre, telefono, email | | teléfono con indicativo, como en clientes (`PhoneInput`) |
| banco, tipo_cuenta, numero_cuenta, titular_cuenta | | datos para transferirle (opcionales) |
| notas | text | |
| activo | boolean | sin borrado físico |
| created_at, updated_at | | |

### `productos` (cambia)
- `proveedor_id` uuid FK → proveedores (SET NULL), opcional.

### `cotizacion_items` (cambia)
- `proveedor_id` uuid FK (SET NULL): se copia del tour y es editable.
- `neto_unitario` decimal(14,2): se copia de `productos.neto` y es editable.
- `cobro_operador` decimal(14,2), nullable: monto que cobra el operador en destino por la línea (ver valor por defecto abajo).
- `cancelado` boolean default false: excluye la línea del estado de cuenta.

### `proveedor_movimientos` (nueva): pagos entre la agencia y el operador
| Columna | Tipo | Notas |
|---|---|---|
| id | uuid | |
| proveedor_id | uuid FK (RESTRICT) | |
| direccion | varchar(20) | `agencia_a_proveedor` (la agencia paga) o `proveedor_a_agencia` (el operador paga) |
| monto | decimal(14,2) | > 0 |
| fecha | date | |
| metodo | varchar(20) | `transferencia`, `efectivo`, `otro` |
| referencia | varchar(200) | número de transferencia, etc. |
| notas | text | |
| creado_por | uuid FK usuarios (SET NULL) | |
| anulado_at | timestamp | anular en vez de borrar |
| created_at | | |

El estado de cuenta se **calcula** a partir de las líneas y los movimientos; no se
guardan saldos, así que no hay descuadres al editar una venta.

### Valor por defecto de `cobro_operador`

Mientras no se registre, se asume el **caso A** (`cobro_operador = neto_total`). En la línea
hay atajos de un clic: **"Operador cobra el neto" (A)**, **"Operador cobra todo" (B:
subtotal de la línea)** y **"Agencia cobró todo" (C: 0)**, además de un monto libre.

> Confirmado por Eder: el caso A es el más común, por eso es el valor por defecto. Se
> descartó repartir automáticamente los pagos de la cotización entre las líneas, porque
> los pagos del cliente son por cotización y no por servicio, y ese reparto sería
> arbitrario.

## API

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/proveedores?search=&activo=&page=` | sesión |
| GET | `/proveedores/:id` | sesión |
| POST / PATCH | `/proveedores`, `/proveedores/:id` | admin |
| GET | `/proveedores/:id/estado-cuenta?desde=&hasta=` | admin |
| GET | `/proveedores/resumen` | admin → saldo por operador y totales por cobrar / por pagar |
| POST | `/proveedores/:id/movimientos` | admin |
| POST | `/proveedores/movimientos/:id/anular` | admin |

El estado de cuenta devuelve, en orden cronológico, los **cargos** (uno por línea que
cuenta: fecha del servicio, cotización, cliente, tour, cantidad, neto, cobro del operador,
saldo de la línea) y los **movimientos**, con el saldo acumulado.

Las líneas de cotización (`PUT /cotizaciones/:id`) aceptan `proveedorId`, `netoUnitario`,
`cobroOperador` y `cancelado`.

## Frontend

- **Pestaña "Proveedores"** (admin): listado con el saldo de cada uno ("Te debe" / "Le
  debes") y totales arriba (total por cobrar, total por pagar). Se puede crear y editar
  proveedores.
- **Detalle del proveedor**: datos, estado de cuenta con filtro de fechas (cargos y
  movimientos con saldo acumulado), y los botones **"Registrar pago al proveedor"** y
  **"Registrar pago del proveedor"**.
- **Administrador de tours**: campo "Operador" (select de proveedores activos).
- **Cotización, por línea**: operador, neto, "cobro del operador" con los atajos A/B/C y
  ganancia de la línea. Se agrega un resumen de **ganancia total** de la cotización.

## Seguridad y privacidad

- **El neto, el operador y la ganancia nunca salen en lo que recibe el cliente**: PDF de
  cotización, recibo, email ni `.ics`.
- Estado de cuenta, resumen y movimientos: **solo admin**.
- Confirmado por Eder: el asesor **ve y edita** el neto, el operador y el cobro del
  operador en las líneas de cotización, porque los necesita para cotizar. Lo que sigue
  siendo solo para admin es la gestión de proveedores, sus movimientos, el estado de
  cuenta y el resumen.

## Fuera de alcance (v1)

- PDF o exportación a Excel del estado de cuenta (posible v2).
- Facturación electrónica o retenciones.
- Varios operadores por tour o tarifas de neto por temporada.
- Conciliación automática con el banco.

## Pruebas

Unitarias con mocks (reglas del proyecto) para: fórmula de `saldo_linea` en los casos A, B y C,
cantidades y netos editados, líneas canceladas, cotizaciones sin pagos excluidas,
movimientos en ambos sentidos y anulados, saldo acumulado ordenado, resumen global,
permisos (admin vs asesor) y que ningún documento del cliente exponga el neto.
Migraciones verificadas contra SQLite y Postgres desechable.

## Implementación y decisiones

Decisiones tomadas donde el spec no lo precisaba (se eligió la opción más conservadora):

- **Migración** `CreateProveedores1798677900000` (portable, API de esquema de TypeORM):
  tablas, columnas, FKs e índices `IDX_cotizacion_items_proveedor` e
  `IDX_proveedor_movimientos_proveedor`. Verificada contra SQLite (sql.js) y Postgres 16
  desechable (up, datos, RESTRICT, SET NULL, down y re-aplicación).
- **Líneas existentes**: quedan con `neto_unitario` NULL, `proveedor_id` NULL y
  `cobro_operador` NULL. No se rellenan desde el tour. En pantalla se muestran como
  **"sin neto"**; en la fórmula el neto NULL cuenta como 0 (saldo de la línea = −cobro), y
  la ganancia de la línea es `null` (no suma en la ganancia total, que avisa cuántas
  líneas sin neto hay).
- **Copia desde el tour**: en `POST`/`PUT /cotizaciones`, si la línea no trae
  `proveedorId` o `netoUnitario` (undefined) se copian del tour; `null` explícito = sin
  operador / sin neto. `cobroOperador` ausente = NULL (caso A); `cancelado` ausente = false.
  El operador de tours y líneas se valida (400 si no existe); se acepta un operador
  inactivo (una venta antigua puede conservarlo). Los selects muestran los activos y,
  si la línea o el tour ya tenía uno inactivo, también ese.
- **"Pagado > 0"**: se implementa como "la cotización tiene al menos un pago en estado
  `pagado`" (subconsulta). Equivale porque los pagos siempre son > 0 (manual ≥ 0,01,
  Bold ≥ 1).
- **Fecha del cargo**: la fecha del servicio; si la línea no tiene, la de emisión de la
  cotización.
- **Orden del estado de cuenta**: por fecha; en la misma fecha primero los cargos y
  luego los pagos; después número de cotización y orden de la línea, o momento de
  creación del pago.
- **Filtro de fechas**: `desde`/`hasta` inclusivos. Lo anterior a `desde` entra como
  **saldo inicial** (fila "Saldo anterior"), así el saldo acumulado de cada fila es el
  real. `desde > hasta` → 400.
- **Movimientos anulados**: aparecen en el estado de cuenta marcados "anulado" con
  efecto 0; no cuentan en el saldo ni en el resumen. Anular uno ya anulado → 409.
  La fecha del pago es por defecto hoy (Colombia) y no puede ser futura (como en spec 14).
- **Permisos**: `GET /proveedores` y `GET /proveedores/:id` con sesión (el asesor elige el
  operador de cada línea); el resto solo admin. La pestaña Proveedores solo se ve como
  admin; el resumen de saldos se pide aparte (`/proveedores/resumen`) para no exponer
  saldos en el listado que usa el asesor. El selector de operador pide hasta 100
  proveedores (`limit` máx. del listado).
- **Ganancia total** (frontend, interna): Σ ganancia de las líneas **no canceladas** con
  neto, **menos el descuento** de la cotización (el neto del operador no cambia con el
  descuento, así que sale de la ganancia). Las líneas canceladas y las "sin neto" se
  excluyen y se avisan debajo del total.
- **Línea cancelada**: solo la excluye del estado de cuenta y de la ganancia total. No
  cambia el PDF, el recibo, el email ni el `.ics` (no se pidió; el contenido visible no
  cambia).
- **Atajos del cobro**: "A · Cobra el neto" guarda NULL (vuelve al valor por defecto y
  sigue al neto si se edita); "B · Cobra todo" guarda el subtotal de la línea; "C ·
  Agencia cobró todo" guarda 0. El monto libre se escribe en el mismo campo.
- **Privacidad**: el neto, el operador y la ganancia no se dibujan en el PDF de la
  cotización ni en el recibo, ni van en los emails ni en el `.ics`. Las huellas de los
  PDF (`pdfContentHash`, `reciboPdfHash`) listan campos explícitos y no incluyen los
  campos internos, así que no cambian ni se regeneran PDFs; no se subió la versión de
  plantilla. Prueba: `src/modules/proveedores/privacidad-documentos.spec.ts`.

### Archivos

- Backend: `src/modules/proveedores/` (entidades, DTOs, `estado-cuenta.ts` con la lógica
  pura, repositorio, servicio, controlador y pruebas), campos nuevos en
  `productos` y `cotizacion_items` (entidades, DTOs, servicios).
- Frontend: `api/proveedores.ts`, `lib/proveedores.ts`, cálculos de la línea en
  `lib/cotizacion.ts` (`netoTotalLinea`, `cobroOperadorEfectivo`, `saldoOperadorLinea`,
  `gananciaLinea`, `gananciaTotal`, `cobroSegunAtajo`, `atajoActual`),
  `components/proveedores/` (vista, formulario, detalle con estado de cuenta, selector de
  operador), `components/cotizaciones/LineaOperador.tsx` y campo Operador en
  `components/tours/TourForm.tsx`.
