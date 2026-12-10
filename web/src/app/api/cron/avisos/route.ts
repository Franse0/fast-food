import { enviarAvisos } from "@/lib/avisos";

// Manda los avisos pendientes por WhatsApp o mail. Lo llama un cron cada minuto con
// Authorization: Bearer <CRON_SECRET>.
export async function POST(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("No autorizado", { status: 401 });
  return Response.json(await enviarAvisos());
}
