# NetworkCore Documentation {#networkcore-documentation}

NetworkCore conecta operadores de puntos de carga (CPOs) con socios de distribución (DPs) como
apps de movilidad, flotas y fabricantes de autos. Los CPOs se conectan una sola vez por OCPI 2.2.1. Los socios integran una
API REST para encontrar cargadores, iniciar la carga y seguir cada sesión en vivo.

## Guías {#guides}

| Guía | Para |
| --- | --- |
| [Incorporación de CPOs](cpo/onboarding.md) | Operadores de puntos de carga que conectan su red por OCPI 2.2.1 |
| [Referencia de la DP API](dp-api/reference.md) | Socios de distribución que desarrollan sobre la API de NetworkCore |
| [Sandbox](sandbox.md) | Probar una integración antes de salir a producción, para socios y CPOs |
| [Niveles de servicio](service-levels.md) | Compromisos de disponibilidad, soporte, cambios de API y pagos al operador |

## Endpoints {#endpoints}

| Servicio | URL base |
| --- | --- |
| OCPI (para socios de carga) | `https://ocpi.networkcore.org` |
| DP API (para socios de distribución) | `https://dp.networkcore.org` |

## Contacto {#contact}

Preguntas sobre la incorporación o una integración: contacta a tu representante de NetworkCore o usa el
[formulario de contacto](https://www.networkcore.org/#contact). Al reportar un problema, incluye el
`X-Correlation-ID` de la respuesta.
