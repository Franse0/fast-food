import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { guardarCobro } from "../actions";

export default async function CobroPage() {
  const { restaurant: r } = await requireLocal();
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Cuenta de cobro</h1>
        <p className="mt-2 text-sm text-gris">Adónde te llega la plata de los pedidos, señas y socios. Te llega completa: la comisión se calcula en el resumen de cada día y se paga aparte.</p>
      </header>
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
