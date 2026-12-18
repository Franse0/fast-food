export const RESTAURANT_STATUS: Record<string, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  PAUSED: "Pausado",
};

export const ROLES: Record<string, string> = {
  ADMIN: "Administrador",
  OWNER: "Dueño de local",
  STAFF: "Equipo de local",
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
  cambiar_clave: "Eligió su contraseña",
  local_datos: "Editó los datos",
  local_horarios: "Cargó los horarios",
  local_abrir_pedidos: "Abrió los pedidos",
  local_pausar_pedidos: "Pausó los pedidos",
  carta_categoria: "Creó una categoría",
  carta_categoria_borrar: "Sacó una categoría",
  carta_producto: "Guardó un producto",
  carta_hay_stock: "Marcó con stock",
  carta_sin_stock: "Marcó sin stock",
  carta_solo_lectura: "Puso un producto en solo lectura",
  carta_a_la_venta: "Volvió a poner a la venta un producto",
  carta_borrar_producto: "Borró un producto",
  carta_subir_precios: "Subió los precios",
  mesas_agregar: "Agregó una mesa",
  mesas_borrar: "Borró una mesa",
  mesas_editar: "Editó una mesa",
  caja_cerrar: "Cerró la caja",
  reserva_duracion: "Cambió el tiempo de cada reserva",
  local_sena: "Cambió la seña",
  club_config: "Configuró el club",
  club_beneficio: "Agregó un beneficio",
  local_cobro: "Cargó la cuenta de cobro",
  equipo_sumar: "Sumó a alguien al equipo",
  equipo_quitar: "Quitó a alguien del equipo",
  club_uso: "Registró un beneficio de socio",
};

export function actionLabel(action: string) {
  return ACTIONS[action] ?? action;
}
