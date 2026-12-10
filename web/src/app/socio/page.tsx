import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { logout } from "@/app/ingresar/actions";
import { cancelarSocio } from "@/app/socio-actions";
import { pesos } from "@/lib/formato";

const fecha = (d: Date) => d.toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" });

function vigente(periodEnd: Date | null) {
  return !!periodEnd && periodEnd.getTime() > Date.now();
}

export default async function MisCredenciales() {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar?volver=/socio");
  const socios = await db.membership.findMany({
    where: { userId: user.id, status: { in: ["ACTIVE", "CANCELLED"] } },
    include: { restaurant: true },
    orderBy: { createdAt: "desc" },
  });
  const qrs = await Promise.all(socios.map((s) => QRCode.toString(s.code, { type: "svg", margin: 0, color: { dark: "#1E1B2E", light: "#FFFFFF" } })));
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-3 pb-10">
      <Link href="/" className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Locales
      </Link>
      <h1 className="titulo">Mis credenciales</h1>
      {socios.map((s, i) => {
        const ok = vigente(s.periodEnd);
        return (
          <section key={s.id} className="flex flex-col gap-4 rounded-[22px] bg-tinta p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-mostaza">Socio de</p>
                <h2 className="font-display text-2xl leading-tight font-extrabold">{s.restaurant.name}</h2>
              </div>
              <span className={`sello ${ok ? "text-[#5FD39A]" : "text-[#FF8A98]"}`}>{ok ? "Vigente" : "Vencido"}</span>
            </div>
            <div className="mx-auto rounded-2xl bg-white p-4">
              <div role="img" aria-label={`Código QR de socio ${s.code}`} className="size-52 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrs[i] }} />
            </div>
            <p className="text-center font-display text-3xl font-extrabold tracking-[.2em] text-mostaza">{s.code}</p>
            <p className="text-center text-sm text-[#D6D4E0]">{user.name} · {s.status === "CANCELLED" ? `Cancelada: vale hasta el ${fecha(s.periodEnd!)}` : `Se renueva el ${fecha(s.periodEnd!)} (${pesos(s.price)})`}</p>
            {s.status === "ACTIVE" && (
              <details className="rounded-xl bg-white/10 px-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Cancelar suscripción…</summary>
                <form action={cancelarSocio} className="pb-3">
                  <input type="hidden" name="id" value={s.id} />
                  <p className="mb-2 text-sm text-[#D6D4E0]">Seguís siendo socio hasta el {fecha(s.periodEnd!)} y no se te cobra más.</p>
                  <button className="btn-peligro w-full">Sí, cancelar</button>
                </form>
              </details>
            )}
          </section>
        );
      })}
      {socios.length === 0 && <p className="tarjeta text-sm text-gris">Todavía no sos socio de ningún local. Buscá los que tienen “Club de socios”.</p>}
      <form action={logout}><button className="btn-claro w-full">Salir</button></form>
    </main>
  );
}
