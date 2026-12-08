# NetworkCore Documentation

NetworkCore connects charge point operators (CPOs) with distribution partners (DPs) such as
mobility apps, fleets and car makers. CPOs connect once over OCPI 2.2.1. Partners integrate one
REST API to find chargers, start charging and follow every session live.

## Guides

| Guide | For |
| --- | --- |
| [CPO onboarding](cpo/onboarding.md) | Charge point operators connecting their network over OCPI 2.2.1 |
| [DP API reference](dp-api/reference.md) | Distribution partners building on the NetworkCore API |
| [Sandbox](sandbox.md) | Testing an integration before going live, for both partners and CPOs |
| [Service levels](service-levels.md) | Availability, support, API change and payout commitments |

## Endpoints

| Service | Base URL |
| --- | --- |
| OCPI (for Charging Partners) | `https://ocpi.networkcore.org` |
| DP API (for Distribution Partners) | `https://dp.networkcore.org` |

## Contact

Questions about onboarding or an integration: contact your NetworkCore representative or use the
[contact form](https://www.networkcore.org/#contact). When you report a problem, include the
`X-Correlation-ID` from the response.
