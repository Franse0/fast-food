import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { estaAbierto } from "@/lib/pedido-service";
import { DIAS, leerHorarios } from "@/lib/local-service";
import { CartaCliente } from "./carta-cliente";

function abiertoAhora(h: string | null) {
  return estaAbierto(h, new Date());
}

export default async function LocalCliente({ params }: PageProps<"/l/[slug]">) {
  const { slug } = await params;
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
  const cats = r.categories.filter((c) => c.products.length);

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
          </p>
          {(r._count.tables > 0 || r.clubEnabled) && (
            <div className="flex gap-2">
              {r._count.tables > 0 && <Link href={`/l/${r.slug}/reservar`} className="btn-claro flex-1">Reservar mesa</Link>}
              {r.clubEnabled && <Link href={`/l/${r.slug}/socio`} className="btn flex-1">Hacerme socio</Link>}
            </div>
          )}
        </div>
      </header>
      {cats.length > 1 && (
        <nav aria-label="Categorías" className="sticky top-0 z-10 -mb-2 bg-fondo/95 px-4 py-2 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {cats.map((c) => <a key={c.id} href={`#c-${c.id}`} className="chip no-underline">{c.name}</a>)}
          </div>
        </nav>
      )}
      <CartaCliente
        slug={r.slug}
        puedePedir={puedePedir}
        motivo={!abierto ? "El local está cerrado ahora. Podés mirar la carta." : "El local pausó los pedidos por un rato."}
        cats={cats.map((c) => ({ id: c.id, name: c.name, products: c.products.map((p) => ({ id: p.id, name: p.name, description: p.description, price: p.price, inStock: p.inStock, tags: p.tags })) }))}
      />
      <section className="mx-auto w-full max-w-xl px-4 pb-32">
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
