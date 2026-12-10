import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { Sello } from "@/components/sello";

// Días desde una fecha (fuera del componente: el render tiene que ser puro).
function diasDesde(d: Date) {
  return Math.floor((Date.now() - d.getTime()) / 86_400_000);
}

const fecha = () =>
  new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export default async function AdminHome() {
  const admin = await requireAdmin();
  const [published, draft, paused, owners, customers, pausados, borradores] = await Promise.all([
    db.restaurant.count({ where: { status: "PUBLISHED" } }),
    db.restaurant.count({ where: { status: "DRAFT" } }),
    db.restaurant.count({ where: { status: "PAUSED" } }),
    db.user.count({ where: { role: "OWNER" } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.restaurant.findMany({ where: { status: "PAUSED" }, orderBy: { updatedAt: "desc" }, take: 5 }),
    db.restaurant.findMany({ where: { status: "DRAFT" }, orderBy: { createdAt: "asc" }, take: 5 }),
  ]);
  const total = published + draft + paused;
  const dias = diasDesde;
  const faltan = (r: { address: string | null; phone: string | null }) =>
    [!r.address && "dirección", !r.phone && "teléfono"].filter(Boolean).join(" y ");

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="mb-1 text-sm text-gris first-letter:uppercase">{fecha()}</p>
          <h1 className="titulo">Hoy</h1>
        </div>
        <span aria-label={admin.name} className="grid size-11 place-items-center rounded-full bg-tinta font-display text-lg font-extrabold text-mostaza">
          {admin.name.charAt(0).toUpperCase()}
        </span>
      </header>

      <Link href="/admin/locales" className="flex flex-col gap-3.5 rounded-[18px] bg-tinta p-[18px] text-white no-underline">
        <span className="font-display text-lg font-bold">{total} {total === 1 ? "local" : "locales"}</span>
        {total > 0 && (
          <span role="img" aria-label={`${published} publicados, ${paused} pausados, ${draft} en borrador`} className="flex h-3.5 gap-[3px] overflow-hidden rounded-full">
            <span style={{ flex: published }} className="bg-[#3FB07A]" />
            <span style={{ flex: paused }} className="bg-[#FF5A6E]" />
            <span style={{ flex: draft }} className="bg-[#8C8A99]" />
          </span>
        )}
        <span className="grid grid-cols-3 gap-2">
          {[
            [published, "publicados", "text-[#5FD39A]"],
            [paused, "pausados", "text-[#FF8A98]"],
            [draft, "en borrador", "text-[#C9C7D4]"],
          ].map(([n, label, color]) => (
            <span key={label} className="flex flex-col gap-0.5">
              <span className={`font-display text-[34px] leading-none font-extrabold ${color}`}>{n}</span>
              <span className="text-[13px]">{label}</span>
            </span>
          ))}
        </span>
      </Link>

      <section aria-labelledby="t-res" className="flex flex-col gap-2.5">
        <h2 id="t-res" className="subtitulo">Para resolver</h2>
        {pausados.map((r) => (
          <Link key={r.id} href={`/admin/locales/${r.id}`} className="ticket flex flex-col gap-2 px-4 pt-3.5 text-tinta no-underline">
            <span className="flex items-center justify-between gap-2.5">
              <strong className="font-display text-[17px] font-bold">{r.name}</strong>
              <Sello className="text-[11px] text-rojo">Pausado</Sello>
            </span>
            <span className="text-sm text-gris">{r.pauseReason ?? "Sin motivo anotado."}</span>
          </Link>
        ))}
        {borradores.map((r) => (
          <Link key={r.id} href={`/admin/locales/${r.id}`} className="ticket flex flex-col gap-2 px-4 pt-3.5 text-tinta no-underline">
            <span className="flex items-center justify-between gap-2.5">
              <strong className="font-display text-[17px] font-bold">{r.name}</strong>
              <Sello className="text-[11px] text-[#5A5868]">Borrador</Sello>
            </span>
            <span className="text-sm text-gris">
              {dias(r.createdAt)} {dias(r.createdAt) === 1 ? "día" : "días"} en borrador.
              {faltan(r) ? ` Falta ${faltan(r)}.` : " Listo para publicar."}
            </span>
          </Link>
        ))}
        {pausados.length + borradores.length === 0 && <p className="tarjeta text-sm text-gris">Nada pendiente. Todo publicado.</p>}
      </section>

      <section className="tarjeta flex flex-col gap-3">
        <h2 className="subtitulo">Gente</h2>
        <div className="grid grid-cols-2 gap-2">
          <div><div className="font-display text-2xl font-extrabold">{owners}</div><div className="text-xs text-gris">dueños</div></div>
          <div><div className="font-display text-2xl font-extrabold">{customers}</div><div className="text-xs text-gris">clientes</div></div>
        </div>
        <p className="punteada pt-3 text-xs text-gris">Pedidos, reservas y socios se suman acá cuando estén esos bloques.</p>
      </section>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Link href="/admin/locales/nuevo" className="btn flex-1">Dar de alta un local</Link>
        <Link href="/admin/actividad" className="btn-claro flex-1">Ver lo último que pasó</Link>
      </div>
    </>
  );
}
