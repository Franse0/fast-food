"use client";

import { useState } from "react";
import type { Variantes } from "@/lib/variantes";

const conPuntos = (digitos: string) => (digitos ? Number(digitos).toLocaleString("es-AR") : "");
const soloDigitos = (texto: string) => texto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8);

// Criterios que vienen listos; con el + se suman otros (Sabor, Masa, Cocción…).
const SUGERIDOS: Record<string, string[]> = { Tamaño: ["Chica", "Mediana", "Grande"], Unidades: ["Unidad", "x6", "x12"] };
const MAX_EJES = 2;

const chip = "rounded-full border-2 px-2.5 py-1 text-[13px] font-semibold";
const mismo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// nuevo / nuevas: lo creado en este formulario (solo eso se puede borrar acá; lo guardado se borra desde Mi local).
type Eje = { nombre: string; opciones: string[]; elegidas: string[]; nuevo?: boolean; nuevas?: string[] };

// Campo de pesos que muestra "$ 1.500" mientras se escribe.
function Pesos({ id, valor, onChange, className, label, required }: { id?: string; valor: string; onChange: (d: string) => void; className: string; label: string; required?: boolean }) {
  return (
    <input id={id} required={required} className={className} inputMode="numeric" aria-label={label} placeholder="$ 0"
      value={valor ? `$ ${conPuntos(valor)}` : ""} onChange={(e) => onChange(soloDigitos(e.target.value))} />
  );
}

// Un + que se abre en un campito para escribir y sumar. Con Enter suma y queda abierto para la siguiente;
// al salir del campo suma lo que haya escrito y se cierra.
function Sumar({ etiqueta, texto: rotulo, placeholder, abiertoInicial = false, onSumar }: { etiqueta: string; texto?: string; placeholder: string; abiertoInicial?: boolean; onSumar: (t: string) => void }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [texto, setTexto] = useState("");
  const sumar = () => {
    if (texto.trim()) onSumar(texto.trim());
    setTexto("");
  };
  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} aria-label={etiqueta} title={etiqueta}
        className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-tinta px-2 text-[13px] font-semibold text-white hover:bg-rojo">
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
        {rotulo}
      </button>
    );
  return (
    <input autoFocus={!abiertoInicial} className="campo h-9 min-h-0 w-44 py-1 text-sm font-normal" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={20} placeholder={placeholder} aria-label={etiqueta}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); sumar(); }
        if (e.key === "Escape") { e.preventDefault(); setTexto(""); setAbierto(false); }
      }}
      onBlur={() => { sumar(); if (!abiertoInicial) setAbierto(false); }} />
  );
}

function ejesIniciales(v: Variantes | null, delLocal: Record<string, string[]>): Eje[] {
  const base: Eje[] = Object.entries(SUGERIDOS).map(([nombre, opciones]) => ({ nombre, opciones, elegidas: [] }));
  // Lo que el local ya usó en otros productos: suma opciones a Tamaño/Unidades y trae sus criterios propios.
  for (const [nombre, opciones] of Object.entries(delLocal)) {
    const e = base.find((x) => mismo(x.nombre, nombre));
    if (e) e.opciones = [...e.opciones, ...opciones.filter((o) => !e.opciones.some((x) => mismo(x, o)))];
    else base.push({ nombre, opciones, elegidas: [] });
  }
  if (!v) return base;
  v.ejes.forEach((nombre, k) => {
    const usados = [...new Set(v.items.map((i) => i.valores[k]))];
    const e = base.find((x) => mismo(x.nombre, nombre));
    if (e) {
      e.elegidas = usados;
      e.opciones = [...e.opciones, ...usados.filter((u) => !e.opciones.some((o) => mismo(o, u)))];
    } else base.push({ nombre, opciones: usados, elegidas: usados });
  });
  return base;
}

// Precio del producto, en pesos. Con "Tiene variantes" se elige por qué varía (hasta 2 criterios), qué opciones
// tiene cada uno y el precio de cada combinación (casillero vacío = no se vende).
// Viaja como JSON en el campo "variantes"; el producto queda con el precio de la más barata.
export function CampoPrecio({ inicial, variantesIniciales = null, criteriosLocal = {}, className = "campo font-normal" }: { inicial?: number | null; variantesIniciales?: Variantes | null; criteriosLocal?: Record<string, string[]>; className?: string }) {
  const [digitos, setDigitos] = useState(inicial ? String(inicial) : "");
  const [variantes, setVariantes] = useState(!!variantesIniciales);
  const [ejes, setEjes] = useState<Eje[]>(() => ejesIniciales(variantesIniciales, criteriosLocal));
  const [activos, setActivos] = useState<string[]>(variantesIniciales?.ejes ?? []);
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries((variantesIniciales?.items ?? []).map((i) => [i.valores.join("|"), String(i.precio)])),
  );
  // Variantes que se muestran pero no se venden.
  const [soloVer, setSoloVer] = useState<string[]>(() => (variantesIniciales?.items ?? []).filter((i) => i.soloLectura).map((i) => i.valores.join("|")));

  // Criterios marcados, en el orden en que se marcaron (el primero va en las filas de la grilla).
  const marcados = activos.map((n) => ejes.find((e) => e.nombre === n)).filter((e): e is Eje => !!e);
  const enUso = marcados.filter((e) => e.elegidas.length > 0);
  const combinaciones: string[][] =
    enUso.length === 2 ? enUso[0].elegidas.flatMap((a) => enUso[1].elegidas.map((b) => [a, b])) : enUso.length === 1 ? enUso[0].elegidas.map((a) => [a]) : [];
  const cargadas = combinaciones
    .map((valores) => ({ valores, precio: precios[valores.join("|")] ?? "", soloLectura: soloVer.includes(valores.join("|")) }))
    .filter((x) => x.precio);
  // Precio de venta: la más barata que se vende (si todas son solo lectura, la más barata).
  const deVenta = cargadas.some((x) => !x.soloLectura) ? cargadas.filter((x) => !x.soloLectura) : cargadas;
  const masBajo = deVenta.length ? String(Math.min(...deVenta.map((x) => Number(x.precio)))) : "";
  const json = cargadas.length
    ? JSON.stringify({ ejes: enUso.map((e) => e.nombre), items: cargadas.map((x) => ({ valores: x.valores, precio: Number(x.precio), ...(x.soloLectura ? { soloLectura: true } : {}) })) })
    : "";

  const alternarEje = (nombre: string) =>
    setActivos((a) => (a.includes(nombre) ? a.filter((x) => x !== nombre) : a.length < MAX_EJES ? [...a, nombre] : a));
  const sumarEje = (nombre: string) => {
    if (ejes.some((e) => mismo(e.nombre, nombre))) return;
    setEjes((es) => [...es, { nombre, opciones: [], elegidas: [], nuevo: true, nuevas: [] }]);
    setActivos((a) => (a.length < MAX_EJES ? [...a, nombre] : a));
  };
  const cambiarEje = (nombre: string, fn: (e: Eje) => Eje) => setEjes((es) => es.map((e) => (e.nombre === nombre ? fn(e) : e)));
  // Las elegidas siguen el orden de la lista, así la grilla no salta.
  const alternarOpcion = (eje: Eje, o: string) =>
    cambiarEje(eje.nombre, (e) => ({ ...e, elegidas: e.elegidas.includes(o) ? e.elegidas.filter((x) => x !== o) : e.opciones.filter((x) => x === o || e.elegidas.includes(x)) }));
  const sumarOpcion = (eje: Eje, o: string) =>
    cambiarEje(eje.nombre, (e) => (e.opciones.some((x) => mismo(x, o)) ? e : { ...e, opciones: [...e.opciones, o], elegidas: [...e.elegidas, o], nuevas: [...(e.nuevas ?? []), o] }));
  const borrarOpcion = (eje: Eje, o: string) => {
    cambiarEje(eje.nombre, (e) => ({ ...e, opciones: e.opciones.filter((x) => x !== o), elegidas: e.elegidas.filter((x) => x !== o), nuevas: (e.nuevas ?? []).filter((x) => x !== o) }));
    setPrecios((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !k.split("|").includes(o))));
  };
  const borrarEje = (nombre: string) => {
    setEjes((es) => es.filter((e) => e.nombre !== nombre));
    setActivos((a) => a.filter((x) => x !== nombre));
  };
  // ✕ chiquita pegada a un chip, para borrar lo que sumó el local.
  const cruz = (etiqueta: string, onClick: () => void) => (
    <button type="button" onClick={onClick} aria-label={etiqueta} title={etiqueta}
      className="-ml-2.5 grid size-5 cursor-pointer place-items-center rounded-full border-2 border-fondo bg-gris text-white hover:bg-rojo">
      <svg width="8" height="8" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m4 4 8 8M12 4l-8 8" /></svg>
    </button>
  );
  const casillero = (valores: string[]) => {
    const k = valores.join("|");
    const solo = soloVer.includes(k);
    return (
      <span className="flex flex-col gap-0.5">
        <Pesos valor={precios[k] ?? ""} onChange={(d) => setPrecios((p) => ({ ...p, [k]: d }))} className="campo w-full min-w-0 font-normal" label={`Precio ${valores.join(" ")}`} />
        <label className={`flex w-fit cursor-pointer items-center gap-1 text-[12px] ${solo ? "font-semibold text-tinta" : "font-normal text-gris"}`} title="Se ve en la carta pero no se puede pedir">
          <input type="checkbox" checked={solo} onChange={(e) => setSoloVer((v) => (e.target.checked ? [...v, k] : v.filter((x) => x !== k)))} className="size-3 accent-tinta" />
          Solo lectura
        </label>
      </span>
    );
  };

  return (
    <>
      <div className="etiqueta">
        <label htmlFor="precio">Precio</label>
        {variantes ? (
          <p className="flex min-h-12 items-center text-sm font-normal text-gris">Va por variante, abajo.</p>
        ) : (
          <Pesos id="precio" required valor={digitos} onChange={setDigitos} className={className} label="Precio en pesos" />
        )}
        <label className="flex min-h-7 w-fit cursor-pointer items-center gap-1.5 text-[13px] font-semibold">
          <input type="checkbox" checked={variantes} onChange={(e) => setVariantes(e.target.checked)} className="size-3.5 accent-tinta" />
          Tiene variantes
        </label>
        <input type="hidden" name="price" value={variantes ? masBajo : digitos} />
        {variantes && <input type="hidden" name="variantes" value={json} />}
      </div>

      {variantes && (
        <div className="flex flex-col gap-3 rounded-xl bg-fondo p-3 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
            Variar por:
            {ejes.map((e) => {
              const on = activos.includes(e.nombre);
              const lleno = !on && activos.length >= MAX_EJES;
              return (
                <span key={e.nombre} className="flex items-center">
                  <button type="button" aria-pressed={on} disabled={lleno} onClick={() => alternarEje(e.nombre)}
                    title={lleno ? "Se puede variar por hasta 2 cosas a la vez" : undefined}
                    className={`${chip} cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
                    {on ? "✓ " : ""}{e.nombre}
                  </button>
                </span>
              );
            })}
            <Sumar etiqueta="Sumar otro criterio para variar" placeholder="Sabor, Masa… y Enter" onSumar={sumarEje} />
          </div>

          {marcados.map((e) => (
            <div key={e.nombre} className="flex flex-wrap items-center gap-1.5">
              <span className="flex w-24 items-center gap-1.5 text-sm font-semibold">
                {e.nombre}
                {e.nuevo && (
                  <button type="button" onClick={() => borrarEje(e.nombre)} aria-label={`Borrar ${e.nombre} y sus opciones`} title={`Borrar ${e.nombre}`}
                    className="grid size-5 flex-none cursor-pointer place-items-center rounded-full bg-gris text-white hover:bg-rojo">
                    <svg width="8" height="8" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m4 4 8 8M12 4l-8 8" /></svg>
                  </button>
                )}
              </span>
              {e.opciones.map((o) => (
                <span key={o} className="flex items-center">
                  <button type="button" aria-pressed={e.elegidas.includes(o)} onClick={() => alternarOpcion(e, o)}
                    className={`${chip} cursor-pointer ${e.elegidas.includes(o) ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
                    {o}
                  </button>
                  {e.nuevas?.includes(o) && cruz(`Borrar ${o}`, () => borrarOpcion(e, o))}
                </span>
              ))}
              <Sumar etiqueta={`Sumar una opción a ${e.nombre}`} texto="Opción" abiertoInicial={e.opciones.length === 0}
                placeholder={e.opciones.length ? "Escribí y Enter" : "Escribí una opción y Enter"} onSumar={(o) => sumarOpcion(e, o)} />
            </div>
          ))}

          {enUso.length === 2 && (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1.5 text-sm">
                <thead>
                  <tr>
                    <th />
                    {enUso[1].elegidas.map((b) => <th key={b} className="text-left font-semibold">{b}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {enUso[0].elegidas.map((a) => (
                    <tr key={a}>
                      <th className="pr-2 text-left font-semibold">{a}</th>
                      {enUso[1].elegidas.map((b) => <td key={b} className="min-w-28">{casillero([a, b])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {enUso.length === 1 && (
            <div className="grid gap-1.5 sm:max-w-sm">
              {enUso[0].elegidas.map((a) => (
                <label key={a} className="grid grid-cols-[96px_1fr] items-center gap-2 text-sm font-semibold">
                  {a}
                  {casillero([a])}
                </label>
              ))}
            </div>
          )}

          <p className="text-xs text-gris">
            {activos.length === 0
              ? "Elegí por qué varía (hasta 2 cosas) o sumá otra con el +."
              : enUso.length === 0
                ? "Tocá las opciones que vendés, o sumá otras con el +, y abajo aparecen los precios."
                : "Casillero vacío: esa combinación no se vende."}
          </p>
          {cargadas.length > 0 && <p className="text-xs text-gris">El cliente elige la variante en la carta y paga su precio; las de solo lectura se ven pero no se pueden pedir.</p>}
        </div>
      )}
    </>
  );
}
