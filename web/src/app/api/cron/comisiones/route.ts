import { liquidarDia } from "@/lib/comision-service";
import { isoDia } from "@/lib/formato";

// Calcula la comisión de ayer de cada local. Lo llama un cron una vez por día (de madrugada) con
// Authorization: Bearer <CRON_SECRET>.
export async function POST(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("No autorizado", { status: 401 });
  const ayer = isoDia(new Date(Date.now() - 86_400_000));
  const r = await liquidarDia(ayer);
  return Response.json({ dia: ayer, locales: r.length });
}
