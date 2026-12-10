import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { LocalNav, type Tab } from "@/components/local-nav";

export default async function LocalLayout({ children }: LayoutProps<"/local">) {
  const { restaurant, rol } = await requireLocal({ gestion: false });
  const nuevos = await db.order.count({ where: { restaurantId: restaurant.id, status: "PAID" } });
  const tabs: Tab[] = [{ href: "/local/pedidos", label: "Pedidos", icon: "pedidos", badge: nuevos }];
  if (rol !== "KITCHEN") tabs.push({ href: "/local/reservas", label: "Reservas", icon: "reservas" });
  if (rol !== "KITCHEN") tabs.push({ href: "/local/caja", label: "Caja", icon: "caja" });
  if (rol === "OWNER" || rol === "MANAGER") tabs.push({ href: "/local", label: "Mi local", icon: "local" });
  return (
    <>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-5 pb-28">{children}</main>
      <LocalNav tabs={tabs} />
    </>
  );
}
