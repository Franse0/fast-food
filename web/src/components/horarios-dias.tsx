"use client";

import { useState } from "react";

// Los 7 días del horario, con un atajo para cargar el mismo horario en varios días de una vez.
// Va dentro del formulario de horarios: los campos dia0…dia6 son los que se guardan.
export function HorariosDias({ dias, iniciales }: { dias: string[]; iniciales: string[] }) {
  const [horas, setHoras] = useState(iniciales);
  const [desde, setDesde] = useState("20:00");
  const [hasta, setHasta] = useState("00:00");
  const [elegidos, setElegidos] = useState<number[]>([]);

  const alternar = (i: number) => setElegidos((e) => (e.includes(i) ? e.filter((x) => x !== i) : [...e, i]));
  const aplicar = (valor: string) => {
    setHoras((h) => h.map((v, i) => (elegidos.includes(i) ? valor : v)));
    setElegidos([]);
  };

  return (
    <>
      <div className="flex flex-col gap-3 rounded-xl bg-fondo p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>Mismo horario</span>
          <input type="time" aria-label="Desde" className="campo w-auto font-normal" value={desde} onChange={(e) => setDesde(e.target.value)} />
          <span aria-hidden="true">a</span>
          <input type="time" aria-label="Hasta" className="campo w-auto font-normal" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Días en que se repite">
          {dias.map((d, i) => (
            <button key={d} type="button" aria-pressed={elegidos.includes(i)} aria-label={d} onClick={() => alternar(i)}
              className={`grid size-10 cursor-pointer place-items-center rounded-full border-2 text-sm font-semibold ${elegidos.includes(i) ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta"}`}>
              {d.slice(0, 2)}
            </button>
          ))}
          <button type="button" className="cursor-pointer px-2 text-sm font-semibold underline" onClick={() => setElegidos([0, 1, 2, 3, 4])}>Lun a vie</button>
          <button type="button" className="cursor-pointer px-2 text-sm font-semibold underline" onClick={() => setElegidos([0, 1, 2, 3, 4, 5, 6])}>Todos</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-claro flex-1" disabled={!elegidos.length || !desde || !hasta} onClick={() => aplicar(`${desde}-${hasta}`)}>
            Poner {desde}–{hasta} {elegidos.length ? `(${elegidos.length} ${elegidos.length === 1 ? "día" : "días"})` : ""}
          </button>
          <button type="button" className="btn-claro" disabled={!elegidos.length} onClick={() => aplicar("")}>Cerrado</button>
        </div>
      </div>

      <div className="grid gap-2 lg:grid-cols-2 lg:gap-x-6">
        {dias.map((d, i) => (
          <label key={d} className="grid grid-cols-[96px_1fr] items-center gap-2 text-sm font-semibold">
            {d}
            <input className="campo font-normal" name={`dia${i}`} value={horas[i]} onChange={(e) => setHoras((h) => h.map((v, j) => (j === i ? e.target.value : v)))}
              placeholder="Cerrado" inputMode="numeric" pattern="\s*(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})?\s*" />
          </label>
        ))}
      </div>
    </>
  );
}
