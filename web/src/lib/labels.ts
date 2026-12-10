export const RESTAURANT_STATUS: Record<string, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  PAUSED: "Pausado",
};

export const ROLES: Record<string, string> = {
  ADMIN: "Administrador",
  OWNER: "Dueño de local",
  CUSTOMER: "Cliente",
};

// 4.5 → "4,5 %"; null → "—"
export function formatPct(n: number | null) {
  return n === null ? "—" : `${n.toLocaleString("es-AR")} %`;
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const ACTIONS: Record<string, string> = {
  ingresar: "Ingresó",
  crear_admin: "Creó un administrador",
  crear_usuario: "Creó un usuario",
  crear_local: "Dio de alta un local",
  editar_local: "Editó un local",
  estado_local_published: "Publicó un local",
  estado_local_paused: "Pausó un local",
  estado_local_draft: "Pasó un local a borrador",
  bloquear_usuario: "Bloqueó un usuario",
  reactivar_usuario: "Reactivó un usuario",
  resetear_clave: "Reseteó una contraseña",
  comision_general: "Cambió la comisión general",
};

export function actionLabel(action: string) {
  return ACTIONS[action] ?? action;
}
