// Adónde mandamos al cliente para pagar. La integración con Mercado Pago (Checkout Pro)
// llega con el bloque 8; mientras tanto, fuera de producción, hay un pago simulado para probar.
export function pagosSimulados() {
  return process.env.PAGOS_SIMULADOS === "1" || process.env.NODE_ENV !== "production";
}

export function urlDePago(publicToken: string): string | null {
  if (pagosSimulados()) return `/pago/simulado/${publicToken}`;
  return null;
}
