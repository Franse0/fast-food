"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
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

// Un solo contexto de audio para toda la página. Los navegadores lo dejan "suspendido" hasta que
// la persona toca la página: por eso se desbloquea con el primer toque o tecla, y con el botón.
let ctx: AudioContext | null = null;
const contexto = () => (ctx ??= new AudioContext());
const sonidoListo = () => ctx?.state === "running";
const oyentesAudio = new Set<() => void>();
const avisarAudio = () => oyentesAudio.forEach((fn) => fn());
const suscribirAudio = (fn: () => void) => {
  oyentesAudio.add(fn);
  return () => oyentesAudio.delete(fn);
};
function desbloquear() {
  try {
    const c = contexto();
    if (c.state === "suspended") void c.resume().then(avisarAudio);
    else avisarAudio();
  } catch {}
}

// Campanita de dos notas (mi y la), suave pero clara: cada nota con su armónico y una caída larga.
function sonar() {
  try {
    const c = contexto();
    if (c.state === "suspended") void c.resume();
    const t0 = c.currentTime + 0.02;
    for (const [inicio, freq] of [[0, 659.25], [0.18, 880]]) {
      for (const [mult, vol] of [[1, 0.22], [2, 0.06], [3, 0.025]]) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.value = freq * mult;
        g.gain.setValueAtTime(0.0001, t0 + inicio);
        g.gain.exponentialRampToValueAtTime(vol, t0 + inicio + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + inicio + 0.9);
        o.connect(g).connect(c.destination);
        o.start(t0 + inicio);
        o.stop(t0 + inicio + 0.95);
      }
    }
  } catch {}
}

function useDesbloqueo() {
  // Con el primer toque o tecla en la página se habilita el sonido (y queda habilitado al cambiar de pantalla).
  const listo = useSyncExternalStore(suscribirAudio, sonidoListo, () => false);
  useEffect(() => {
    document.addEventListener("pointerdown", desbloquear);
    document.addEventListener("keydown", desbloquear);
    return () => {
      document.removeEventListener("pointerdown", desbloquear);
      document.removeEventListener("keydown", desbloquear);
    };
  }, []);
  return listo;
}

// Botón para prender o apagar el sonido del panel (y habilitarlo si el navegador lo tiene bloqueado).
export function BotonSonido({ className = "" }: { className?: string }) {
  const sonido = useSyncExternalStore(suscribir, leer, () => true);
  const listo = useDesbloqueo();
  const bloqueado = sonido && !listo;
  return (
    <button type="button" aria-pressed={sonido}
      onClick={() => {
        // Tocar el botón también lo habilita; al prenderlo suena una vez para probar.
        if (bloqueado) {
          desbloquear();
          return sonar();
        }
        if (!sonido) sonar();
        guardar(!sonido);
      }}
      className={`${bloqueado ? "btn border-mostaza bg-mostaza text-tinta" : "btn-claro"} px-3.5 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8v4h3l4 3V5L6 8z" />
        {sonido ? <path d="M13 7a4 4 0 0 1 0 6M15.5 4.5a7.5 7.5 0 0 1 0 11" /> : <path d="m13 8 4 4M17 8l-4 4" />}
      </svg>
      {bloqueado ? "Tocá para activar el sonido" : sonido ? "Sonido prendido" : "Sonido apagado"}
    </button>
  );
}

type Aviso = { tipo: "pedido" | "reserva"; n: number; vez: number };

// Avisos de todo el panel del local: refresca cada 15 s en cualquier pantalla y, si entra un pedido
// o una reserva para confirmar, suena y muestra un cartel con el link, estés donde estés.
export function AvisosLocal({ pedidos, reservas }: { pedidos: number; reservas: number }) {
  const router = useRouter();
  const sonido = useSyncExternalStore(suscribir, leer, () => true);
  useDesbloqueo();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  // Compara con lo que había en la vuelta anterior (sin efectos, para no avisar dos veces).
  const [previo, setPrevio] = useState({ pedidos, reservas });
  const [aviso, setAviso] = useState<Aviso | null>(null);
  if (previo.pedidos !== pedidos || previo.reservas !== reservas) {
    setPrevio({ pedidos, reservas });
    const vez = (aviso?.vez ?? 0) + 1;
    if (pedidos > previo.pedidos) setAviso({ tipo: "pedido", n: pedidos - previo.pedidos, vez });
    else if (reservas > previo.reservas) setAviso({ tipo: "reserva", n: reservas - previo.reservas, vez });
  }
  useEffect(() => {
    if (!aviso) return;
    if (sonido) sonar();
    const t = setTimeout(() => setAviso(null), 10_000);
    return () => clearTimeout(t);
    // Suena una vez por aviso nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aviso?.vez]);
  if (!aviso) return null;
  const pedido = aviso.tipo === "pedido";
  return (
    <div role="status" className="fixed inset-x-3 top-3 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-verde px-4 py-3 text-white shadow-[0_10px_30px_rgba(30,27,46,.3)] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:top-auto">
      <span className="flex-1 font-display text-lg font-bold">
        {pedido ? (aviso.n === 1 ? "Entró un pedido nuevo" : `Entraron ${aviso.n} pedidos nuevos`) : aviso.n === 1 ? "Entró una reserva para confirmar" : `Entraron ${aviso.n} reservas para confirmar`}
      </span>
      <Link href={pedido ? "/local/pedidos" : "/local/reservas"} onClick={() => setAviso(null)} className="btn min-h-10 border-white bg-white px-3.5 text-sm text-tinta">Ver</Link>
      <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="grid size-8 cursor-pointer place-items-center rounded-full text-white/80 hover:bg-white/15">✕</button>
    </div>
  );
}

// Refresca la pantalla cada tanto y suena cuando sube "nuevos" (si el sonido está prendido).
// Lo usan las páginas del cliente (su pedido, su reserva); el panel del local usa AvisosLocal.
export function AutoRefresh({ nuevos, cada = 15 }: { nuevos: number; cada?: number }) {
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
  return null;
}
