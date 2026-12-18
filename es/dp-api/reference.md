# Referencia de la DP API {#dp-api-reference}

Una API para socios de distribución como apps de movilidad, flotas y fabricantes de autos: encuentra cargadores,
muestra disponibilidad y precios actuales, inicia y detén la carga, y sigue cada sesión en vivo.

> Prueba primero en el [Sandbox](/es/sandbox.html). Estaciones simuladas, sin dinero real.

| | |
| --- | --- |
| URL base | `https://dp.networkcore.org` |
| Autenticación | `Authorization: Bearer <api_key>` |
| Formato | JSON, montos con IVA incluido como cadenas decimales ([Montos](#amounts)), ISO 8601 UTC |

## Niveles de integración {#integration-levels}

- **Data**: ubicaciones, disponibilidad y precios actuales. No se mueve dinero ni se inician sesiones. Sirve para
  mapas, visualización de puntos de interés y planificadores de ruta.
- **Full charging**: todo lo de Data, más iniciar y detener sesiones y eventos de sesión
  en vivo.

Una llave de API de lectura da Data, una llave de escritura da Full charging. Las llaves empiezan con `nc_live_`, o
`nc_test_` para el [Sandbox](/es/sandbox.html).

| Grupo | Data | Full charging |
| --- | --- | --- |
| [Ubicaciones y disponibilidad](#locations-and-availability) | ✓ | ✓ |
| [Precios](#prices) | ✓ | ✓ |
| [Webhooks de datos](#data-webhooks) | ✓ | ✓ |
| [Sesiones](#sessions) | | ✓ |
| ↳ [Carga con un toque](#one-tap-charge) | | ✓ |
| ↳ [Pago después de cargar](#pay-after-charging-optional) (optional) | | ✓ |
| [Actualizaciones de sesión en vivo](#live-session-updates) | | ✓ |
| [Pagos](#payments) (optional) | | ✓ |
| [Recibos y facturas fiscales](#receipts-and-tax-invoices) (optional) | | ✓ |
| [Disputas](#disputes) (optional) | | ✓ |
| [Comentarios sobre la estación](#station-feedback) (optional) | | ✓ |

## Convenciones {#conventions}

### Tu referencia {#your-reference}

Cada sesión lleva `reference`: tu propio ID de pedido o de transacción. Es obligatorio, único por
socio, y regresa en cada sesión, webhook, factura fiscal y disputa. Enviar la misma
`reference` dos veces repite la primera respuesta en lugar de iniciar una segunda carga.

### Socio de carga {#charging-partner}

La empresa que opera los cargadores. Las ubicaciones lo muestran como `charging_partner`.

### Estado del punto de carga {#charge-point-status}

Cada punto de carga tiene uno de estos estados, tal como lo reporta el socio de carga. Puede
retrasarse hasta unos 30 segundos.

| Estado | Significado |
| --- | --- |
| `AVAILABLE` | Libre para iniciar una carga |
| `CHARGING` | Hay una carga en curso, o un vehículo acaba de conectarse (depende del socio de carga) |
| `BLOCKED` | Ocupado sin cargar, por ejemplo un vehículo estacionado o recién conectado |
| `RESERVED` | Reservado para un conductor |
| `INOPERATIVE` | No funciona por el momento |
| `OUTOFORDER` | Fuera de servicio |
| `PLANNED` | Planeado a futuro |
| `UNKNOWN` | Estado desconocido |
| `REMOVED` | Retirado por el socio de carga. Nunca se devuelve: el punto de carga deja de aparecer. |

Un vehículo recién conectado aparece como `BLOCKED` o `CHARGING` antes de que inicie su sesión, según el socio de carga.

### Errores {#errors}

Un solo formato en todas partes:

```json
{ "error": { "code": "CHARGE_POINT_OCCUPIED",
             "message": "Charge point EVSE-01 already has an active session." } }
```

Una llave ausente o inválida devuelve `401 UNAUTHORIZED`. Una llave de lectura en un endpoint de escritura devuelve
`403 FORBIDDEN`. Un socio bloqueado recibe `403 DP_BLOCKED` en todas partes excepto al leer y detener sus
sesiones, `POST /payments` y `POST /sessions/{id}/payment-failed`. Demasiadas solicitudes devuelve `429`.

### Encabezados {#headers}

- `X-Correlation-ID` en cada respuesta. Cítalo cuando reportes un problema.
- `Idempotent-Replayed: true` cuando una respuesta es la repetición de una solicitud anterior.

### Montos {#amounts}

El dinero es una cadena JSON en unidades principales, como `"372.78"`. Nunca un número JSON. IVA incluido.

| | |
| --- | --- |
| Solicitudes | Positivo, con máximo 2 decimales y máximo 13 dígitos antes del punto decimal. `"152.3"` se acepta. `"152.305"` se rechaza, nunca se redondea. Solo `retail_total` puede ser `"0"`. |
| Respuestas | Con 2 decimales: `"3.20"`, `"15.00"`. Los precios unitarios de las tarifas tienen hasta 4 decimales, sin relleno: `"8.9"`, `"15"`. |
| Monedas | `MXN`, `USD`, `EUR`, `CHF`, `CAD`, `GBP` |
| No es dinero | `kwh`, `quantity`, `estimate` y los conteos siguen siendo números JSON. |

Un número JSON, demasiados decimales, un monto negativo, cero donde debe ser positivo o una moneda no
soportada devuelve `422 INVALID_PARAMETER`.

### Listas y sincronización {#lists-and-syncing}

- `limit` y `offset`, con `total_count` en la respuesta.
- `updated_since` devuelve solo lo que cambió, para sincronizaciones delta económicas.

### Webhooks {#webhooks}

**Configuración.** Pide a NetworkCore que registre un endpoint HTTPS para ti. Recibes un secreto de firma (empieza
con `whsec_`), que se muestra una sola vez. Todos los eventos van a ese endpoint.

**Payload.** Cada evento tiene `id`, `type`, `created_at` y `data`. Los eventos de sesión llevan el mismo
cuerpo que `GET /sessions/{id}`:

```json
{
  "id": "evt_01J9XK2",
  "type": "session.completed",
  "created_at": "2026-10-01T16:12:44Z",
  "data": {
    "id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "status": "COMPLETED",
    "location_id": "LOC-CDMX-0142",
    "charge_point_id": "MX*EXA*E0142A",
    "physical_reference": "A1",
    "connector_id": "1",
    "start_time": "2026-10-01T15:30:41Z", "end_time": "2026-10-01T16:12:30Z",
    "kwh": 40.2, "currency": "MXN",
    "total_cost": "372.78", "total_cost_status": "FINAL",
    "cost_breakdown": [{ "type": "ENERGY", "amount": "357.78" }, { "type": "FLAT", "amount": "15.00" }],
    "receipt_url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/receipt",
    "tax_invoice": { "status": "ISSUED", "url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/tax_invoice" },
    "created_at": "2026-10-01T15:30:02Z",
    "updated_at": "2026-10-01T16:12:44Z"
  }
}
```

`receipt_url`: el recibo del conductor, consulta [Recibos](#receipts-and-tax-invoices). `tax_invoice`: `null` hasta que envíes los datos de facturación, consulta [Facturas fiscales](#receipts-and-tax-invoices).

**Verificación de firmas.** Seguimos la especificación Standard Webhooks.
Cada solicitud lleva tres encabezados: `webhook-id`, `webhook-timestamp` y `webhook-signature`. La
firma es un HMAC-SHA256 de `{webhook-id}.{webhook-timestamp}.{raw body}` usando tu secreto,
codificado en base64 y con el prefijo `v1,`. Usa la biblioteca oficial de Standard Webhooks para tu
lenguaje, o calcúlala tú mismo. Rechaza las solicitudes cuyo timestamp tenga más de 5 minutos de antigüedad.

```js
import { Webhook } from "standardwebhooks";
const wh = new Webhook(process.env.NETWORKCORE_WEBHOOK_SECRET);
const event = wh.verify(rawBody, headers); // throws if the signature is invalid
```

**Reglas de entrega.**

- Responde con cualquier `2xx` en menos de 10 segundos. Haz el trabajo lento después de responder.
- Reintentamos las entregas fallidas con retrasos crecientes hasta por 24 horas.
- La entrega es al menos una vez: usa `webhook-id` para ignorar duplicados.
- No se garantiza el orden: compara `updated_at`, o lee la sesión con `GET /sessions/{id}`.
- Rotación del secreto: cuando se rota el secreto, el anterior y el nuevo funcionan durante 24 horas.

### Liquidación y conciliación {#settlement-and-reconciliation}

Cada sesión lleva tu `reference` y sus montos finales, para que puedas relacionarla en tu propio
sistema. Las liquidaciones y el detalle de las sesiones están en el portal de NetworkCore, con exportación a CSV. Hay una
API de liquidación disponible bajo solicitud.

### Ejemplos {#examples}

Los IDs, los identificadores fiscales y los montos de los ejemplos son ilustrativos.

### Ciclo de vida de la sesión {#session-lifecycle}

```
PENDING → ACTIVE → COMPLETED
        ↘ FAILED
```

| Estado | Significado |
| --- | --- |
| `PENDING` | Enviamos el inicio al cargador y esperamos su confirmación |
| `ACTIVE` | Fluye energía |
| `COMPLETED` | La carga terminó. El costo final puede llegar después: consulta `total_cost_status`. |
| `FAILED` | El cargador lo rechazó o nunca confirmó |

---

## Ubicaciones y disponibilidad {#locations-and-availability}

### `GET /locations`

Cargadores cerca de un punto o dentro de un área del mapa, con su estado actual.

<details markdown="1">
<summary>Parámetros opcionales</summary>

| Query | Significado |
| --- | --- |
| `lat`, `lng`, `radius_km` | Buscar alrededor de un punto |
| `bbox` | O un área del mapa: `min_lng,min_lat,max_lng,max_lat` |
| `country` | Código ISO, p. ej. `MX` |
| `min_power_kw` | p. ej. `50` para carga rápida |
| `connector` | `CCS2`, `TYPE2`, `CHADEMO`, `GBT`… |
| `available_only` | `true` para incluir solo puntos de carga `AVAILABLE` |
| `updated_since` | Solo ubicaciones que cambiaron desde este momento |
| `limit`, `offset` | Paginación |

</details>

```json
{
  "data": [{
    "id": "LOC-CDMX-0142",
    "name": "Example Plaza, Level 2",
    "charging_partner": { "id": "MX*EXA", "name": "Example CPO" },
    "address": "Av. Ejemplo 100, Ciudad de México",
    "coordinates": { "lat": 19.4402, "lng": -99.2038 },
    "country": "MX", "time_zone": "America/Mexico_City",
    "opening_times": {
      "twentyfourseven": false,
      "regular_hours": [{ "weekday": 1, "period_begin": "07:00", "period_end": "22:00" }],
      "exceptional_openings": [],
      "exceptional_closings": [{ "period_begin": "2026-12-24T06:00:00Z", "period_end": "2026-12-26T06:00:00Z" }]
    },
    "charging_when_closed": true,
    "payment_url": "https://pay.example.com/l/LOC-CDMX-0142",
    "charge_points": [{
      "id": "MX*EXA*E0142A",
      "evse_id": "MX*EXA*E0142*1",
      "physical_reference": "A1",
      "status": "AVAILABLE",
      "payment_url": "https://pay.example.com/c/LOC-CDMX-0142/MX*EXA*E0142A",
      "connectors": [{ "id": "1", "standard": "CCS2", "power_kw": 120, "tariff_id": "EXA-DC-PUB" }]
    }],
    "last_updated": "2026-10-01T15:04:11Z"
  }],
  "total_count": 1, "limit": 50, "offset": 0
}
```

`payment_url` está en la ubicación y en cada punto de carga. Es un enlace donde un conductor puede pagar
e iniciar una sesión de carga ahí, o `null` cuando el pago no está disponible. Usa la URL tal como se
publica; no la construyas ni la reescribas.

`evse_id` es el ID propio del socio de carga para el punto de carga, para mostrarlo. `physical_reference`
es el número o la etiqueta impresa en el punto de carga. Ambos son `null` cuando el socio de carga
no los envía. Usa `id` para referirte a un punto de carga.

`opening_times` es el horario en que se puede acceder a los puntos de carga para cargar, en el formato `Hours` de OCPI,
o `null` cuando el socio de carga no lo envía. `regular_hours` usa `weekday` 1 (lunes) a
7 (domingo) y `HH:MM` en la `time_zone` de la ubicación; un día sin entrada está cerrado. Las aperturas y
cierres excepcionales están en UTC, con `period_end` exclusivo. `charging_when_closed` indica si
un auto sigue cargando después de la hora de cierre, `true` cuando no se envía. El horario es información para
los conductores: una sesión aún puede iniciar fuera de él. Un cambio envía `location.updated`.

### `GET /locations/{id}`

Una ubicación con todos sus puntos de carga, conectores, estado y tarifas. Misma estructura que un elemento de
`GET /locations`.

Errores: `LOCATION_NOT_FOUND`

### `GET /availability`

Feed ligero de estado para mantener un mapa actualizado sin volver a descargar las ubicaciones. `status` usa los
mismos valores que [Estado del punto de carga](#charge-point-status).

| Query | Significado |
| --- | --- |
| `updated_since` **required** | Cambios de estado desde este momento |

<details markdown="1">
<summary>Parámetros opcionales</summary>

| Query | Significado |
| --- | --- |
| `limit`, `offset` | Paginación |

</details>

```json
{
  "data": [
    { "location_id": "LOC-CDMX-0142", "charge_point_id": "MX*EXA*E0142A",
      "status": "CHARGING", "changed_at": "2026-10-01T15:21:40Z" }
  ],
  "total_count": 1, "limit": 500, "offset": 0
}
```

## Precios {#prices}

### `GET /tariffs`

Todas las tarifas de CPO en la red, como componentes de precio estructurados. Los precios son lo que pagas según
tu acuerdo, con IVA incluido.

<details markdown="1">
<summary>Parámetros opcionales</summary>

| Query | Significado |
| --- | --- |
| `updated_since` | Solo tarifas que cambiaron desde este momento |
| `limit`, `offset` | Paginación |

</details>

```json
{
  "data": [{
    "id": "EXA-DC-PUB",
    "currency": "MXN",
    "elements": [{
      "components": [
        { "type": "ENERGY", "price": "8.9", "unit": "kWh" },
        { "type": "FLAT",   "price": "15", "unit": "session" }
      ],
      "restrictions": { "start_time": "06:00", "end_time": "22:00", "day_of_week": null }
    }],
    "last_updated": "2026-09-28T10:00:00Z"
  }],
  "total_count": 38, "limit": 50, "offset": 0
}
```

### `GET /tariffs/{id}`

Una tarifa. Misma estructura que un elemento de `GET /tariffs`.

Errores: `TARIFF_NOT_FOUND`

### `POST /quotes`

Cuánto costará una carga a tu conductor en este conector, con tu acuerdo aplicado.

| Campo del cuerpo | Significado |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | El `id` del punto de carga tal como lo devuelve `GET /locations` |
| `connector_id` **required** | |
| `estimate.kwh` | Energía esperada, p. ej. `40`. Necesario cuando el precio es por kWh. |
| `estimate.minutes` | Duración esperada. Necesario para precios por tiempo. |

```json
{
  "data": {
    "currency": "MXN",
    "pricing_mode": "PUBLIC",
    "total_incl_vat": "371.00",
    "breakdown": [
      { "type": "ENERGY", "quantity": 40, "unit": "kWh", "amount": "356.00" },
      { "type": "FLAT",   "quantity": 1,  "unit": "session", "amount": "15.00" }
    ],
    "valid_until": "2026-10-01T16:00:00Z"
  }
}
```

`pricing_mode` es `PUBLIC`, `PUBLIC_DISCOUNT`, `PUBLIC_FIX` o `WHOLESALE`.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` (un campo del cuerpo, o el `estimate` que necesita el precio) | 422 |
| `INVALID_PARAMETER` | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `AMBIGUOUS_LOCATION` (`location_id` pertenece a más de un socio de carga) | 409 |
| `LOCATION_BLOCKED` | 409 |

## Webhooks de datos {#data-webhooks}

| Evento | Cuándo |
| --- | --- |
| `evse.status_changed` | Cambió el estado de un punto de carga. Mismo elemento que `GET /availability`. |
| `location.updated` | Se agregó, cambió o eliminó una ubicación. Lleva `location_id`; lee `GET /locations/{id}`. |
| `tariff.updated` | Un CPO cambió un precio. Lleva `tariff_id`; lee `GET /tariffs/{id}`. |

---

## Sesiones {#sessions}

### `POST /sessions`

Iniciar la carga. Enviamos el comando de inicio al cargador. Envía el punto de carga que el conductor eligió o confirmó: consulta [Carga con un toque](#one-tap-charge).

| Campo del cuerpo | Significado |
| --- | --- |
| `reference` **required** | Tu ID de pedido. Único por socio. Misma referencia = misma respuesta. |
| `location_id` **required** | |
| `charge_point_id` **required** | El `id` del punto de carga tal como lo devuelve `GET /locations` o `GET /sessions/suggestion`. |
| `connector_id` **required** | |
| `driver_ref` **required** | La persona o cuenta que paga. Mantenlo estable entre sesiones y autos. |

<details markdown="1">
<summary>Campos opcionales</summary>

| Campo del cuerpo | Significado |
| --- | --- |
| `billing_details` | Los datos fiscales del conductor: la factura fiscal se emite una vez que el precio de la sesión es definitivo. Mismos campos que [`PUT /sessions/{id}/billing_details`](#put-sessionsidbillingdetails). Si no hay factura fiscal disponible, la sesión igual inicia y `tax_invoice` queda en `null`. |
| `position` | Dónde está el conductor al iniciar: `latitude`, `longitude`, `accuracy_m`, `captured_at` (ISO 8601) y `source` (`VEHICLE` o `PHONE`). Verificamos que el conductor esté en la ubicación antes de iniciar y guardamos solo el resultado, nunca las coordenadas. |

</details>

```json
HTTP 201
{
  "data": {
    "id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "status": "PENDING",
    "location_id": "LOC-CDMX-0142",
    "charge_point_id": "MX*EXA*E0142A",
    "physical_reference": "A1",
    "connector_id": "1",
    "start_time": null, "end_time": null,
    "kwh": 0, "currency": "MXN", "total_cost": null, "total_cost_status": null,
    "cost_breakdown": null,
    "created_at": "2026-10-01T15:30:02Z",
    "updated_at": "2026-10-01T15:30:02Z"
  }
}
```

Si `session.started` no llega en los 3 minutos siguientes al inicio, pide al conductor que conecte el auto y vuelva a iniciar.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `DUPLICATE_REFERENCE` (misma `reference`, solicitud distinta) | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `PAYMENT_REQUIRED` (el conductor está bloqueado por un pago fallido; lista `unpaid_session_ids`) | 402 |
| `DRIVER_BLOCKED` (bloqueaste al conductor en el portal de Partners) | 403 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `CHARGE_POINT_OCCUPIED` | 409 |
| `CHARGE_POINT_UNAVAILABLE` (el punto de carga figura fuera de servicio, inoperativo o planificado) | 409 |
| `DRIVER_NOT_AT_LOCATION` (`position` está demasiado lejos de la ubicación) | 409 |
| `AMBIGUOUS_LOCATION` (`location_id` pertenece a más de un socio de carga) | 409 |
| `LOCATION_BLOCKED` | 409 |
| `REQUEST_IN_PROGRESS` | 409 |
| `TOKEN_ERROR` (no se pudo autorizar al conductor con el socio de carga) | 502 |
| `SESSION_START_FAILED` | 502 |
| `LOCATION_UNAVAILABLE` (no se pudo leer la ubicación, reintenta en breve) | 503 |
| `PRICING_UNAVAILABLE` (no se pudo calcular el precio de la sesión, reintenta en breve) | 503 |
| `BLOCKS_UNAVAILABLE` (no se pudo verificar si el punto de carga está bloqueado, reintenta en breve) | 503 |
| `DRIVER_STATUS_UNAVAILABLE` (no se pudo verificar si el conductor está bloqueado, reintenta en breve) | 503 |

### `GET /sessions/{id}`

Una sesión, en vivo: energía acumulada, costo acumulado, estado. `total_cost_status` es `ESTIMATED` mientras
se carga y hasta que llega el registro final del cargador, `FINAL` una vez que se confirma, `IN_REVIEW`
mientras lo verificamos (`total_cost` es `null`), o `NO_CDR` si el registro nunca llegó (`total_cost` es
la última estimación).

```json
{
  "data": {
    "id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "status": "COMPLETED",
    "location_id": "LOC-CDMX-0142",
    "charge_point_id": "MX*EXA*E0142A",
    "physical_reference": "A1",
    "connector_id": "1",
    "start_time": "2026-10-01T15:30:41Z", "end_time": "2026-10-01T16:12:30Z",
    "kwh": 40.2, "currency": "MXN",
    "total_cost": "372.78", "total_cost_status": "FINAL",
    "cost_breakdown": [{ "type": "ENERGY", "amount": "357.78" }, { "type": "FLAT", "amount": "15.00" }],
    "receipt_url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/receipt",
    "tax_invoice": { "status": "ISSUED", "url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/tax_invoice" },
    "created_at": "2026-10-01T15:30:02Z",
    "updated_at": "2026-10-01T16:12:44Z"
  }
}
```

`cost_breakdown`: de qué se compone `total_cost`, una vez `FINAL`. `null` antes de eso.

`receipt_url`: el recibo del conductor, consulta [Recibos](#receipts-and-tax-invoices). `tax_invoice`: `null` hasta que envíes los datos de facturación, consulta [Facturas fiscales](#receipts-and-tax-invoices).

`retail_total`: solo mayorista, lo que enviaste en [`PUT /sessions/{id}/retail_total`](#put-sessionsidretail_total). `null` hasta entonces.

`failure_reason`: por qué una sesión `FAILED` nunca inició, también en `session.failed`. `null` en los demás estados.

| `failure_reason` | Significado |
| --- | --- |
| `CHARGE_POINT_OCCUPIED` | El cargador está en uso |
| `CHARGE_POINT_UNAVAILABLE` | El cargador está fuera de servicio |
| `CHARGE_POINT_NO_RESPONSE` | El cargador no respondió |
| `START_REJECTED` | El socio de carga rechazó el inicio |
| `START_FAILED` | Un error en el camino al cargador |
| `START_NOT_CONFIRMED` | El inicio nunca se confirmó |

Errores: `SESSION_NOT_FOUND` 404

### `GET /sessions`

Tus sesiones.

<details markdown="1">
<summary>Parámetros opcionales</summary>

| Query | Significado |
| --- | --- |
| `status` | `PENDING`, `ACTIVE`, `COMPLETED`, `FAILED` |
| `updated_since` | Solo sesiones que cambiaron desde este momento |
| `limit`, `offset` | Paginación |

</details>

### `POST /sessions/{id}/stop`

Detener la carga. Devuelve `202` mientras el cargador confirma.

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_ACTIVE` | 409 |
| `SESSION_NOT_LINKED` (el cargador aún no ha reportado la sesión, reintenta en breve) | 409 |
| `SESSION_STOP_FAILED` | 502 |

### `PUT /sessions/{id}/retail_total`

Solo socios mayoristas: el precio que cobraste a tu conductor, una vez que la sesión está `COMPLETED`. Envíalo de nuevo para corregirlo.

| Campo del cuerpo | Significado |
| --- | --- |
| `amount` **required** | Una cadena como `"152.30"`, 0 o más. IVA incluido |
| `currency` **required** | El `currency` de la sesión, una de las monedas soportadas |

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_WHOLESALE` | 409 |
| `SESSION_NOT_COMPLETED` | 409 |
| `INVALID_PARAMETER` | 422 |

### Carga con un toque {#one-tap-charge}

El conductor abre tu app o la pantalla de carga del auto en el cargador. Tú muestras el punto de carga que creemos que es el suyo, y un toque lo inicia. Sin buscar, sin elegir.

1. Cuando se abre la pantalla de carga, llama a `GET /sessions/suggestion` con la posición del conductor.
2. En una de nuestras ubicaciones, obtienes la ubicación y el punto de carga que acaba de pasar a ocupado. Muestra "¿Cargar en {physical_reference}?".
3. Cuando el conductor toque, llama a `POST /sessions` con ese `charge_point_id`, `connector_id` y la misma `position`.

#### `GET /sessions/suggestion`

No se inicia nada. Llámalo cada vez que se abra la pantalla.

| Query | Significado |
| --- | --- |
| `lat`, `lng` **required** | La posición del conductor. |
| `accuracy_m` | La precisión de la posición, en metros. |
| `source` | `VEHICLE` (el GPS del auto) o `PHONE` (el GPS del teléfono, una vez que el conductor permite la ubicación). |
| `connector` | El conector del auto (`CCS2`, `TYPE2`, `CHADEMO`, `GBT`…), para excluir los puntos de carga que no puede usar. |
| `plugged_at` | Cuándo se conectó el auto, ISO 8601, si el auto lo sabe. |

```json
HTTP 200
{
  "data": {
    "location": { "id": "LOC-CDMX-0142", "name": "Plaza Polanco", "distance_m": 18 },
    "suggestion": {
      "charge_point_id": "MX*EXA*E0142A", "connector_id": "1", "physical_reference": "A1",
      "connector": "CCS2", "status": "BLOCKED", "status_changed_at": "2026-10-01T15:29:41Z"
    },
    "candidates": [
      { "charge_point_id": "MX*EXA*E0142B", "connector_id": "1", "physical_reference": "A2", "connector": "CCS2", "status": "AVAILABLE" }
    ],
    "nearby": []
  }
}
```

| Cuándo | Qué hacer |
| --- | --- |
| `suggestion` es `null` (el auto aún no está conectado, o hay dos conectados a la vez) | Muestra `candidates`. Vuelve a llamar cuando se reabra la pantalla. |
| `location` es `null` (lejos de nuestras ubicaciones) | Muestra `nearby`. |
| `409 DRIVER_NOT_AT_LOCATION` (a más de 150 m más `accuracy_m` de distancia) | Vuelve a llamar a `GET /sessions/suggestion` y muestra lo que devuelva. |
| Sin posición (ubicación no permitida, sin GPS) | Omite `position`. La sesión igual inicia. |
| Sin corriente 60 segundos después de `session.started` | Llama a `POST /sessions/{id}/stop`. |
| Varios autos en una cuenta | Envía el mismo `driver_ref`. |

### Pago después de cargar (optional) {#pay-after-charging-optional}

Para socios que cobran al conductor después de la sesión, con su propio proveedor de pagos. Si un pago falla, avísanos. El conductor queda bloqueado para iniciar nuevas sesiones hasta que pague.
O usa [nuestra pasarela de pagos](#our-payment-gateway).

1. La sesión está `COMPLETED`. Cobra al conductor.
2. Si el pago falla, llama a `POST /sessions/{id}/payment-failed`. El conductor queda bloqueado.
3. Mientras está bloqueado, `POST /sessions` para ese conductor devuelve `402 PAYMENT_REQUIRED`. Muestra al conductor lo que está sin pagar. También te enviamos [`driver.blocked`](#driver-events).
4. Cuando cobres el pago, repórtalo con [`POST /payments`](#payments), listando la sesión. El conductor se desbloquea cuando no queda ninguna sesión sin pagar.

En el portal de Partners, **Drivers** lista a tus conductores con lo que deben. Ahí también puedes:

- **Desbloquear** a un conductor. Puede volver a iniciar, y sus sesiones sin pagar permanecen hasta que `POST /payments` las liste.
- **Bloquear** a un conductor manualmente. `POST /sessions` para él devuelve `403 DRIVER_BLOCKED` hasta que lo desbloquees ahí.

#### `POST /sessions/{id}/payment-failed`

Reporta que no pudiste cobrar a su conductor una sesión completada. Requiere una llave de escritura. Sin cuerpo. Devuelve `201` la primera vez y `200` si ya lo reportaste, con la misma respuesta. Reportarlo de nuevo nunca vuelve a bloquear al conductor.

```json
HTTP 201
{
  "data": {
    "session_id": "ses_7Hq2Lx",
    "payment_failed_at": "2026-10-02T09:15:00Z",
    "driver": {
      "driver_ref": "drv_4821",
      "status": "BLOCKED",
      "blocked_at": "2026-10-02T09:15:00Z",
      "unpaid_session_ids": ["ses_7Hq2Lx"]
    }
  }
}
```

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_WITHOUT_DRIVER` (la sesión no tiene `driver_ref`) | 409 |
| `SESSION_NOT_COMPLETED` (solo una sesión `COMPLETED` puede tener un pago fallido) | 409 |

#### `GET /drivers/{driver_ref}`

Consulta a un conductor: `ACTIVE`, o `BLOCKED` con las sesiones aún sin pagar. `blocked_at` es `null` cuando está `ACTIVE`. Un conductor desbloqueado en el portal de Partners está `ACTIVE` y conserva sus `unpaid_session_ids`. Uno que bloqueaste ahí está `BLOCKED`, sin sesiones sin pagar a menos que también haya fallado un pago.

```json
{
  "data": {
    "driver_ref": "drv_4821",
    "status": "BLOCKED",
    "blocked_at": "2026-10-02T09:15:00Z",
    "unpaid_session_ids": ["ses_7Hq2Lx"]
  }
}
```

Errores: `DRIVER_NOT_FOUND` 404 (este conductor aún no ha cargado ni se ha reportado)

#### Iniciar una sesión para un conductor bloqueado {#starting-a-session-for-a-blocked-driver}

Se rechaza el inicio y no se inicia nada. La respuesta lista lo que está sin pagar:

```json
HTTP 402
{
  "error": {
    "code": "PAYMENT_REQUIRED",
    "message": "This driver is blocked over a failed payment, until its sessions are paid"
  },
  "unpaid_session_ids": ["ses_7Hq2Lx"]
}
```

Un conductor que bloqueaste en el portal de Partners recibe en su lugar `403 DRIVER_BLOCKED`, sin `unpaid_session_ids`.

Si no podemos verificar al conductor, recibes `503 DRIVER_STATUS_UNAVAILABLE`. Reintenta en breve.

#### Eventos de conductor {#driver-events}

`driver.blocked` y `driver.unblocked` llegan a tu webhook cada vez que uno de tus conductores se
bloquea o desbloquea, desde la API o desde el portal de Partners. `data` es el cuerpo de `GET /drivers/{driver_ref}`.
Los eventos pueden llegar desordenados: conserva el que tenga el `created_at` más reciente.

## Actualizaciones de sesión en vivo {#live-session-updates}

Cada cambio en una sesión en curso te llega como webhook, y `GET /sessions/{id}` siempre devuelve el estado más reciente.

| Evento | Cuándo |
| --- | --- |
| `session.started` · `session.updated` · `session.completed` · `session.failed` | Eventos de sesión en vivo. `session.updated` cada vez que cambian los kWh o el costo acumulado. |

```json
{
  "id": "evt_01J9XK2",
  "type": "session.completed",
  "created_at": "2026-10-01T16:12:44Z",
  "data": {
    "id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "status": "COMPLETED",
    "location_id": "LOC-CDMX-0142",
    "charge_point_id": "MX*EXA*E0142A",
    "physical_reference": "A1",
    "connector_id": "1",
    "start_time": "2026-10-01T15:30:41Z", "end_time": "2026-10-01T16:12:30Z",
    "kwh": 40.2, "currency": "MXN",
    "total_cost": "372.78", "total_cost_status": "FINAL",
    "cost_breakdown": [{ "type": "ENERGY", "amount": "357.78" }, { "type": "FLAT", "amount": "15.00" }],
    "receipt_url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/receipt",
    "tax_invoice": { "status": "ISSUED", "url": "https://dp.networkcore.org/sessions/ses_7Hq2Lx/tax_invoice" },
    "created_at": "2026-10-01T15:30:02Z",
    "updated_at": "2026-10-01T16:12:44Z"
  }
}
```

`receipt_url`: el recibo del conductor, consulta [Recibos](#receipts-and-tax-invoices). `tax_invoice`: `null` hasta que envíes los datos de facturación, consulta [Facturas fiscales](#receipts-and-tax-invoices).

<details class="section" id="payments" markdown="1">
<summary>Pagos (optional)</summary>

Cobra a tus conductores con tu propia pasarela de pagos y avísanos con [`POST /payments`](#post-payments), o usa la nuestra.

### Nuestra pasarela de pagos {#our-payment-gateway}

Pídenos que la activemos para tu cuenta. Luego:

1. Llama a [`POST /drivers/{driver_ref}/card_setup`](#post-driversdriver_refcard_setup). Devolvemos una `url`.
2. Ábrela en tu app. El conductor guarda la tarjeta en la página de Stripe y vuelve a tu `success_url`.
3. Cuando el `total_cost_status` de la sesión es `FINAL`, cobramos a la tarjeta el `total_cost`.
4. Si el cobro falla, el conductor queda bloqueado, como en [Pago después de cargar](#pay-after-charging-optional). Reintentamos después de 1, 3 y 7 días, y de inmediato cuando el conductor guarda una tarjeta nueva. Un cobro pagado desbloquea al conductor.

No necesitas ninguna integración de pagos, y solo Stripe ve la tarjeta. No cobres tú a estos conductores ni reportes sus sesiones con `payment-failed`.

#### `POST /drivers/{driver_ref}/card_setup`

Abre una página donde el conductor guarda una tarjeta. Requiere una llave de escritura. Llámalo de nuevo para una tarjeta nueva: se cobra a la tarjeta más reciente.

| Campo del cuerpo | Significado |
| --- | --- |
| `success_url` **required** | URL https a la que va el conductor una vez guardada la tarjeta |
| `cancel_url` **required** | URL https a la que va el conductor cuando sale sin guardar una |

```json
HTTP 201
{
  "data": {
    "url": "https://checkout.stripe.com/c/pay/cs_live_a1B2c3",
    "expires_at": "2026-12-05T10:00:00Z"
  }
}
```

Con una llave de prueba la página está en el modo de prueba de Stripe (tarjeta `4242 4242 4242 4242`). Las sesiones del sandbox nunca se cobran.

| Error | HTTP |
| --- | --- |
| `GATEWAY_NOT_ENABLED` (tus conductores no pagan a través de nuestra pasarela) | 409 |
| `INVALID_PARAMETER` | 422 |

### `POST /payments`

Avísanos qué sesiones cobraste a los conductores, para que podamos relacionar tu pago con ellas. Requiere una
llave de escritura. Listar una sesión que se reportó con `payment-failed` la cuenta como pagada: el conductor
se desbloquea cuando no queda ninguna.

| Campo del cuerpo | Significado |
| --- | --- |
| `reference` **required** | Tu propio ID para este pago, hasta 200 caracteres |
| `paid_at` **required** | Cuándo lo cobraste, ISO 8601 |
| `currency` **required** | Una moneda soportada, p. ej. `MXN` |
| `sessions` **required** | De 1 a 100 elementos, cada uno con `session_id` y `amount`, una cadena como `"372.78"` mayor que 0 |

```json
{
  "reference": "PAY-2026-10-03-001",
  "paid_at": "2026-10-03T09:00:00Z",
  "currency": "MXN",
  "sessions": [{ "session_id": "ses_7Hq2Lx", "amount": "372.78" }]
}
```

Devuelve `201` con el pago guardado y `received_at`. Enviar de nuevo la misma `reference` y el mismo cuerpo
devuelve `200` con lo que se guardó.

| Error | HTTP |
| --- | --- |
| `INVALID_PARAMETER` | 422 |
| `INVALID_SESSIONS` (una sesión es desconocida o está en otra moneda; no se guarda nada) | 422 |
| `REFERENCE_REUSED` (misma `reference`, cuerpo distinto) | 409 |

</details>

<details class="section" id="receipts-and-tax-invoices" markdown="1">
<summary>Recibos y facturas fiscales (optional)</summary>

Cada sesión con precio público recibe un recibo automáticamente. Una factura fiscal (CFDI) la emite la
app de facturación del operador una vez que envías los datos de facturación del conductor, al iniciar la sesión o
después, y el precio es definitivo. Para las sesiones mayoristas tú eres el vendedor, así que emites la
tuya. En el sandbox la factura fiscal es de muestra, se emite de inmediato y sin webhooks.

### `GET /sessions/{id}/receipt`

Devuelve el PDF del recibo para el conductor. No es un documento fiscal.

Existe una vez que `total_cost` es `FINAL` en una sesión con precio público. A partir de entonces la sesión tiene su
`receipt_url`, y el webhook de sesión de ese cambio lo incluye. Las sesiones mayoristas no tienen
recibo y `receipt_url` permanece en `null`.

| Error | HTTP |
| --- | --- |
| `RECEIPT_NOT_AVAILABLE` (`receipt_url` sigue en `null`) | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `PUT /sessions/{id}/billing_details`

Envía o corrige los datos fiscales del conductor, hasta que se emita la factura fiscal. Llave de escritura.

| Campo del cuerpo | Significado |
| --- | --- |
| `tax_id` **required** | RFC |
| `legal_name` **required** | Tal como está registrado ante el SAT |
| `postal_code` **required** | Del domicilio fiscal, 5 dígitos |
| `tax_regime` **required** | Régimen fiscal del SAT, p. ej. `612` |
| `invoice_use` **required** | Uso del CFDI del SAT, p. ej. `G03` |
| `email` | |
| `country` | `MX`, el valor predeterminado. Por ahora solo CFDI mexicano |

```json
{
  "data": {
    "session_id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "tax_invoice": { "status": "REQUESTED" }
  }
}
```

| Error | HTTP |
| --- | --- |
| `INVALID_BILLING_DETAILS` | 422 |
| `TAX_INVOICE_NOT_AVAILABLE` (mayorista, fallida, cerrada sin registro de cobro o no en MXN, o el operador no emite ninguna a través de NetworkCore) | 409 |
| `TAX_INVOICE_ALREADY_ISSUED` | 409 |
| `TAX_INVOICE_IN_PROGRESS` (se está emitiendo, reintenta en breve) | 409 |
| `SESSION_NOT_FOUND` | 404 |

`tax_invoice.status` es `REQUESTED`, luego `ISSUED` con su `url`, o `FAILED` con
`error: { code, message }`: corrige los datos y envíalos de nuevo.

| `error.code` | Significado |
| --- | --- |
| El código del operador o del SAT | Se rechazaron los datos fiscales: corrígelos |
| `ALREADY_INVOICED` | El recibo se facturó con otros datos fiscales: el operador debe cancelarlo primero |
| `RECEIPT_CLOSED` | El recibo ya no se puede facturar (venció, se canceló o está en una factura global) |
| `NO_CDR` | La sesión se cerró sin un registro de cobro |
| `NO_RECEIPT`, `APP_DISCONNECTED` | La app de facturación del operador no emitió un recibo, o ya no está conectada |
| `ISSUER_UNAVAILABLE` | La app de facturación del operador no respondió: envía los datos de nuevo más tarde |
| `TAX_INVOICE_PDF_UNAVAILABLE` | Emitida, pero no se pudo obtener su PDF: envía los datos de nuevo para reintentar |

### `GET /sessions/{id}/tax_invoice`

Devuelve el PDF de la factura fiscal una vez que `tax_invoice` tiene su `url`.

| Error | HTTP |
| --- | --- |
| `TAX_INVOICE_NOT_READY` | 409 |
| `SESSION_NOT_FOUND` | 404 |

### Evento `tax_invoice.issued` {#event-taxinvoiceissued}

Se envía una vez, cuando el PDF está listo. Lleva `session_id`, `reference` y la `url` de la factura fiscal.

</details>

<details class="section" id="disputes" markdown="1">
<summary>Disputas (optional)</summary>

### `POST /sessions/{id}/disputes`

Reporta un reembolso, contracargo o cobro incorrecto en una sesión `COMPLETED`, hasta 120 días después de que
terminó. El dinero de la sesión queda retenido hasta que decidamos. Una disputa abierta por sesión.

| Campo del cuerpo | Significado |
| --- | --- |
| `type` **required** | `REFUND`, `CHARGEBACK`, `BILLING_ERROR` |
| `amount` **required** | Una cadena como `"120.00"`, mayor que 0, en la moneda de la sesión. Como máximo el `total_cost` de la sesión menos lo devuelto por disputas aceptadas anteriores |
| `reason` | Hasta 500 caracteres |

```json
{
  "data": {
    "id": "dsp_31Kc",
    "session_id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "type": "CHARGEBACK",
    "amount": "120.00",
    "currency": "MXN",
    "reason": "Card reported stolen",
    "status": "UNDER_REVIEW",
    "created_at": "2026-12-07T15:04:11.000Z"
  }
}
```

| Error | HTTP |
| --- | --- |
| `INVALID_PARAMETER` (también un `amount` mayor que el `total_cost` de la sesión) | 422 |
| `SESSION_NOT_COMPLETED` | 409 |
| `SESSION_NOT_PRICED` (aún no hay precio final) | 409 |
| `DISPUTE_WINDOW_CLOSED` | 409 |
| `DISPUTE_ALREADY_OPEN` | 409 |
| `SESSION_PRICE_CHANGED` (reintenta) | 409 |
| `CURRENCY_NOT_SUPPORTED` (la sesión tiene precio en una moneda que las disputas no soportan) | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `GET /disputes/{id}`

Una disputa, con la misma estructura que arriba. `status` es `UNDER_REVIEW`, luego `ACCEPTED` o `REJECTED`.
`outcome` dice lo que devuelve una disputa `ACCEPTED`; en otro caso es `null`.

```json
"outcome": { "amount": "120.00", "currency": "MXN", "effect": "REDUCE_AMOUNT_DUE" }
```

| `effect` | Significado |
| --- | --- |
| `REDUCE_AMOUNT_DUE` | Aún no habías pagado la sesión: paga `amount` menos |
| `SET_OFF_NEXT_SETTLEMENT` | Ya la habías pagado: `amount` se descuenta de tu próxima liquidación |

| Error | HTTP |
| --- | --- |
| `DISPUTE_NOT_FOUND` | 404 |

### `GET /sessions/{id}/evidence`

Devuelve el PDF de evidencia para un contracargo: línea de tiempo de la sesión, valores del medidor, el registro de cobro del
socio de carga y nuestras verificaciones. Solo para tus propias sesiones `COMPLETED`.

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` (también una sesión que no está `COMPLETED`) | 404 |

### Evento `dispute.updated` {#event-disputeupdated}

Se envía cuando decidimos una disputa. Lleva `id`, `session_id`, `reference`, `status` y `outcome`,
como en `GET /disputes/{id}`.

</details>

<details class="section" id="station-feedback" markdown="1">
<summary>Comentarios sobre la estación (optional)</summary>

Permite que los conductores califiquen una estación y reporten un problema.

### `GET /feedback/form`

El formulario que se muestra al conductor: una calificación, los posibles problemas y los mensajes. Muéstralo tal como se entrega.

| Query | Significado |
| --- | --- |
| `language` | `en` o `es`. Predeterminado `en`. |

```json
{
  "data": {
    "title": "How was this station?",
    "rating": { "min": 1, "max": 5 },
    "problems_prompt": "Any problem with this station?",
    "problems": [
      { "code": "SECURITY", "label": "Security" },
      { "code": "SPEED", "label": "Charging speed" },
      { "code": "LIGHTING", "label": "Lighting" },
      { "code": "CLEANLINESS", "label": "Cleanliness" },
      { "code": "CONNECTOR", "label": "Damaged cable or connector" },
      { "code": "NOT_WORKING", "label": "Charger not working" },
      { "code": "ACCESS", "label": "Hard to reach or blocked" },
      { "code": "OTHER", "label": "Something else" }
    ],
    "comment_prompt": "Tell us more (optional)",
    "thank_you": "Thanks, your feedback helps drivers and station owners."
  }
}
```

### `POST /feedback`

Envía la calificación de un conductor sobre un punto de carga, después de una sesión o en cualquier momento. Requiere una llave de escritura.

| Campo del cuerpo | Significado |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | El `id` del punto de carga tal como lo devuelve `GET /locations` |
| `driver_ref` **required** | Tu ID estable para el conductor |
| `rating` **required** | Un número entero de 1 a 5 |
| `problems` | Códigos del formulario, por ejemplo `["LIGHTING"]` |
| `comment` | Texto libre, hasta 500 caracteres |
| `session_id` | La sesión a la que sigue esta calificación, para una calificación después de cargar |

```json
{
  "data": {
    "id": "fbk_9Tm4Qa",
    "location_id": "LOC-CDMX-0142",
    "charge_point_id": "MX*EXA*E0142A",
    "rating": 4,
    "problems": ["LIGHTING"],
    "created_at": "2026-10-01T16:20:05Z"
  }
}
```

Devuelve `201`.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `INVALID_PARAMETER` (calificación fuera de rango, código de problema desconocido o repetido) | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `SESSION_NOT_FOUND` (no es una sesión de este conductor en este punto de carga) | 404 |

</details>
