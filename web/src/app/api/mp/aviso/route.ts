import { procesarAviso, verificarFirma, ErrorMP } from "@/lib/mercadopago";

// Avisos de Mercado Pago (pagos y cuotas de socios). Solo se aceptan con la firma de la aplicación
// (MP_WEBHOOK_SECRET). El aviso solo dice qué mirar: el pago se consulta en Mercado Pago con el token del local.
export async function POST(req: Request) {
  const secreto = process.env.MP_WEBHOOK_SECRET;
  if (!secreto) return new Response("Avisos no configurados", { status: 503 });
  const u = new URL(req.url);
  const local = u.searchParams.get("local") ?? "";
  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = (await req.json()) as Record<string, unknown>;
  } catch {
    // sin cuerpo: se usa lo que viene en la URL
  }
  const data = (cuerpo.data ?? {}) as Record<string, unknown>;
  const dataId = u.searchParams.get("data.id") ?? (data.id != null ? String(data.id) : "");
  const firma = verificarFirma({ secreto, firma: req.headers.get("x-signature") ?? "", requestId: req.headers.get("x-request-id") ?? "", dataId });
  if (firma !== "ok") return new Response("Firma inválida", { status: 401 });
  const tipo = String(cuerpo.type ?? u.searchParams.get("type") ?? "");
  try {
    await procesarAviso(local, { tipo, id: dataId });
  } catch (e) {
    // Si Mercado Pago no respondió, que lo vuelva a mandar más tarde.
    if (e instanceof ErrorMP && (e.status === 0 || e.status === 429 || e.status >= 500)) return new Response("Reintentar", { status: 503 });
  }
  return Response.json({ ok: true });
}
