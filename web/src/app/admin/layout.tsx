import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { logout } from "@/app/ingresar/actions";

const NAV = [
  { href: "/admin", label: "Inicio" },
  { href: "/admin/locales", label: "Locales" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/comisiones", label: "Comisiones" },
  { href: "/admin/administradores", label: "Administradores" },
  { href: "/admin/actividad", label: "Actividad" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-stone-200 bg-white p-4 md:w-56 md:border-r md:border-b-0">
        <p className="mb-4 font-semibold">Panel de administrador</p>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm hover:bg-stone-100">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 border-t border-stone-200 pt-4 text-sm text-stone-600">
          <p className="mb-2 truncate">{admin.name}</p>
          <form action={logout}>
            <button className="text-stone-500 underline hover:text-stone-800">Salir</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
