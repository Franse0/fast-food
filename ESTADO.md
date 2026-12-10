# Hoja de estado · App gastronómica

Fuente: diagrama "Flujos de la web app para locales gastronómicos" (10 dic 2026).
Estados posibles: Pendiente · En curso · Listo
Entre corchetes, los otros bloques que comparten la función.

## Bloques

| # | Bloque | Estado | Funciones identificadas |
|---|--------|--------|-------------------------|
| 1 | Alta del local | En curso | Registro del local (cuenta y datos) [7] · Carga de carta y precios · Carga de mesas [4] · Beneficios para socios [5] · Seña sí/no y monto [4] · Conectar cuenta de cobro [7] · Publicar el local (visible en la app) [3, 4, 5] |
| 2 | Día a día del local | En curso | Panel de pedidos: ver los entrantes [3] · Pasar pedido a En preparación y a Listo [3, 6] · Rechazar pedido y devolver el pago [3, 6, 7] · Panel de pagos: cobros recibidos por pedido, seña y suscripción [7] · Panel de reservas: ver las del día [4] · Confirmar o rechazar reserva [4, 6] · Marcar llegó / no vino [4, 6] · Aviso al cliente en cada cambio [7] |
| 3 | Pedido para retirar | En curso | Lista de locales publicados [1, 4, 5] · Ver carta y precios de un local [1] · Armar el pedido (carrito) · Pagar el pedido [7] · Reintentar si el pago falla [7] · Seguir el estado del pedido [6] · Aviso de pedido listo [2, 7] · Devolución si el local rechaza [2, 7] · Marcar retirado [2, 6] |
| 4 | Reserva | Pendiente | — |
| 5 | Hacerse socio | Pendiente | — |
| 6 | Estados del pedido y de la reserva | Pendiente | — |
| 7 | Piezas compartidas (pagos, avisos, usuarios) | Pendiente | — |

## Qué dice el diagrama de cada bloque

1. **Alta del local** (local): se registra → carga carta y precios → carga mesas → arma beneficios para socios → queda visible en la app. Propuestas: definir si pide seña; conectar una cuenta para cobrar.
2. **Día a día del local** (local): panel de pedidos (los ve, prepara, marca listos, puede rechazar), panel de pagos, panel de reservas (las ve, confirma o rechaza, marca llegó / no vino).
3. **Pedido para retirar** (cliente, 6 pasos): ve locales → abre carta → arma pedido y paga → local recibe y prepara → local marca listo y llega aviso → cliente retira. Si el pago falla, reintenta; si el local rechaza, se devuelve el pago.
4. **Reserva** (cliente, 5 pasos): elige local → día, hora y personas (si no hay mesa, otros horarios) → paga seña si el local la pide → local confirma (aviso) o rechaza (devuelve seña) → local marca llegó / no vino.
5. **Hacerse socio** (cliente, 4 pasos): elige local → ve beneficios → crea usuario (o inicia sesión) → se suscribe. Propuestas: usa beneficios en el local; el local ve su lista de socios.
6. **Estados**: Pedido: Pagado → En preparación → Listo → Retirado (o Rechazado). Reserva: Pendiente → Confirmada → Llegó / No vino (o Rechazada / Cancelada).
7. **Piezas compartidas**: pagos (pedido, seña, suscripción), avisos al cliente, usuarios.

## Preguntas abiertas

| # | Pregunta | Bloque | Respuesta |
|---|----------|--------|-----------|
| P1 | ¿Hace falta cuenta para pedir? | 3 | — |
| P2 | Si cancela antes de ir, ¿se devuelve la seña? | 4 | — |
| P3 | Si no vino, ¿el local se queda con la seña? | 4 | — |
| P4 | ¿La suscripción se paga? ¿Cada cuánto? | 5 | — |
| P5 | ¿Cómo comprueba el local que alguien es socio? | 5 | — |
| P6 | ¿Alguien revisa al local antes de publicarlo? | 1 | — |
| P7 | ¿Cuándo y cómo le llega la plata al local? | 2 | — |

## Decisiones

(ninguna todavía)

## Registro

- 2026-12-10 · Bloques identificados a partir del diagrama.
- 2026-12-10 · Bloque 0: PR de prueba para la tarea programada.
- 2026-12-10 · Bloque 1 (Alta del local) en curso: funciones identificadas. Pregunta abierta: P6.
- 2026-12-10 · Bloque 2 (Día a día del local) en curso: funciones identificadas. Preguntas abiertas: P7.
- 2026-12-10 · Bloque 3 (Pedido para retirar) en curso: funciones identificadas. Preguntas abiertas: P1.
