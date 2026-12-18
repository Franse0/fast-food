import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { LocalNav, LocalSidebar, type Tab } from "@/components/local-nav";
import { logout } from "@/app/ingresar/actions";
import { AvisosLocal } from "@/components/auto-refresh";

// Reservas para confirmar: las que todavía no pasaron (con 3 h de margen por las que llegan tarde).
function haceTresHoras() {
  return new Date(Date.now() - 3 * 3_600_000);
}

const ROL: Record<string, string> = { OWNER: "Dueño", MANAGER: "Encargado", KITCHEN: "Cocina", CASHIER: "Caja" };

export default async function LocalLayout({ children }: LayoutProps<"/local">) {
  const { user, restaurant, rol } = await requireLocal({ gestion: false });
  const gestion = rol === "OWNER" || rol === "MANAGER";
  const desde = haceTresHoras();
  const [nuevos, porConfirmar] = await Promise.all([
    db.order.count({ where: { restaurantId: restaurant.id, status: "PAID" } }),
    rol === "KITCHEN" ? 0 : db.reservation.count({ where: { restaurantId: restaurant.id, status: "PENDING", date: { gte: desde } } }),
  ]);
  const tabs: Tab[] = [{ href: "/local/pedidos", label: "Pedidos", icon: "pedidos", badge: nuevos, badgeLabel: "nuevos" }];
  if (gestion) tabs.push({ href: "/local/carta", label: "Carta", icon: "carta", soloCompu: true });
  if (rol !== "KITCHEN") tabs.push({ href: "/local/reservas", label: "Reservas", icon: "reservas", badge: porConfirmar, badgeLabel: "para confirmar" });
  if (rol !== "KITCHEN") tabs.push({ href: "/local/caja", label: "Caja", icon: "caja" });
  if (gestion) tabs.push({ href: "/local", label: "Mi local", icon: "local" });
  return (
    <div className="flex flex-1 lg:min-h-screen">
      <LocalSidebar
        tabs={tabs}
        local={restaurant.name}
        usuario={user.name}
        rolLabel={ROL[rol] ?? rol}
        salir={<form action={logout} className="inline"><button className="cursor-pointer underline">Salir</button></form>}
      />
      <main className="mx-auto flex w-full max-w-xl min-w-0 flex-1 flex-col gap-5 px-4 pt-5 pb-28 lg:mx-0 lg:max-w-[88rem] lg:px-10 lg:pt-8 lg:pb-10">{children}</main>
      <LocalNav tabs={tabs} />
      <AvisosLocal pedidos={nuevos} reservas={porConfirmar} />
    </div>
  );
}
