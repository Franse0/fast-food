import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { validarSocio } from "@/lib/socio-service";
import { ActionForm } from "@/components/action-form";
import { EscanerQR } from "@/components/escaner-qr";
import { Volver } from "@/components/volver";
import { hora } from "@/lib/formato";
import { usarBeneficio } from "@/app/socio-actions";

function ahora() {
  return new Date();
}

const fecha = (d: Date) => d.toLocaleDateString("es-AR", { day: "numeric", month: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

export default async function SociosLocal({ searchParams }: PageProps<"/local/socios">) {
  const { restaurant: r } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const { code } = await searchParams;
  const codigo = typeof code === "string" ? code : "";
  const [resultado, beneficios, activos] = await Promise.all([
    codigo ? validarSocio(r.id, codigo) : null,
    db.benefit.findMany({ where: { restaurantId: r.id } }),
    db.membership.count({ where: { restaurantId: r.id, status: { in: ["ACTIVE", "CANCELLED"] }, periodEnd: { gt: ahora() } } }),
  ]);
  return (
    <>
      <Volver href="/local/caja">Caja</Volver>
      <header>
        <h1 className="titulo">Validar socio</h1>
        <p className="mt-2 text-sm text-gris">{activos} {activos === 1 ? "socio" : "socios"} en el club.</p>
      </header>
      <EscanerQR />
      <form className="flex gap-2">
        <label htmlFor="code" className="sr-only">Código del socio</label>
        <input id="code" name="code" className="campo flex-1 font-display text-xl tracking-[.2em] uppercase" maxLength={6} defaultValue={codigo} placeholder="CÓDIGO" autoComplete="off" />
        <button className="btn-claro">Buscar</button>
      </form>
      {resultado && "error" in resultado && <p role="alert" className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{resultado.error}</p>}
      {resultado && "socio" in resultado && (
        <section className={`flex flex-col gap-3 rounded-[18px] p-[18px] ${resultado.vigente ? "bg-verde text-white" : "bg-rojo text-white"}`} aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-extrabold">{resultado.socio.user.name}</p>
              <p className="text-sm opacity-90">Código {resultado.socio.code}</p>
            </div>
            <span className="sello text-white">{resultado.vigente ? "Vigente" : "Vencido"}</span>
          </div>
          <p className="text-sm">{resultado.vigente ? `Pagó hasta el ${fecha(resultado.socio.periodEnd!)}.` : "La suscripción no está al día. No corresponden beneficios."}</p>
          {resultado.vigente && beneficios.map((b) => (
            <ActionForm key={b.id} action={usarBeneficio} submitLabel={`Usar: ${b.title}`} buttonFull buttonClass="btn-claro" className="flex flex-col gap-1 text-tinta [&_[role=status]]:text-white">
              <input type="hidden" name="code" value={resultado.socio.code} />
              <input type="hidden" name="benefitId" value={b.id} />
            </ActionForm>
          ))}
          {resultado.socio.uses.length > 0 && (
            <ul className="border-t-2 border-dashed border-white/30 pt-2 text-sm">
              {resultado.socio.uses.map((u) => <li key={u.id}>{fecha(u.createdAt)} {hora(u.createdAt)} · {u.benefit?.title ?? "Beneficio"}</li>)}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
