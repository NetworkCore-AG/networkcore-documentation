# 沙盒 {#sandbox}

上线前测试集成。模拟充电站，无真实电能，无真实资金。

| | 沙盒 | 生产环境 |
|---|---|---|
| 基础 URL | `https://dp.networkcore.org` | `https://dp.networkcore.org` |
| 密钥 | `nc_test_` 密钥 | `nc_live_` 密钥 |

沙盒密钥与生产密钥相互独立。请向您的 NetworkCore 联系人索取。
沙盒数据可能随时重置。

---

## 分销合作伙伴 {#distribution-partners}

每个测试充电桩都是独立的站点，名称为 `NC-` 加充电桩名称，例如 `NC-SBX-OK`。每个充电桩每次的表现都相同。

| 充电桩 | 发生什么 | 您会得到 |
|---|---|---|
| `SBX-OK` | 正常充电。30 分钟约 40 kWh，调用 stop 后结束。 | `PENDING` → `ACTIVE` → `COMPLETED`，含 `kwh` 和 `total_cost` |
| `SBX-REJECT` | 充电站拒绝启动。 | `201 PENDING`，然后 `FAILED` |
| `SBX-BUSY` | 连接器已被占用。 | `409 CHARGE_POINT_OCCUPIED` |
| `SBX-TOKEN` | 无法在充电合作伙伴处对车主授权。 | `502 TOKEN_ERROR` |
| `SBX-DROP` | 车主在 1 分钟后拔枪。 | `ACTIVE` → `COMPLETED`，无需调用 stop |
| `SBX-LATE` | 最终费用在充电会话结束 10 分钟后到达。 | `COMPLETED`，`total_cost_status: ESTIMATED`，然后 `FINAL` |
| `SBX-HOLD` | 最终费用被扣留待审核。 | `COMPLETED`，`total_cost: null` 且 `total_cost_status: IN_REVIEW` |
| `SBX-NOTARIFF` | 启动时没有可用资费。 | `422 NO_TARIFF` |
| `SBX-MX` | 墨西哥城的正常充电，以 MXN 计价。 | 与 `SBX-OK` 相同 |
| `SBX-PLUG` | 车辆已插枪。使用 `NC-SBX-PLUG` 的坐标调用 `GET /sessions/suggestion`。 | `suggestion` 为 `SBX-PLUG`；启动它与 `SBX-OK` 相同 |
| `SBX-PLUG2` | 两辆车同时插枪。站点 `NC-SBX-PLUG2` 有两个充电桩。 | `suggestion` 为 `null`，并有两个 `candidates`。启动车主选择的那个。 |

**在任意充电桩上也要测试**

- 沙盒充电会话是模拟的：没有 Webhook，请使用 `GET /sessions/{id}` 读取。
- 发送两次相同的启动请求。第二次返回原始响应，并带有 `Idempotent-Replayed: true`。
- 用不同的充电桩重用同一个 reference。您会得到 `422 DUPLICATE_REFERENCE`。

错误始终如下所示：

    { "error": { "code": "CHARGE_POINT_OCCUPIED", "message": "..." } }

**上线前**

1. 运行上述每个测试充电站，并在应用中处理每个结果。
2. 与您的 NetworkCore 联系人分享一次测试运行结果。
3. 切换到生产密钥和基础 URL。

---

## 充电桩运营商 {#charge-point-operators}

将您的 OCPI 2.2.1 测试环境连接到我们的沙盒。我们针对您的 CSMS 运行完整流程。

**我们测试的内容**

1. 凭证交换（`versions` 和 `details`）。
2. 站点和资费同步。
3. 插枪时的状态：我们插上车辆但不启动，充电桩必须在 10 秒内变为 `BLOCKED` 或 `CHARGING`。
4. Token 推送和授权。
5. 在您选定的充电桩上执行 `START_SESSION` 和 `STOP_SESSION`。
6. 充电过程中的充电会话更新。
7. CDR 投递，并与您的资费核对。

**上线前**

1. 七个步骤全部通过。
2. 我们确认 CDR 合计与您的资费一致。
3. 切换到生产凭证。
