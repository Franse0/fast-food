"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS: Record<string, React.ReactNode> = {
  pedidos: <><path d="M4 2h14v18l-2.8-1.8L12.4 20l-2.8-1.8L6.8 20 4 18.2z" /><path d="M8 8h6M8 12h6" /></>,
  carta: <><path d="M5 2h12v18H5z" /><path d="M8 7h6M8 11h6M8 15h4" /></>,
  reservas: <><rect x="3" y="4" width="16" height="15" rx="2" /><path d="M3 9h16M7 2v4M15 2v4" /></>,
  caja: <><rect x="2" y="6" width="18" height="12" rx="2" /><circle cx="11" cy="12" r="2.5" /></>,
  local: <><path d="M3 10 11 3l8 7v9H3z" /><path d="M9 19v-5h4v5" /></>,
};

// badgeLabel completa el número para lectores de pantalla ("nuevos", "para confirmar").
// soloCompu: la pestaña aparece en el menú lateral de compu y no en la barra del celular.
export type Tab = { href: string; label: string; icon: keyof typeof ICONOS | string; badge?: number; badgeLabel?: string; soloCompu?: boolean };

// La pestaña activa es la de href más largo que contiene la ruta: /local/carta marca Carta si está, si no Mi local.
function activa(tabs: Tab[], path: string) {
  return tabs
    .filter((t) => path === t.href || path.startsWith(`${t.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function Icono({ name, size }: { name: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {ICONOS[name]}
    </svg>
  );
}

// Barra de abajo, en el celular.
export function LocalNav({ tabs: todas }: { tabs: Tab[] }) {
  const path = usePathname();
  const tabs = todas.filter((t) => !t.soloCompu);
  const actual = activa(tabs, path);
  return (
    <nav
      aria-label="Mi local"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-20 grid gap-1 bg-mostaza px-2 pt-2 pb-[max(14px,env(safe-area-inset-bottom))] md:mx-auto md:max-w-xl md:rounded-t-2xl lg:hidden"
    >
      {tabs.map((t) => {
        const on = t.href === actual;
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
            className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold no-underline ${on ? "bg-tinta text-mostaza" : "text-tinta"}`}>
            <Icono name={t.icon} size={22} />
            {t.label}
            {!!t.badge && <span className="absolute top-0.5 right-[22%] grid min-w-5 place-items-center rounded-full bg-rojo px-1 text-[11px] leading-5 text-white">{t.badge}<span className="sr-only"> {t.badgeLabel ?? "nuevos"}</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}

// Menú lateral, en la compu.
export function LocalSidebar({ tabs, local, usuario, rolLabel, salir }: { tabs: Tab[]; local: string; usuario: string; rolLabel: string; salir: React.ReactNode }) {
  const path = usePathname();
  const actual = activa(tabs, path);
  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] flex-none flex-col gap-1 bg-mostaza px-3.5 py-6 lg:flex">
      <div className="flex flex-col gap-0.5 px-3.5 pb-5">
        <span className="text-xs font-semibold tracking-[.06em] uppercase">Mi local</span>
        <strong className="font-display text-2xl leading-[1.05] font-extrabold tracking-[-0.02em]">{local}</strong>
      </div>
      <nav aria-label="Mi local" className="flex flex-col gap-1">
        {tabs.map((t) => {
          const on = t.href === actual;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-[10px] px-3.5 text-[15px] font-semibold no-underline ${on ? "bg-tinta text-mostaza" : "text-tinta hover:bg-tinta/10"}`}>
              <Icono name={t.icon} size={20} />
              <span className="flex-1">{t.label}</span>
              {!!t.badge && (
                <span className={`rounded-full px-2 text-xs leading-5 ${t.icon === "pedidos" ? "bg-rojo text-white" : on ? "bg-mostaza text-tinta" : "bg-tinta text-mostaza"}`}>
                  {t.badge}<span className="sr-only"> {t.badgeLabel ?? "nuevos"}</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5 border-t-2 border-dashed border-tinta/25 px-3.5 pt-4">
        <strong className="text-sm">{usuario}</strong>
        <span className="flex items-center gap-1 text-[13px]">{rolLabel} · {salir}</span>
      </div>
    </aside>
  );
}
