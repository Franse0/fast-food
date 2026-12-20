import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser, inicioDe } from "@/lib/session";
import { estaAbierto } from "@/lib/pedido-service";
import { MisPedidos } from "@/components/mis-pedidos";

function abiertoAhora(h: string | null) {
  return estaAbierto(h, new Date());
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const user = await getCurrentUser();
  if (user && inicioDe(user) !== "/") redirect(inicioDe(user));
  const { q, abiertos } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const soloAbiertos = abiertos === "1";
  const locales = await db.restaurant.findMany({
    where: {
      status: "PUBLISHED",
      ...(query && { OR: [{ name: { contains: query } }, { cuisine: { contains: query } }, { products: { some: { name: { contains: query }, hidden: false } } }] }),
    },
    include: { _count: { select: { tables: true } } },
    orderBy: { name: "asc" },
  });
  const lista = locales.map((l) => ({ ...l, abierto: abiertoAhora(l.openingHours) })).filter((l) => !soloAbiertos || l.abierto);
  lista.sort((a, b) => Number(b.abierto) - Number(a.abierto));

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-mostaza px-4 pt-6 pb-5">
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold">Fast food</span>
            {user?.role === "CUSTOMER" ? (
              <Link href="/socio" className="text-sm font-semibold">Mis credenciales</Link>
            ) : (
              <Link href="/ingresar" className="text-sm font-semibold">Soy un local</Link>
            )}
          </div>
          <h1 className="font-display text-[40px] leading-[0.95] font-extrabold tracking-[-0.03em]">¿Qué pedimos hoy?</h1>
          <form role="search" className="flex flex-col gap-2">
            <label htmlFor="q" className="sr-only">Buscar local o comida</label>
            <input id="q" className="campo border-tinta" type="search" name="q" defaultValue={query} placeholder="Lomito, sushi, empanadas…" />
            {soloAbiertos && <input type="hidden" name="abiertos" value="1" />}
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-3 px-4 pt-4 pb-10">
        <nav aria-label="Filtros" className="flex gap-1.5">
          <Link href={query ? `/?q=${encodeURIComponent(query)}` : "/"} className="chip no-underline" aria-current={!soloAbiertos ? "page" : undefined}>Todos</Link>
          <Link href={`/?abiertos=1${query ? `&q=${encodeURIComponent(query)}` : ""}`} className="chip no-underline" aria-current={soloAbiertos ? "page" : undefined}>Abiertos ahora</Link>
          <Link href="/mapa" className="chip ml-auto no-underline">Ver mapa</Link>
        </nav>
        <MisPedidos />
        <ul className="flex flex-col gap-3">
          {lista.map((l) => (
            <li key={l.id}>
              <Link href={`/l/${l.slug}`} className={`ticket flex flex-col gap-2 px-4 pt-3.5 pb-8 text-tinta no-underline ${l.abierto ? "" : "opacity-70"}`}>
                <span className="flex items-start justify-between gap-3">
                  <strong className="font-display text-[22px] leading-tight font-extrabold">{l.name}</strong>
                  <span className={`sello text-[11px] ${l.abierto && l.ordersOpen ? "text-verde" : "text-gris"}`}>{!l.abierto ? "Cerrado" : l.ordersOpen ? "Abierto" : "Pausado"}</span>
                </span>
                {(l.cuisine || l.address) && <span className="text-sm text-gris">{[l.cuisine, l.address].filter(Boolean).join(" · ")}</span>}
                <span className="punteada flex flex-wrap gap-1.5 pt-2.5 text-[13px]">
                  <span className="rounded-full bg-fondo px-2.5 py-1 font-semibold">Listo en {l.prepMinutes} min</span>
                  {l._count.tables > 0 && <span className="rounded-full bg-fondo px-2.5 py-1 font-semibold">Reservas</span>}
                  {l.clubEnabled && <span className="rounded-full bg-mostaza-claro px-2.5 py-1 font-semibold">Club de socios</span>}
                </span>
              </Link>
            </li>
          ))}
          {lista.length === 0 && <li className="tarjeta text-sm text-gris">{query || soloAbiertos ? "No encontramos locales con ese filtro." : "Todavía no hay locales publicados."}</li>}
        </ul>
      </main>
    </div>
  );
}
