# Service levels

NetworkCore's service commitments for the DP API and OCPI interfaces. These terms form part of the Technology Services Agreement between NetworkCore and the Partner. Where this page and your agreement differ, the agreement governs.

Live component status: [status.networkcore.org](https://status.networkcore.org/)

## Availability
NetworkCore's operational target is **99.90% monthly availability** for the Platform's core transactional APIs, measured at the boundary of NetworkCore's systems.

```
availability = (total minutes in month − unavailable minutes) ÷ total minutes in month × 100
```

Unavailability means five or more consecutive minutes during which the core transactional APIs are unavailable or return server-side (5xx) errors.

This is an operational target, not a guarantee of availability or an obligation of result. Service credits, as set out in your agreement, are the sole and exclusive remedy for unavailability.

### Exclusions
Availability targets exclude unavailability attributable in whole or in part to:

- scheduled maintenance notified in advance
- acts or omissions of the partner, a distribution partner, an end user, or their systems, applications, equipment, networks, credentials or integrations
- third-party services, including the BaaS partner, regulated entities, payment service providers, banking institutions, SPEI networks, cloud providers and telecommunications networks
- force majeure
- measures taken under preventive suspension, or under the operational and regulatory precedence of the BaaS partner
- beta, experimental or non-production features

## Performance targets
Operational targets only. They are not guarantees, service levels or obligations of result, and they do not give rise to credits, penalties or damages.

| Metric | Target |
|---|---|
| Authorization decision latency, NetworkCore internal path | p95 ≤ 300 ms, excluding third-party services |
| Webhook first delivery attempt | ≤ 10 seconds from event creation |
| Webhook retry window | up to 24 hours, exponential backoff |
| Reporting and dashboard refresh | ≤ 15 minutes after ledger posting |

Session start depends on the charge point operator's hardware and management system. NetworkCore commits to its own authorization path, not to the behavior of equipment it does not operate.

## Support
Second-line technical support, business days, **09:00–18:00 Mexico City time**. Email and ticket portal for all severity levels. A phone or instant messaging channel may be available for Severity 1 where agreed.

| Severity | Description | Targets |
|---|---|---|
| 1 Critical | Platform-wide interruption; charging sessions cannot start at scale; regulated payment and settlement services suspended | Response ≤ 30 minutes. Updates every 60 minutes. Workaround ≤ 4 hours. Restore ≤ 8 hours |
| 2 Major | Partial interruption; degraded performance; clearing delays | Response ≤ 4 business hours. Updates daily or on material change. Restore ≤ 2 business days |
| 3 Minor | Limited impact or non-critical feature impairment | Response ≤ 1 business day |
| 4 Low | Information requests or configuration assistance | Response ≤ 3 business days |

Response, update, workaround and restoration times are non-binding operational goals, not guarantees of result.

Severity 1 incidents are notified immediately following confirmation; Severity 2 within one business day. A root cause analysis follows within 5 to 10 business days of resolution.

### Who supports the driver
NetworkCore acts solely as a technical intermediary. It is not a payment service provider, custodian, settlement agent, funds transmitter, or the legal provider of the charging service. It never provides first-line support to drivers.

Who faces the driver depends on the tariff mode of the session.

| | Public tariff | Wholesale tariff |
|---|---|---|
| Provider of record to the end user | Charge point operator | Distribution partner |
| Sets the price the driver pays | Charge point operator | Distribution partner, freely, above the wholesale price it acquires at |
| Invoices the end user | Charge point operator | Distribution partner |
| Invoices whom | End user | Charge point operator invoices the distribution partner at the wholesale price |
| Refunds, consumer protection, tax receipts for the charging service | Charge point operator | Distribution partner, for its own sale to the driver |

In both modes the distribution partner operates its own consumer-facing channel and provides first-line support for that channel. The charge point operator remains responsible for matters arising from the charging infrastructure itself: charger availability, energy delivered, and the quality of the charging service.

NetworkCore provides second-line technical support to partners: transaction evidence packs, session logs and the reconciliation data required to handle disputes and queries.

## API change management
| Change | Commitment |
|---|---|
| Incompatible (breaking) API changes | Minimum 90 calendar days' notice |
| Discontinued versions | Supported for 6 months following notice |

## Continuity
Non-binding operational objectives, subject to the nature, scope and cause of the incident and to the availability of third-party services.

| Objective | Target |
|---|---|
| Recovery point objective | ≤ 15 minutes |
| Recovery time objective | ≤ 4 hours |

## Payouts
Payout frequency is **daily, weekly or monthly, at the partner's choice**, subject to the mechanisms enabled by the BaaS partner. Partners can change it at any time from the Platform; the change applies from the following payout period.

Fund availability targets, currency and payout mechanics are set out in your Commercial Terms Annex.

There are no payment gateway processing fees, gateway integration fees, integration fees, or monthly or annual maintenance fees.

An optional service tier is available to partners who want a named team inside NetworkCore for their program. It is scoped and priced separately, and changes none of the above.

## Third-party dependencies
NetworkCore depends on third-party services to provide the Platform, including the BaaS partner, payment service providers, banking institutions, certificate authorities and telecommunications networks. NetworkCore uses commercially reasonable efforts to manage and escalate incidents affecting them, but is not responsible for service level failures caused solely by those services.

The operational terms, eligibility criteria, risk policies, controls and instructions of the BaaS partner or applicable regulated entity prevail over any Platform configuration, technical instruction or service level expectation inconsistent with them.

## Contact
Report an incident or request a service credit through your NetworkCore representative. Include the `X-Correlation-ID` from the affected response.
