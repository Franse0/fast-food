"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { reservar } from "@/app/pedir-actions";

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;
const HORAS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const horaAR = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

// enLinea: se abre dentro de la página del local, sin cambiar de página (con "Cerrar" en vez de volver).
export function ReservarForm({ slug, local, maxPersonas, sena, hoy, max, enLinea = false, sectores = [] }: { slug: string; local: string; maxPersonas: number; sena: { modo: string; monto: number }; hoy: string; max: string; enLinea?: boolean; sectores?: string[] }) {
  const [state, action, pending] = useActionState(reservar, undefined);
  const [people, setPeople] = useState(2);
  const [sector, setSector] = useState("");
  const horaRef = useRef<HTMLSelectElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const deposito = sena.modo === "PER_PERSON" ? sena.monto * people : sena.modo === "FIXED" ? sena.monto : 0;
  const enviar = () => {
    const data = new FormData(formRef.current!);
    startTransition(() => action(data));
  };
  return (
    <Contenedor slug={slug} local={local} enLinea={enLinea}>
      <form ref={formRef} className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <input type="hidden" name="slug" value={slug} />
        <section className="ticket flex flex-col gap-4 px-4 pt-4 pb-9">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold" id="lbl-personas">Personas</span>
            <span className="flex items-center gap-1 rounded-full bg-tinta p-0.5 text-white" role="group" aria-labelledby="lbl-personas">
              <button type="button" onClick={() => setPeople((p) => Math.max(1, p - 1))} aria-label="Una persona menos" className="grid size-11 cursor-pointer place-items-center rounded-full text-xl">−</button>
              <output className="min-w-6 text-center font-display text-xl font-extrabold" aria-live="polite">{people}</output>
              <button type="button" onClick={() => setPeople((p) => Math.min(maxPersonas, p + 1))} aria-label="Una persona más" className="grid size-11 cursor-pointer place-items-center rounded-full text-xl text-mostaza">+</button>
            </span>
            <input type="hidden" name="people" value={people} />
          </div>
          {sectores.length > 1 && (
            <div className="punteada flex flex-col gap-2 pt-4">
              <span className="font-semibold" id="lbl-sector">¿Dónde?</span>
              <input type="hidden" name="sector" value={sector} />
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby="lbl-sector">
                {["", ...sectores].map((o) => (
                  <button key={o || "-"} type="button" role="radio" aria-checked={sector === o} onClick={() => setSector(o)}
                    className={`min-h-10 cursor-pointer rounded-full border-2 px-3.5 text-sm font-semibold ${sector === o ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
                    {o || "Me da igual"}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="punteada grid grid-cols-[1fr_auto] gap-2 pt-4">
            <label className="etiqueta">Día<input className="campo font-normal" type="date" name="dia" required min={hoy} max={max} defaultValue={hoy} /></label>
            <label className="etiqueta">Hora
              <select ref={horaRef} className="campo font-normal" name="hora" defaultValue="21:00">{HORAS.map((h) => <option key={h}>{h}</option>)}</select>
            </label>
          </div>
        </section>

        {state?.error && (
          <div role="alert" className="flex flex-col gap-2 rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">
            {state.error}
            {state.sugerencias && state.sugerencias.length > 0 && (
              <span className="flex flex-wrap items-center gap-1.5">
                Hay lugar a las:
                {state.sugerencias.map((s) => (
                  <button key={s} type="button" className="chip min-h-11" onClick={() => { horaRef.current!.value = horaAR(s); enviar(); }}>{horaAR(s)}</button>
                ))}
              </span>
            )}
          </div>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="subtitulo">Tus datos</h2>
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={80} autoComplete="name" /></label>
          <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" required maxLength={25} autoComplete="tel" /></label>
          <label className="etiqueta">¿Algo que el local tenga que saber?<input className="campo font-normal" name="notes" maxLength={300} placeholder="Cumpleaños, silla de bebé…" /></label>
        </section>

        {deposito > 0 && (
          <p className="rounded-2xl bg-mostaza-claro p-4 text-sm">
            <strong className="font-semibold">{sena.modo === "PER_PERSON" ? `Seña de ${pesos(sena.monto)} por persona (${pesos(deposito)} en total).` : `Seña de ${pesos(deposito)}.`}</strong>{" "}
            Si no vas o cancelás la seña queda para el local.
          </p>
        )}

        <div className={enLinea ? "" : "fixed inset-x-0 bottom-0 z-20 bg-white px-4 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(30,27,46,.12)]"}>
          <button className="btn mx-auto flex min-h-13 w-full max-w-xl text-base" disabled={pending}>
            {pending ? "Un momento…" : deposito > 0 ? `Pagar seña de ${pesos(deposito)}` : "Pedir la reserva"}
          </button>
        </div>
      </form>
    </Contenedor>
  );
}

function Contenedor({ slug, local, enLinea, children }: { slug: string; local: string; enLinea: boolean; children: React.ReactNode }) {
  if (enLinea)
    return (
      <section id="reservar" aria-labelledby="titulo-reservar" className="mx-auto flex w-full max-w-[38rem] scroll-mt-4 flex-col gap-4 px-4 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="titulo-reservar" className="font-display text-2xl font-extrabold tracking-[-0.02em]">Reservar mesa</h2>
          <Link href={`/l/${slug}`} scroll={false} className="text-sm font-semibold text-gris">Cerrar</Link>
        </div>
        {children}
      </section>
    );
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-3 pb-36">
      <Link href={`/l/${slug}`} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        {local}
      </Link>
      <h1 className="titulo">Reservar mesa</h1>
      {children}
    </main>
  );
}
