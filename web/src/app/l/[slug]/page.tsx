import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { estaAbierto } from "@/lib/pedido-service";
import { DIAS, leerHorarios } from "@/lib/local-service";
import { linkComoLlegar } from "@/lib/mapa";
import { leerVariantes } from "@/lib/variantes";
import { CartaCliente } from "./carta-cliente";
import { ReservarForm } from "./reservar/reservar-form";
import { isoDia } from "@/lib/formato";
import { ordenarSectores } from "@/lib/mesas";

function hoy() {
  return new Date();
}

function abiertoAhora(h: string | null) {
  return estaAbierto(h, hoy());
}

export default async function LocalCliente({ params, searchParams }: PageProps<"/l/[slug]">) {
  const { slug } = await params;
  const reservando = (await searchParams).reservar === "1";
  const r = await db.restaurant.findUnique({
    where: { slug },
    include: {
      categories: { orderBy: { position: "asc" }, include: { products: { where: { hidden: false }, orderBy: { position: "asc" } } } },
      _count: { select: { tables: true } },
    },
  });
  if (!r || r.status !== "PUBLISHED") notFound();
  const abierto = abiertoAhora(r.openingHours);
  const puedePedir = abierto && r.ordersOpen;
  const horas = leerHorarios(r.openingHours);
  const mapa = linkComoLlegar(r.address, r.mapsUrl);
  const cats = r.categories.filter((c) => c.products.length);
  // Para reservar sin salir de la página: la mesa más grande pone el tope de personas.
  const mesas = reservando ? await db.diningTable.findMany({ where: { restaurantId: r.id }, select: { seats: true, sector: true } }) : [];
  const mayor = mesas.length ? mesas.reduce((a, m) => (m.seats > a.seats ? m : a)) : null;
  const h = hoy();

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-mostaza px-4 pt-3 pb-5">
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <Link href="/" className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
            <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
            Locales
          </Link>
          <h1 className="font-display text-[38px] leading-[0.98] font-extrabold tracking-[-0.03em]">{r.name}</h1>
          {(r.description || r.address) && <p className="text-[15px]">{[r.description, r.address].filter(Boolean).join(" · ")}</p>}
          <p className="flex flex-wrap gap-1.5 text-[13px] font-semibold">
            <span className={`rounded-full px-2.5 py-1 ${puedePedir ? "bg-tinta text-white" : "bg-white/60"}`}>{!abierto ? "Cerrado ahora" : r.ordersOpen ? "Abierto" : "Pedidos en pausa"}</span>
            <span className="rounded-full bg-white/60 px-2.5 py-1">Listo en {r.prepMinutes} min</span>
            {mapa && <a href={mapa} target="_blank" rel="noopener" className="rounded-full bg-white/60 px-2.5 py-1 text-tinta no-underline">Cómo llegar ↗</a>}
          </p>
          {(r._count.tables > 0 || r.clubEnabled) && (
            <div className="flex gap-2">
              {r._count.tables > 0 && (
                // Dos modos: pedir de la carta o reservar mesa. El que está activo va oscuro.
                <nav aria-label="Qué querés hacer" className="flex flex-1 gap-1 rounded-[12px] bg-white p-1">
                  {[
                    { label: "Pedidos", href: `/l/${r.slug}`, activo: !reservando },
                    { label: "Reservar mesa", href: `/l/${r.slug}?reservar=1#reservar`, activo: reservando },
                  ].map((m) => (
                    <Link key={m.label} href={m.href} scroll={false} aria-current={m.activo ? "page" : undefined}
                      className={`flex min-h-10 flex-1 items-center justify-center rounded-[9px] text-[15px] font-semibold no-underline ${m.activo ? "bg-tinta text-white" : "text-tinta hover:bg-fondo"}`}>
                      {m.label}
                    </Link>
                  ))}
                </nav>
              )}
              {r.clubEnabled && <Link href={`/l/${r.slug}/socio`} className="btn flex-1">Hacerme socio</Link>}
            </div>
          )}
        </div>
      </header>
      {mayor && (
        <ReservarForm
          enLinea
          slug={r.slug}
          local={r.name}
          maxPersonas={mayor.seats}
          sectores={ordenarSectores(mesas)}
          sena={{ modo: r.depositMode, monto: r.depositAmount ?? 0 }}
          hoy={isoDia(h)}
          max={isoDia(new Date(h.getTime() + 30 * 86_400_000))}
        />
      )}
      {/* Dos modos: reservando se ve sólo el formulario de reserva; si no, la carta para pedir. */}
      {!mayor && (
        <CartaCliente
          slug={r.slug}
          local={{ name: r.name, minutos: r.prepMinutes, direccion: r.address }}
          puedePedir={puedePedir}
          motivo={!abierto ? "El local está cerrado ahora. Podés mirar la carta." : "El local pausó los pedidos por un rato."}
          cats={cats.map((c) => ({ id: c.id, name: c.name, products: c.products.map((p) => ({ id: p.id, name: p.name, description: p.description, price: p.price, inStock: p.inStock, tags: p.tags, soloLectura: p.soloLectura, variantes: leerVariantes(p.variants) })) }))}
        />
      )}
      <section className="mx-auto w-full max-w-[38rem] px-4 pb-32">
        <details className="tarjeta py-1">
          <summary className="subtitulo flex min-h-12 cursor-pointer items-center">Horarios</summary>
          <ul className="pb-3 text-sm">
            {DIAS.map((d, i) => <li key={d} className="flex justify-between py-1"><span>{d}</span><span className={horas[i] ? "" : "text-gris"}>{horas[i] || "Cerrado"}</span></li>)}
          </ul>
        </details>
      </section>
    </div>
  );
}
