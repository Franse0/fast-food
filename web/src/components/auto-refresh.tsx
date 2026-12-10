"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// Refresca la pantalla cada tanto y suena cuando entran pedidos nuevos.
export function AutoRefresh({ nuevos, cada = 15 }: { nuevos: number; cada?: number }) {
  const router = useRouter();
  const previo = useRef(nuevos);
  useEffect(() => {
    const t = setInterval(() => router.refresh(), cada * 1000);
    return () => clearInterval(t);
  }, [router, cada]);
  useEffect(() => {
    if (nuevos > previo.current) {
      try {
        const ctx = new AudioContext();
        const o = ctx.createOscillator();
        o.frequency.value = 880;
        o.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.25);
      } catch {}
    }
    previo.current = nuevos;
  }, [nuevos]);
  return null;
}
