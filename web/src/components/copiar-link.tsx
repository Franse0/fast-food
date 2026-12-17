"use client";

import { useState } from "react";

// Ícono chico que abre un link en otra pestaña.
export function AbrirLink({ href, className = "" }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label="Abrir en otra pestaña"
      title="Abrir"
      className={`grid size-9 flex-none place-items-center rounded-lg no-underline opacity-80 hover:opacity-100 ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" /></svg>
    </a>
  );
}

// Ícono chico que copia un link al portapapeles; un momento muestra un tilde para avisar que lo copió.
export function CopiarLink({ texto, className = "" }: { texto: string; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      aria-label={copiado ? "Link copiado" : "Copiar link"}
      title={copiado ? "Copiado" : "Copiar link"}
      className={`grid size-9 flex-none cursor-pointer place-items-center rounded-lg opacity-80 hover:opacity-100 ${className}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        } catch {
          window.prompt("Copiá el link:", texto);
        }
      }}
    >
      {copiado ? (
        <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8.5 3.2 3L13 4.5" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5V3a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" /></svg>
      )}
    </button>
  );
}
