import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { guardarCobro, conectarMercadoPago, desconectarMercadoPago } from "../actions";

export default async function CobroPage({ searchParams }: PageProps<"/local/cobro">) {
  const { restaurant: r, rol } = await requireLocal();
  const { mp } = await searchParams;
  const conectado = !!r.mpAccessToken;
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Cuenta de cobro</h1>
        <p className="mt-2 text-sm text-gris">Adónde te llega la plata de los pedidos, señas y socios. Te llega completa: la comisión se calcula en el resumen de cada día y se paga aparte.</p>
      </header>
      <section className={`flex flex-col gap-3 rounded-[18px] p-[18px] ${conectado ? "bg-white" : "bg-mostaza"}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-lg font-bold">Mercado Pago</p>
          <span className={`sello ${conectado ? "text-verde" : "text-tinta"}`}>{conectado ? "Conectado" : "Sin conectar"}</span>
        </div>
        {mp === "ok" && <p role="status" className="font-semibold">¡Listo! Ya cobrás online en tu cuenta.</p>}
        {mp === "error" && <p role="alert" className="font-semibold text-rojo">No se pudo conectar. Probá de nuevo.</p>}
        <p className="text-sm">
          {conectado
            ? `Los pedidos, señas y socios se cobran en tu cuenta (usuario ${r.mpUserId}). Si rechazás un pedido, la devolución sale de ahí.`
            : "Conectá tu cuenta para cobrar los pedidos, señas y socios online. Te lleva a Mercado Pago para autorizar."}
        </p>
        {rol === "OWNER" &&
          (conectado ? (
            <form action={desconectarMercadoPago}><button className="btn-claro w-full">Desconectar</button></form>
          ) : (
            <form action={conectarMercadoPago}><button className="btn w-full">Conectar Mercado Pago</button></form>
          ))}
      </section>
      <ActionForm action={guardarCobro} submitLabel="Guardar cobro" buttonFull className="flex flex-col gap-3">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Cómo cobrás</legend>
          <label className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 font-semibold has-checked:outline-3 has-checked:outline-mostaza">
            <input type="radio" name="method" value="MP" defaultChecked={r.payoutMethod !== "TRANSFER"} className="size-5 accent-tinta" />
            <span className="flex flex-col">Mercado Pago<span className="text-[13px] font-normal text-gris">Conectás tu cuenta y cobrás online al instante.</span></span>
          </label>
          <label className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 font-semibold has-checked:outline-3 has-checked:outline-mostaza">
            <input type="radio" name="method" value="TRANSFER" defaultChecked={r.payoutMethod === "TRANSFER"} className="size-5 accent-tinta" />
            <span className="flex flex-col">Transferencia<span className="text-[13px] font-normal text-gris">Te liquidamos a tu CBU o alias.</span></span>
          </label>
        </fieldset>
        <div className="ticket flex flex-col gap-3 px-4 pt-4 pb-9">
          <p className="text-sm text-gris">Si elegís transferencia, completá:</p>
          <label className="etiqueta">Alias o CBU<input className="campo font-normal" name="alias" defaultValue={r.payoutAlias ?? ""} maxLength={22} autoComplete="off" /></label>
          <label className="etiqueta">Titular<input className="campo font-normal" name="holder" defaultValue={r.payoutHolder ?? ""} maxLength={80} /></label>
          <label className="etiqueta">CUIT<input className="campo font-normal" name="taxId" defaultValue={r.taxId ?? ""} inputMode="numeric" maxLength={13} placeholder="20-12345678-9" /></label>
        </div>
      </ActionForm>
    </>
  );
}
