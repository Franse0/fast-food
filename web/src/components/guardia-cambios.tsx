"use client";

import { useEffect, useRef, useState } from "react";

// Va dentro de un formulario. Si se tocó algo y no se guardó, avisa antes de irse de la página
// (por un link de la app o cerrando la pestaña) y muestra "Sin guardar".
export function GuardiaCambios() {
  const marca = useRef<HTMLSpanElement>(null);
  const [sucio, setSucio] = useState(false);

  useEffect(() => {
    const form = marca.current?.closest("form");
    if (!form) return;
    const cambio = () => setSucio(true);
    const guardo = () => setSucio(false);
    form.addEventListener("input", cambio);
    form.addEventListener("change", cambio);
    form.addEventListener("submit", guardo);
    return () => {
      form.removeEventListener("input", cambio);
      form.removeEventListener("change", cambio);
      form.removeEventListener("submit", guardo);
    };
  }, []);

  useEffect(() => {
    if (!sucio) return;
    const alCerrar = (e: BeforeUnloadEvent) => e.preventDefault();
    // Los links de la app no recargan la página, así que los frenamos a mano.
    const alClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!a || a.getAttribute("target") === "_blank") return;
      if (!window.confirm("Tenés cambios sin guardar. ¿Salir igual y perderlos?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", alCerrar);
    document.addEventListener("click", alClick, true);
    return () => {
      window.removeEventListener("beforeunload", alCerrar);
      document.removeEventListener("click", alClick, true);
    };
  }, [sucio]);

  return (
    <span ref={marca} role="status" className={sucio ? "self-start rounded-full bg-mostaza-claro px-2.5 py-0.5 text-xs font-bold text-[#8A4B00]" : "sr-only"}>
      {sucio ? "Sin guardar" : ""}
    </span>
  );
}
