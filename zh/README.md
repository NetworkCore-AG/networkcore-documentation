# NetworkCore 文档 {#networkcore-documentation}

NetworkCore 将充电桩运营商（CPO）与分销合作伙伴（DP）连接起来，分销合作伙伴包括出行应用、车队和汽车制造商。CPO 通过 OCPI 2.2.1 一次接入。合作伙伴只需集成一套 REST API，即可查找充电桩、启动充电并实时跟踪每一次充电会话。

## 指南 {#guides}

| 指南 | 适用对象 |
| --- | --- |
| [CPO 接入](cpo/onboarding.md) | 通过 OCPI 2.2.1 接入网络的充电桩运营商 |
| [DP API 参考](dp-api/reference.md) | 基于 NetworkCore API 开发的分销合作伙伴 |
| [沙盒](sandbox.md) | 上线前测试集成，适用于合作伙伴和 CPO |
| [服务级别](service-levels.md) | 可用性、支持、API 变更和付款承诺 |

## 端点 {#endpoints}

| 服务 | 基础 URL |
| --- | --- |
| OCPI（面向充电合作伙伴） | `https://ocpi.networkcore.org` |
| DP API（面向分销合作伙伴） | `https://dp.networkcore.org` |

## 联系我们 {#contact}

有关接入或集成的问题，请联系您的 NetworkCore 代表，或使用[联系表单](https://www.networkcore.org/#contact)。报告问题时，请附上响应中的 `X-Correlation-ID`。
