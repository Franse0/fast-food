import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { actionLabel } from "@/lib/labels";

export default async function ActividadPage() {
  await requireAdmin();
  const logs = await db.activityLog.findMany({ include: { actor: true }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">Actividad</h1>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{l.createdAt.toLocaleString("es-AR")}</td>
                <td>{l.actor?.name ?? "Sistema"}</td>
                <td>{actionLabel(l.action)}</td>
                <td>{l.detail ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
