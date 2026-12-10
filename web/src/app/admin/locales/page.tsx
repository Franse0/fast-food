import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { RESTAURANT_STATUS, formatPct } from "@/lib/labels";
import { SelloEstado } from "@/components/sello";
import { getDefaultCommission } from "@/lib/settings";

export default async function LocalesPage({ searchParams }: PageProps<"/admin/locales">) {
  await requireAdmin();
  const { estado, q } = await searchParams;
  const status = typeof estado === "string" && estado in RESTAURANT_STATUS ? estado : undefined;
  const query = typeof q === "string" ? q.trim() : "";
  const [restaurants, counts, general] = await Promise.all([
    db.restaurant.findMany({
      where: {
        status,
        ...(query && {
          OR: [{ name: { contains: query } }, { owner: { name: { contains: query } } }, { owner: { email: { contains: query } } }],
        }),
      },
      include: { owner: true },
      orderBy: { createdAt: "desc" },
    }),
    db.restaurant.groupBy({ by: ["status"], _count: true }),
    getDefaultCommission(),
  ]);
  const n = (s?: string) => counts.filter((c) => !s || c.status === s).reduce((a, c) => a + c._count, 0);
  const filtro = (s?: string) => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (s) p.set("estado", s);
    const qs = p.toString();
    return `/admin/locales${qs ? `?${qs}` : ""}`;
  };
  const chips = [{ s: undefined, label: "Todos" }, ...Object.entries(RESTAURANT_STATUS).map(([s, label]) => ({ s, label }))];

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="titulo">Locales</h1>
          <Link href="/admin/locales/nuevo" className="btn px-3.5 text-sm">
            <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M9 3v12M3 9h12" /></svg>
            Dar de alta
          </Link>
        </div>
        <form role="search" className="relative">
          {status && <input type="hidden" name="estado" value={status} />}
          <label htmlFor="q" className="sr-only">Buscar local o dueño</label>
          <input id="q" className="campo pl-10" type="search" name="q" placeholder="Buscar local o dueño" defaultValue={query} />
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="#4F5260" strokeWidth="2" strokeLinecap="round" className="absolute top-[13px] left-3.5"><circle cx="8" cy="8" r="5.5" /><path d="M12.2 12.2 16 16" /></svg>
        </form>
        <nav aria-label="Filtrar por estado" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {chips.map((c) => (
            <Link key={c.label} href={filtro(c.s)} className="chip no-underline" aria-current={status === c.s ? "page" : undefined}>
              {c.label} {n(c.s)}
            </Link>
          ))}
        </nav>
      </header>

      <ul className="flex flex-col gap-3">
        {restaurants.map((r) => {
          const pct = r.commissionPct ?? general;
          return (
            <li key={r.id}>
              <Link href={`/admin/locales/${r.id}`} className="ticket flex flex-col gap-2.5 px-4 pt-3.5 text-tinta no-underline">
                <span className="flex items-start justify-between gap-2.5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <strong className="font-display text-[19px] leading-tight font-extrabold">{r.name}</strong>
                    <span className="truncate text-sm text-gris">{r.owner.name} · {r.owner.email}</span>
                  </span>
                  <SelloEstado status={r.status} />
                </span>
                <span className="punteada flex justify-between gap-2.5 pt-2.5 text-[13px] text-gris">
                  <span>Alta {r.createdAt.toLocaleDateString("es-AR")}</span>
                  <span>{pct === null ? "Sin comisión" : `${formatPct(pct)}${r.commissionPct !== null ? " propia" : ""}`}</span>
                </span>
              </Link>
            </li>
          );
        })}
        {restaurants.length === 0 && <li className="tarjeta text-sm text-gris">No hay locales con ese filtro.</li>}
      </ul>
    </>
  );
}
