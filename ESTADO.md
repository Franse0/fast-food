# Hoja de estado · App gastronómica

Fuente: diagrama "Flujos de la web app para locales gastronómicos" (10 dic 2026).
Estados posibles: Pendiente · En curso · Plan cerrado, falta implementar · Listo
Entre corchetes, los otros bloques que comparten la función.

## Bloques

| # | Bloque | Estado | Funciones identificadas |
|---|--------|--------|-------------------------|
| 1 | Panel de administrador | En curso (código en web/) | Acceso de administradores [8] · Alta y gestión de locales [2] · Usuarios [8] · Pagos y comisiones [8] · Reportes [3] · Soporte |
| 2 | Alta del local | En código (web/local) | Registro del local (cuenta y datos) [8] · Carga de carta y precios · Carga de mesas [5] · Beneficios para socios [6] · Seña sí/no y monto [5] · Conectar cuenta de cobro [8] · Publicar el local (visible en la app) [4, 5, 6] |
| 3 | Día a día del local | En código (web/local) | Panel de pedidos: ver los entrantes [4] · Pasar pedido a En preparación y a Listo [4, 7] · Rechazar pedido y devolver el pago [4, 7, 8] · Panel de pagos: cobros recibidos por pedido, seña y suscripción [8] · Panel de reservas: ver las del día [5] · Confirmar o rechazar reserva [5, 7] · Marcar llegó / no vino [5, 7] · Aviso al cliente en cada cambio [8] |
| 4 | Pedido para retirar | En código (web) | Lista de locales publicados [2, 5, 6] · Ver carta y precios de un local [2] · Armar el pedido (carrito) · Pagar el pedido [8] · Reintentar si el pago falla [8] · Seguir el estado del pedido [7] · Aviso de pedido listo [3, 8] · Devolución si el local rechaza [3, 8] · Marcar retirado [3, 7] |
| 5 | Reserva | En código (web) | Elegir local [2, 4, 6] · Elegir día, hora y cantidad de personas · Ver disponibilidad según mesas cargadas [2] · Sugerir otros horarios si no hay mesa · Pagar seña si el local la pide [2, 8] · Confirmación o rechazo del local con aviso [3, 8] · Devolución de seña si rechaza [3, 8] · Cancelar la reserva [7] · Llegó / no vino [3, 7] |
| 6 | Hacerse socio | En código (web) | Elegir local [2, 4, 5] · Ver beneficios del local [2] · Crear usuario o iniciar sesión [8] · Suscribirse [8] · Usar beneficios en el local · Comprobar que alguien es socio · Lista de socios para el local [3] |
| 7 | Estados del pedido y de la reserva | En código (web) | Estados del pedido: Pagado → En preparación → Listo → Retirado, o Rechazado [3, 4] · Estados de la reserva: Pendiente → Confirmada → Llegó / No vino, o Rechazada / Cancelada [3, 5] · Quién puede mover cada estado (cliente o local) · Aviso al cliente en cada cambio [8] · Devolución de dinero al pasar a Rechazado o Rechazada [8] · Historial de cambios con fecha y hora |
| 8 | Piezas compartidas (pagos, avisos, usuarios) | En código (web) | Pagos: cobrar pedido, seña y suscripción [4, 5, 6] · Devoluciones [3, 4, 5] · Cuenta de cobro del local [2] · Liquidación al local [3] · Avisos al cliente: pedido listo, reserva confirmada o rechazada [3, 4, 5, 7] · Usuarios cliente: alta e inicio de sesión [4, 6] · Usuarios local y permisos [2, 3] |

## Qué dice el diagrama de cada bloque

1. **Panel de administrador** (Francisco y su equipo, dueños de la plataforma): no está en el diagrama. Es la primera parte: los locales se venden en persona y el administrador los da de alta, los sigue y da soporte.
2. **Alta del local** (local): se registra → carga carta y precios → carga mesas → arma beneficios para socios → queda visible en la app. Propuestas: definir si pide seña; conectar una cuenta para cobrar.
3. **Día a día del local** (local): panel de pedidos (los ve, prepara, marca listos, puede rechazar), panel de pagos, panel de reservas (las ve, confirma o rechaza, marca llegó / no vino).
4. **Pedido para retirar** (cliente, 6 pasos): ve locales → abre carta → arma pedido y paga → local recibe y prepara → local marca listo y llega aviso → cliente retira. Si el pago falla, reintenta; si el local rechaza, se devuelve el pago.
5. **Reserva** (cliente, 5 pasos): elige local → día, hora y personas (si no hay mesa, otros horarios) → paga seña si el local la pide → local confirma (aviso) o rechaza (devuelve seña) → local marca llegó / no vino.
6. **Hacerse socio** (cliente, 4 pasos): elige local → ve beneficios → crea usuario (o inicia sesión) → se suscribe. Propuestas: usa beneficios en el local; el local ve su lista de socios.
7. **Estados**: Pedido: Pagado → En preparación → Listo → Retirado (o Rechazado). Reserva: Pendiente → Confirmada → Llegó / No vino (o Rechazada / Cancelada).
8. **Piezas compartidas**: pagos (pedido, seña, suscripción), avisos al cliente, usuarios.

## Funciones por bloque (detalle)

Una función por línea. Entre corchetes, los otros bloques que la comparten.

### Bloque 1 · Panel de administrador

**Jerarquía de usuarios:** administrador de la plataforma (Francisco y su equipo) → locales, cada uno asociado a su dueño → clientes, asociados a cada local donde piden, reservan o son socios. Cada nivel ve y gestiona solo lo que tiene debajo.

**Para más adelante:** un dueño con varios locales, como en `cobrada` (un usuario y una conexión de Mercado Pago por dueño, compartidos por sus locales). Por ahora, un local por dueño.

**Acceso**

- Usuario administrador de la plataforma, separado de los usuarios de local y de cliente [8]
- Varios administradores (Francisco y su equipo) con inicio de sesión propio [8]
- Crear el primer administrador al instalar la app

**Locales**

- Dar de alta un local vendido en persona y crearle el usuario dueño [2]
- Ver todos los locales con su estado (borrador, publicado, pausado) [2]
- Entrar a ver o editar los datos de cualquier local para ayudarlo a cargar [2]
- Pausar o despublicar un local (falta de pago, pedido del local) [2, 4]
- Ver el checklist de publicación de cada local [2]
- Notas internas por local (contacto, quién lo vendió, acuerdos)

**Usuarios**

- Ver y buscar usuarios de locales y clientes, con los locales a los que está asociado cada uno [8]
- Bloquear o reactivar un usuario [8]
- Resetear la contraseña de un usuario de local [8]

**Pagos y comisiones**

- Ver movimientos de toda la plataforma: pedidos, señas y suscripciones [8]
- Definir la comisión de la plataforma, general o por local (a definir) [8]
- Ver lo que cada local le debe a la plataforma, si hay comisión [8]

**Reportes**

- Locales activos, pedidos, reservas y socios por período [3]
- Ranking de locales por ventas [3]

**Soporte**

- Ver el historial de un pedido o reserva para resolver reclamos [7]
- Registro de actividad: quién hizo qué y cuándo [8]

### Bloque 2 · Alta del local

**Registro y acceso**

- El administrador crea el local y su usuario dueño [1]
- Crear cuenta del local con email y contraseña [8]
- Verificar email del local [8]
- Iniciar y cerrar sesión, recuperar contraseña [8]
- Sumar empleados con rol (dueño, encargado, cocina, caja) [3, 8]

**Datos del local**

- Nombre, logo, foto de portada y descripción
- Dirección y ubicación en mapa [4, 5]
- Teléfono y redes
- Tipo de cocina y etiquetas (veggie, sin TACC, etc.) [4]
- Horarios de atención por día y feriados [4, 5]
- Tiempo estimado de preparación por defecto [4]
- Abrir y cerrar pedidos a mano (pausa por saturación) [3, 4]

**Carta y precios**

- Crear categorías de la carta y ordenarlas
- Crear productos con nombre, descripción, foto y precio
- Opciones y variantes (tamaño, punto, gustos) con precio extra
- Agregados opcionales (extras) con precio
- Marcar producto sin stock o pausado [3, 4]
- Marcar etiquetas de producto (veggie, sin TACC, picante)
- Editar precios en lote (aumento por porcentaje)
- Ocultar o borrar productos y categorías

**Mesas**

- Cargar mesas con capacidad (cantidad de personas) [5]
- Agrupar mesas por sector (salón, vereda, terraza) [5]
- Definir turnos y duración de una reserva [5]
- Bloquear mesas o fechas (evento privado, cerrado) [5]
- Definir anticipación mínima y máxima para reservar [5]

**Socios**

- Activar o no el programa de socios [6]
- Crear beneficios (descuento, producto gratis, prioridad en reservas) [6]
- Definir el precio mensual de la suscripción (D3) [6, 8]
- Condiciones de uso de cada beneficio (días, topes) [6]

**Seña y cobros**

- Elegir si las reservas piden seña [5]
- Monto de la seña: fijo o por persona [5, 8]
- Aviso al cliente de que la seña no se devuelve si cancela o no va (D2) [5, 7]
- Conectar cuenta de Mercado Pago o cargar datos para transferencia (CBU/alias) (D5) [8]
- Datos fiscales para facturación [8]

**Publicación**

- Checklist de lo mínimo para publicar (datos, carta, horario, cobro)
- Vista previa de cómo lo ve el cliente [4]
- Publicar directo, sin revisión previa (D6)
- Publicar, despublicar o pausar el local [4, 5, 6]

### Bloque 3 · Día a día del local

**Panel de pedidos**

- Ver pedidos entrantes en tiempo real con sonido de alerta [4]
- Ver detalle del pedido: productos, opciones, notas, cliente, hora de retiro [4]
- Aceptar y pasar a En preparación [4, 7]
- Ajustar el tiempo estimado de un pedido [4]
- Marcar Listo, dispara aviso al cliente [4, 7, 8]
- Marcar Retirado [4, 7]
- Rechazar con motivo, dispara devolución [4, 7, 8]
- Imprimir comanda o ticket
- Filtrar por estado y buscar por número o cliente
- Pausar pedidos o marcar productos sin stock en el momento [2, 4]

**Panel de reservas**

- Ver reservas del día y agenda por fecha [5]
- Vista de mesas ocupadas por turno [5]
- Confirmar o rechazar reservas pendientes, con motivo [5, 7]
- Asignar o cambiar la mesa de una reserva [5]
- Cargar reservas a mano (por teléfono o en el local) [5]
- Marcar Llegó o No vino [5, 7]
- Cancelar una reserva desde el local, con devolución de seña [5, 7, 8]
- Ver notas del cliente (cumpleaños, silla de bebé)

**Panel de pagos**

- Ver cobros por pedido, seña y suscripción [8]
- Ver devoluciones hechas [8]
- Ver lo cobrado por Mercado Pago y por transferencia (D5) [8]
- Exportar movimientos (CSV o Excel)
- Cierre de caja del día

**Socios en el local**

- Escanear el QR del socio o buscar su código para validarlo (D4) [6]
- Registrar el uso de un beneficio [6]

**Reportes**

- Ventas por día, semana y mes
- Productos más vendidos
- Ocupación de reservas y tasa de no vino
- Cantidad de socios activos [6]

**Equipo**

- Ver qué hizo cada empleado (quién aceptó, rechazó, marcó) [8]

### Bloque 4 · Pedido para retirar

**Descubrir locales**

- Listado de locales publicados [2]
- Buscar por nombre y filtrar por tipo de cocina, etiquetas y abierto ahora [2]
- Ordenar por cercanía (ubicación del cliente) [2]
- Ver ficha del local: datos, horarios, ubicación, si acepta pedidos [2]

**Carta**

- Ver carta por categorías con fotos y precios [2]
- Ver detalle del producto con opciones y extras [2]
- Productos sin stock visibles pero no pedibles [2, 3]
- Precio especial para socios si aplica [6]

**Armar el pedido**

- Agregar al carrito con opciones, extras y nota
- Editar cantidades y quitar productos
- Carrito de un solo local a la vez
- Elegir horario de retiro: lo antes posible o más tarde [2]
- Validar que el local está abierto y recibiendo pedidos [2, 3]
- Aplicar beneficio de socio o cupón [6]
- Ver total con detalle

**Datos y pago**

- Pedir como invitado, sin cuenta (D1) [8]
- Nombre y teléfono para el retiro [8]
- Pagar con medio online [8]
- Reintentar si el pago falla, sin duplicar el pedido [8]
- Comprobante del pedido con número [8]

**Seguimiento**

- Pantalla de estado del pedido en tiempo real [7]
- Aviso cuando el local acepta, cuando está listo o si rechaza [3, 7, 8]
- Ver devolución en caso de rechazo [8]
- Código o número para mostrar al retirar [3]

**Después**

- Historial de pedidos del cliente [8]
- Repetir un pedido anterior
- Calificar el pedido (opcional, a definir)

### Bloque 5 · Reserva

**Elegir**

- Elegir local desde el listado o la ficha [2, 4]
- Elegir día en calendario (respeta anticipación mínima y máxima) [2]
- Elegir cantidad de personas [2]
- Ver horarios disponibles según mesas y turnos [2]
- Si no hay lugar, sugerir otros horarios o días
- Elegir sector si el local lo ofrece (salón, vereda) [2]
- Nota para el local (ocasión, necesidades)

**Datos y seña**

- Nombre, teléfono y email del que reserva [8]
- Avisar antes de pagar que la seña no se devuelve si cancela o no va (D2) [2]
- Pagar seña si el local la pide [2, 8]
- Reintentar si el pago de la seña falla [8]
- Aplicar beneficio de socio (ej. sin seña o prioridad) [6]

**Confirmación**

- Reserva queda Pendiente hasta que el local responda [3, 7]
- Confirmación automática opcional del local [2, 3]
- Aviso de confirmación o rechazo [3, 8]
- Devolución de seña si el local rechaza [3, 8]

**Antes de ir**

- Recordatorio el día de la reserva [8]
- Ver mis reservas [8]
- Modificar día, hora o personas (sujeto a disponibilidad)
- Cancelar la reserva; la seña queda para el local (D2) [7, 8]

**El día**

- Local marca Llegó o No vino [3, 7]
- Si no vino, la seña queda para el local (D2) [3, 8]
- Tolerancia de demora antes de liberar la mesa [2, 3]

### Bloque 6 · Hacerse socio

**Conocer**

- Ver qué locales tienen programa de socios [2, 4]
- Ver beneficios y condiciones de un local [2]
- Ver el precio mensual de la suscripción (D3) [2]

**Alta**

- Crear usuario o iniciar sesión [8]
- Aceptar términos del programa
- Pagar la suscripción mensual (D3) [8]
- Débito automático y renovación [8]
- Aviso de bienvenida con sus beneficios [8]

**Usar**

- Credencial de socio con QR y código en la app, para mostrar en el local (D4) [3]
- Ver beneficios disponibles y usados
- Aplicar beneficio en pedidos y reservas [4, 5]
- Aviso de beneficios nuevos o promociones del local [8]

**Gestionar**

- Ver mis membresías (puede ser socio de varios locales)
- Cambiar medio de pago [8]
- Cancelar la suscripción [8]
- Aviso de pago fallido y de vencimiento [8]

**Del lado del local**

- Lista de socios con estado (activo, vencido, cancelado) [3]
- Escanear el QR o buscar el código, validar el socio y registrar el uso del beneficio (D4) [3]
- Ver altas, bajas e ingresos por suscripciones [3]
- Enviar novedades a los socios [8]

### Bloque 7 · Estados del pedido y de la reserva

**Pedido**

- Estados: Pagado → En preparación → Listo → Retirado [3, 4]
- Salida: Rechazado (desde Pagado o En preparación) [3, 4]
- Estado previo Pago pendiente o Pago fallido hasta que se acredita [4, 8]
- Quién mueve cada estado: el sistema pasa a Pagado, el local hace el resto [3]
- Qué pasa si nunca se retira (no retirado, a definir) [3]
- Cancelación por parte del cliente: permitida o no, hasta qué estado

**Reserva**

- Estados: Pendiente → Confirmada → Llegó / No vino [3, 5]
- Salidas: Rechazada (por el local) o Cancelada (por cliente o local) [3, 5]
- Estado Seña pendiente si pide seña y todavía no se acreditó [5, 8]
- Vencimiento: Pendiente que el local no responde en X tiempo [3, 5]
- Pasar a No vino automático después de la tolerancia [3, 5]

**Reglas comunes**

- Transiciones permitidas definidas (no se puede saltear ni volver atrás)
- Cada cambio guarda fecha, hora y quién lo hizo [3]
- Cada cambio dispara el aviso que corresponde [8]
- Rechazo o cancelación del local disparan la devolución; si cancela el cliente o no va, la seña queda para el local (D2) [8]
- Estado visible igual para cliente y local, en tiempo real [3, 4, 5]

### Bloque 8 · Piezas compartidas (pagos, avisos, usuarios)

**Usuarios**

- Registro de cliente con email o Google [4, 5, 6]
- Compra como invitado, sin cuenta (D1) [4]
- Inicio de sesión, cierre y recuperar contraseña [2, 4, 5, 6]
- Perfil del cliente: nombre, teléfono, medios de pago guardados [4, 5, 6]
- Usuarios del local con roles y permisos [2, 3]
- Administrador de la plataforma (ver bloque 1) [1, 2]
- Borrar cuenta y datos personales

**Pagos**

Base: el repo `cobrada` (Franse0), que ya cobra con Mercado Pago en nombre de cada local. Entre paréntesis, de dónde sale: «cobrada» si se reutiliza, «nuevo» si cobrada no lo hace.

- Conectar la cuenta de Mercado Pago del local por OAuth (código + PKCE S256 + `state` de un uso que vence a los 10 minutos), con botón o QR (cobrada: `src/conexion-mp.js`, `src/rutas-oauth.js`) [2]
- Guardar los tokens del local cifrados (AES-256-GCM, atados al dueño); nunca llegan al navegador ni a los logs (cobrada: `src/cifrado.js`) [2]
- Renovar el token antes de que venza y, si Mercado Pago deja de aceptarlo, marcar «Hay que reconectar Mercado Pago» (cobrada) [2, 3]
- Una cuenta de Mercado Pago pertenece a un solo dueño (índice único) (cobrada) [1, 2]
- Cobro de pedido y de seña online con Checkout Pro, creado con el token del local: la plata entra directo a la cuenta del local (D5) (nuevo: cobrada cobra con QR en la caja) [4, 5]
- Al local le llega cada pago completo: la comisión de la plataforma no se descuenta en cada cobro (sin `marketplace_fee`) [3]
- Comisión de la plataforma calculada en el resumen del día del local, sobre lo cobrado (monto a definir) (nuevo) [1, 3]
- Local sin Mercado Pago: el cliente paga por transferencia a su CBU/alias y el local confirma que la recibió (D5) (nuevo) [2, 3]
- Cobro de suscripción mensual de socio con suscripción de Mercado Pago creada con el token del local (D3) (nuevo) [6]
- Abono de los locales a la plataforma, si se cobra: plan de suscripción de Mercado Pago sin programar, como cobrada (`docs/suscripcion-mercado-pago.md`) [1]
- Devolución total o parcial con la API de reembolsos y el token del local (nuevo: cobrada no devuelve) [3, 4, 5]
- Clave de idempotencia en cada cobro, para reintentar sin duplicar (cobrada) [4, 5]
- Webhooks: firma `x-signature` (HMAC-SHA256), respuesta inmediata, no creerle al cuerpo y volver a pedir el pago con el token del local, reintentos; aviso de permiso revocado (cobrada: `src/webhooks-mp.js`)
- Desglose de cada pago: bruto, comisión de Mercado Pago, retenciones y neto (cobrada: `desgloseDePago` en `src/mercadopago.js`) [3]
- Registro de todos los movimientos [3]
- Pruebas con un simulador de Mercado Pago, nunca la API real (cobrada: `pruebas/mock-mp.mjs`)

**Avisos**

- Canal: email, push o WhatsApp (a definir)
- Pedido aceptado, listo o rechazado [4, 7]
- Reserva confirmada, rechazada, recordatorio y cancelada [5, 7]
- Suscripción: bienvenida, pago fallido, vencimiento [6]
- Aviso al local de pedido o reserva nueva [3]
- Plantillas de mensajes editables

**Hecho en código (2026-12-10)**

- Conectar Mercado Pago del local por OAuth (`state` firmado que vence a los 15 minutos, solo el dueño), tokens cifrados con AES-256-GCM y renovación automática: `src/lib/mercadopago.ts`, `src/lib/cifrado.ts`, `/local/cobro`.
- Checkout Pro con el token del local para pedido y seña, sin `marketplace_fee`. Aviso (`/api/mp/aviso`) con firma `x-signature`: vuelve a pedir el pago a Mercado Pago, controla local y monto, y no acredita dos veces.
- Socio: débito automático mensual (preapproval); cada cuota cobrada extiende un mes. Si no llega en 10 días, vence. Cancelar también lo cancela en Mercado Pago.
- Devoluciones reales con la API de reembolsos y clave de idempotencia. Si Mercado Pago no responde, el pago queda aprobado para devolverlo a mano.
- Avisos al cliente desde el WhatsApp de cada local (decisión D8): en el pedido listo y en la reserva confirmada, rechazada o cancelada hay un botón que abre WhatsApp con el mensaje y el link de seguimiento ya escritos. La plataforma no tiene WhatsApp propio.
- Recuperar la clave por mail (Resend): link de 1 hora y un solo uso, sin decir si el mail existe; cierra las sesiones abiertas.
- Comisión por día y por local en `/admin/comisiones` (cron `POST /api/cron/comisiones` de madrugada), con «Marcar cobrada» y lo que falta cobrar.

**Queda para después**

- Pago por transferencia del cliente con confirmación del local (hoy el local sin Mercado Pago no cobra online).
- PKCE en la conexión, aviso de permiso revocado y «Hay que reconectar Mercado Pago».
- Desglose de cada pago (comisión de Mercado Pago, retenciones y neto).
- Probar en el sandbox de Mercado Pago el aviso de cuota de suscripción (`subscription_authorized_payment`): la forma de la respuesta sale de la documentación y no la probé contra Mercado Pago.
- Registro con Google, perfil con medios de pago guardados, borrar cuenta, plantillas de mensajes editables, aviso al local de pedido nuevo (hoy lo ve en pantalla con sonido), términos y privacidad.

**Comunes**

- Términos y condiciones y política de privacidad
- Zona horaria y moneda (ARS)
- Registro de actividad para soporte

## Preguntas abiertas

| # | Pregunta | Bloque | Respuesta |
|---|----------|--------|-----------|
| P1 | ¿Hace falta cuenta para pedir? | 4 | No. Se pide como invitado. |
| P2 | Si cancela antes de ir, ¿se devuelve la seña? | 5 | No, se la queda el local. |
| P3 | Si no vino, ¿el local se queda con la seña? | 5 | Sí, se la queda el local. |
| P4 | ¿La suscripción se paga? ¿Cada cuánto? | 6 | Sí, se paga mensual. |
| P5 | ¿Cómo comprueba el local que alguien es socio? | 6 | El socio muestra su credencial con QR en la app y el local la escanea o busca su código para validarla. |
| P6 | ¿Alguien revisa al local antes de publicarlo? | 2 | No. Aparece en la app al publicarse; los locales se venden en persona, así que ya se los conoce. |
| P7 | ¿Cuándo y cómo le llega la plata al local? | 3 | Por Mercado Pago o transferencia. |

## Decisiones

- D1 · Para pedir no hace falta cuenta: compra como invitado con nombre y teléfono (P1).
- D2 · Si el cliente cancela la reserva o no va, la seña queda para el local. Solo se devuelve si el local rechaza o cancela (P2, P3).
- D3 · La suscripción de socio se paga y es mensual, con renovación automática (P4).
- D4 · El socio se valida con una credencial QR en la app; el local la escanea o busca el código (P5).
- D5 · La plata le llega al local por Mercado Pago o transferencia (P7).
- D6 · El local se publica directo, sin revisión previa: se venden en persona y ya se los conoce (P6).
- D7 · Por ahora un local por dueño. Varios locales por dueño queda para más adelante.
- D8 · Los avisos al cliente salen del WhatsApp de cada local (botón con el mensaje armado), no de un WhatsApp oficial de la app: el local tiene comunicación directa con su cliente y la plataforma no paga plantillas.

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
- 2026-12-10 · Se suma el Panel de administrador como bloque 1, a pedido de Francisco: es la primera parte. Los demás bloques corren un número (Alta del local pasa a 2, …, Piezas compartidas a 8). Las líneas anteriores del registro usan la numeración vieja.
- 2026-12-10 · Pagos del bloque 8 revisados contra `cobrada`: se reutiliza la conexión OAuth, los tokens cifrados, la renovación, los webhooks, la idempotencia y el desglose; es nuevo el cobro online con Checkout Pro, la comisión, las devoluciones, la suscripción de socio y la transferencia.
- 2026-12-10 · Un local por dueño por ahora; varios locales por dueño queda para más adelante. La comisión de la plataforma no se descuenta en cada pago: se calcula en el resumen del día.
- 2026-12-10 · Bloque 1 (Panel de administrador) en código: Next.js 16 + Prisma (SQLite en desarrollo) en `web/`. Pagos y reportes de pedidos, reservas y socios quedan para cuando existan esos bloques.
- 2026-12-10 · Maquetas de las tres caras (admin, cliente y local) en el estilo "Comanda", pensadas para celular. Bloque 1 con pruebas (`npm test` en `web/`): reglas en `src/lib/admin-service.ts`, publicar pide dirección, teléfono y dueño activo, pausar pide motivo. Pantallas del panel rehechas con ese estilo.
- 2026-12-10 · Bloque 2 (Alta del local) en código: clave propia al primer ingreso, datos y horarios, carta (categorías, productos, stock, aumento en lote), mesas y seña, club, cobro y equipo; publicar pide datos, carta, horarios y cobro. Quedan para después: verificar email, mapa, fotos, variantes y extras, turnos y bloqueos de fecha, conexión real con Mercado Pago (bloque 8).
- 2026-12-10 · Bloque 3 (Día a día del local) en código: pedidos con alerta y refresco, reservas por día con mesas, caja del día con CSV, permisos por rol (cocina, caja). Estados y transiciones del bloque 7 en `src/lib/estados.ts`. Los avisos y devoluciones reales quedan enganchados para el bloque 8. Socios en el local pasa al bloque 6. Quedan para después: imprimir comanda y reportes semanales.
- 2026-12-10 · Bloque 4 (Pedido para retirar) en código: locales publicados con abierto ahora (horarios que pasan la medianoche), carta con carrito, pedido como invitado (D1), precio puesto por el servidor, pago simulado con reintento sin duplicar y seguimiento en vivo con número. Quedan para después: opciones y extras, retiro programado, cercanía, cupones y precio de socio.
- 2026-12-10 · Bloque 5 (Reserva) en código: disponibilidad por mesas (una reserva ocupa 2 horas), sugerencia de otros horarios, 30 min a 30 días de anticipación, seña fija o por persona con pago simulado, link de la reserva sin cuenta y cancelación del cliente (seña queda para el local, D2). Quedan para después: turnos configurables, bloquear fechas y vencimiento de pendientes (bloque 7).
- 2026-12-10 · Bloque 6 (Hacerse socio) en código: cuenta de cliente, suscripción mensual con pago simulado y renovación diaria por cron (D3), credencial QR con código de 6 letras (D4), validación en el local escaneando o escribiendo el código, uso de beneficios con quién lo registró, cancelación que vale hasta fin de mes. Quedan para después: condiciones por día y topes de cada beneficio, precio especial de socio en la carta.
- 2026-12-10 · Bloque 7 (Estados) en código: transiciones en `src/lib/estados.ts` (desde el bloque 3), historial con quién y cuándo, y vencimientos automáticos por cron. Quedan a definir por Francisco: qué pasa con un pedido Listo que nunca se retira, y si el cliente puede cancelar un pedido pagado (hoy no puede).
- 2026-12-10 · Bloque 8 (Piezas compartidas) en código: Mercado Pago real por local (conectar, Checkout Pro, débito de socios, avisos firmados, devoluciones), avisos por WhatsApp, recuperar clave por mail y comisión diaria. Las pruebas usan un fetch simulado, nunca la API real.
- 2026-12-10 · Avisos al cliente: pasan al WhatsApp de cada local con un botón y el mensaje armado (D8). Se sacó el envío por WhatsApp de la plataforma.
- 2026-12-20 · Bloques 2 y 4: coordenadas de cada local con Nominatim (del lado del servidor, al dar de alta o al cambiar la dirección; si no la encuentra, queda sin coordenadas) y mapa de locales en `/mapa` con Leaflet y OpenStreetMap. Probado con un local de prueba en Av. Roca 1200, General Roca.
