import { correrVencimientos } from "@/lib/vencimientos";

// Vencimientos de pedidos y reservas. Lo llama un cron cada 5 minutos con
// Authorization: Bearer <CRON_SECRET>.
export async function POST(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("No autorizado", { status: 401 });
  return Response.json(await correrVencimientos());
}
