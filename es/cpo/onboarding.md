# Incorporación de CPOs {#cpo-onboarding}

Cómo se conecta un operador de puntos de carga (CPO) a NetworkCore, y qué ocurre en la red una vez que
empieza la carga.

NetworkCore se conecta a tu red como **eMSP** sobre **OCPI 2.2.1**. Los conductores llegan a tus
cargadores a través de los socios de distribución de NetworkCore; tú sigues operando tu red como siempre.

> Antes de salir a producción, ejecuta la [lista de verificación del sandbox para CPOs](/es/sandbox.html#charge-point-operators).

## Antes de empezar {#before-you-start}

Necesitas un endpoint OCPI 2.2.1 accesible por HTTPS que implemente estos módulos:

| Módulo | Tu rol | Se usa para |
| --- | --- | --- |
| `credentials` | Receptor | El intercambio de credenciales (handshake) de registro |
| `locations` | Emisor | Publicar tus ubicaciones, EVSEs y conectores |
| `tariffs` | Emisor | Publicar tus precios |
| `tokens` | Receptor | Recibir los tokens de conductores de NetworkCore |
| `commands` | Receptor | `START_SESSION` y `STOP_SESSION` remotos |
| `sessions` | Emisor | Enviar a NetworkCore actualizaciones de sesión en vivo |
| `cdrs` | Emisor | Enviar a NetworkCore los registros de detalle de carga |

## Paso 1. Envíanos tus datos de conexión {#step-1-send-us-your-connection-details}

Entrega a tu contacto de NetworkCore:

- **Nombre comercial**
- **URL de versiones**, por ejemplo `https://ocpi.example.com/versions`. Debe ser HTTPS.
- **Token A**, una credencial de un solo uso que NetworkCore usa para iniciar el handshake. Compártelo por un
  canal seguro, no por correo simple.

## Paso 2. Intercambio de credenciales (handshake) {#step-2-credentials-handshake}

NetworkCore te registra y ejecuta automáticamente el intercambio de credenciales de OCPI:

```mermaid
sequenceDiagram
    participant NC as NetworkCore
    participant CPO as Your OCPI endpoint
    NC->>CPO: GET versions (Token A)
    CPO-->>NC: Versiones compatibles, incl. 2.2.1
    NC->>CPO: GET 2.2.1 details (Token A)
    CPO-->>NC: Los endpoints de tus módulos
    NC->>CPO: POST credentials (Token A), con Token B
    CPO-->>NC: Tus credenciales, con Token C
```

| Token | Lo emite | Lo usa | Propósito |
| --- | --- | --- | --- |
| Token A | Tú | NetworkCore | Solo para arrancar el handshake |
| Token B | NetworkCore | Tú | Cada llamada que haces a NetworkCore |
| Token C | Tú | NetworkCore | Cada llamada que NetworkCore te hace a ti |

Tu conexión está **Pending** mientras corre el handshake. Luego pasa a **Registered**, o a
**Failed** con un motivo que compartimos contigo. Cada respuesta del handshake debe llevar el
`status_code: 1000` de OCPI, y los detalles de tu versión deben anunciar un endpoint `credentials`.

Puedes llamar a NetworkCore con el Token B en cuanto lo recibas, incluso antes de que tu respuesta
de credenciales regrese.

## Paso 3. Autenticación {#step-3-authentication}

Todas las llamadas OCPI usan el encabezado estándar:

```
Authorization: Token <token>
```

- Tú llamas a NetworkCore con el **Token B**, tal cual o codificado en Base64.
- NetworkCore te llama con el **Token C**, codificado en Base64. En el handshake envía el **Token A** tal cual.

Las solicitudes y respuestas llevan `X-Request-ID` y `X-Correlation-ID`. NetworkCore devuelve el tuyo,
o genera uno si no lo enviaste.

Para actualizar tu token, la URL de versiones o tus roles, por ejemplo para agregar un segundo party ID, envía `PUT /2.2.1/credentials` con tu Token B actual. La respuesta trae un nuevo Token B: úsalo a partir de entonces. El anterior deja de funcionar en unos minutos.

## Paso 4. Ubicaciones y tarifas {#step-4-locations-and-tariffs}

- Las **ubicaciones** se obtienen de tu endpoint `locations`. Para mantener el estado en vivo, envía los cambios con
  `PUT` o `PATCH` en `/2.2.1/locations/{country_code}/{party_id}/{location_id}`, agregando
  `/{evse_uid}` y `/{connector_id}` para un solo punto de carga o conector.
- **Cambios de estado, incluida la conexión del vehículo.** Envía cada cambio de estado del punto de carga en menos de 10 segundos. Cuando un vehículo se conecta antes de que se autorice una sesión, reporta `BLOCKED` (o `CHARGING`), no `AVAILABLE`. NetworkCore lo usa para iniciar la carga de los conductores que conectan y tocan Iniciar.
- **Horario de atención (optional).** Envía `opening_times` (`Hours` de OCPI) y `charging_when_closed` en
  la Location. NetworkCore los muestra en la página de la estación en tu back office y los pasa a los
  socios de distribución. Son información para los conductores: una sesión aún puede iniciar fuera de ese horario.
- Las **tarifas** se obtienen de tu endpoint `tariffs` cada hora. Para publicar un cambio antes,
  envíalo a NetworkCore con `PUT /2.2.1/tariffs/{country_code}/{party_id}/{tariff_id}`.

Los endpoints de lista deben admitir la paginación de OCPI: NetworkCore sigue `Link: <...>; rel="next"` hasta
la última página. Define siempre `last_updated`; NetworkCore conserva la versión más reciente de cada tarifa.
Cada conector necesita una tarifa `REGULAR` válida, o una sin tipo, antes de que pueda iniciar la carga.

## Flujo de carga {#charging-flow}

```mermaid
sequenceDiagram
    participant NC as NetworkCore
    participant CPO as Your OCPI endpoint
    NC->>CPO: PUT tokens/{country}/{party}/{uid}
    NC->>CPO: POST commands/START_SESSION (response_url, authorization_reference)
    CPO-->>NC: ACCEPTED
    CPO->>NC: POST response_url con el resultado del comando
    CPO->>NC: POST tokens/{uid}/authorize
    NC-->>CPO: ALLOWED
    CPO->>NC: PUT/PATCH sessions/{country}/{party}/{session_id}
    NC->>CPO: POST commands/STOP_SESSION (session_id)
    CPO-->>NC: ACCEPTED
    CPO->>NC: POST response_url con el resultado del comando
    CPO->>NC: POST cdrs
```

1. **Token del conductor.** Antes de la primera carga de un conductor en tu red, NetworkCore envía su token
   a tu endpoint `tokens`. Los tokens son de tipo `APP_USER` con `whitelist: NEVER`, así que autoriza cada
   carga en tiempo real contra NetworkCore.
2. **Inicio.** NetworkCore envía `START_SESSION` con un `response_url` y una
   `authorization_reference`. Responde `ACCEPTED` de forma síncrona y luego envía el resultado final al
   `response_url`.
3. **Autorización.** Llama a `POST /2.2.1/tokens/{uid}/authorize`. NetworkCore responde `ALLOWED` o
   `BLOCKED`, o `2004` si el token es desconocido.
4. **Actualizaciones de sesión.** Envía la sesión con `PUT` y mantenla al día con `PATCH`.
5. **Fin.** NetworkCore envía `STOP_SESSION` con el `id` de tu sesión. Responde y envía el resultado
   igual que en el inicio.
6. **CDR.** Envía el registro de detalle de carga a `POST /2.2.1/cdrs` cuando termine la sesión.

### Requisitos {#requirements}

- **Envía el estado en menos de 10 segundos**, incluida la conexión del vehículo antes de la autorización. Consulta el Paso 4.
- **Devuelve `authorization_reference`** sin cambios en cada sesión y CDR. NetworkCore lo usa para
  relacionar tus registros con la carga que se inició.
- **Envía los resultados de comandos en menos de 10 minutos.** Después, el comando cuenta como vencido.
- **Define siempre `last_updated`** en las sesiones. Las actualizaciones más antiguas que la versión guardada se ignoran.
- **Los IDs de CDR son definitivos.** Se conserva el primer CDR recibido para un ID, y un reenvío con el mismo ID
  no lo reemplaza. Los CDRs de crédito quedan retenidos para revisión manual.
- **Incluye los totales en cada CDR:** `total_cost.incl_vat`, `total_energy` y `total_time`.
- **Calcula el precio de los CDRs con la tarifa publicada.** NetworkCore verifica cada CDR contra la tarifa
  vigente cuando inició la sesión y retiene los CDRs que se desvíen de ella.

## Endpoints OCPI de NetworkCore {#networkcore-ocpi-endpoints}

URL base: `https://ocpi.networkcore.org`. Referencia interactiva: [ocpi.networkcore.org/docs](https://ocpi.networkcore.org/docs).

| Método | Ruta | Propósito |
| --- | --- | --- |
| `GET` | `/versions` | Versiones compatibles |
| `GET` | `/2.2.1/details` | Endpoints de los módulos |
| `GET` `PUT` | `/2.2.1/credentials` | Leer o actualizar tus credenciales |
| `POST` | `/2.2.1/commands/{uid}` | Resultados de comandos (tu `response_url`) |
| `POST` | `/2.2.1/tokens/{uid}/authorize` | Autorización de tokens en tiempo real |
| `PUT` | `/2.2.1/tariffs/{country_code}/{party_id}/{tariff_id}` | Envío de tarifas |
| `PUT` `PATCH` | `/2.2.1/locations/{country_code}/{party_id}/{location_id}[/{evse_uid}[/{connector_id}]]` | Envío de ubicaciones, puntos de carga y conectores |
| `GET` `PUT` `PATCH` | `/2.2.1/sessions/{country_code}/{party_id}/{session_id}` | Envío y lectura de sesiones |
| `POST` | `/2.2.1/cdrs` | Envío de CDRs |

Cada respuesta sigue el sobre de OCPI: `status_code`, `status_message` opcional, `timestamp`
y `data`.
