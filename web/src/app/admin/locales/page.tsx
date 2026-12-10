import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { RESTAURANT_STATUS } from "@/lib/labels";

export default async function LocalesPage({ searchParams }: PageProps<"/admin/locales">) {
  await requireAdmin();
  const { estado, q } = await searchParams;
  const status = typeof estado === "string" && estado in RESTAURANT_STATUS ? estado : undefined;
  const query = typeof q === "string" ? q.trim() : "";
  const restaurants = await db.restaurant.findMany({
    where: {
      status,
      ...(query && {
        OR: [{ name: { contains: query } }, { owner: { name: { contains: query } } }, { owner: { email: { contains: query } } }],
      }),
    },
    include: { owner: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Locales</h1>
        <Link href="/admin/locales/nuevo" className="btn">Dar de alta un local</Link>
      </div>
      <form className="flex flex-wrap gap-2">
        <input className="input max-w-xs" name="q" placeholder="Buscar por local o dueño" defaultValue={query} />
        <select className="input w-auto" name="estado" defaultValue={status ?? ""}>
          <option value="">Todos los estados</option>
          {Object.entries(RESTAURANT_STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="btn-secondary">Filtrar</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr><th>Local</th><th>Dueño</th><th>Estado</th><th>Alta</th></tr>
          </thead>
          <tbody>
            {restaurants.map((r) => (
              <tr key={r.id}>
                <td><Link className="font-medium underline" href={`/admin/locales/${r.id}`}>{r.name}</Link></td>
                <td>{r.owner.name}<br /><span className="text-stone-500">{r.owner.email}</span></td>
                <td>{RESTAURANT_STATUS[r.status]}</td>
                <td>{r.createdAt.toLocaleDateString("es-AR")}</td>
              </tr>
            ))}
            {restaurants.length === 0 && (
              <tr><td colSpan={4} className="text-stone-500">No hay locales con ese filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
