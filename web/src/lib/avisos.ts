// Avisos al cliente en cada cambio de estado. El envío real (WhatsApp, mail o push)
// llega con el bloque 8; mientras tanto el cliente ve el estado en su seguimiento.
export const TEXTO_AVISO: Record<string, string> = {
  "order:PREPARING": "Tu pedido está en cocina.",
  "order:READY": "¡Tu pedido está listo para retirar!",
  "order:REJECTED": "El local rechazó tu pedido. Te devolvemos la plata.",
  "reservation:CONFIRMED": "Tu reserva está confirmada.",
  "reservation:REJECTED": "El local no puede tomar tu reserva. Si pagaste seña, te la devolvemos.",
  "reservation:CANCELLED": "Tu reserva se canceló.",
};

export async function avisarCliente(entity: "order" | "reservation", id: string, estado: string) {
  void id;
  return TEXTO_AVISO[`${entity}:${estado}`] ?? null;
}
