# DP API 参考 {#dp-api-reference}

为出行应用、车队和汽车制造商等分销合作伙伴提供的一套 API：查找充电桩，显示当前可用性和价格，启动和停止充电，实时跟踪每一次充电会话。

> 请先在[沙盒](/zh/sandbox.html)中测试。模拟充电站，无真实资金。

| | |
| --- | --- |
| 基础 URL | `https://dp.networkcore.org` |
| 认证 | `Authorization: Bearer <api_key>` |
| 格式 | JSON，金额含增值税，为十进制字符串（[金额](#amounts)），ISO 8601 UTC |

## 集成级别 {#integration-levels}

- **Data**：站点、当前可用性和价格。不涉及资金流动，也不启动充电会话。适用于地图、POI 显示和路线规划器。
- **Full charging**：包含 Data 的全部内容，另加启动和停止充电会话以及实时充电会话事件。

只读 API 密钥对应 Data，写入密钥对应 Full charging。密钥以 `nc_live_` 开头；[沙盒](/zh/sandbox.html)密钥以 `nc_test_` 开头。

| 分组 | Data | Full charging |
| --- | --- | --- |
| [站点和可用性](#locations-and-availability) | ✓ | ✓ |
| [价格](#prices) | ✓ | ✓ |
| [Data Webhook](#data-webhooks) | ✓ | ✓ |
| [充电会话](#sessions) | | ✓ |
| ↳ [一键充电](#one-tap-charge) | | ✓ |
| ↳ [充电后支付](#pay-after-charging-optional) (optional) | | ✓ |
| [实时充电会话更新](#live-session-updates) | | ✓ |
| [支付](#payments) (optional) | | ✓ |
| [收据和税务发票](#receipts-and-tax-invoices) (optional) | | ✓ |
| [争议](#disputes) (optional) | | ✓ |
| [充电站反馈](#station-feedback) (optional) | | ✓ |

## 约定 {#conventions}

### 您的 reference {#your-reference}

每个充电会话都带有 `reference`：您自己的订单或交易 ID。它是必填项，在每个合作伙伴内唯一，并会出现在每个充电会话、Webhook、税务发票和争议中。两次发送相同的 `reference` 会重放第一次的应答，而不会启动第二次充电。

### 充电合作伙伴 {#charging-partner}

运营充电桩的公司。站点中显示为 `charging_partner`。

### 充电桩状态 {#charge-point-status}

每个充电桩都处于以下状态之一，按充电合作伙伴上报的状态原样传递。可能滞后约 30 秒。

| 状态 | 含义 |
| --- | --- |
| `AVAILABLE` | 可启动充电 |
| `CHARGING` | 正在充电，或车辆刚刚插枪（取决于充电合作伙伴） |
| `BLOCKED` | 被占用但未充电，例如已停放或刚插枪的车辆 |
| `RESERVED` | 已为车主预留 |
| `INOPERATIVE` | 当前无法工作 |
| `OUTOFORDER` | 故障停用 |
| `PLANNED` | 计划在未来建设 |
| `UNKNOWN` | 状态未知 |
| `REMOVED` | 已被充电合作伙伴移除。不会返回：该充电桩不再出现。 |

刚插枪的车辆在其充电会话开始之前显示为 `BLOCKED` 或 `CHARGING`，取决于充电合作伙伴。

### 错误 {#errors}

所有地方格式一致：

```json
{ "error": { "code": "CHARGE_POINT_OCCUPIED",
             "message": "Charge point EVSE-01 already has an active session." } }
```

缺少密钥或密钥无效返回 `401 UNAUTHORIZED`。在写入端点使用只读密钥返回 `403 FORBIDDEN`。被封禁的合作伙伴在所有地方都会收到 `403 DP_BLOCKED`，但读取和停止其充电会话、`POST /payments` 以及 `POST /sessions/{id}/payment-failed` 除外。请求过多返回 `429`。

### 请求头 {#headers}

- 每个响应都带有 `X-Correlation-ID`。报告问题时请提供它。
- 当应答是对先前请求的重放时，带有 `Idempotent-Replayed: true`。

### 金额 {#amounts}

金额是以主单位表示的 JSON 字符串，例如 `"372.78"`。绝不是 JSON 数字。含增值税。

| | |
| --- | --- |
| 请求 | 必须为正数，最多 2 位小数，小数点前最多 13 位。`"152.3"` 可接受。`"152.305"` 会被拒绝，绝不四舍五入。只有 `retail_total` 可以为 `"0"`。 |
| 响应 | 补足 2 位小数：`"3.20"`、`"15.00"`。资费中的单价最多 4 位小数，不补零：`"8.9"`、`"15"`。 |
| 币种 | `MXN`、`USD`、`EUR`、`CHF`、`CAD`、`GBP` |
| 非金额 | `kwh`、`quantity`、`estimate` 和计数仍为 JSON 数字。 |

JSON 数字、小数位过多、负数、应为正数却为零，或不支持的币种，都会返回 `422 INVALID_PARAMETER`。

### 列表和同步 {#lists-and-syncing}

- `limit` 和 `offset`，响应中带有 `total_count`。
- `updated_since` 只返回有变化的内容，便于低成本的增量同步。

### Webhook {#webhooks}

**设置。**请 NetworkCore 为您注册一个 HTTPS 端点。您会获得一个签名密钥（以 `whsec_` 开头），仅显示一次。所有事件都发送到该端点。

**载荷。**每个事件都有 `id`、`type`、`created_at` 和 `data`。充电会话事件的主体与 `GET /sessions/{id}` 相同：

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

`receipt_url`：车主的收据，参见[收据](#receipts-and-tax-invoices)。`tax_invoice`：在您发送账单详情之前为 `null`，参见[税务发票](#receipts-and-tax-invoices)。

**验证签名。**我们遵循 Standard Webhooks 规范。每个请求带有三个请求头：`webhook-id`、`webhook-timestamp` 和 `webhook-signature`。签名是使用您的密钥对 `{webhook-id}.{webhook-timestamp}.{raw body}` 计算的 HMAC-SHA256，经 base64 编码，并以 `v1,` 为前缀。请使用适用于您所用语言的官方 Standard Webhooks 库，或自行计算。拒绝时间戳早于 5 分钟的请求。

```js
import { Webhook } from "standardwebhooks";
const wh = new Webhook(process.env.NETWORKCORE_WEBHOOK_SECRET);
const event = wh.verify(rawBody, headers); // throws if the signature is invalid
```

**投递规则。**

- 在 10 秒内以任意 `2xx` 响应。耗时的工作请在响应之后进行。
- 投递失败时，我们以递增的延迟重试，最长 24 小时。
- 投递至少一次：请使用 `webhook-id` 忽略重复项。
- 不保证顺序：请比较 `updated_at`，或使用 `GET /sessions/{id}` 读取充电会话。
- 密钥轮换：轮换密钥时，新旧密钥在 24 小时内均有效。

### 结算和对账 {#settlement-and-reconciliation}

每个充电会话都带有您的 `reference` 及其最终金额，便于在您自己的系统中匹配。结算和充电会话详情位于 NetworkCore 门户，可导出 CSV。可按需提供结算 API。

### 示例 {#examples}

示例中的 ID、税号和金额仅为示意。

### 充电会话生命周期 {#session-lifecycle}

```
PENDING → ACTIVE → COMPLETED
        ↘ FAILED
```

| 状态 | 含义 |
| --- | --- |
| `PENDING` | 我们已向充电桩发送启动指令，正在等待其确认 |
| `ACTIVE` | 正在输送电能 |
| `COMPLETED` | 充电已结束。最终费用可能稍后才到：参见 `total_cost_status`。 |
| `FAILED` | 充电桩拒绝或始终未确认 |

---

## 站点和可用性 {#locations-and-availability}

### `GET /locations`

某个点附近或地图区域内的充电桩，含当前状态。

<details markdown="1">
<summary>可选参数</summary>

| 查询参数 | 含义 |
| --- | --- |
| `lat`, `lng`, `radius_km` | 围绕某个点搜索 |
| `bbox` | 或指定地图区域：`min_lng,min_lat,max_lng,max_lat` |
| `country` | ISO 代码，例如 `MX` |
| `min_power_kw` | 例如 `50` 表示快充 |
| `connector` | `CCS2`, `TYPE2`, `CHADEMO`, `GBT`… |
| `available_only` | `true` 表示仅匹配 `AVAILABLE` 充电桩 |
| `updated_since` | 仅返回自此时间以来有变化的站点 |
| `limit`, `offset` | 分页 |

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

`payment_url` 位于站点和每个充电桩上。它是车主可在该处支付并启动充电会话的链接；如果无法支付，则为 `null`。请按发布的原样使用该 URL，不要自行构造或改写。

`evse_id` 是充电合作伙伴自己给充电桩的 ID，用于显示。`physical_reference` 是印在充电桩上的编号或标签。如果充电合作伙伴不发送，两者均为 `null`。引用充电桩时请使用 `id`。

`opening_times` 是充电桩可供充电的时间，采用 OCPI `Hours` 格式；如果充电合作伙伴不发送，则为 `null`。`regular_hours` 使用 `weekday` 1（周一）到 7（周日），以及站点 `time_zone` 下的 `HH:MM`；没有条目的那一天为休息。例外开放和例外关闭使用 UTC，`period_end` 为开区间。`charging_when_closed` 说明车辆在关闭时间之后是否继续充电，未发送时为 `true`。这些时间仅供车主参考：充电会话在这些时间之外仍可启动。变更会发送 `location.updated`。

### `GET /locations/{id}`

一个站点，含其所有充电桩、连接器、状态和资费。结构与 `GET /locations` 中的一项相同。

错误：`LOCATION_NOT_FOUND`

### `GET /availability`

轻量的状态推送，用于保持地图最新，而无需重新下载站点。`status` 使用与[充电桩状态](#charge-point-status)相同的值。

| 查询参数 | 含义 |
| --- | --- |
| `updated_since` **required** | 自此时间以来的状态变更 |

<details markdown="1">
<summary>可选参数</summary>

| 查询参数 | 含义 |
| --- | --- |
| `limit`, `offset` | 分页 |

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

## 价格 {#prices}

### `GET /tariffs`

网络上的每个 CPO 资费，以结构化价格组成部分表示。价格是您依协议应支付的价格，含增值税。

<details markdown="1">
<summary>可选参数</summary>

| 查询参数 | 含义 |
| --- | --- |
| `updated_since` | 仅返回自此时间以来有变化的资费 |
| `limit`, `offset` | 分页 |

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

一个资费。结构与 `GET /tariffs` 中的一项相同。

错误：`TARIFF_NOT_FOUND`

### `POST /quotes`

在此连接器充电将花费车主多少，已应用您的协议。

| 请求体字段 | 含义 |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | `GET /locations` 返回的充电桩 `id` |
| `connector_id` **required** | |
| `estimate.kwh` | 预计电量，例如 `40`。按 kWh 计价时需要。 |
| `estimate.minutes` | 预计时长。按时间计价时需要。 |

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

`pricing_mode` 为 `PUBLIC`、`PUBLIC_DISCOUNT`、`PUBLIC_FIX` 或 `WHOLESALE`。

| 错误 | HTTP |
| --- | --- |
| `MISSING_FIELD`（某个请求体字段，或价格所需的 `estimate`） | 422 |
| `INVALID_PARAMETER` | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `AMBIGUOUS_LOCATION`（`location_id` 属于多个充电合作伙伴） | 409 |
| `LOCATION_BLOCKED` | 409 |

## Data Webhook {#data-webhooks}

| 事件 | 何时触发 |
| --- | --- |
| `evse.status_changed` | 充电桩状态已变化。与 `GET /availability` 中的一项相同。 |
| `location.updated` | 站点被添加、变更或移除。带有 `location_id`；请读取 `GET /locations/{id}`。 |
| `tariff.updated` | CPO 变更了价格。带有 `tariff_id`；请读取 `GET /tariffs/{id}`。 |

---

## 充电会话 {#sessions}

### `POST /sessions`

启动充电。我们向充电桩发送启动指令。请发送车主选择或确认的充电桩：参见[一键充电](#one-tap-charge)。

| 请求体字段 | 含义 |
| --- | --- |
| `reference` **required** | 您的订单 ID。在每个合作伙伴内唯一。相同 reference 即相同应答。 |
| `location_id` **required** | |
| `charge_point_id` **required** | `GET /locations` 或 `GET /sessions/suggestion` 返回的充电桩 `id`。 |
| `connector_id` **required** | |
| `driver_ref` **required** | 付款的人或账户。在多次充电会话和多辆车之间请保持不变。 |

<details markdown="1">
<summary>可选字段</summary>

| 请求体字段 | 含义 |
| --- | --- |
| `billing_details` | 车主的税务数据：充电会话价格最终确定后开具税务发票。字段与 [`PUT /sessions/{id}/billing_details`](#put-sessionsidbillingdetails) 相同。如果无法开具税务发票，充电会话仍会启动，`tax_invoice` 保持为 `null`。 |
| `position` | 启动时车主所在的位置：`latitude`、`longitude`、`accuracy_m`、`captured_at`（ISO 8601）和 `source`（`VEHICLE` 或 `PHONE`）。我们在启动前核实车主在该站点，并只保留结果，从不保留坐标。 |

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

| 错误 | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `DUPLICATE_REFERENCE`（相同 `reference`，不同请求） | 422 |
| `NO_AGREEMENT` | 422 |
| `NO_TARIFF` | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `PAYMENT_REQUIRED`（车主因支付失败被封禁；列出 `unpaid_session_ids`） | 402 |
| `DRIVER_BLOCKED`（您在合作伙伴门户中封禁了该车主） | 403 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `CONNECTOR_NOT_FOUND` | 404 |
| `CHARGE_POINT_OCCUPIED` | 409 |
| `CHARGE_POINT_UNAVAILABLE`（充电桩报告为故障、无法运行或规划中） | 409 |
| `DRIVER_NOT_AT_LOCATION`（`position` 距站点太远） | 409 |
| `AMBIGUOUS_LOCATION`（`location_id` 属于多个充电合作伙伴） | 409 |
| `LOCATION_BLOCKED` | 409 |
| `REQUEST_IN_PROGRESS` | 409 |
| `TOKEN_ERROR`（无法在充电合作伙伴处对车主授权） | 502 |
| `SESSION_START_FAILED` | 502 |
| `LOCATION_UNAVAILABLE`（无法读取站点，请稍后重试） | 503 |
| `PRICING_UNAVAILABLE`（无法为充电会话计价，请稍后重试） | 503 |
| `BLOCKS_UNAVAILABLE`（无法检查充电桩是否被封锁，请稍后重试） | 503 |
| `DRIVER_STATUS_UNAVAILABLE`（无法检查车主是否被封禁，请稍后重试） | 503 |

### `GET /sessions/{id}`

一个实时充电会话：目前的电量、目前的费用、状态。`total_cost_status` 在充电期间以及充电桩的最终记录到达之前为 `ESTIMATED`，确认后为 `FINAL`，在我们核查期间为 `IN_REVIEW`（`total_cost` 为 `null`），如果记录始终未到则为 `NO_CDR`（`total_cost` 为最后一次估算值）。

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

`cost_breakdown`：`total_cost` 的构成，在 `FINAL` 之后提供。在此之前为 `null`。

`receipt_url`：车主的收据，参见[收据](#receipts-and-tax-invoices)。`tax_invoice`：在您发送账单详情之前为 `null`，参见[税务发票](#receipts-and-tax-invoices)。

`retail_total`：仅限批发，即您在 [`PUT /sessions/{id}/retail_total`](#put-sessionsidretail_total) 中发送的值。在此之前为 `null`。

`failure_reason`：`FAILED` 充电会话未能启动的原因，`session.failed` 中也包含此字段。其他状态下为 `null`。

| `failure_reason` | 含义 |
| --- | --- |
| `CHARGE_POINT_OCCUPIED` | 充电桩正在使用中 |
| `CHARGE_POINT_UNAVAILABLE` | 充电桩故障 |
| `CHARGE_POINT_NO_RESPONSE` | 充电桩没有响应 |
| `START_REJECTED` | 充电合作伙伴拒绝了启动 |
| `START_FAILED` | 发送到充电桩的过程中出错 |
| `START_NOT_CONFIRMED` | 启动从未得到确认 |

错误：`SESSION_NOT_FOUND` 404

### `GET /sessions`

您的充电会话。

<details markdown="1">
<summary>可选参数</summary>

| 查询参数 | 含义 |
| --- | --- |
| `status` | `PENDING`, `ACTIVE`, `COMPLETED`, `FAILED` |
| `updated_since` | 仅返回自此时间以来有变化的充电会话 |
| `limit`, `offset` | 分页 |

</details>

### `POST /sessions/{id}/stop`

停止充电。在充电桩确认期间返回 `202`。

| 错误 | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_ACTIVE` | 409 |
| `SESSION_NOT_LINKED`（充电桩尚未上报该充电会话，请稍后重试） | 409 |
| `SESSION_STOP_FAILED` | 502 |

### `PUT /sessions/{id}/retail_total`

仅限批发合作伙伴：充电会话 `COMPLETED` 后，您向车主收取的价格。再次发送即可更正。

| 请求体字段 | 含义 |
| --- | --- |
| `amount` **required** | 字符串，例如 `"152.30"`，0 或更大。含增值税 |
| `currency` **required** | 充电会话的 `currency`，须为支持的币种之一 |

| 错误 | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_NOT_WHOLESALE` | 409 |
| `SESSION_NOT_COMPLETED` | 409 |
| `INVALID_PARAMETER` | 422 |

### 一键充电 {#one-tap-charge}

车主在充电桩旁打开您的应用或车内充电屏幕。您显示我们判断属于他们的充电桩，轻点一下即可启动。无需搜索，无需选择。

1. 充电屏幕打开时，使用车主的位置调用 `GET /sessions/suggestion`。
2. 在我们的站点，您会得到该站点以及刚变为被占用的充电桩。显示“在 {physical_reference} 充电？”。
3. 车主轻点后，使用该 `charge_point_id`、`connector_id` 和相同的 `position` 调用 `POST /sessions`。

#### `GET /sessions/suggestion`

不会启动任何内容。屏幕每打开一次就可调用一次。

| 查询参数 | 含义 |
| --- | --- |
| `lat`, `lng` **required** | 车主的位置。 |
| `accuracy_m` | 位置精度，单位为米。 |
| `source` | `VEHICLE`（车辆的 GPS）或 `PHONE`（手机的 GPS，车主允许定位后）。 |
| `connector` | 车辆的连接器（`CCS2`, `TYPE2`, `CHADEMO`, `GBT`…），用于排除其无法使用的充电桩。 |
| `plugged_at` | 车辆插枪的时间，ISO 8601，如果车辆知道的话。 |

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

| 情形 | 处理 |
| --- | --- |
| `suggestion` 为 `null`（车辆尚未插枪，或两辆车同时插枪） | 显示 `candidates`。屏幕重新打开时再次调用。 |
| `location` 为 `null`（远离我们的站点） | 显示 `nearby`。 |
| `409 DRIVER_NOT_AT_LOCATION`（距离超过 150 m 加 `accuracy_m`） | 再次调用 `GET /sessions/suggestion`，并显示其返回内容。 |
| 没有位置（未允许定位，无 GPS） | 省略 `position`。充电会话仍会启动。 |
| 启动后 3 分钟内未收到 `session.started` | 请司机插上充电枪并重新启动。 |
| `session.started` 后 60 秒内无电流 | 调用 `POST /sessions/{id}/stop`。 |
| 一个账户下有多辆车 | 发送相同的 `driver_ref`。 |

### 充电后支付 (optional) {#pay-after-charging-optional}

适用于在充电会话结束后，使用自己的支付服务商向车主收费的合作伙伴。如果支付失败，请告知我们。在付清之前，该车主不能启动新的充电会话。
或使用[我们的支付网关](#our-payment-gateway)。

1. 充电会话为 `COMPLETED`。向车主收费。
2. 如果支付失败，调用 `POST /sessions/{id}/payment-failed`。该车主被封禁。
3. 封禁期间，为该车主调用 `POST /sessions` 会返回 `402 PAYMENT_REQUIRED`。向车主显示未付款项。我们也会向您发送 [`driver.blocked`](#driver-events)。
4. 收到付款后，使用 [`POST /payments`](#payments) 上报，并列出相关充电会话。没有未付充电会话时，该车主即被解封。

在合作伙伴门户中，**Drivers** 列出您的车主及其欠款。您还可以在那里：

- **解封**车主。他们可以再次启动，其未付充电会话会保留，直到 `POST /payments` 列出它们。
- 手动**封禁**车主。在您于该处解封之前，为其调用 `POST /sessions` 会返回 `403 DRIVER_BLOCKED`。

#### `POST /sessions/{id}/payment-failed`

上报您无法从车主处收取某个已完成充电会话的款项。需要写入密钥。无请求体。首次返回 `201`，如果已上报过则返回 `200`，应答相同。重复上报不会再次封禁该车主。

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

| 错误 | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND` | 404 |
| `SESSION_WITHOUT_DRIVER`（该充电会话没有 `driver_ref`） | 409 |
| `SESSION_NOT_COMPLETED`（只有 `COMPLETED` 的充电会话才能标记支付失败） | 409 |

#### `GET /drivers/{driver_ref}`

查看车主：`ACTIVE`，或 `BLOCKED` 并列出仍未付款的充电会话。`ACTIVE` 时 `blocked_at` 为 `null`。在合作伙伴门户中被解封的车主为 `ACTIVE`，并保留其 `unpaid_session_ids`。您在该处封禁的车主为 `BLOCKED`，除非也发生过支付失败，否则没有未付充电会话。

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

错误：`DRIVER_NOT_FOUND` 404（该车主尚未充电，也未被上报）

#### 为被封禁的车主启动充电会话 {#starting-a-session-for-a-blocked-driver}

启动被拒绝，不会启动任何内容。应答列出未付款项：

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

您在合作伙伴门户中封禁的车主会改为收到 `403 DRIVER_BLOCKED`，不含 `unpaid_session_ids`。

如果我们无法检查该车主，您会收到 `503 DRIVER_STATUS_UNAVAILABLE`。请稍后重试。

#### 车主事件 {#driver-events}

每当您的某个车主被封禁或解封时，无论通过 API 还是合作伙伴门户，`driver.blocked` 和 `driver.unblocked` 都会发送到您的 Webhook。`data` 是 `GET /drivers/{driver_ref}` 的主体。事件可能乱序到达：请保留 `created_at` 最新的那个。

## 实时充电会话更新 {#live-session-updates}

正在进行的充电会话的每次变化都会以 Webhook 送达，`GET /sessions/{id}` 始终返回最新状态。

| 事件 | 何时触发 |
| --- | --- |
| `session.started` · `session.updated` · `session.completed` · `session.failed` | 实时充电会话事件。目前电量或费用一有变化就发送 `session.updated`。 |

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

`receipt_url`：车主的收据，参见[收据](#receipts-and-tax-invoices)。`tax_invoice`：在您发送账单详情之前为 `null`，参见[税务发票](#receipts-and-tax-invoices)。

<details class="section" id="payments" markdown="1">
<summary>支付 (optional)</summary>

使用您自己的支付网关向车主收费，并通过 [`POST /payments`](#post-payments) 告知我们，或使用我们的网关。

### 我们的支付网关 {#our-payment-gateway}

请我们为您的账户开通。然后：

1. 调用 [`POST /drivers/{driver_ref}/card_setup`](#post-driversdriver_refcard_setup)。我们返回一个 `url`。
2. 在您的应用中打开它。车主在 Stripe 的页面上保存银行卡，然后返回您的 `success_url`。
3. 当充电会话的 `total_cost_status` 为 `FINAL` 时，我们按 `total_cost` 从该卡扣款。
4. 如果扣款失败，车主会被封禁，与[充电后支付](#pay-after-charging-optional)相同。我们会在 1、3 和 7 天后重试，并在车主保存新卡时立即重试。扣款成功会解封车主。

您无需任何支付集成，只有 Stripe 能看到银行卡。请勿自行向这些车主收费，也不要用 `payment-failed` 上报他们的充电会话。

#### `POST /drivers/{driver_ref}/card_setup`

打开一个页面，车主在其中保存银行卡。需要写入密钥。需要换新卡时可再次调用：以最新的卡为准扣款。

| 请求体字段 | 含义 |
| --- | --- |
| `success_url` **required** | 保存银行卡后车主跳转到的 https URL |
| `cancel_url` **required** | 车主未保存即离开时跳转到的 https URL |

```json
HTTP 201
{
  "data": {
    "url": "https://checkout.stripe.com/c/pay/cs_live_a1B2c3",
    "expires_at": "2026-12-05T10:00:00Z"
  }
}
```

使用测试密钥时，页面处于 Stripe 的测试模式（卡号 `4242 4242 4242 4242`）。沙盒充电会话从不扣款。

| 错误 | HTTP |
| --- | --- |
| `GATEWAY_NOT_ENABLED`（您的车主不通过我们的网关支付） | 409 |
| `INVALID_PARAMETER` | 422 |

### `POST /payments`

告知我们您从车主处收取了哪些充电会话的款项，以便我们将您的付款与它们匹配。需要写入密钥。列出已用 `payment-failed` 上报的充电会话，即视为已付款：没有剩余未付充电会话时，车主即被解封。

| 请求体字段 | 含义 |
| --- | --- |
| `reference` **required** | 您为这笔付款设置的 ID，最多 200 个字符 |
| `paid_at` **required** | 您收款的时间，ISO 8601 |
| `currency` **required** | 支持的币种，例如 `MXN` |
| `sessions` **required** | 1 到 100 项，每项包含 `session_id` 和 `amount`（字符串，例如 `"372.78"`，大于 0） |

```json
{
  "reference": "PAY-2026-10-03-001",
  "paid_at": "2026-10-03T09:00:00Z",
  "currency": "MXN",
  "sessions": [{ "session_id": "ses_7Hq2Lx", "amount": "372.78" }]
}
```

返回 `201`，含已存储的付款和 `received_at`。再次发送相同的 `reference` 和请求体，会返回 `200` 及已存储的内容。

| 错误 | HTTP |
| --- | --- |
| `INVALID_PARAMETER` | 422 |
| `INVALID_SESSIONS`（某个充电会话未知或币种不同；不存储任何内容） | 422 |
| `REFERENCE_REUSED`（相同 `reference`，不同请求体） | 409 |

</details>

<details class="section" id="receipts-and-tax-invoices" markdown="1">
<summary>收据和税务发票 (optional)</summary>

每个公共价格的充电会话都会自动获得收据。在您发送车主的账单详情（可在充电会话启动时或之后发送）且价格已最终确定后，由运营商的开票应用开具税务发票 (CFDI)。对于批发充电会话，您是卖方，因此由您自行开具。在沙盒中，税务发票是示例，立即开具，没有 Webhook。

### `GET /sessions/{id}/receipt`

返回给车主的收据 PDF。它不是税务文件。

在公共价格充电会话的 `total_cost` 为 `FINAL` 后才存在。此后该充电会话有其 `receipt_url`，该变化对应的充电会话 Webhook 会带上它。批发充电会话没有收据，`receipt_url` 保持为 `null`。

| 错误 | HTTP |
| --- | --- |
| `RECEIPT_NOT_AVAILABLE`（`receipt_url` 仍为 `null`） | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `PUT /sessions/{id}/billing_details`

发送或更正车主的税务数据，直到税务发票开具为止。需要写入密钥。

| 请求体字段 | 含义 |
| --- | --- |
| `tax_id` **required** | RFC |
| `legal_name` **required** | 与 SAT 登记的一致 |
| `postal_code` **required** | 税务地址的邮政编码，5 位数字 |
| `tax_regime` **required** | SAT régimen fiscal，例如 `612` |
| `invoice_use` **required** | SAT uso del CFDI，例如 `G03` |
| `email` | |
| `country` | `MX`，默认值。目前仅支持墨西哥 CFDI |

```json
{
  "data": {
    "session_id": "ses_7Hq2Lx",
    "reference": "ORDER-20261001-000231",
    "tax_invoice": { "status": "REQUESTED" }
  }
}
```

| 错误 | HTTP |
| --- | --- |
| `INVALID_BILLING_DETAILS` | 422 |
| `TAX_INVOICE_NOT_AVAILABLE`（批发、失败、无扣款记录即关闭或币种不是 MXN，或运营商不通过 NetworkCore 开具） | 409 |
| `TAX_INVOICE_ALREADY_ISSUED` | 409 |
| `TAX_INVOICE_IN_PROGRESS`（正在开具，请稍后重试） | 409 |
| `SESSION_NOT_FOUND` | 404 |

`tax_invoice.status` 为 `REQUESTED`，然后是带有 `url` 的 `ISSUED`，或带有 `error: { code, message }` 的 `FAILED`：请更正详情后重新发送。

| `error.code` | 含义 |
| --- | --- |
| 运营商或 SAT 的代码 | 税务数据被拒绝：请更正 |
| `ALREADY_INVOICED` | 该收据已用其他税务数据开具发票：运营商必须先将其取消 |
| `RECEIPT_CLOSED` | 该收据已无法再开具发票（已过期、已取消或已在全局发票中） |
| `NO_CDR` | 该充电会话在没有扣款记录的情况下关闭 |
| `NO_RECEIPT`, `APP_DISCONNECTED` | 运营商的开票应用未开具收据，或已断开连接 |
| `ISSUER_UNAVAILABLE` | 运营商的开票应用没有应答：请稍后重新发送详情 |
| `TAX_INVOICE_PDF_UNAVAILABLE` | 已开具，但无法获取其 PDF：请重新发送详情以重试 |

### `GET /sessions/{id}/tax_invoice`

`tax_invoice` 带有 `url` 后，返回税务发票 PDF。

| 错误 | HTTP |
| --- | --- |
| `TAX_INVOICE_NOT_READY` | 409 |
| `SESSION_NOT_FOUND` | 404 |

### 事件 `tax_invoice.issued` {#event-taxinvoiceissued}

PDF 就绪时发送一次。带有 `session_id`、`reference` 和税务发票 `url`。

</details>

<details class="section" id="disputes" markdown="1">
<summary>争议 (optional)</summary>

### `POST /sessions/{id}/disputes`

对 `COMPLETED` 充电会话上报退款、拒付或错误扣费，最长在其结束后 120 天内。在我们作出决定之前，该充电会话的资金保持冻结。每个充电会话只能有一个未结争议。

| 请求体字段 | 含义 |
| --- | --- |
| `type` **required** | `REFUND`, `CHARGEBACK`, `BILLING_ERROR` |
| `amount` **required** | 字符串，例如 `"120.00"`，大于 0，使用该充电会话的币种。不超过该会话的 `total_cost` 减去此前已接受的争议退回的金额 |
| `reason` | 最多 500 个字符 |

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

| 错误 | HTTP |
| --- | --- |
| `INVALID_PARAMETER`（`amount` 超过该充电会话的 `total_cost` 时也是） | 422 |
| `SESSION_NOT_COMPLETED` | 409 |
| `SESSION_NOT_PRICED`（尚无最终价格） | 409 |
| `DISPUTE_WINDOW_CLOSED` | 409 |
| `DISPUTE_ALREADY_OPEN` | 409 |
| `SESSION_PRICE_CHANGED`（请重试） | 409 |
| `CURRENCY_NOT_SUPPORTED`（该会话的计价币种不支持争议） | 409 |
| `SESSION_NOT_FOUND` | 404 |

### `GET /disputes/{id}`

一个争议，结构与上文相同。`status` 为 `UNDER_REVIEW`，然后是 `ACCEPTED` 或 `REJECTED`。
`outcome` 说明 `ACCEPTED` 的争议退还的金额；其他情况下为 `null`。

```json
"outcome": { "amount": "120.00", "currency": "MXN", "effect": "REDUCE_AMOUNT_DUE" }
```

| `effect` | 含义 |
| --- | --- |
| `REDUCE_AMOUNT_DUE` | 您尚未支付该充电会话：少付 `amount` |
| `SET_OFF_NEXT_SETTLEMENT` | 您已支付：`amount` 从您的下一次结算中扣除 |

| 错误 | HTTP |
| --- | --- |
| `DISPUTE_NOT_FOUND` | 404 |

### `GET /sessions/{id}/evidence`

返回拒付的证据 PDF：充电会话时间线、电表读数、充电合作伙伴的充电记录以及我们的核查。仅适用于您自己的 `COMPLETED` 充电会话。

| 错误 | HTTP |
| --- | --- |
| `SESSION_NOT_FOUND`（充电会话不是 `COMPLETED` 时也是） | 404 |

### 事件 `dispute.updated` {#event-disputeupdated}

在我们对争议作出决定时发送。带有 `id`、`session_id`、`reference`、`status` 和 `outcome`，与 `GET /disputes/{id}` 相同。

</details>

<details class="section" id="station-feedback" markdown="1">
<summary>充电站反馈 (optional)</summary>

让车主为充电站评分并报告问题。

### `GET /feedback/form`

向车主显示的表单：评分、可选的问题和提示文案。请按原样显示。

| 查询参数 | 含义 |
| --- | --- |
| `language` | `en` 或 `es`。默认 `en`。 |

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

发送车主对某个充电桩的评分，可在充电会话之后或随时发送。需要写入密钥。

| 请求体字段 | 含义 |
| --- | --- |
| `location_id` **required** | |
| `charge_point_id` **required** | `GET /locations` 返回的充电桩 `id` |
| `driver_ref` **required** | 您为该车主设置的稳定 ID |
| `rating` **required** | 1 到 5 的整数 |
| `problems` | 表单中的代码，例如 `["LIGHTING"]` |
| `comment` | 自由文本，最多 500 个字符 |
| `session_id` | 该评分所对应的充电会话，用于充电后的评分 |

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

返回 `201`。

| 错误 | HTTP |
| --- | --- |
| `MISSING_FIELD` | 422 |
| `INVALID_PARAMETER`（评分超出范围，问题代码未知或重复） | 422 |
| `LOCATION_NOT_FOUND` | 404 |
| `CHARGE_POINT_NOT_FOUND` | 404 |
| `SESSION_NOT_FOUND`（不是该车主在此充电桩的充电会话） | 404 |

</details>
