import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getDefaultCommission } from "@/lib/settings";
import { ActionForm } from "@/components/action-form";
import { setDefaultCommission } from "../actions";

export default async function ComisionesPage() {
  await requireAdmin();
  const general = await getDefaultCommission();
  const custom = await db.restaurant.findMany({ where: { commissionPct: { not: null } }, orderBy: { name: "asc" } });
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">Comisiones</h1>
      <p className="text-sm text-stone-600">
        Todavía está a definir si la plataforma cobra comisión. Acá queda configurada para cuando se use en los pagos.
      </p>
      <div className="card">
        <ActionForm action={setDefaultCommission} submitLabel="Guardar" className="flex flex-col gap-3">
          <div className="max-w-xs">
            <label className="label" htmlFor="commissionPct">Comisión general (%)</label>
            <input className="input" id="commissionPct" name="commissionPct" inputMode="decimal" defaultValue={general ?? ""} />
            <p className="mt-1 text-xs text-stone-500">Vacío = sin comisión.</p>
          </div>
        </ActionForm>
      </div>
      <div className="card p-0">
        <table className="table">
          <thead><tr><th>Local con comisión propia</th><th>%</th></tr></thead>
          <tbody>
            {custom.map((r) => (
              <tr key={r.id}>
                <td><Link className="underline" href={`/admin/locales/${r.id}`}>{r.name}</Link></td>
                <td>{r.commissionPct}%</td>
              </tr>
            ))}
            {custom.length === 0 && <tr><td colSpan={2} className="text-stone-500">Ninguno. Todos usan la general.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
