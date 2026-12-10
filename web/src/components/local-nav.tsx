"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS: Record<string, React.ReactNode> = {
  pedidos: <><path d="M4 2h14v18l-2.8-1.8L12.4 20l-2.8-1.8L6.8 20 4 18.2z" /><path d="M8 8h6M8 12h6" /></>,
  reservas: <><rect x="3" y="4" width="16" height="15" rx="2" /><path d="M3 9h16M7 2v4M15 2v4" /></>,
  caja: <><rect x="2" y="6" width="18" height="12" rx="2" /><circle cx="11" cy="12" r="2.5" /></>,
  local: <><path d="M3 10 11 3l8 7v9H3z" /><path d="M9 19v-5h4v5" /></>,
};

export type Tab = { href: string; label: string; icon: keyof typeof ICONOS | string; badge?: number };

export function LocalNav({ tabs }: { tabs: Tab[] }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Mi local"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-20 grid gap-1 bg-mostaza px-2 pt-2 pb-[max(14px,env(safe-area-inset-bottom))] md:mx-auto md:max-w-xl md:rounded-t-2xl"
    >
      {tabs.map((t) => {
        const active = t.href === "/local" ? path === "/local" || ["/local/datos", "/local/carta", "/local/mesas", "/local/club", "/local/cobro", "/local/equipo"].some((p) => path.startsWith(p)) : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
            className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold no-underline ${active ? "bg-tinta text-mostaza" : "text-tinta"}`}>
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{ICONOS[t.icon]}</svg>
            {t.label}
            {!!t.badge && <span className="absolute top-0.5 right-[22%] grid min-w-5 place-items-center rounded-full bg-rojo px-1 text-[11px] leading-5 text-white">{t.badge}<span className="sr-only"> nuevos</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
