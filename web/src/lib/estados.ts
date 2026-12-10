// Estados del pedido y de la reserva (bloque 7): qué pasos están permitidos.
// No se puede saltear ni volver atrás.

export const ESTADO_PEDIDO: Record<string, string> = {
  PENDING_PAYMENT: "Pago pendiente",
  PAYMENT_FAILED: "Pago fallido",
  PAID: "Nuevo",
  PREPARING: "En cocina",
  READY: "Listo",
  PICKED_UP: "Retirado",
  REJECTED: "Rechazado",
};

// El sistema pasa a Pagado (o Pago fallido); el local hace el resto.
export const PASOS_PEDIDO: Record<string, string[]> = {
  PENDING_PAYMENT: ["PAID", "PAYMENT_FAILED"],
  PAYMENT_FAILED: ["PAID"],
  PAID: ["PREPARING", "REJECTED"],
  PREPARING: ["READY", "REJECTED"],
  READY: ["PICKED_UP"],
  PICKED_UP: [],
  REJECTED: [],
};

export const ESTADO_RESERVA: Record<string, string> = {
  DEPOSIT_PENDING: "Seña pendiente",
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  ARRIVED: "Llegó",
  NO_SHOW: "No vino",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
};

export const PASOS_RESERVA: Record<string, string[]> = {
  DEPOSIT_PENDING: ["PENDING", "CANCELLED"],
  PENDING: ["CONFIRMED", "REJECTED", "CANCELLED"],
  CONFIRMED: ["ARRIVED", "NO_SHOW", "CANCELLED"],
  ARRIVED: [],
  NO_SHOW: [],
  REJECTED: [],
  CANCELLED: [],
};

export const puedePasar = (pasos: Record<string, string[]>, de: string, a: string) => pasos[de]?.includes(a) ?? false;
