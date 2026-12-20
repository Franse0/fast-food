# Fast food · web

App de los locales gastronómicos. Por ahora tiene el **bloque 1: Panel de administrador** (ver `ESTADO.md` en la raíz).

## Stack

- Next.js 16 (App Router, Server Actions) + TypeScript + Tailwind
- Prisma 6. En desarrollo usa SQLite; para producción se cambia el `provider` a `postgresql`.
- Sesiones propias: cookie httpOnly con token aleatorio y la sesión guardada en la base (hash del token). Contraseñas con bcrypt.

## Arrancar en local

Sirve igual en Windows (cmd o PowerShell), Mac y Linux:

```bash
cd web
npm install
npm run preparar
npm run crear-admin -- tu@email.com "Tu nombre" "una-clave-de-8+"
npm run dev
```

`npm run preparar` crea el `.env` desde `.env.example` (si no está) y la base.

Entrá a http://localhost:3000/ingresar con ese usuario. Está pensada para el celular.

Pruebas: `npm test` (usan su propia base, `prisma/test.db`). Antes de juntar en main: `npm run verificar` (tipos, lint y build de producción). Las reglas del panel están en `src/lib/admin-service.ts`.

## Qué hay

- `/ingresar`: ingreso y salida.
- `/admin`: resumen de locales y usuarios.
- `/admin/locales`: lista con búsqueda y filtro por estado; alta de un local con su dueño (contraseña temporal); ficha para editar datos, publicar (pide dirección, teléfono y dueño activo), pausar con motivo obligatorio, comisión propia, notas internas, resetear la clave del dueño y ver la actividad.
- `/admin/usuarios`: buscar, filtrar por tipo, bloquear o reactivar, resetear clave de dueños.
- `/admin/mas`: comisiones, administradores, actividad y salir.
- `/admin/comisiones`: comisión general y locales con comisión propia.
- `/admin/administradores`: sumar administradores.
- `/admin/actividad`: registro de quién hizo qué.

- `/clave`: quien entra con clave temporal elige la suya.
- `/local`: el dueño (o encargado) arma su local: datos y horarios, carta con stock y aumento en lote, mesas y seña, club de socios, cuenta de cobro (Mercado Pago o transferencia) y equipo (encargado, cocina, caja). Se publica solo cuando tiene datos, carta, horarios y cobro.

- `/local/pedidos`: pedidos que entran (se refresca solo y suena), aceptar, listo, retirado, rechazar con motivo (devuelve el pago), ajustar tiempo e historial.
- `/local/reservas`: agenda por día, confirmar con mesa, rechazar, llegó / no vino, cancelar desde el local (devuelve la seña) y cargar a mano.
- `/local/caja`: lo cobrado en el día por Mercado Pago y transferencia, devoluciones, comisión y movimientos en CSV.
- Cocina ve solo pedidos; caja ve pedidos, reservas y caja.

- `/`: el cliente ve los locales publicados (buscar, abiertos ahora) y sus pedidos del día.
- `/mapa`: mapa (Leaflet + OpenStreetMap) con los locales publicados que tienen coordenadas; cada marcador lleva el nombre y el link al local. Las coordenadas se buscan en Nominatim del lado del servidor al dar de alta el local o al cambiarle la dirección (`src/lib/geocodificar.ts`, como mucho 1 pedido por segundo); si no la encuentra, el local queda sin coordenadas y no aparece en el mapa.
- `/l/<local>`: carta con carrito de un solo local; `/l/<local>/pedido`: nombre y teléfono, sin cuenta, y pago.
- `/p/<token>`: seguimiento del pedido en vivo, con el número para retirar y reintento si el pago falla.
- `/l/<local>/reservar`: día, hora y personas; si no hay mesa sugiere otros horarios; seña si el local la pide. `/r/<token>`: estado de la reserva y cancelar (si cancela el cliente, la seña queda para el local).
- Club de socios: `/l/<local>/socio` (cuenta de cliente en `/cuenta/crear`), `/socio` con la credencial QR, y `/local/socios` para que el local escanee o busque el código y registre beneficios.
- Vencimientos: `POST /api/cron/vencimientos` cada 5 minutos (mismo header). Reserva pendiente sin respuesta a la hora: se rechaza y devuelve la seña; seña sin pagar en 30 min: se cancela; confirmada sin Llegó 30 min después: No vino; pedido sin pagar en 1 hora: pago fallido.
- Renovación mensual: `POST /api/cron/renovar` con `Authorization: Bearer $CRON_SECRET`, una vez por día.
- Pagos: en producción, Checkout Pro de Mercado Pago con la cuenta de cada local (el dueño la conecta en `/local/cobro`). Hace falta `CLAVE_CIFRADO`, `APP_URL`, `MP_CLIENT_ID`, `MP_CLIENT_SECRET` y `MP_WEBHOOK_SECRET`; el aviso de Mercado Pago va a `/api/mp/aviso` (lo arma solo cada preferencia). Fuera de producción, o con `PAGOS_SIMULADOS=1`, se usa un pago simulado (`/pago/simulado/...`).
- Avisos al cliente: los manda cada local desde su propio WhatsApp. En el pedido y la reserva hay un botón que abre WhatsApp con el mensaje armado.
- Mails (recuperar clave): `POST /api/cron/avisos` cada minuto, con `RESEND_API_KEY` y `MAIL_FROM`. Sin configurar, esperan.
- Comisión del día: `POST /api/cron/comisiones` una vez por día, de madrugada. Se ve y se marca cobrada en `/admin/comisiones`.
- Clave olvidada: `/clave/olvide` manda un link por mail que vence en 1 hora.

Jerarquía: administrador → locales (un dueño por local, por ahora) → clientes de cada local.
