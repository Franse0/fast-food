import { renovarSuscripciones } from "@/lib/socio-service";
import { pagosSimulados } from "@/lib/pasarela";

// Renueva las suscripciones vencidas. Lo llama un cron una vez por día con el header
// Authorization: Bearer <CRON_SECRET>.
export async function POST(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("No autorizado", { status: 401 });
  return Response.json(await renovarSuscripciones(new Date(), pagosSimulados()));
}
