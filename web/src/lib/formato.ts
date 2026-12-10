export const TZ = "America/Argentina/Buenos_Aires";
export const pesos = (n: number) => `$\u00a0${n.toLocaleString("es-AR")}`;
export const hora = (d: Date) => d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
export const diaLargo = (d: Date) => d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
// "2026-12-10" del día en Argentina
export const isoDia = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
export const minutosDesde = (d: Date, ahora: number) => Math.max(0, Math.floor((ahora - d.getTime()) / 60_000));
