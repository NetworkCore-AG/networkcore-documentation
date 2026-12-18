# DP API reference

One API for distribution partners such as mobility apps, fleets and car makers: find chargers,
show current availability and prices, start and stop charging, follow every session live.

> Test first in the [Sandbox](/sandbox.html). Simulated stations, no real money.

| | |
| --- | --- |
| Base URL | `https://dp.networkcore.org` |
| Auth | `Authorization: Bearer <api_key>` |
| Format | JSON, amounts incl. VAT as decimal strings ([Amounts](#amounts)), ISO 8601 UTC |

## Integration levels

- **Data**: locations, current availability and prices. No money moves and no sessions start. Fits
  maps, POI display and route planners.
- **Full charging**: everything in Data, plus starting and stopping sessions and live session
  events.

A read API key gives Data, a write key gives Full charging. Keys start with `nc_live_`, or
`nc_test_` for the [Sandbox](/sandbox.html).

| Group | Data | Full charging |
| --- | --- | --- |
| [Locations and availability](#locations-and-availability) | ✓ | ✓ |
| [Prices](#prices) | ✓ | ✓ |
| [Data webhooks](#data-webhooks) | ✓ | ✓ |
| [Sessions](#sessions) | | ✓ |
| ↳ [One tap charge](#one-tap-charge) | | ✓ |
| ↳ [Pay after charging](#pay-after-charging-optional) (optional) | | ✓ |
| [Live session updates](#live-session-updates) | | ✓ |
| [Payments](#payments) (optional) | | ✓ |
| [Receipts and tax invoices](#receipts-and-tax-invoices) (optional) | | ✓ |
| [Disputes](#disputes) (optional) | | ✓ |
| [Station feedback](#station-feedback) (optional) | | ✓ |

## Conventions

### Your reference

Every session carries `reference`: your own order or transaction ID. It is required, unique per
partner, and comes back on every session, webhook, tax invoice and dispute. Sending the same
`reference` twice replays the first answer instead of starting a second charge.

### Charging partner

The company that runs the chargers. Locations show it as `charging_partner`.

### Charge point status

Every charge point has one of these statuses, passed on as the charging partner reports it. It can
lag by up to about 30 seconds.

| Status | Meaning |
| --- | --- |
| `AVAILABLE` | Free to start a charge |
| `CHARGING` | A charge is running, or a vehicle was just plugged in (depends on the charging partner) |
| `BLOCKED` | Occupied without charging, for example a parked or just-plugged vehicle |
| `RESERVED` | Reserved for a driver |
| `INOPERATIVE` | Not working at the moment |
| `OUTOFORDER` | Out of order |
| `PLANNED` | Planned for the future |
| `UNKNOWN` | Status not known |
| `REMOVED` | Removed by the charging partner. Never returned: the charge point no longer appears. |

A vehicle that was just plugged in shows as `BLOCKED` or `CHARGING` before its session starts, depending on the charging partner.

### Errors

One shape everywhere:

```json
{ "error": { "code": "CHARGE_POINT_OCCUPIED",
             "message": "Charge point EVSE-01 already has an active session." } }
```

A missing or invalid key returns `401 UNAUTHORIZED`. A read key on a write endpoint returns
`403 FORBIDDEN`. A blocked partner gets `403 DP_BLOCKED` everywhere except reading and stopping its
sessions, `POST /payments` and `POST /sessions/{id}/payment-failed`. Too many requests returns `429`.

### Headers

- `X-Correlation-ID` on every response. Quote it when you report a problem.
- `Idempotent-Replayed: true` when an answer is a replay of an earlier request.

### Amounts

Money is a JSON string in main units, such as `"372.78"`. Never a JSON number. VAT included.

| | |
| --- | --- |
| Requests | Positive, at most 2 decimals, at most 13 digits before the decimal point. `"152.3"` is accepted. `"152.305"` is refused, never rounded. Only `retail_total` may be `"0"`. |
| Responses | Padded to 2 decimals: `"3.20"`, `"15.00"`. Unit prices in tariffs have up to 4 decimals, not padded: `"8.9"`, `"15"`. |
| Currencies | `MXN`, `USD`, `EUR`, `CHF`, `CAD`, `GBP` |
| Not money | `kwh`, `quantity`, `estimate` and counts stay JSON numbers. |

A JSON number, too many decimals, a negative amount, zero where it must be positive, or an unsupported
currency returns `422 INVALID_PARAMETER`.

### Lists and syncing

- `limit` and `offset`, with `total_count` in the response.
- `updated_since` returns only what changed, for cheap delta syncs.

### Webhooks

**Setup.** Ask NetworkCore to register one HTTPS endpoint for you. You get a signing secret (starts
with `whsec_`), shown once. All events go to that endpoint.

**Payload.** Every event has `id`, `type`, `created_at` and `data`. Session events carry the same
body as `GET /sessions/{id}`:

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

`receipt_url`: the driver's receipt, see [Receipts](#receipts-and-tax-invoices). `tax_invoice`: `null` until you send billing details, see [Tax invoices](#receipts-and-tax-invoices).

**Verifying signatures.** We follow the Standard Webhooks spec.
Each request carries three headers: `webhook-id`, `webhook-timestamp` and `webhook-signature`. The
signature is an HMAC-SHA256 of `{webhook-id}.{webhook-timestamp}.{raw body}` using your secret,
base64-encoded and prefixed with `v1,`. Use the official Standard Webhooks library for your
language, or compute it yourself. Reject requests whose timestamp is more than 5 minutes old.

```js
import { Webhook } from "standardwebhooks";
const wh = new Webhook(process.env.NETWORKCORE_WEBHOOK_SECRET);
const event = wh.verify(rawBody, headers); // throws if the signature is invalid
```

**Delivery rules.**

- Respond with any `2xx` within 10 seconds. Do slow work after responding.
- We retry failed deliveries with increasing delays for up to 24 hours.
- Delivery is at least once: use `webhook-id` to ignore duplicates.
- Order is not guaranteed: compare `updated_at`, or read the session with `GET /sessions/{id}`.
- Secret rotation: when the secret is rotated, old and new secrets both work for 24 hours.

### Settlement and reconciliation

Every session carries your `reference` and its final amounts, so you can match it in your own
system. Settlements and session detail are in the NetworkCore portal, with CSV export. A Settlement
API is available on request.

### Examples

IDs, tax IDs and amounts in examples are illustrative.

### Session lifecycle

```
PENDING → ACTIVE → COMPLETED
        ↘ FAILED
```

| Status | Meaning |
| --- | --- |
| `PENDING` | We sent the start to the charger and are waiting for it to confirm |
| `ACTIVE` | Energy is flowing |
| `COMPLETED` | Charging ended. The final cost may come later: see `total_cost_status`. |
| `FAILED` | The charger refused or never confirmed |

---

## Locations and availability

### `GET /locations`

Chargers near a point or inside a map area, with current status.

<details markdown="1">
<summary>Optional parameters</summary>

| Query | Meaning |
| --- | --- |
| `lat`, `lng`, `radius_km` | Search around a point |
| `bbox` | Or a map area: `min_lng,min_lat,max_lng,max_lat` |
| `country` | ISO code, e.g. `MX` |
| `min_power_kw` | e.g. `50` for fast charging |
| `connector` | `CCS2`, `TYPE2`, `CHADEMO`, `GBT`… |
| `available_only` | `true` to match only `AVAILABLE` charge points |
| `updated_since` | Only locations changed since this time |
| `limit`, `offset` | Paging |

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

`payment_url` is on the location and on each charge point. It is a link where a driver can pay for
and start a charging session there, or `null` when payment is not available for it. Use the URL as
published; do not build or rewrite it.

`evse_id` is the charging partner's own ID for the charge point, for display. `physical_reference`
is the number or label printed on the charge point. Both are `null` when the charging partner does
not send them. Use `id` to refer to a charge point.

`opening_times` is when the charge points can be accessed for charging, in the OCPI `Hours` format,
or `null` when the charging partner does not send them. `regular_hours` use `weekday` 1 (Monday) to
7 (Sunday) and `HH:MM` in the location's `time_zone`; a day without an entry is closed. Exceptional
openings and closings are in UTC, with an exclusive `period_end`. `charging_when_closed` says whether
a car keeps charging after closing time, `true` when not sent. The hours are information for
drivers: a session can still start outside them. A change sends `location.updated`.

### `GET /locations/{id}`

One location with all its charge points, connectors, status and tariffs. Same shape as an item in
`GET /locations`.

Errors: `LOCATION_NOT_FOUND`

### `GET /availability`

Light status feed for keeping a map fresh without re-downloading locations. `status` uses the
same values as [Charge point status](#charge-point-status).

| Query | Meaning |
| --- | --- |
| `updated_since` **required** | Status changes since this time |

<details markdown="1">
<summary>Optional parameters</summary>

| Query | Meaning |
| --- | --- |
| `limit`, `offset` | Paging |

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

## Prices

### `GET /tariffs`

Every CPO tariff on the network, as structured price components. Prices are what you pay under
your agreement, VAT included.

<details markdown="1">
<summary>Optional parameters</summary>

| Query | Meaning |
| --- | --- |
| `updated_since` | Only tariffs changed since this time |
| `limit`, `offset` | Paging |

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

One tariff. Same shape as an item in `GET /tariffs`.

Errors: `TARIFF_NOT_FOUND`

### `POST /quotes`

What a charge will cost your driver at this connector, with your agreement applied.

| Body field | Meaning |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | The charge point's `id` as returned by `GET /locations` |
| `connector_id` **required** | |
| `estimate.kwh` | Expected energy, e.g. `40`. Needed when the price is per kWh. |
| `estimate.minutes` | Expected duration. Needed for time-based prices. |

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

`pricing_mode` is `PUBLIC`, `PUBLIC_DISCOUNT`, `PUBLIC_FIX` or `WHOLESALE`.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` (a body field, or the `estimate` the price needs) | 422 |
| `INVALID_PARAMETER` | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `AMBIGUOUS_LOCATION` (`location_id` belongs to more than one charging partner) | 409 |
| `LOCATION_BLOCKED` | 409 |

## Data webhooks

| Event | When |
| --- | --- |
| `evse.status_changed` | A charge point's status changed. Same item as `GET /availability`. |
| `location.updated` | A location was added, changed or removed. Carries `location_id`; read `GET /locations/{id}`. |
| `tariff.updated` | A CPO changed a price. Carries `tariff_id`; read `GET /tariffs/{id}`. |

---

## Sessions

### `POST /sessions`

Start charging. We send the start command to the charger. Send the charge point the driver chose or confirmed: see [One tap charge](#one-tap-charge).

| Body field | Meaning |
| --- | --- |
| `reference` **required** | Your order ID. Unique per partner. Same reference = same answer. |
| `location_id` **required** | |
| `charge_point_id` **required** | The charge point's `id` as returned by `GET /locations` or `GET /sessions/suggestion`. |
| `connector_id` **required** | |
| `driver_ref` **required** | The person or account paying. Keep it stable across sessions and cars. |

<details markdown="1">
<summary>Optional fields</summary>

| Body field | Meaning |
| --- | --- |
| `billing_details` | The driver's tax data: the tax invoice is issued once the session's price is final. Same fields as [`PUT /sessions/{id}/billing_details`](#put-sessionsidbillingdetails). If no tax invoice is available, the session still starts and `tax_invoice` stays `null`. |
| `position` | Where the driver is when starting: `latitude`, `longitude`, `accuracy_m`, `captured_at` (ISO 8601) and `source` (`VEHICLE` or `PHONE`). We check the driver is at the location before starting and keep only the result, never the coordinates. |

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

If `session.started` does not arrive within 3 minutes of the start, ask the driver to plug in the car and start again.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `DUPLICATE_REFERENCE` (same `reference`, different request) | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `PAYMENT_REQUIRED` (the driver is blocked over a failed payment; lists `unpaid_session_ids`) | 402 |
| `DRIVER_BLOCKED` (you blocked the driver in the Partners portal) | 403 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `CHARGE_POINT_OCCUPIED` | 409 |
| `CHARGE_POINT_UNAVAILABLE` (the charge point is reported out of order, inoperative or planned) | 409 |
| `DRIVER_NOT_AT_LOCATION` (`position` is too far from the location) | 409 |
| `AMBIGUOUS_LOCATION` (`location_id` belongs to more than one charging partner) | 409 |
| `LOCATION_BLOCKED` | 409 |
| `REQUEST_IN_PROGRESS` | 409 |
| `TOKEN_ERROR` (driver could not be authorized at the charging partner) | 502 |
| `SESSION_START_FAILED` | 502 |
| `LOCATION_UNAVAILABLE` (could not read the location, retry shortly) | 503 |
| `PRICING_UNAVAILABLE` (could not price the session, retry shortly) | 503 |
| `BLOCKS_UNAVAILABLE` (could not check whether the charge point is blocked, retry shortly) | 503 |
| `DRIVER_STATUS_UNAVAILABLE` (could not check whether the driver is blocked, retry shortly) | 503 |

### `GET /sessions/{id}`

One session, live: energy so far, cost so far, status. `total_cost_status` is `ESTIMATED` while
charging and until the charger's final record arrives, `FINAL` once it is confirmed, `IN_REVIEW`
while we check it (`total_cost` is `null`), or `NO_CDR` if the record never came (`total_cost` is
the last estimate).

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

`cost_breakdown`: what `total_cost` is made of, once `FINAL`. `null` before that.

`receipt_url`: the driver's receipt, see [Receipts](#receipts-and-tax-invoices). `tax_invoice`: `null` until you send billing details, see [Tax invoices](#receipts-and-tax-invoices).

`retail_total`: wholesale only, what you sent in [`PUT /sessions/{id}/retail_total`](#put-sessionsidretail_total). `null` until then.

`failure_reason`: why a `FAILED` session never started, also in `session.failed`. `null` on other statuses.

| `failure_reason` | Meaning |
| --- | --- |
| `CHARGE_POINT_OCCUPIED` | The charger is in use |
| `CHARGE_POINT_UNAVAILABLE` | The charger is out of order |
| `CHARGE_POINT_NO_RESPONSE` | The charger did not answer |
| `START_REJECTED` | The charging partner refused the start |
| `START_FAILED` | An error on the way to the charger |
| `START_NOT_CONFIRMED` | The start was never confirmed |

Errors: `SESSION_NOT_FOUND` 404

### `GET /sessions`

Your sessions.

<details markdown="1">
<summary>Optional parameters</summary>

| Query | Meaning |
| --- | --- |
| `status` | `PENDING`, `ACTIVE`, `COMPLETED`, `FAILED` |
| `updated_since` | Only sessions changed since this time |
| `limit`, `offset` | Paging |

</details>

### `POST /sessions/{id}/stop`

Stop charging. Returns `202` while the charger confirms.

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_ACTIVE` | 409 |
| `SESSION_NOT_LINKED` (charger has not reported the session yet, retry shortly) | 409 |
| `SESSION_STOP_FAILED` | 502 |

### `PUT /sessions/{id}/retail_total`

Wholesale partners only: the price you charged your driver, once the session is `COMPLETED`. Send it again to correct it.

| Body field | Meaning |
| --- | --- |
| `amount` **required** | A string such as `"152.30"`, 0 or more. Incl. VAT |
| `currency` **required** | The session's `currency`, one of the supported currencies |

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_WHOLESALE` | 409 |
| `SESSION_NOT_COMPLETED` | 409 |
| `INVALID_PARAMETER` | 422 |

### One tap charge

The driver opens your app or the car's charging screen at the charger. You show the charge point we think is theirs, and one tap starts it. No searching, no picking.

1. When the charging screen opens, call `GET /sessions/suggestion` with the driver's position.
2. At one of our locations, you get the location and the charge point that just turned occupied. Show "Charge at {physical_reference}?".
3. On the driver's tap, call `POST /sessions` with that `charge_point_id`, `connector_id` and the same `position`.

#### `GET /sessions/suggestion`

Nothing starts. Call it as often as the screen opens.

| Query | Meaning |
| --- | --- |
| `lat`, `lng` **required** | The driver's position. |
| `accuracy_m` | The position's accuracy, in meters. |
| `source` | `VEHICLE` (the car's GPS) or `PHONE` (the phone's GPS, once the driver allows location). |
| `connector` | The car's connector (`CCS2`, `TYPE2`, `CHADEMO`, `GBT`…), to leave out charge points it can't use. |
| `plugged_at` | When the car was plugged in, ISO 8601, if the car knows it. |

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

| When | Do |
| --- | --- |
| `suggestion` is `null` (car not plugged in yet, or two plugged in at once) | Show `candidates`. Call again when the screen reopens. |
| `location` is `null` (away from our locations) | Show `nearby`. |
| `409 DRIVER_NOT_AT_LOCATION` (more than 150 m plus `accuracy_m` away) | Call `GET /sessions/suggestion` again and show what it returns. |
| No position (location not allowed, no GPS) | Leave out `position`. The session still starts. |
| No current 60 seconds after `session.started` | Call `POST /sessions/{id}/stop`. |
| Several cars on one account | Send the same `driver_ref`. |

### Pay after charging (optional)

For partners that charge the driver after the session, with their own payment provider. If a payment fails, tell us. The driver is blocked from starting new sessions until it is paid.
Or use [our payment gateway](#our-payment-gateway).

1. The session is `COMPLETED`. Charge the driver.
2. If the payment fails, call `POST /sessions/{id}/payment-failed`. The driver is blocked.
3. While blocked, `POST /sessions` for that driver returns `402 PAYMENT_REQUIRED`. Show the driver what is unpaid. We also send you [`driver.blocked`](#driver-events).
4. When you collect the payment, report it with [`POST /payments`](#payments), listing the session. The driver is unblocked when no unpaid session is left.

In the Partners portal, **Drivers** lists your drivers with what they owe. There you can also:

- **Unblock** a driver. They can start again, and their unpaid sessions stay until `POST /payments` lists them.
- **Block** a driver by hand. `POST /sessions` for them returns `403 DRIVER_BLOCKED` until you unblock them there.

#### `POST /sessions/{id}/payment-failed`

Report that you could not collect a completed session from its driver. Needs a write key. No body. Returns `201` the first time and `200` if you already reported it, with the same answer. Reporting again never blocks the driver again.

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
| `SESSION_WITHOUT_DRIVER` (the session has no `driver_ref`) | 409 |
| `SESSION_NOT_COMPLETED` (only a `COMPLETED` session can have a failed payment) | 409 |

#### `GET /drivers/{driver_ref}`

Check a driver: `ACTIVE`, or `BLOCKED` with the sessions still unpaid. `blocked_at` is `null` when `ACTIVE`. A driver unblocked in the Partners portal is `ACTIVE` and keeps its `unpaid_session_ids`. One you blocked there is `BLOCKED`, with no unpaid sessions unless a payment also failed.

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

Errors: `DRIVER_NOT_FOUND` 404 (this driver has not charged or been reported yet)

#### Starting a session for a blocked driver

The start is refused and nothing is started. The answer lists what is unpaid:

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

A driver you blocked in the Partners portal gets `403 DRIVER_BLOCKED` instead, without `unpaid_session_ids`.

If we cannot check the driver, you get `503 DRIVER_STATUS_UNAVAILABLE`. Retry shortly.

#### Driver events

`driver.blocked` and `driver.unblocked` go to your webhook every time one of your drivers is
blocked or unblocked, from the API or the Partners portal. `data` is the `GET /drivers/{driver_ref}`
body. Events can arrive out of order: keep the one with the latest `created_at`.

## Live session updates

Every change to a running session reaches you as a webhook, and `GET /sessions/{id}` always returns the latest state.

| Event | When |
| --- | --- |
| `session.started` · `session.updated` · `session.completed` · `session.failed` | Live session events. `session.updated` whenever kWh or cost so far changes. |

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

`receipt_url`: the driver's receipt, see [Receipts](#receipts-and-tax-invoices). `tax_invoice`: `null` until you send billing details, see [Tax invoices](#receipts-and-tax-invoices).

<details class="section" id="payments" markdown="1">
<summary>Payments (optional)</summary>

Charge your drivers with your own payment gateway and tell us with [`POST /payments`](#post-payments), or use ours.

### Our payment gateway

Ask us to turn it on for your account. Then:

1. Call [`POST /drivers/{driver_ref}/card_setup`](#post-driversdriver_refcard_setup). We return a `url`.
2. Open it in your app. The driver saves the card on Stripe's page and goes back to your `success_url`.
3. When the session's `total_cost_status` is `FINAL`, we charge the card for `total_cost`.
4. If the charge fails, the driver is blocked, as in [Pay after charging](#pay-after-charging-optional). We try again after 1, 3 and 7 days, and at once when the driver saves a new card. A paid charge unblocks the driver.

You need no payment integration, and only Stripe sees the card. Don't charge these drivers yourself or report their sessions with `payment-failed`.

#### `POST /drivers/{driver_ref}/card_setup`

Open a page where the driver saves a card. Needs a write key. Call it again for a new card: the newest card is the one charged.

| Body field | Meaning |
| --- | --- |
| `success_url` **required** | https URL the driver goes to once the card is saved |
| `cancel_url` **required** | https URL the driver goes to when they leave without saving one |

```json
HTTP 201
{
  "data": {
    "url": "https://checkout.stripe.com/c/pay/cs_live_a1B2c3",
    "expires_at": "2026-12-05T10:00:00Z"
  }
}
```

With a test key the page is in Stripe's test mode (card `4242 4242 4242 4242`). Sandbox sessions are never charged.

| Error | HTTP |
| --- | --- |
| `GATEWAY_NOT_ENABLED` (your drivers don't pay through our gateway) | 409 |
| `INVALID_PARAMETER` | 422 |

### `POST /payments`

Tell us which sessions you collected from drivers, so we can match your payment to them. Needs a
write key. Listing a session that was reported with `payment-failed` counts it as paid: the driver
is unblocked when none is left.

| Body field | Meaning |
| --- | --- |
| `reference` **required** | Your own ID for this payment, up to 200 characters |
| `paid_at` **required** | When you collected it, ISO 8601 |
| `currency` **required** | A supported currency, e.g. `MXN` |
| `sessions` **required** | 1 to 100 items, each with `session_id` and `amount`, a string such as `"372.78"` above 0 |

```json
{
  "reference": "PAY-2026-10-03-001",
  "paid_at": "2026-10-03T09:00:00Z",
  "currency": "MXN",
  "sessions": [{ "session_id": "ses_7Hq2Lx", "amount": "372.78" }]
}
```

Returns `201` with the stored payment and `received_at`. Sending the same `reference` and body again
returns `200` with what was stored.

| Error | HTTP |
| --- | --- |
| `INVALID_PARAMETER` | 422 |
| `INVALID_SESSIONS` (a session is unknown or in another currency; nothing is stored) | 422 |
| `REFERENCE_REUSED` (same `reference`, different body) | 409 |

</details>

<details class="section" id="receipts-and-tax-invoices" markdown="1">
<summary>Receipts and tax invoices (optional)</summary>

Every public price session gets a receipt automatically. A tax invoice (CFDI) is issued by the
operator's invoicing app once you send the driver's billing details, at session start or
afterwards, and the price is final. For wholesale sessions you are the seller, so you issue your
own. In sandbox the tax invoice is a sample, issued at once, without webhooks.

### `GET /sessions/{id}/receipt`

Returns the receipt PDF for the driver. It is not a tax document.

It exists once `total_cost` is `FINAL` on a public price session. From then on the session has its
`receipt_url`, and the session webhook for that change carries it. Wholesale sessions have no
receipt and `receipt_url` stays `null`.

| Error | HTTP |
| --- | --- |
| `RECEIPT_NOT_AVAILABLE` (`receipt_url` is still `null`) | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `PUT /sessions/{id}/billing_details`

Send or correct the driver's tax data, until the tax invoice is issued. Write key.

| Body field | Meaning |
| --- | --- |
| `tax_id` **required** | RFC |
| `legal_name` **required** | As registered with the SAT |
| `postal_code` **required** | Of the tax address, 5 digits |
| `tax_regime` **required** | SAT régimen fiscal, e.g. `612` |
| `invoice_use` **required** | SAT uso del CFDI, e.g. `G03` |
| `email` | |
| `country` | `MX`, the default. Only Mexican CFDI for now |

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
| `TAX_INVOICE_NOT_AVAILABLE` (wholesale, failed, closed without a charge record or not in MXN, or the operator issues none through NetworkCore) | 409 |
| `TAX_INVOICE_ALREADY_ISSUED` | 409 |
| `TAX_INVOICE_IN_PROGRESS` (being issued, try again shortly) | 409 |
| `SESSION_NOT_FOUND` | 404 |

`tax_invoice.status` is `REQUESTED`, then `ISSUED` with its `url`, or `FAILED` with
`error: { code, message }`: correct the details and send them again.

| `error.code` | Meaning |
| --- | --- |
| The operator's or the SAT's code | The tax data was refused: correct it |
| `ALREADY_INVOICED` | The receipt was invoiced with other tax data: the operator must cancel it first |
| `RECEIPT_CLOSED` | The receipt can no longer be invoiced (expired, canceled or in a global invoice) |
| `NO_CDR` | The session closed without a charge record |
| `NO_RECEIPT`, `APP_DISCONNECTED` | The operator's invoicing app issued no receipt, or is no longer connected |
| `ISSUER_UNAVAILABLE` | The operator's invoicing app did not answer: send the details again later |
| `TAX_INVOICE_PDF_UNAVAILABLE` | Issued, but its PDF could not be fetched: send the details again to retry |

### `GET /sessions/{id}/tax_invoice`

Returns the tax invoice PDF once `tax_invoice` has its `url`.

| Error | HTTP |
| --- | --- |
| `TAX_INVOICE_NOT_READY` | 409 |
| `SESSION_NOT_FOUND` | 404 |

### Event `tax_invoice.issued`

Sent once, when the PDF is ready. Carries `session_id`, `reference` and the tax invoice `url`.

</details>

<details class="section" id="disputes" markdown="1">
<summary>Disputes (optional)</summary>

### `POST /sessions/{id}/disputes`

Report a refund, chargeback or wrong charge on a `COMPLETED` session, up to 120 days after it
ended. The session's money stays on hold until we decide. One open dispute per session.

| Body field | Meaning |
| --- | --- |
| `type` **required** | `REFUND`, `CHARGEBACK`, `BILLING_ERROR` |
| `amount` **required** | A string such as `"120.00"`, above 0, in the session's currency. At most the session's `total_cost` minus what earlier accepted disputes gave back |
| `reason` | Up to 500 characters |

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
| `INVALID_PARAMETER` (also an `amount` over the session's `total_cost`) | 422 |
| `SESSION_NOT_COMPLETED` | 409 |
| `SESSION_NOT_PRICED` (no final price yet) | 409 |
| `DISPUTE_WINDOW_CLOSED` | 409 |
| `DISPUTE_ALREADY_OPEN` | 409 |
| `SESSION_PRICE_CHANGED` (try again) | 409 |
| `CURRENCY_NOT_SUPPORTED` (the session is priced in a currency disputes don't support) | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `GET /disputes/{id}`

One dispute, same shape as above. `status` is `UNDER_REVIEW`, then `ACCEPTED` or `REJECTED`.
`outcome` says what an `ACCEPTED` dispute gives back; it is `null` otherwise.

```json
"outcome": { "amount": "120.00", "currency": "MXN", "effect": "REDUCE_AMOUNT_DUE" }
```

| `effect` | Meaning |
| --- | --- |
| `REDUCE_AMOUNT_DUE` | You had not paid the session yet: pay `amount` less |
| `SET_OFF_NEXT_SETTLEMENT` | You had paid it: `amount` comes off your next settlement |

| Error | HTTP |
| --- | --- |
| `DISPUTE_NOT_FOUND` | 404 |

### `GET /sessions/{id}/evidence`

Returns the evidence PDF for a chargeback: session timeline, meter values, the charging partner's charge
record and our checks. Only for your own `COMPLETED` sessions.

| Error | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` (also a session not `COMPLETED`) | 404 |

### Event `dispute.updated`

Sent when we decide a dispute. Carries `id`, `session_id`, `reference`, `status` and `outcome`,
as in `GET /disputes/{id}`.

</details>

<details class="section" id="station-feedback" markdown="1">
<summary>Station feedback (optional)</summary>

Let drivers rate a station and report a problem.

### `GET /feedback/form`

The form to show the driver: a rating, the possible problems and the messages. Show it as given.

| Query | Meaning |
| --- | --- |
| `language` | `en` or `es`. Default `en`. |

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

Send a driver's rating of a charge point, after a session or at any time. Needs a write key.

| Body field | Meaning |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | The charge point's `id` as returned by `GET /locations` |
| `driver_ref` **required** | Your stable ID for the driver |
| `rating` **required** | A whole number from 1 to 5 |
| `problems` | Codes from the form, for example `["LIGHTING"]` |
| `comment` | Free text, up to 500 characters |
| `session_id` | The session this rating follows, for a rating after charging |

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

Returns `201`.

| Error | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `INVALID_PARAMETER` (rating out of range, unknown or repeated problem code) | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `SESSION_NOT_FOUND` (not this driver's session at this charge point) | 404 |

</details>
