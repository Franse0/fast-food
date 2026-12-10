# Hoja de estado · App gastronómica

Fuente: diagrama "Flujos de la web app para locales gastronómicos" (10 dic 2026).
Estados posibles: Pendiente · En curso · Plan cerrado, falta implementar · Listo
Entre corchetes, los otros bloques que comparten la función.

## Bloques

| # | Bloque | Estado | Funciones identificadas |
|---|--------|--------|-------------------------|
| 1 | Alta del local | Plan cerrado, falta implementar | Registro del local (cuenta y datos) [7] · Carga de carta y precios · Carga de mesas [4] · Beneficios para socios [5] · Seña sí/no y monto [4] · Conectar cuenta de cobro [7] · Publicar el local (visible en la app) [3, 4, 5] |
| 2 | Día a día del local | Plan cerrado, falta implementar | Panel de pedidos: ver los entrantes [3] · Pasar pedido a En preparación y a Listo [3, 6] · Rechazar pedido y devolver el pago [3, 6, 7] · Panel de pagos: cobros recibidos por pedido, seña y suscripción [7] · Panel de reservas: ver las del día [4] · Confirmar o rechazar reserva [4, 6] · Marcar llegó / no vino [4, 6] · Aviso al cliente en cada cambio [7] |
| 3 | Pedido para retirar | Plan cerrado, falta implementar | Lista de locales publicados [1, 4, 5] · Ver carta y precios de un local [1] · Armar el pedido (carrito) · Pagar el pedido [7] · Reintentar si el pago falla [7] · Seguir el estado del pedido [6] · Aviso de pedido listo [2, 7] · Devolución si el local rechaza [2, 7] · Marcar retirado [2, 6] |
| 4 | Reserva | Plan cerrado, falta implementar | Elegir local [1, 3, 5] · Elegir día, hora y cantidad de personas · Ver disponibilidad según mesas cargadas [1] · Sugerir otros horarios si no hay mesa · Pagar seña si el local la pide [1, 7] · Confirmación o rechazo del local con aviso [2, 7] · Devolución de seña si rechaza [2, 7] · Cancelar la reserva [6] · Llegó / no vino [2, 6] |
| 5 | Hacerse socio | Plan cerrado, falta implementar | Elegir local [1, 3, 4] · Ver beneficios del local [1] · Crear usuario o iniciar sesión [7] · Suscribirse [7] · Usar beneficios en el local · Comprobar que alguien es socio · Lista de socios para el local [2] |
| 6 | Estados del pedido y de la reserva | Plan cerrado, falta implementar | Estados del pedido: Pagado → En preparación → Listo → Retirado, o Rechazado [2, 3] · Estados de la reserva: Pendiente → Confirmada → Llegó / No vino, o Rechazada / Cancelada [2, 4] · Quién puede mover cada estado (cliente o local) · Aviso al cliente en cada cambio [7] · Devolución de dinero al pasar a Rechazado o Rechazada [7] · Historial de cambios con fecha y hora |
| 7 | Piezas compartidas (pagos, avisos, usuarios) | Plan cerrado, falta implementar | Pagos: cobrar pedido, seña y suscripción [3, 4, 5] · Devoluciones [2, 3, 4] · Cuenta de cobro del local [1] · Liquidación al local [2] · Avisos al cliente: pedido listo, reserva confirmada o rechazada [2, 3, 4, 6] · Usuarios cliente: alta e inicio de sesión [3, 5] · Usuarios local y permisos [1, 2] |

## Qué dice el diagrama de cada bloque

1. **Alta del local** (local): se registra → carga carta y precios → carga mesas → arma beneficios para socios → queda visible en la app. Propuestas: definir si pide seña; conectar una cuenta para cobrar.
2. **Día a día del local** (local): panel de pedidos (los ve, prepara, marca listos, puede rechazar), panel de pagos, panel de reservas (las ve, confirma o rechaza, marca llegó / no vino).
3. **Pedido para retirar** (cliente, 6 pasos): ve locales → abre carta → arma pedido y paga → local recibe y prepara → local marca listo y llega aviso → cliente retira. Si el pago falla, reintenta; si el local rechaza, se devuelve el pago.
4. **Reserva** (cliente, 5 pasos): elige local → día, hora y personas (si no hay mesa, otros horarios) → paga seña si el local la pide → local confirma (aviso) o rechaza (devuelve seña) → local marca llegó / no vino.
5. **Hacerse socio** (cliente, 4 pasos): elige local → ve beneficios → crea usuario (o inicia sesión) → se suscribe. Propuestas: usa beneficios en el local; el local ve su lista de socios.
6. **Estados**: Pedido: Pagado → En preparación → Listo → Retirado (o Rechazado). Reserva: Pendiente → Confirmada → Llegó / No vino (o Rechazada / Cancelada).
7. **Piezas compartidas**: pagos (pedido, seña, suscripción), avisos al cliente, usuarios.

## Funciones por bloque (detalle)

Una función por línea. Entre corchetes, los otros bloques que la comparten.

### Bloque 1 · Alta del local

**Registro y acceso**

- Crear cuenta del local con email y contraseña [7]
- Verificar email del local [7]
- Iniciar y cerrar sesión, recuperar contraseña [7]
- Sumar empleados con rol (dueño, encargado, cocina, caja) [2, 7]

**Datos del local**

- Nombre, logo, foto de portada y descripción
- Dirección y ubicación en mapa [3, 4]
- Teléfono y redes
- Tipo de cocina y etiquetas (veggie, sin TACC, etc.) [3]
- Horarios de atención por día y feriados [3, 4]
- Tiempo estimado de preparación por defecto [3]
- Abrir y cerrar pedidos a mano (pausa por saturación) [2, 3]

**Carta y precios**

- Crear categorías de la carta y ordenarlas
- Crear productos con nombre, descripción, foto y precio
- Opciones y variantes (tamaño, punto, gustos) con precio extra
- Agregados opcionales (extras) con precio
- Marcar producto sin stock o pausado [2, 3]
- Marcar etiquetas de producto (veggie, sin TACC, picante)
- Editar precios en lote (aumento por porcentaje)
- Ocultar o borrar productos y categorías

**Mesas**

- Cargar mesas con capacidad (cantidad de personas) [4]
- Agrupar mesas por sector (salón, vereda, terraza) [4]
- Definir turnos y duración de una reserva [4]
- Bloquear mesas o fechas (evento privado, cerrado) [4]
- Definir anticipación mínima y máxima para reservar [4]

**Socios**

- Activar o no el programa de socios [5]
- Crear beneficios (descuento, producto gratis, prioridad en reservas) [5]
- Definir el precio mensual de la suscripción (D3) [5, 7]
- Condiciones de uso de cada beneficio (días, topes) [5]

**Seña y cobros**

- Elegir si las reservas piden seña [4]
- Monto de la seña: fijo o por persona [4, 7]
- Aviso al cliente de que la seña no se devuelve si cancela o no va (D2) [4, 6]
- Conectar cuenta de Mercado Pago o cargar datos para transferencia (CBU/alias) (D5) [7]
- Datos fiscales para facturación [7]

**Publicación**

- Checklist de lo mínimo para publicar (datos, carta, horario, cobro)
- Vista previa de cómo lo ve el cliente [3]
- Publicar directo, sin revisión previa (D6)
- Publicar, despublicar o pausar el local [3, 4, 5]

### Bloque 2 · Día a día del local

**Panel de pedidos**

- Ver pedidos entrantes en tiempo real con sonido de alerta [3]
- Ver detalle del pedido: productos, opciones, notas, cliente, hora de retiro [3]
- Aceptar y pasar a En preparación [3, 6]
- Ajustar el tiempo estimado de un pedido [3]
- Marcar Listo, dispara aviso al cliente [3, 6, 7]
- Marcar Retirado [3, 6]
- Rechazar con motivo, dispara devolución [3, 6, 7]
- Imprimir comanda o ticket
- Filtrar por estado y buscar por número o cliente
- Pausar pedidos o marcar productos sin stock en el momento [1, 3]

**Panel de reservas**

- Ver reservas del día y agenda por fecha [4]
- Vista de mesas ocupadas por turno [4]
- Confirmar o rechazar reservas pendientes, con motivo [4, 6]
- Asignar o cambiar la mesa de una reserva [4]
- Cargar reservas a mano (por teléfono o en el local) [4]
- Marcar Llegó o No vino [4, 6]
- Cancelar una reserva desde el local, con devolución de seña [4, 6, 7]
- Ver notas del cliente (cumpleaños, silla de bebé)

**Panel de pagos**

- Ver cobros por pedido, seña y suscripción [7]
- Ver devoluciones hechas [7]
- Ver lo cobrado por Mercado Pago y por transferencia (D5) [7]
- Exportar movimientos (CSV o Excel)
- Cierre de caja del día

**Socios en el local**

- Escanear el QR del socio o buscar su código para validarlo (D4) [5]
- Registrar el uso de un beneficio [5]

**Reportes**

- Ventas por día, semana y mes
- Productos más vendidos
- Ocupación de reservas y tasa de no vino
- Cantidad de socios activos [5]

**Equipo**

- Ver qué hizo cada empleado (quién aceptó, rechazó, marcó) [7]

### Bloque 3 · Pedido para retirar

**Descubrir locales**

- Listado de locales publicados [1]
- Buscar por nombre y filtrar por tipo de cocina, etiquetas y abierto ahora [1]
- Ordenar por cercanía (ubicación del cliente) [1]
- Ver ficha del local: datos, horarios, ubicación, si acepta pedidos [1]

**Carta**

- Ver carta por categorías con fotos y precios [1]
- Ver detalle del producto con opciones y extras [1]
- Productos sin stock visibles pero no pedibles [1, 2]
- Precio especial para socios si aplica [5]

**Armar el pedido**

- Agregar al carrito con opciones, extras y nota
- Editar cantidades y quitar productos
- Carrito de un solo local a la vez
- Elegir horario de retiro: lo antes posible o más tarde [1]
- Validar que el local está abierto y recibiendo pedidos [1, 2]
- Aplicar beneficio de socio o cupón [5]
- Ver total con detalle

**Datos y pago**

- Pedir como invitado, sin cuenta (D1) [7]
- Nombre y teléfono para el retiro [7]
- Pagar con medio online [7]
- Reintentar si el pago falla, sin duplicar el pedido [7]
- Comprobante del pedido con número [7]

**Seguimiento**

- Pantalla de estado del pedido en tiempo real [6]
- Aviso cuando el local acepta, cuando está listo o si rechaza [2, 6, 7]
- Ver devolución en caso de rechazo [7]
- Código o número para mostrar al retirar [2]

**Después**

- Historial de pedidos del cliente [7]
- Repetir un pedido anterior
- Calificar el pedido (opcional, a definir)

### Bloque 4 · Reserva

**Elegir**

- Elegir local desde el listado o la ficha [1, 3]
- Elegir día en calendario (respeta anticipación mínima y máxima) [1]
- Elegir cantidad de personas [1]
- Ver horarios disponibles según mesas y turnos [1]
- Si no hay lugar, sugerir otros horarios o días
- Elegir sector si el local lo ofrece (salón, vereda) [1]
- Nota para el local (ocasión, necesidades)

**Datos y seña**

- Nombre, teléfono y email del que reserva [7]
- Avisar antes de pagar que la seña no se devuelve si cancela o no va (D2) [1]
- Pagar seña si el local la pide [1, 7]
- Reintentar si el pago de la seña falla [7]
- Aplicar beneficio de socio (ej. sin seña o prioridad) [5]

**Confirmación**

- Reserva queda Pendiente hasta que el local responda [2, 6]
- Confirmación automática opcional del local [1, 2]
- Aviso de confirmación o rechazo [2, 7]
- Devolución de seña si el local rechaza [2, 7]

**Antes de ir**

- Recordatorio el día de la reserva [7]
- Ver mis reservas [7]
- Modificar día, hora o personas (sujeto a disponibilidad)
- Cancelar la reserva; la seña queda para el local (D2) [6, 7]

**El día**

- Local marca Llegó o No vino [2, 6]
- Si no vino, la seña queda para el local (D2) [2, 7]
- Tolerancia de demora antes de liberar la mesa [1, 2]

### Bloque 5 · Hacerse socio

**Conocer**

- Ver qué locales tienen programa de socios [1, 3]
- Ver beneficios y condiciones de un local [1]
- Ver el precio mensual de la suscripción (D3) [1]

**Alta**

- Crear usuario o iniciar sesión [7]
- Aceptar términos del programa
- Pagar la suscripción mensual (D3) [7]
- Débito automático y renovación [7]
- Aviso de bienvenida con sus beneficios [7]

**Usar**

- Credencial de socio con QR y código en la app, para mostrar en el local (D4) [2]
- Ver beneficios disponibles y usados
- Aplicar beneficio en pedidos y reservas [3, 4]
- Aviso de beneficios nuevos o promociones del local [7]

**Gestionar**

- Ver mis membresías (puede ser socio de varios locales)
- Cambiar medio de pago [7]
- Cancelar la suscripción [7]
- Aviso de pago fallido y de vencimiento [7]

**Del lado del local**

- Lista de socios con estado (activo, vencido, cancelado) [2]
- Escanear el QR o buscar el código, validar el socio y registrar el uso del beneficio (D4) [2]
- Ver altas, bajas e ingresos por suscripciones [2]
- Enviar novedades a los socios [7]

### Bloque 6 · Estados del pedido y de la reserva

**Pedido**

- Estados: Pagado → En preparación → Listo → Retirado [2, 3]
- Salida: Rechazado (desde Pagado o En preparación) [2, 3]
- Estado previo Pago pendiente o Pago fallido hasta que se acredita [3, 7]
- Quién mueve cada estado: el sistema pasa a Pagado, el local hace el resto [2]
- Qué pasa si nunca se retira (no retirado, a definir) [2]
- Cancelación por parte del cliente: permitida o no, hasta qué estado

**Reserva**

- Estados: Pendiente → Confirmada → Llegó / No vino [2, 4]
- Salidas: Rechazada (por el local) o Cancelada (por cliente o local) [2, 4]
- Estado Seña pendiente si pide seña y todavía no se acreditó [4, 7]
- Vencimiento: Pendiente que el local no responde en X tiempo [2, 4]
- Pasar a No vino automático después de la tolerancia [2, 4]

**Reglas comunes**

- Transiciones permitidas definidas (no se puede saltear ni volver atrás)
- Cada cambio guarda fecha, hora y quién lo hizo [2]
- Cada cambio dispara el aviso que corresponde [7]
- Rechazo o cancelación del local disparan la devolución; si cancela el cliente o no va, la seña queda para el local (D2) [7]
- Estado visible igual para cliente y local, en tiempo real [2, 3, 4]

### Bloque 7 · Piezas compartidas (pagos, avisos, usuarios)

**Usuarios**

- Registro de cliente con email o Google [3, 4, 5]
- Compra como invitado, sin cuenta (D1) [3]
- Inicio de sesión, cierre y recuperar contraseña [1, 3, 4, 5]
- Perfil del cliente: nombre, teléfono, medios de pago guardados [3, 4, 5]
- Usuarios del local con roles y permisos [1, 2]
- Administrador de la plataforma (alta de locales vendidos en persona, soporte) [1]
- Borrar cuenta y datos personales

**Pagos**

- Integración con pasarela (ej. Mercado Pago) [1]
- Cobro de pedido [3]
- Cobro de seña [4]
- Cobro de suscripción mensual recurrente (D3) [5]
- Devolución total o parcial [2, 3, 4]
- Comisión de la plataforma por operación (a definir)
- La plata le llega al local por Mercado Pago o transferencia (D5) [2]
- Registro de todos los movimientos [2]
- Webhooks de confirmación de pago y manejo de pagos duplicados

**Avisos**

- Canal: email, push o WhatsApp (a definir)
- Pedido aceptado, listo o rechazado [3, 6]
- Reserva confirmada, rechazada, recordatorio y cancelada [4, 6]
- Suscripción: bienvenida, pago fallido, vencimiento [5]
- Aviso al local de pedido o reserva nueva [2]
- Plantillas de mensajes editables

**Comunes**

- Términos y condiciones y política de privacidad
- Zona horaria y moneda (ARS)
- Registro de actividad para soporte

## Preguntas abiertas

| # | Pregunta | Bloque | Respuesta |
|---|----------|--------|-----------|
| P1 | ¿Hace falta cuenta para pedir? | 3 | No. Se pide como invitado. |
| P2 | Si cancela antes de ir, ¿se devuelve la seña? | 4 | No, se la queda el local. |
| P3 | Si no vino, ¿el local se queda con la seña? | 4 | Sí, se la queda el local. |
| P4 | ¿La suscripción se paga? ¿Cada cuánto? | 5 | Sí, se paga mensual. |
| P5 | ¿Cómo comprueba el local que alguien es socio? | 5 | El socio muestra su credencial con QR en la app y el local la escanea o busca su código para validarla. |
| P6 | ¿Alguien revisa al local antes de publicarlo? | 1 | No. Aparece en la app al publicarse; los locales se venden en persona, así que ya se los conoce. |
| P7 | ¿Cuándo y cómo le llega la plata al local? | 2 | Por Mercado Pago o transferencia. |

## Decisiones

- D1 · Para pedir no hace falta cuenta: compra como invitado con nombre y teléfono (P1).
- D2 · Si el cliente cancela la reserva o no va, la seña queda para el local. Solo se devuelve si el local rechaza o cancela (P2, P3).
- D3 · La suscripción de socio se paga y es mensual, con renovación automática (P4).
- D4 · El socio se valida con una credencial QR en la app; el local la escanea o busca el código (P5).
- D5 · La plata le llega al local por Mercado Pago o transferencia (P7).
- D6 · El local se publica directo, sin revisión previa: se venden en persona y ya se los conoce (P6).

## Registro

- 2026-12-10 · Bloques identificados a partir del diagrama.
- 2026-12-10 · Bloque 0: PR de prueba para la tarea programada.
- 2026-12-10 · Bloque 1 (Alta del local) en curso: funciones identificadas. Pregunta abierta: P6.
- 2026-12-10 · Bloque 2 (Día a día del local) en curso: funciones identificadas. Preguntas abiertas: P7.
- 2026-12-10 · Bloque 3 (Pedido para retirar) en curso: funciones identificadas. Preguntas abiertas: P1.
- 2026-12-10 · Bloque 4 (Reserva) en curso: funciones identificadas. Preguntas abiertas: P2, P3.
- 2026-12-10 · Bloque 5 (Hacerse socio) en curso: funciones identificadas. Preguntas abiertas: P4, P5.
- 2026-12-10 · Bloque 6 (Estados del pedido y de la reserva) en curso: funciones identificadas. Preguntas abiertas: P2, P3.
- 2026-12-10 · Bloque 7 (Piezas compartidas (pagos, avisos, usuarios)) en curso: funciones identificadas. Preguntas abiertas: P1, P4, P7.
- 2026-12-10 · Plan de los bloques 1 a 7 aprobado por Francisco y cerrado. Falta implementar.
- 2026-12-10 · Francisco respondió P1, P2, P3, P4 y P7; P5 se resolvió con lo habitual (credencial QR). Decisiones D1 a D5 cargadas en las funciones.
- 2026-12-10 · P6 respondida: el local se publica directo (D6). No quedan preguntas abiertas.
