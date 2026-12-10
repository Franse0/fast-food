# Fast food · web

App de los locales gastronómicos. Por ahora tiene el **bloque 1: Panel de administrador** (ver `ESTADO.md` en la raíz).

## Stack

- Next.js 16 (App Router, Server Actions) + TypeScript + Tailwind
- Prisma 6. En desarrollo usa SQLite; para producción se cambia el `provider` a `postgresql`.
- Sesiones propias: cookie httpOnly con token aleatorio y la sesión guardada en la base (hash del token). Contraseñas con bcrypt.

## Arrancar en local

```bash
cd web
npm install
cp .env.example .env
npx prisma migrate dev
npm run crear-admin -- tu@email.com "Tu nombre" "una-clave-de-8+"
npm run dev
```

Entrá a http://localhost:3000/ingresar con ese usuario. Está pensada para el celular.

Pruebas: `npm test` (usan su propia base, `prisma/test.db`). Las reglas del panel están en `src/lib/admin-service.ts`.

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
- `/l/<local>`: carta con carrito de un solo local; `/l/<local>/pedido`: nombre y teléfono, sin cuenta, y pago.
- `/p/<token>`: seguimiento del pedido en vivo, con el número para retirar y reintento si el pago falla.
- `/l/<local>/reservar`: día, hora y personas; si no hay mesa sugiere otros horarios; seña si el local la pide. `/r/<token>`: estado de la reserva y cancelar (si cancela el cliente, la seña queda para el local).
- Club de socios: `/l/<local>/socio` (cuenta de cliente en `/cuenta/crear`), `/socio` con la credencial QR, y `/local/socios` para que el local escanee o busque el código y registre beneficios.
- Vencimientos: `POST /api/cron/vencimientos` cada 5 minutos (mismo header). Reserva pendiente sin respuesta a la hora: se rechaza y devuelve la seña; seña sin pagar en 30 min: se cancela; confirmada sin Llegó 30 min después: No vino; pedido sin pagar en 1 hora: pago fallido.
- Renovación mensual: `POST /api/cron/renovar` con `Authorization: Bearer $CRON_SECRET`, una vez por día.
- Pagos: hasta que esté Mercado Pago (bloque 8), fuera de producción se usa un pago simulado (`/pago/simulado/...`). En producción se puede forzar con `PAGOS_SIMULADOS=1`.

Jerarquía: administrador → locales (un dueño por local, por ahora) → clientes de cada local.
