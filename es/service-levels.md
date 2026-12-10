# Niveles de servicio {#service-levels}

Los compromisos de servicio de NetworkCore para la DP API y las interfaces OCPI. Estos términos forman parte del Contrato de Servicios Tecnológicos entre NetworkCore y el Socio. Si esta página y tu contrato difieren, prevalece el contrato.

Estado en vivo de los componentes: [status.networkcore.org](https://status.networkcore.org/)

## Disponibilidad {#availability}
El objetivo operativo de NetworkCore es una **disponibilidad mensual de 99.90%** para las API transaccionales centrales de la Plataforma, medida en el límite de los sistemas de NetworkCore.

```
availability = (total minutes in month − unavailable minutes) ÷ total minutes in month × 100
```

Indisponibilidad significa cinco o más minutos consecutivos en los que las API transaccionales centrales no están disponibles o devuelven errores del lado del servidor (5xx).

Este es un objetivo operativo, no una garantía de disponibilidad ni una obligación de resultado. Los créditos de servicio, según lo establecido en tu contrato, son el único y exclusivo remedio ante la indisponibilidad.

### Exclusiones {#exclusions}
Los objetivos de disponibilidad excluyen la indisponibilidad atribuible, total o parcialmente, a:

- mantenimiento programado notificado con anticipación
- actos u omisiones del socio, de un socio de distribución, de un usuario final, o de sus sistemas, aplicaciones, equipos, redes, credenciales o integraciones
- servicios de terceros, incluidos el socio BaaS, las entidades reguladas, los proveedores de servicios de pago, las instituciones bancarias, las redes SPEI, los proveedores de nube y las redes de telecomunicaciones
- fuerza mayor
- medidas tomadas bajo suspensión preventiva, o bajo la precedencia operativa y regulatoria del socio BaaS
- funciones beta, experimentales o que no son de producción

## Objetivos de desempeño {#performance-targets}
Solo objetivos operativos. No son garantías, niveles de servicio ni obligaciones de resultado, y no dan lugar a créditos, penalizaciones ni daños.

| Métrica | Objetivo |
|---|---|
| Latencia de la decisión de autorización, ruta interna de NetworkCore | p95 ≤ 300 ms, excluyendo servicios de terceros |
| Primer intento de entrega de webhook | ≤ 10 segundos desde la creación del evento |
| Ventana de reintentos de webhook | hasta 24 horas, con backoff exponencial |
| Actualización de reportes y paneles | ≤ 15 minutos después del registro en el libro contable |

El inicio de una sesión depende del hardware y del sistema de gestión del operador de puntos de carga. NetworkCore se compromete con su propia ruta de autorización, no con el comportamiento de equipos que no opera.

## Soporte {#support}
Soporte técnico de segunda línea, días hábiles, **09:00–18:00 hora de Ciudad de México**. Correo y portal de tickets para todos los niveles de severidad. Puede haber un canal telefónico o de mensajería instantánea para la Severidad 1 cuando se acuerde.

| Severidad | Descripción | Objetivos |
|---|---|---|
| 1 Crítica | Interrupción de toda la Plataforma; las sesiones de carga no pueden iniciar a escala; servicios regulados de pago y liquidación suspendidos | Respuesta ≤ 30 minutos. Actualizaciones cada 60 minutos. Solución alterna ≤ 4 horas. Restablecimiento ≤ 8 horas |
| 2 Mayor | Interrupción parcial; desempeño degradado; retrasos de compensación | Respuesta ≤ 4 horas hábiles. Actualizaciones diarias o ante un cambio relevante. Restablecimiento ≤ 2 días hábiles |
| 3 Menor | Impacto limitado o afectación de una función no crítica | Respuesta ≤ 1 día hábil |
| 4 Baja | Solicitudes de información o ayuda de configuración | Respuesta ≤ 3 días hábiles |

Los tiempos de respuesta, actualización, solución alterna y restablecimiento son metas operativas no vinculantes, no garantías de resultado.

Los incidentes de Severidad 1 se notifican de inmediato tras su confirmación; los de Severidad 2, dentro de un día hábil. Un análisis de causa raíz se entrega de 5 a 10 días hábiles después de la resolución.

### Quién da soporte al conductor {#who-supports-the-driver}
NetworkCore actúa únicamente como intermediario técnico. No es un proveedor de servicios de pago, custodio, agente de liquidación, transmisor de fondos ni el proveedor legal del servicio de carga. Nunca da soporte de primera línea a los conductores.

Quién atiende al conductor depende del modo de tarifa de la sesión.

| | Tarifa pública | Tarifa mayorista |
|---|---|---|
| Proveedor registrado ante el usuario final | Operador de puntos de carga | Socio de distribución |
| Fija el precio que paga el conductor | Operador de puntos de carga | Socio de distribución, libremente, por encima del precio mayorista al que adquiere |
| Factura al usuario final | Operador de puntos de carga | Socio de distribución |
| Factura a quién | Usuario final | El operador de puntos de carga factura al socio de distribución al precio mayorista |
| Reembolsos, protección al consumidor, recibos fiscales del servicio de carga | Operador de puntos de carga | Socio de distribución, por su propia venta al conductor |

En ambos modos el socio de distribución opera su propio canal de atención al consumidor y da el soporte de primera línea de ese canal. El operador de puntos de carga sigue siendo responsable de lo que surja de la propia infraestructura de carga: la disponibilidad del cargador, la energía entregada y la calidad del servicio de carga.

NetworkCore da soporte técnico de segunda línea a los socios: paquetes de evidencia de transacciones, registros de sesión y los datos de conciliación necesarios para atender disputas y consultas.

## Gestión de cambios de la API {#api-change-management}
| Cambio | Compromiso |
|---|---|
| Cambios incompatibles (breaking) de la API | Mínimo 90 días naturales de aviso |
| Versiones descontinuadas | Compatibles durante 6 meses después del aviso |

## Continuidad {#continuity}
Objetivos operativos no vinculantes, sujetos a la naturaleza, el alcance y la causa del incidente y a la disponibilidad de servicios de terceros.

| Objetivo | Meta |
|---|---|
| Objetivo de punto de recuperación | ≤ 15 minutos |
| Objetivo de tiempo de recuperación | ≤ 4 horas |

## Pagos al operador {#payouts}
La frecuencia de los pagos al operador es **diaria, semanal o mensual, a elección del socio**, sujeta a los mecanismos habilitados por el socio BaaS. Los socios pueden cambiarla en cualquier momento desde la Plataforma; el cambio aplica desde el siguiente periodo de pago.

Las metas de disponibilidad de fondos, la moneda y la mecánica de los pagos se establecen en tu Anexo de Términos Comerciales.

No hay comisiones por procesamiento en la pasarela de pagos, comisiones por integración de la pasarela, comisiones por integración, ni comisiones de mantenimiento mensuales o anuales.

Hay un nivel de servicio opcional para los socios que quieren un equipo designado dentro de NetworkCore para su programa. Se define y se cotiza por separado, y no cambia nada de lo anterior.

## Dependencias de terceros {#third-party-dependencies}
NetworkCore depende de servicios de terceros para ofrecer la Plataforma, incluidos el socio BaaS, los proveedores de servicios de pago, las instituciones bancarias, las autoridades certificadoras y las redes de telecomunicaciones. NetworkCore hace esfuerzos comercialmente razonables para gestionar y escalar los incidentes que los afecten, pero no es responsable de fallas en los niveles de servicio causadas únicamente por esos servicios.

Los términos operativos, criterios de elegibilidad, políticas de riesgo, controles e instrucciones del socio BaaS o de la entidad regulada aplicable prevalecen sobre cualquier configuración de la Plataforma, instrucción técnica o expectativa de nivel de servicio que sea inconsistente con ellos.

## Contacto {#contact}
Reporta un incidente o solicita un crédito de servicio a través de tu representante de NetworkCore. Incluye el `X-Correlation-ID` de la respuesta afectada.
