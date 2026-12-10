"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS = {
  inicio: <><path d="M3 10 11 3l8 7v9H3z" /><path d="M9 19v-5h4v5" /></>,
  locales: <><path d="M4 2h14v18l-2.8-1.8L12.4 20l-2.8-1.8L6.8 20 4 18.2z" /><path d="M8 8h6M8 12h6" /></>,
  usuarios: <><circle cx="11" cy="7" r="4" /><path d="M3 20c1-4 4.5-6 8-6s7 2 8 6" /></>,
  mas: <path d="M4 6h14M4 11h14M4 16h14" />,
};

const TABS = [
  { href: "/admin", label: "Inicio", icon: ICONOS.inicio, match: (p: string) => p === "/admin" },
  { href: "/admin/locales", label: "Locales", icon: ICONOS.locales, match: (p: string) => p.startsWith("/admin/locales") },
  { href: "/admin/usuarios", label: "Usuarios", icon: ICONOS.usuarios, match: (p: string) => p.startsWith("/admin/usuarios") },
  {
    href: "/admin/mas",
    label: "Más",
    icon: ICONOS.mas,
    match: (p: string) => ["/admin/mas", "/admin/comisiones", "/admin/administradores", "/admin/actividad"].some((x) => p.startsWith(x)),
  },
];

function Icono({ children }: { children: React.ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

// En el celular: barra de pestañas mostaza abajo. Desde md: columna a la izquierda.
export function AdminNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Panel de administrador"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 gap-1 bg-mostaza px-2 pt-2 pb-[max(14px,env(safe-area-inset-bottom))] md:static md:flex md:flex-col md:bg-transparent md:p-0"
    >
      {TABS.map((t) => {
        const active = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold no-underline md:flex-row md:justify-start md:gap-3 md:px-3 md:text-[15px] ${
              active ? "bg-tinta text-mostaza" : "text-tinta md:text-white md:hover:bg-white/10"
            }`}
          >
            <Icono>{t.icon}</Icono>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
