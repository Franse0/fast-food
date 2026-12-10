import { db } from "./db";

export const DEFAULT_COMMISSION_KEY = "comision_general_pct";

export async function getDefaultCommission(): Promise<number | null> {
  const row = await db.platformSetting.findUnique({ where: { key: DEFAULT_COMMISSION_KEY } });
  return row ? Number(row.value) : null;
}
