// Variantes de un producto: hasta 2 criterios (Tamaño, Unidades o uno propio como "Masa") y un precio por combinación.
// Se guardan como JSON en Product.variants; el precio del producto queda como el más bajo.
import { z } from "zod";

export type Variantes = { ejes: string[]; items: { valores: string[]; precio: number; soloLectura?: boolean }[] };

const texto = z.string().trim().min(1).max(20);
export const variantesSchema = z
  .object({
    ejes: z.array(texto).min(1).max(2, "Se puede variar por hasta 2 cosas a la vez."),
    items: z
      .array(
        z.object({
          valores: z.array(texto),
          precio: z.number().int("Cada variante va con su precio en pesos, sin centavos.").positive("Cada variante va con su precio en pesos, mayor a cero.").max(10_000_000),
          // Se muestra pero no se vende (la pinta para que se vea la oferta, la botella sí se vende).
          soloLectura: z.boolean().optional(),
        }),
      )
      .min(1, "Cargá el precio de al menos una variante.")
      .max(40, "Máximo 40 variantes por producto."),
  })
  .refine((v) => v.items.every((i) => i.valores.length === v.ejes.length), "Cada variante tiene que tener una opción por criterio.");

// Las primeras variantes se guardaron como lista con tamaño/unidades: se leen igual.
function deFormaVieja(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  const ejes = (["tamano", "unidades"] as const).filter((k) => v.some((x) => x?.[k]));
  return {
    ejes: ejes.map((k) => (k === "tamano" ? "Tamaño" : "Unidades")),
    items: v.map((x) => ({ valores: ejes.map((k) => x?.[k] ?? ""), precio: x?.precio })),
  };
}

export function leerVariantes(json: string | null | undefined): Variantes | null {
  if (!json) return null;
  try {
    const v = variantesSchema.safeParse(deFormaVieja(JSON.parse(json)));
    return v.success ? v.data : null;
  } catch {
    return null;
  }
}

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

// "Chica $ 9.000 · Grande $ 13.000" (o "Grande x6 $ 1.500" con dos criterios).
export function textoVariantes(v: Variantes | null) {
  return v ? v.items.map((i) => `${i.valores.join(" ")} ${pesos(i.precio)}${i.soloLectura ? " (solo lectura)" : ""}`).join(" · ") : "";
}

// Precio de venta del producto: la variante más barata que se vende (si todas son solo lectura, la más barata).
export function precioDeVenta(v: Variantes) {
  const venta = v.items.filter((i) => !i.soloLectura);
  return Math.min(...(venta.length ? venta : v.items).map((i) => i.precio));
}

// Criterios y opciones que el local ya usó en sus productos, para ofrecerlos al cargar uno nuevo.
export function criteriosDelLocal(jsons: (string | null)[]): Record<string, string[]> {
  const r: Record<string, string[]> = {};
  for (const j of jsons) {
    const v = leerVariantes(j);
    v?.ejes.forEach((eje, k) => {
      const clave = Object.keys(r).find((x) => x.toLowerCase() === eje.toLowerCase()) ?? eje;
      const lista = (r[clave] ??= []);
      for (const i of v.items) if (!lista.some((x) => x.toLowerCase() === i.valores[k].toLowerCase())) lista.push(i.valores[k]);
    });
  }
  return r;
}
