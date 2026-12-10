import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ROLES } from "@/lib/labels";
import { ActionForm } from "@/components/action-form";
import { Sello } from "@/components/sello";
import { resetPassword, setUserActive } from "../actions";

const ROL_CORTO: Record<string, string> = { ADMIN: "Admins", OWNER: "Dueños", STAFF: "Equipos", CUSTOMER: "Clientes" };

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
  const filtro = (r?: string) => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (r) p.set("rol", r);
    const qs = p.toString();
    return `/admin/usuarios${qs ? `?${qs}` : ""}`;
  };
  return (
    <>
      <header className="flex flex-col gap-3">
        <h1 className="titulo">Usuarios</h1>
        <form role="search" className="relative">
          {role && <input type="hidden" name="rol" value={role} />}
          <label htmlFor="q" className="sr-only">Buscar por nombre, email o teléfono</label>
          <input id="q" className="campo pl-10" type="search" name="q" placeholder="Nombre, email o teléfono" defaultValue={query} />
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="#4F5260" strokeWidth="2" strokeLinecap="round" className="absolute top-[13px] left-3.5"><circle cx="8" cy="8" r="5.5" /><path d="M12.2 12.2 16 16" /></svg>
        </form>
        <nav aria-label="Filtrar por tipo" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <Link href={filtro()} className="chip no-underline" aria-current={!role ? "page" : undefined}>Todos</Link>
          {Object.keys(ROLES).map((k) => (
            <Link key={k} href={filtro(k)} className="chip no-underline" aria-current={role === k ? "page" : undefined}>{ROL_CORTO[k]}</Link>
          ))}
        </nav>
      </header>

      <ul className="flex flex-col gap-3">
        {users.map((u) => {
          const locals = u.role === "OWNER" ? u.ownedRestaurants : u.customerOf.map((c) => c.restaurant);
          return (
            <li key={u.id} className="tarjeta flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <strong className="font-display text-lg leading-tight font-bold">{u.name}</strong>
                  <p className="truncate text-sm text-gris">{u.email}{u.phone && ` · ${u.phone}`}</p>
                  <p className="text-sm">
                    {ROLES[u.role]}
                    {locals.map((l, i) => (
                      <span key={l.id}>
                        {i === 0 ? " · " : ", "}
                        <Link className="font-semibold" href={`/admin/locales/${l.id}`}>{l.name}</Link>
                      </span>
                    ))}
                  </p>
                </div>
                {!u.active && <Sello className="text-[11px] text-rojo">Bloqueado</Sello>}
              </div>
              {(u.id !== admin.id || u.role === "OWNER") && (
                <div className="punteada flex flex-col gap-2 pt-3 sm:flex-row sm:items-start">
                  {u.role === "OWNER" && (
                    <ActionForm action={resetPassword} submitLabel="Resetear clave" buttonClass="btn-claro" buttonFull className="flex flex-1 flex-col gap-2">
                      <input type="hidden" name="id" value={u.id} />
                    </ActionForm>
                  )}
                  {u.id !== admin.id && (
                    <ActionForm action={setUserActive} submitLabel={u.active ? "Bloquear" : "Reactivar"} buttonClass={u.active ? "btn-claro border-rojo text-rojo" : "btn"} buttonFull className="flex flex-1 flex-col gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="active" value={String(!u.active)} />
                    </ActionForm>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {users.length === 0 && <li className="tarjeta text-sm text-gris">No hay usuarios con ese filtro.</li>}
      </ul>
    </>
  );
}
