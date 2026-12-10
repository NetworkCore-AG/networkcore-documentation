# CPO 接入 {#cpo-onboarding}

充电桩运营商（CPO）如何接入 NetworkCore，以及充电开始后链路上会发生什么。

NetworkCore 以 **eMSP** 身份通过 **OCPI 2.2.1** 连接到您的网络。车主通过 NetworkCore 的分销合作伙伴使用您的充电桩；您照常运营自己的网络。

> 上线前，请运行 [CPO 沙盒清单](/zh/sandbox.html#charge-point-operators)。

## 开始之前 {#before-you-start}

您需要一个可通过 HTTPS 访问的 OCPI 2.2.1 端点，并实现以下模块：

| 模块 | 您的角色 | 用途 |
| --- | --- | --- |
| `credentials` | 接收方 | 注册握手 |
| `locations` | 发送方 | 发布您的站点、EVSE 和连接器 |
| `tariffs` | 发送方 | 发布您的价格 |
| `tokens` | 接收方 | 接收 NetworkCore 车主 token |
| `commands` | 接收方 | 远程 `START_SESSION` 和 `STOP_SESSION` |
| `sessions` | 发送方 | 向 NetworkCore 推送实时充电会话更新 |
| `cdrs` | 发送方 | 向 NetworkCore 推送充电详单 |

## 第 1 步：发送连接信息 {#step-1-send-us-your-connection-details}

请向您的 NetworkCore 联系人提供：

- **企业名称**
- **Versions URL**，例如 `https://ocpi.example.com/versions`。必须为 HTTPS。
- **Token A**，NetworkCore 用于启动握手的一次性凭证。请通过安全渠道分享，不要使用普通电子邮件。

## 第 2 步：凭证握手 {#step-2-credentials-handshake}

NetworkCore 会自动为您注册并运行 OCPI 凭证握手：

```mermaid
sequenceDiagram
    participant NC as NetworkCore
    participant CPO as Your OCPI endpoint
    NC->>CPO: GET versions (Token A)
    CPO-->>NC: Supported versions, incl. 2.2.1
    NC->>CPO: GET 2.2.1 details (Token A)
    CPO-->>NC: Your module endpoints
    NC->>CPO: POST credentials (Token A), with Token B
    CPO-->>NC: Your credentials, with Token C
```

| Token | 签发方 | 使用方 | 用途 |
| --- | --- | --- | --- |
| Token A | 您 | NetworkCore | 仅用于引导，即握手 |
| Token B | NetworkCore | 您 | 您对 NetworkCore 发起的每次调用 |
| Token C | 您 | NetworkCore | NetworkCore 对您发起的每次调用 |

握手进行期间，您的连接为 **Pending**。随后变为 **Registered**，或变为 **Failed**，我们会向您说明原因。握手中的每个响应都必须带有 OCPI `status_code: 1000`，并且您的版本详情必须公布 `credentials` 端点。

收到 Token B 后即可用其调用 NetworkCore，即使您的 credentials 响应尚未返回。

## 第 3 步：认证 {#step-3-authentication}

所有 OCPI 调用都使用标准请求头：

```
Authorization: Token <token>
```

- 您使用 **Token B** 调用 NetworkCore，可原样使用或使用 Base64 编码。
- NetworkCore 使用 Base64 编码的 **Token C** 调用您。握手时，它原样发送 **Token A**。

请求和响应都带有 `X-Request-ID` 和 `X-Correlation-ID`。NetworkCore 会回传您的值；如果您没有发送，则自行生成。

如需更新您的 token、versions URL 或角色，例如添加第二个 party ID，请使用当前的 Token B 发送 `PUT /2.2.1/credentials`。响应会带有新的 Token B：此后请使用它。旧的 Token B 会在几分钟内失效。

## 第 4 步：站点和资费 {#step-4-locations-and-tariffs}

- **站点**从您的 `locations` 端点拉取。为保持状态实时，请对 `/2.2.1/locations/{country_code}/{party_id}/{location_id}` 使用 `PUT` 或 `PATCH` 推送变更；针对单个充电桩或连接器，请追加 `/{evse_uid}` 和 `/{connector_id}`。
- **状态变更，包括插枪。**请在 10 秒内推送每一次充电桩状态变更。在充电会话获得授权之前车辆已插枪时，请报告 `BLOCKED`（或 `CHARGING`），而不是 `AVAILABLE`。NetworkCore 据此为插枪后点击开始的车主启动充电。
- **营业时间 (optional)。**在站点上发送 `opening_times`（OCPI `Hours`）和 `charging_when_closed`。NetworkCore 会在您后台的站点页面显示这些信息，并传递给分销合作伙伴。它们仅供车主参考：充电会话在这些时间之外仍可启动。
- **资费**每小时从您的 `tariffs` 端点拉取。如需更快发布变更，请使用 `PUT /2.2.1/tariffs/{country_code}/{party_id}/{tariff_id}` 推送到 NetworkCore。

列表端点必须支持 OCPI 分页：NetworkCore 会跟随 `Link: <...>; rel="next"` 直到最后一页。请始终设置 `last_updated`；NetworkCore 保留每个资费的最新版本。每个连接器都需要有效的 `REGULAR` 资费，或无类型的资费，才能开始充电。

## 充电流程 {#charging-flow}

```mermaid
sequenceDiagram
    participant NC as NetworkCore
    participant CPO as Your OCPI endpoint
    NC->>CPO: PUT tokens/{country}/{party}/{uid}
    NC->>CPO: POST commands/START_SESSION (response_url, authorization_reference)
    CPO-->>NC: ACCEPTED
    CPO->>NC: POST response_url with command result
    CPO->>NC: POST tokens/{uid}/authorize
    NC-->>CPO: ALLOWED
    CPO->>NC: PUT/PATCH sessions/{country}/{party}/{session_id}
    NC->>CPO: POST commands/STOP_SESSION (session_id)
    CPO-->>NC: ACCEPTED
    CPO->>NC: POST response_url with command result
    CPO->>NC: POST cdrs
```

1. **车主 token。**在车主首次在您的网络充电之前，NetworkCore 会将其 token 推送到您的 `tokens` 端点。Token 类型为 `APP_USER`，`whitelist: NEVER`，因此每次充电都要向 NetworkCore 实时授权。
2. **启动。**NetworkCore 发送带有 `response_url` 和 `authorization_reference` 的 `START_SESSION`。请同步应答 `ACCEPTED`，然后将最终结果发布到 `response_url`。
3. **授权。**调用 `POST /2.2.1/tokens/{uid}/authorize`。NetworkCore 应答 `ALLOWED` 或 `BLOCKED`；token 未知时应答 `2004`。
4. **充电会话更新。**使用 `PUT` 推送充电会话，并用 `PATCH` 保持其最新。
5. **停止。**NetworkCore 发送带有您的充电会话 `id` 的 `STOP_SESSION`。应答并发布结果的方式与启动相同。
6. **CDR。**充电会话结束时，将充电详单发布到 `POST /2.2.1/cdrs`。

### 要求 {#requirements}

- **在 10 秒内推送状态**，包括授权之前的插枪。参见第 4 步。
- **原样返回 `authorization_reference`**，每个充电会话和 CDR 都要带上。NetworkCore 用它将您的记录与已启动的充电匹配。
- **在 10 分钟内发送命令结果。**超时后，该命令视为超时。
- **始终在充电会话上设置 `last_updated`。**早于已存储版本的更新会被忽略。
- **CDR ID 一经确定即为最终。**同一 ID 收到的第一个 CDR 会被保留，使用相同 ID 重发不会替换它。贷记 CDR 会被扣留待人工审核。
- **每个 CDR 都包含合计：**`total_cost.incl_vat`、`total_energy` 和 `total_time`。
- **使用已发布的资费为 CDR 计价。**NetworkCore 会将每个 CDR 与充电会话开始时生效的资费核对，并扣留与之不符的 CDR。

## NetworkCore OCPI 端点 {#networkcore-ocpi-endpoints}

基础 URL：`https://ocpi.networkcore.org`。交互式参考：[ocpi.networkcore.org/docs](https://ocpi.networkcore.org/docs)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET` | `/versions` | 支持的版本 |
| `GET` | `/2.2.1/details` | 模块端点 |
| `GET` `PUT` | `/2.2.1/credentials` | 读取或更新您的凭证 |
| `POST` | `/2.2.1/commands/{uid}` | 命令结果（您的 `response_url`） |
| `POST` | `/2.2.1/tokens/{uid}/authorize` | 实时 token 授权 |
| `PUT` | `/2.2.1/tariffs/{country_code}/{party_id}/{tariff_id}` | 资费推送 |
| `PUT` `PATCH` | `/2.2.1/locations/{country_code}/{party_id}/{location_id}[/{evse_uid}[/{connector_id}]]` | 站点、充电桩和连接器推送 |
| `GET` `PUT` `PATCH` | `/2.2.1/sessions/{country_code}/{party_id}/{session_id}` | 充电会话推送和读取 |
| `POST` | `/2.2.1/cdrs` | CDR 推送 |

每个响应都遵循 OCPI 信封：`status_code`、可选的 `status_message`、`timestamp` 和 `data`。
