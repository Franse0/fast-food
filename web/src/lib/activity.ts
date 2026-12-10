import { db } from "./db";

export function logActivity(input: {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string;
  detail?: string;
}) {
  return db.activityLog.create({ data: input });
}
