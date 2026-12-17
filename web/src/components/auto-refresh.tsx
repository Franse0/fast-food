"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

// El sonido se guarda en el navegador: cada compu o celular del local decide si suena.
const CLAVE = "pedidos-sonido";
const oyentes = new Set<() => void>();
const suscribir = (fn: () => void) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};
const leer = () => localStorage.getItem(CLAVE) !== "no";
const guardar = (on: boolean) => {
  localStorage.setItem(CLAVE, on ? "si" : "no");
  oyentes.forEach((fn) => fn());
};

function sonar() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    o.frequency.value = 880;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.25);
  } catch {}
}

// Refresca la pantalla cada tanto y suena cuando entran pedidos nuevos (si el sonido está prendido).
// Con boton, muestra el botón para prender o apagar el sonido.
export function AutoRefresh({ nuevos, cada = 15, boton = false, className = "" }: { nuevos: number; cada?: number; boton?: boolean; className?: string }) {
  const router = useRouter();
  const previo = useRef(nuevos);
  const sonido = useSyncExternalStore(suscribir, leer, () => true);
  useEffect(() => {
    const t = setInterval(() => router.refresh(), cada * 1000);
    return () => clearInterval(t);
  }, [router, cada]);
  useEffect(() => {
    if (nuevos > previo.current && sonido) sonar();
    previo.current = nuevos;
  }, [nuevos, sonido]);
  if (!boton) return null;
  return (
    <button type="button" aria-pressed={sonido} onClick={() => guardar(!sonido)} className={`btn-claro px-3.5 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8v4h3l4 3V5L6 8z" />
        {sonido ? <path d="M13 7a4 4 0 0 1 0 6M15.5 4.5a7.5 7.5 0 0 1 0 11" /> : <path d="m13 8 4 4M17 8l-4 4" />}
      </svg>
      {sonido ? "Sonido prendido" : "Sonido apagado"}
    </button>
  );
}
