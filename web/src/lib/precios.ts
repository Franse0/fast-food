// Aumento de precios redondeado a $10. Lo usan el servidor (al aplicar) y la vista previa en el navegador.
export const precioConAumento = (precio: number, pct: number) => Math.round((precio * (1 + pct / 100)) / 10) * 10;
