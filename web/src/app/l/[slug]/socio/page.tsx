import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { pesos } from "@/lib/formato";
import { suscribir } from "@/app/socio-actions";

export default async function ClubCliente({ params }: PageProps<"/l/[slug]/socio">) {
  const { slug } = await params;
  const r = await db.restaurant.findUnique({ where: { slug }, include: { benefits: true } });
  if (!r || r.status !== "PUBLISHED" || !r.clubEnabled || !r.clubPrice) notFound();
  const user = await getCurrentUser();
  const socio = user ? await db.membership.findFirst({ where: { userId: user.id, restaurantId: r.id, status: { in: ["ACTIVE", "CANCELLED"] } } }) : null;
  const volver = `/l/${slug}/socio`;
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-tinta px-4 pt-3 pb-6 text-white">
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <Link href={`/l/${slug}`} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold text-white no-underline">
            <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
            {r.name}
          </Link>
          <p className="font-display text-lg font-bold text-mostaza">Club de socios</p>
          <h1 className="font-display text-[40px] leading-[0.95] font-extrabold tracking-[-0.03em]">Sumate a {r.name}</h1>
          <p className="font-display text-3xl font-extrabold">{pesos(r.clubPrice)} <span className="font-sans text-base font-normal text-[#D6D4E0]">por mes</span></p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-5 pb-10">
        <ul className="ticket flex flex-col px-4 pt-1 pb-8">
          {r.benefits.map((b) => (
            <li key={b.id} className="flex gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full bg-mostaza font-bold">★</span>
              <span className="flex flex-col"><strong className="font-semibold">{b.title}</strong>{b.detail && <span className="text-sm text-gris">{b.detail}</span>}</span>
            </li>
          ))}
          {r.benefits.length === 0 && <li className="py-3 text-sm text-gris">El local está armando los beneficios.</li>}
        </ul>
        <p className="text-sm text-gris">Se renueva solo cada mes. Lo cancelás cuando quieras desde tu credencial y seguís siendo socio hasta fin de mes.</p>
        {socio ? (
          <Link href="/socio" className="btn min-h-13 text-base">Ya sos socio: ver credencial</Link>
        ) : user?.role === "CUSTOMER" ? (
          <ActionForm action={suscribir} submitLabel={`Suscribirme por ${pesos(r.clubPrice)} por mes`} buttonFull buttonClass="btn min-h-13 text-base" className="flex flex-col gap-2">
            <input type="hidden" name="slug" value={slug} />
          </ActionForm>
        ) : (
          <div className="flex flex-col gap-2">
            <Link href={`/cuenta/crear?volver=${encodeURIComponent(volver)}`} className="btn min-h-13 text-base">Crear cuenta y suscribirme</Link>
            <Link href={`/ingresar?volver=${encodeURIComponent(volver)}`} className="btn-claro">Ya tengo cuenta</Link>
          </div>
        )}
      </main>
    </div>
  );
}
