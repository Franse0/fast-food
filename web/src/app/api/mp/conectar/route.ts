import { redirect } from "next/navigation";
import { conectarMP, leerEstado } from "@/lib/mercadopago";
import { requireLocal } from "@/lib/session";

// Mercado Pago vuelve acá después de que el dueño autoriza. El estado firmado dice qué local lo pidió,
// y además tiene que ser el local del dueño que tiene la sesión abierta.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const code = u.searchParams.get("code") ?? "";
  const localId = leerEstado(u.searchParams.get("state") ?? "");
  const { restaurant } = await requireLocal({ roles: ["OWNER"] });
  if (!code || !localId || localId !== restaurant.id) redirect("/local/cobro?mp=error");
  const r = await conectarMP(restaurant.id, code);
  redirect(`/local/cobro?mp=${"ok" in r ? "ok" : "error"}`);
}
