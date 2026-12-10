# Sandbox {#sandbox}

Prueba tu integración antes de salir a producción. Estaciones simuladas, sin energía real, sin dinero real.

| | Sandbox | Producción |
|---|---|---|
| URL base | `https://dp.networkcore.org` | `https://dp.networkcore.org` |
| Llaves | llaves `nc_test_` | llaves `nc_live_` |

Las llaves de sandbox y de producción son distintas. Pide las tuyas a tu contacto de NetworkCore.
Los datos del sandbox pueden reiniciarse en cualquier momento.

---

## Socios de distribución {#distribution-partners}

Cada punto de carga de prueba es su propia ubicación, `NC-` más su nombre, por ejemplo `NC-SBX-OK`. Cada uno se comporta igual siempre.

| Punto de carga | Qué ocurre | Qué obtienes |
|---|---|---|
| `SBX-OK` | Carga normal. Unos 40 kWh en 30 minutos, termina cuando llamas a stop. | `PENDING` → `ACTIVE` → `COMPLETED` con `kwh` y `total_cost` |
| `SBX-REJECT` | La estación rechaza el inicio. | `201 PENDING`, luego `FAILED` |
| `SBX-BUSY` | El conector ya está en uso. | `409 CHARGE_POINT_OCCUPIED` |
| `SBX-TOKEN` | No se puede autorizar al conductor con el socio de carga. | `502 TOKEN_ERROR` |
| `SBX-DROP` | El conductor desconecta después de 1 minuto. | `ACTIVE` → `COMPLETED` sin llamada a stop |
| `SBX-LATE` | El costo final llega 10 minutos después de terminar la sesión. | `COMPLETED` con `total_cost_status: ESTIMATED`, luego `FINAL` |
| `SBX-HOLD` | El costo final queda retenido para revisión. | `COMPLETED` con `total_cost: null` y `total_cost_status: IN_REVIEW` |
| `SBX-NOTARIFF` | No hay tarifa disponible al iniciar. | `422 NO_TARIFF` |
| `SBX-MX` | Carga normal en Ciudad de México, con precio en MXN. | Igual que `SBX-OK` |
| `SBX-PLUG` | Auto conectado. Llama a `GET /sessions/suggestion` con las coordenadas de `NC-SBX-PLUG`. | `suggestion` es `SBX-PLUG`; iniciarlo es igual que `SBX-OK` |
| `SBX-PLUG2` | Dos autos conectados a la vez. La ubicación `NC-SBX-PLUG2` tiene dos puntos de carga. | `suggestion` es `null` con dos `candidates`. Inicia el que elija el conductor. |

**Prueba también en cualquier punto de carga**

- Las sesiones del sandbox son simuladas: no hay webhooks, así que léelas con `GET /sessions/{id}`.
- Envía dos veces la misma solicitud de inicio. La segunda devuelve la respuesta original con `Idempotent-Replayed: true`.
- Reutiliza una referencia con un punto de carga distinto. Obtienes `422 DUPLICATE_REFERENCE`.

Los errores siempre tienen este formato:

    { "error": { "code": "CHARGE_POINT_OCCUPIED", "message": "..." } }

**Antes de salir a producción**

1. Ejecuta cada estación de prueba anterior y maneja cada resultado en tu app.
2. Comparte una ejecución de prueba con tu contacto de NetworkCore.
3. Cambia a llaves y URL base de producción.

---

## Operadores de puntos de carga {#charge-point-operators}

Conecta tu entorno de pruebas OCPI 2.2.1 a nuestro sandbox. Ejecutamos el flujo completo contra tu CSMS.

**Qué probamos**

1. Intercambio de credenciales (`versions` y `details`).
2. Sincronización de ubicaciones y tarifas.
3. Estado al conectar: conectamos un vehículo sin iniciar, y el punto de carga debe pasar a `BLOCKED` o `CHARGING` en menos de 10 segundos.
4. Envío de tokens y autorización.
5. `START_SESSION` y `STOP_SESSION` en un punto de carga que elijas.
6. Actualizaciones de la sesión durante la carga.
7. Entrega de CDRs, verificada contra tu tarifa.

**Antes de salir a producción**

1. Los siete pasos pasan.
2. Confirmamos que los totales del CDR coinciden con tu tarifa.
3. Cambia a credenciales de producción.
