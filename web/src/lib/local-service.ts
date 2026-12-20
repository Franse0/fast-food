// Reglas del alta del local (bloque 2): lo que arma el dueño o el encargado.
// Todo recibe el id del local y solo toca datos de ese local.
import { z } from "zod";
import { db } from "./db";
import { hashPassword, temporaryPassword } from "./passwords";
import { logActivity } from "./activity";
import { precioConAumento } from "./precios";
import { esLinkMaps } from "./mapa";
import { coordenadasDe } from "./geocodificar";
import { mismaCategoria } from "./ofertas";
import { leerVariantes, precioDeVenta, variantesSchema, type Variantes } from "./variantes";

type Err = { error: string };
type Ok = { ok: string };
const err = (error: string): Err => ({ error });
const primerError = (e: z.ZodError) => err(e.issues[0].message);

const texto = (max: number, msg: string) => z.string().trim().min(1, msg).max(max);
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const pesos = (msg: string) => z.number({ error: "Poné el precio." }).int(msg).positive(msg).max(10_000_000, msg);

function log(actorId: string, action: string, restaurantId: string, detail?: string) {
  return logActivity({ actorId, action, entity: "local", entityId: restaurantId, detail });
}

// ---------- Acceso ----------

export async function cambiarClaveInicial(userId: string, nueva: string) {
  if (typeof nueva !== "string" || nueva.length < 8) return err("La contraseña tiene que tener 8 caracteres o más.");
  if (nueva.length > 200) return err("La contraseña es demasiado larga.");
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(nueva), mustChangePassword: false } });
  await logActivity({ actorId: userId, action: "cambiar_clave", entity: "usuario", entityId: userId });
  return { ok: "Listo, ya tenés tu contraseña." } as Ok;
}

// ---------- Datos ----------

const datosSchema = z.object({
  name: texto(80, "Poné el nombre del local."),
  address: opcional(160),
  mapsUrl: opcional(500).refine((v) => v === null || esLinkMaps(v), "Pegá un link de Google Maps (Compartir → Copiar link)."),
  phone: opcional(40),
  description: opcional(500),
  cuisine: opcional(80),
  prepMinutes: z.number({ error: "Poné el tiempo de preparación." }).int("Los minutos van sin decimales.").min(5, "Mínimo 5 minutos.").max(180, "Máximo 180 minutos."),
});

export async function guardarDatos(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = datosSchema.safeParse(input);
  if (!p.success) return primerError(p.error);
  const antes = await db.restaurant.findUnique({ where: { id: restaurantId }, select: { address: true } });
  // Solo se vuelve a buscar en el mapa si cambió la dirección.
  const coords = antes && antes.address !== p.data.address ? await coordenadasDe(p.data.address) : {};
  await db.restaurant.update({ where: { id: restaurantId }, data: { ...p.data, ...coords } });
  await log(actorId, "local_datos", restaurantId);
  return { ok: "Datos guardados." } as Ok;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function leerHorarios(json: string | null): string[] {
  try {
    const v = JSON.parse(json ?? "");
    if (Array.isArray(v) && v.length === 7) return v.map(String);
  } catch {}
  return ["", "", "", "", "", "", ""];
}

export async function guardarHorarios(actorId: string, restaurantId: string, dias: string[]) {
  if (!Array.isArray(dias) || dias.length !== 7) return err("Faltan días en el horario.");
  const limpios = dias.map((d) => String(d ?? "").replace(/\s/g, ""));
  const mal = limpios.findIndex((d) => d !== "" && !HORA.test(d));
  if (mal >= 0) return err(`${DIAS[mal]}: usá el formato 20:00-00:00, o dejalo vacío si está cerrado.`);
  await db.restaurant.update({ where: { id: restaurantId }, data: { openingHours: JSON.stringify(limpios) } });
  await log(actorId, "local_horarios", restaurantId);
  return { ok: "Horarios guardados." } as Ok;
}

export async function cambiarPedidosAbiertos(actorId: string, restaurantId: string, abiertos: boolean) {
  await db.restaurant.update({ where: { id: restaurantId }, data: { ordersOpen: abiertos } });
  await log(actorId, abiertos ? "local_abrir_pedidos" : "local_pausar_pedidos", restaurantId);
  return { ok: abiertos ? "Pedidos abiertos." : "Pedidos en pausa." } as Ok;
}

// ---------- Carta ----------

export async function crearCategoria(actorId: string, restaurantId: string, nombre: string) {
  const p = texto(60, "Poné el nombre de la categoría.").safeParse(nombre);
  if (!p.success) return primerError(p.error);
  const position = await db.category.count({ where: { restaurantId } });
  const cat = await db.category.create({ data: { restaurantId, name: p.data, position } });
  await log(actorId, "carta_categoria", restaurantId, cat.name);
  return { ok: "Categoría creada.", id: cat.id };
}

// "Qué ofrece": cada cosa tocada se suma como categoría de la carta, salvo las que ya están
// (singular o plural, mayúsculas y acentos dan lo mismo: ver lib/ofertas.ts).
export async function sumarCategorias(actorId: string, restaurantId: string, nombres: string[]) {
  const existentes = await db.category.findMany({ where: { restaurantId }, select: { name: true } });
  const ya = existentes.map((c) => c.name);
  const nuevas: string[] = [];
  for (const n of nombres) {
    const limpio = String(n ?? "").trim().slice(0, 60);
    if (!limpio || ya.some((x) => mismaCategoria(x, limpio))) continue;
    ya.push(limpio);
    nuevas.push(limpio);
  }
  if (!nuevas.length) return { ok: "Ya estaba todo en la carta." } as Ok;
  let position = existentes.length;
  for (const name of nuevas) {
    await db.category.create({ data: { restaurantId, name, position: position++ } });
    await log(actorId, "carta_categoria", restaurantId, name);
  }
  return { ok: `Sumamos a la carta: ${nuevas.join(", ")}.` } as Ok;
}

// "Qué ofrece": sacar categorías. Solo se borran las vacías; las que tienen productos quedan y se avisa,
// así no se pierden productos sin querer (se mueven o se borran desde la carta).
export async function quitarCategorias(actorId: string, restaurantId: string, nombres: string[]) {
  const cats = await db.category.findMany({ where: { restaurantId }, include: { _count: { select: { products: true } } } });
  const elegidas = cats.filter((c) => nombres.some((n) => String(n ?? "").trim() && mismaCategoria(c.name, String(n))));
  const conProductos = elegidas.filter((c) => c._count.products > 0);
  const vacias = elegidas.filter((c) => c._count.products === 0);
  if (vacias.length) {
    await db.category.deleteMany({ where: { restaurantId, id: { in: vacias.map((c) => c.id) } } });
    for (const c of vacias) await log(actorId, "carta_categoria_borrar", restaurantId, c.name);
  }
  if (conProductos.length) {
    const lista = conProductos.map((c) => `${c.name} (${c._count.products} ${c._count.products === 1 ? "producto" : "productos"})`).join(", ");
    return err(`${vacias.length ? `Sacamos ${vacias.map((c) => c.name).join(", ")}. ` : ""}No se puede sacar ${lista}: primero mové o borrá sus productos en la carta.`);
  }
  return { ok: vacias.length ? `Sacamos de la carta: ${vacias.map((c) => c.name).join(", ")}.` : "No había nada para sacar." } as Ok;
}

const productoSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, "Elegí una categoría."),
  name: texto(80, "Poné el nombre del producto."),
  description: opcional(300),
  price: pesos("El precio va en pesos, sin centavos, y mayor a cero."),
  tags: opcional(120),
  hidden: z.boolean().optional(),
});

export async function guardarProducto(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  // Con variantes, el precio del producto es el de la más barata (lo usan el carrito y los pedidos por ahora).
  let variantes: Variantes | null = null;
  if (input.variantes) {
    if (typeof input.variantes !== "object") return err("No se pudieron leer las variantes. Probá de nuevo.");
    const v = variantesSchema.safeParse(input.variantes);
    if (!v.success) return primerError(v.error);
    variantes = v.data;
  }
  const p = productoSchema.safeParse(variantes ? { ...input, price: precioDeVenta(variantes) } : input);
  if (!p.success) return primerError(p.error);
  const { id, ...resto } = p.data;
  const data = { ...resto, variants: variantes ? JSON.stringify(variantes) : null };
  const cat = await db.category.findFirst({ where: { id: data.categoryId, restaurantId } });
  if (!cat) return err("Esa categoría no es de tu carta.");
  if (id) {
    const actual = await db.product.findFirst({ where: { id, restaurantId } });
    if (!actual) return err("Ese producto no es de tu carta.");
    await db.product.update({ where: { id }, data });
    await log(actorId, "carta_producto", restaurantId, data.name);
    return { ok: "Producto guardado.", id };
  }
  const position = await db.product.count({ where: { categoryId: cat.id } });
  const prod = await db.product.create({ data: { ...data, restaurantId, position } });
  await log(actorId, "carta_producto", restaurantId, prod.name);
  return { ok: "Producto creado.", id: prod.id };
}

export async function cambiarSoloLectura(actorId: string, restaurantId: string, productId: string, soloLectura: boolean) {
  const r = await db.product.updateMany({ where: { id: productId, restaurantId }, data: { soloLectura } });
  if (r.count === 0) return err("Ese producto no es de tu carta.");
  await log(actorId, soloLectura ? "carta_solo_lectura" : "carta_a_la_venta", restaurantId);
  return { ok: soloLectura ? "Queda solo para ver." : "Vuelve a estar a la venta." } as Ok;
}

export async function cambiarStock(actorId: string, restaurantId: string, productId: string, inStock: boolean) {
  const r = await db.product.updateMany({ where: { id: productId, restaurantId }, data: { inStock } });
  if (r.count === 0) return err("Ese producto no es de tu carta.");
  await log(actorId, inStock ? "carta_hay_stock" : "carta_sin_stock", restaurantId);
  return { ok: inStock ? "Hay stock." : "Sin stock." } as Ok;
}

export async function borrarProducto(actorId: string, restaurantId: string, productId: string) {
  const r = await db.product.deleteMany({ where: { id: productId, restaurantId } });
  if (r.count === 0) return err("Ese producto no es de tu carta.");
  await log(actorId, "carta_borrar_producto", restaurantId);
  return { ok: "Producto borrado." } as Ok;
}

// Aumento en lote: redondea cada precio a $10.
function conAumento(v: Variantes | null, pct: number) {
  return v ? JSON.stringify({ ...v, items: v.items.map((i) => ({ ...i, precio: precioConAumento(i.precio, pct) })) }) : null;
}

export async function subirPrecios(actorId: string, restaurantId: string, pct: number) {
  if (!Number.isFinite(pct) || pct <= 0 || pct > 200) return err("El aumento va de 0,1 a 200 %.");
  const productos = await db.product.findMany({ where: { restaurantId } });
  await db.$transaction(
    productos.map((p) =>
      db.product.update({
        where: { id: p.id },
        data: {
          price: precioConAumento(p.price, pct),
          variants: conAumento(leerVariantes(p.variants), pct),
        },
      }),
    ),
  );
  await log(actorId, "carta_subir_precios", restaurantId, `${pct} %`);
  return { ok: `Subiste ${productos.length} precios un ${pct.toLocaleString("es-AR")} %.` } as Ok;
}

// Cambia un lugar el orden de un producto (dentro de su categoría) o de una categoría.
// Renumera todo de 0 en adelante, así las posiciones repetidas o con huecos quedan prolijas.
export async function moverEnCarta(actorId: string, restaurantId: string, tipo: "producto" | "categoria", id: string, dir: "arriba" | "abajo") {
  const lista =
    tipo === "categoria"
      ? await db.category.findMany({ where: { restaurantId }, orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } })
      : await (async () => {
          const p = await db.product.findFirst({ where: { id, restaurantId }, select: { categoryId: true } });
          if (!p) return null;
          return db.product.findMany({ where: { categoryId: p.categoryId }, orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } });
        })();
  const i = lista?.findIndex((x) => x.id === id) ?? -1;
  if (!lista || i < 0) return err(tipo === "categoria" ? "Esa categoría no es de tu carta." : "Ese producto no es de tu carta.");
  const j = dir === "arriba" ? i - 1 : i + 1;
  if (j < 0 || j >= lista.length) return { ok: "Ya está en ese lugar." } as Ok;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  await db.$transaction(
    lista.map((x, position) =>
      tipo === "categoria" ? db.category.update({ where: { id: x.id }, data: { position } }) : db.product.update({ where: { id: x.id }, data: { position } }),
    ),
  );
  await log(actorId, "carta_ordenar", restaurantId);
  return { ok: "Orden guardado." } as Ok;
}

// ---------- Mesas y seña ----------

const mesaSchema = z.object({
  name: texto(40, "Poné un nombre o número de mesa."),
  seats: z.number({ error: "Poné para cuántas personas es la mesa." }).int("Personas sin decimales.").min(1, "La mesa es de 1 a 30 personas.").max(30, "La mesa es de 1 a 30 personas."),
  sector: opcional(40),
});

export async function guardarMesa(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = mesaSchema.safeParse(input);
  if (!p.success) return primerError(p.error);
  await db.diningTable.create({ data: { ...p.data, restaurantId } });
  await log(actorId, "mesas_agregar", restaurantId, p.data.name);
  return { ok: "Mesa agregada." } as Ok;
}

// Alta de varias mesas de una vez, todas del mismo sector. Todo o nada.
const loteMesasSchema = z.object({
  mesas: z.array(z.object({ name: mesaSchema.shape.name, seats: mesaSchema.shape.seats }), { error: "No se pudieron leer las mesas. Probá de nuevo." })
    .min(1, "Elegí cuántas mesas agregar.")
    .max(40, "Hasta 40 mesas por vez."),
  sector: opcional(40),
});

export async function guardarMesas(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = loteMesasSchema.safeParse(input);
  if (!p.success) return primerError(p.error);
  const clave = (n: string) => n.trim().toLowerCase();
  const nombres = p.data.mesas.map((m) => clave(m.name));
  if (new Set(nombres).size !== nombres.length) return err("Hay dos mesas con el mismo nombre.");
  const existentes = await db.diningTable.findMany({ where: { restaurantId }, select: { name: true } });
  const repetida = existentes.find((m) => nombres.includes(clave(m.name)));
  if (repetida) return err(`Ya tenés una mesa llamada ${repetida.name}.`);
  await db.diningTable.createMany({ data: p.data.mesas.map((m) => ({ ...m, sector: p.data.sector, restaurantId })) });
  await log(actorId, "mesas_agregar", restaurantId, p.data.mesas.map((m) => m.name).join(", "));
  const n = p.data.mesas.length;
  return { ok: n === 1 ? `Agregaste ${p.data.mesas[0].name}.` : `Agregaste ${n} mesas.` } as Ok;
}

export async function editarMesa(actorId: string, restaurantId: string, mesaId: string, input: Record<string, unknown>) {
  const p = mesaSchema.safeParse(input);
  if (!p.success) return primerError(p.error);
  const mesa = await db.diningTable.findFirst({ where: { id: mesaId, restaurantId } });
  if (!mesa) return err("Esa mesa no es de tu local.");
  const otras = await db.diningTable.findMany({ where: { restaurantId, id: { not: mesaId } }, select: { name: true } });
  if (otras.some((m) => m.name.trim().toLowerCase() === p.data.name.trim().toLowerCase())) return err(`Ya tenés una mesa llamada ${p.data.name}.`);
  await db.diningTable.update({ where: { id: mesaId }, data: { ...p.data, sector: p.data.sector ?? null } });
  await log(actorId, "mesas_editar", restaurantId, p.data.name);
  return { ok: "Mesa guardada." } as Ok;
}

export async function borrarMesa(actorId: string, restaurantId: string, mesaId: string) {
  const r = await db.diningTable.deleteMany({ where: { id: mesaId, restaurantId } });
  if (r.count === 0) return err("Esa mesa no es de tu local.");
  await log(actorId, "mesas_borrar", restaurantId);
  return { ok: "Mesa borrada." } as Ok;
}

export const DURACIONES_RESERVA = [60, 90, 120, 150, 180, 240];

export async function guardarDuracionReserva(actorId: string, restaurantId: string, minutos: number) {
  if (!DURACIONES_RESERVA.includes(minutos)) return err("Elegí cuánto dura cada reserva.");
  await db.restaurant.update({ where: { id: restaurantId }, data: { reservationMinutes: minutos } });
  await log(actorId, "reserva_duracion", restaurantId, `${minutos} min`);
  return { ok: "Tiempo de reserva guardado." } as Ok;
}

export async function guardarSena(actorId: string, restaurantId: string, input: { mode: string; amount?: number | null }) {
  if (!["NONE", "PER_PERSON", "FIXED"].includes(input.mode)) return err("Elegí si pedís seña.");
  let amount: number | null = null;
  if (input.mode !== "NONE") {
    const p = pesos("Poné el monto de la seña en pesos.").safeParse(input.amount);
    if (!p.success) return primerError(p.error);
    amount = p.data;
  }
  await db.restaurant.update({ where: { id: restaurantId }, data: { depositMode: input.mode, depositAmount: amount } });
  await log(actorId, "local_sena", restaurantId, input.mode);
  return { ok: "Seña guardada." } as Ok;
}

// ---------- Club de socios ----------

export async function guardarClub(actorId: string, restaurantId: string, input: { enabled: boolean; price?: number | null }) {
  let price: number | null = null;
  if (input.enabled) {
    const p = pesos("Poné el precio mensual en pesos.").safeParse(input.price);
    if (!p.success) return primerError(p.error);
    price = p.data;
  }
  await db.restaurant.update({ where: { id: restaurantId }, data: { clubEnabled: input.enabled, clubPrice: price } });
  await log(actorId, "club_config", restaurantId);
  return { ok: "Club guardado." } as Ok;
}

export async function agregarBeneficio(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = z.object({ title: texto(80, "Poné el beneficio."), detail: opcional(200) }).safeParse(input);
  if (!p.success) return primerError(p.error);
  await db.benefit.create({ data: { ...p.data, restaurantId } });
  await log(actorId, "club_beneficio", restaurantId, p.data.title);
  return { ok: "Beneficio agregado." } as Ok;
}

export async function borrarBeneficio(actorId: string, restaurantId: string, id: string) {
  const r = await db.benefit.deleteMany({ where: { id, restaurantId } });
  if (r.count === 0) return err("Ese beneficio no es de tu local.");
  return { ok: "Beneficio borrado." } as Ok;
}

// ---------- Cobro ----------

export async function guardarCobro(
  actorId: string,
  restaurantId: string,
  input: { method: string; alias?: string | null; holder?: string | null; taxId?: string | null },
) {
  if (input.method === "MP") {
    await db.restaurant.update({ where: { id: restaurantId }, data: { payoutMethod: "MP" } });
  } else if (input.method === "TRANSFER") {
    const alias = (input.alias ?? "").trim();
    const holder = (input.holder ?? "").trim();
    const taxId = (input.taxId ?? "").replace(/\D/g, "");
    if (!/^(\d{22}|[a-zA-Z0-9.\-]{6,20})$/.test(alias)) return err("Poné un alias (6 a 20 letras, números o puntos) o un CBU de 22 números.");
    if (holder.length < 2 || holder.length > 80) return err("Poné el titular de la cuenta.");
    if (taxId.length !== 11) return err("El CUIT tiene 11 números.");
    await db.restaurant.update({
      where: { id: restaurantId },
      data: { payoutMethod: "TRANSFER", payoutAlias: alias, payoutHolder: holder, taxId },
    });
  } else {
    return err("Elegí Mercado Pago o transferencia.");
  }
  await log(actorId, "local_cobro", restaurantId, input.method);
  return { ok: "Cobro guardado." } as Ok;
}

// ---------- Equipo ----------

export const ROLES_EQUIPO: Record<string, string> = { MANAGER: "Encargado", KITCHEN: "Cocina", CASHIER: "Caja" };

export async function sumarEmpleado(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = z
    .object({
      name: texto(80, "Poné el nombre."),
      email: z.string().trim().toLowerCase().pipe(z.email("El email no es válido.")),
      role: z.enum(Object.keys(ROLES_EQUIPO) as [string, ...string[]], "Elegí un rol."),
    })
    .safeParse(input);
  if (!p.success) return primerError(p.error);
  if (await db.user.findUnique({ where: { email: p.data.email } })) return err("Ya hay un usuario con ese email.");
  const tempPassword = temporaryPassword();
  const user = await db.user.create({
    data: {
      name: p.data.name,
      email: p.data.email,
      role: "STAFF",
      mustChangePassword: true,
      passwordHash: await hashPassword(tempPassword),
      staffOf: { create: { restaurantId, role: p.data.role } },
    },
  });
  await log(actorId, "equipo_sumar", restaurantId, `${user.email} (${ROLES_EQUIPO[p.data.role]})`);
  return { ok: `${user.name} ya es parte del equipo.`, tempPassword };
}

export async function quitarEmpleado(actorId: string, restaurantId: string, userId: string) {
  const r = await db.restaurantStaff.deleteMany({ where: { restaurantId, userId } });
  if (r.count === 0) return err("Esa persona no es de tu equipo.");
  await db.user.update({ where: { id: userId }, data: { active: false } });
  await db.session.deleteMany({ where: { userId } });
  await log(actorId, "equipo_quitar", restaurantId);
  return { ok: "Quitado del equipo." } as Ok;
}

// ---------- Publicar ----------

export async function pasosParaPublicar(restaurantId: string) {
  const r = await db.restaurant.findUniqueOrThrow({
    where: { id: restaurantId },
    include: { _count: { select: { products: { where: { hidden: false } }, categories: true } } },
  });
  const dias = leerHorarios(r.openingHours).filter(Boolean).length;
  return [
    { key: "datos", label: "Datos del local", ok: !!(r.name && r.address && r.phone), sub: "Nombre, dirección y teléfono", href: "/local/datos" },
    {
      key: "carta",
      label: "Carta y precios",
      ok: r._count.products > 0,
      sub: r._count.products ? `${r._count.categories} categorías, ${r._count.products} productos` : "Cargá al menos un producto",
      href: "/local/carta",
    },
    { key: "horarios", label: "Horarios", ok: dias > 0, sub: dias ? `Abre ${dias} días por semana` : "Falta cargar los días y horas", href: "/local/datos#horarios" },
    {
      key: "cobro",
      label: "Cuenta de cobro",
      ok: !!r.payoutMethod,
      sub: r.payoutMethod === "MP" ? "Mercado Pago" : r.payoutMethod === "TRANSFER" ? `Transferencia a ${r.payoutAlias}` : "Mercado Pago o transferencia",
      href: "/local/cobro",
    },
  ];
}

// D6: el local se publica directo, sin revisión previa.
export async function publicarLocal(actorId: string, restaurantId: string) {
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
  if (r.status === "PAUSED") return err("El local está pausado por la plataforma. Escribinos para reactivarlo.");
  const faltan = (await pasosParaPublicar(restaurantId)).filter((p) => !p.ok);
  if (faltan.length) return err(`Te falta: ${faltan.map((p) => p.label.toLowerCase()).join(", ")}.`);
  await db.restaurant.update({ where: { id: restaurantId }, data: { status: "PUBLISHED" } });
  await log(actorId, "estado_local_published", restaurantId);
  return { ok: "¡Listo! Tu local ya aparece en la app." } as Ok;
}
