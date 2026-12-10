import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ROLES } from "@/lib/labels";
import { ActionForm } from "@/components/action-form";
import { resetPassword, setUserActive } from "../actions";

export default async function UsuariosPage({ searchParams }: PageProps<"/admin/usuarios">) {
  const admin = await requireAdmin();
  const { rol, q } = await searchParams;
  const role = typeof rol === "string" && rol in ROLES ? rol : undefined;
  const query = typeof q === "string" ? q.trim() : "";
  const users = await db.user.findMany({
    where: {
      role,
      ...(query && { OR: [{ name: { contains: query } }, { email: { contains: query } }, { phone: { contains: query } }] }),
    },
    include: {
      ownedRestaurants: { select: { id: true, name: true } },
      customerOf: { include: { restaurant: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">Usuarios</h1>
      <form className="flex flex-wrap gap-2">
        <input className="input max-w-xs" name="q" placeholder="Buscar por nombre, email o teléfono" defaultValue={query} />
        <select className="input w-auto" name="rol" defaultValue={role ?? ""}>
          <option value="">Todos</option>
          {Object.entries(ROLES).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="btn-secondary">Filtrar</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr><th>Usuario</th><th>Tipo</th><th>Locales</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const locals = u.role === "OWNER" ? u.ownedRestaurants : u.customerOf.map((c) => c.restaurant);
              return (
                <tr key={u.id}>
                  <td>{u.name}<br /><span className="text-stone-500">{u.email}</span></td>
                  <td>{ROLES[u.role]}</td>
                  <td>
                    {locals.map((l, i) => (
                      <span key={l.id}>
                        {i > 0 && ", "}
                        <Link className="underline" href={`/admin/locales/${l.id}`}>{l.name}</Link>
                      </span>
                    ))}
                    {locals.length === 0 && <span className="text-stone-400">—</span>}
                  </td>
                  <td>{u.active ? "Activo" : <span className="text-red-700">Bloqueado</span>}</td>
                  <td>
                    <div className="flex flex-wrap items-start gap-2">
                    {u.id !== admin.id && (
                      <form action={setUserActive}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="active" value={String(!u.active)} />
                        <button className={u.active ? "btn-danger" : "btn-secondary"}>
                          {u.active ? "Bloquear" : "Reactivar"}
                        </button>
                      </form>
                    )}
                    {u.role === "OWNER" && (
                      <ActionForm action={resetPassword} submitLabel="Resetear clave" buttonClass="btn-secondary" className="flex flex-col gap-1">
                        <input type="hidden" name="id" value={u.id} />
                      </ActionForm>
                    )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr><td colSpan={5} className="text-stone-500">No hay usuarios con ese filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
