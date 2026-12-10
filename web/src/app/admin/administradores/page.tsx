import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Sello } from "@/components/sello";
import { createAdmin } from "../actions";

export default async function AdministradoresPage() {
  const yo = await requireAdmin();
  const admins = await db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } });
  return (
    <>
      <Link href="/admin/mas" className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Más
      </Link>
      <h1 className="titulo">Administradores</h1>
      <ul className="flex flex-col gap-2.5">
        {admins.map((a) => (
          <li key={a.id} className="tarjeta flex items-center gap-3">
            <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-tinta font-display text-lg font-extrabold text-mostaza">{a.name.charAt(0).toUpperCase()}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <strong className="font-semibold">{a.name}{a.id === yo.id && " (vos)"}</strong>
              <span className="truncate text-[13px] text-gris">{a.email}</span>
            </span>
            {!a.active && <Sello className="text-[11px] text-rojo">Bloqueado</Sello>}
          </li>
        ))}
      </ul>
      <details className="tarjeta py-1">
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">Sumar un administrador</summary>
        <ActionForm action={createAdmin} submitLabel="Crear administrador" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required /></label>
          <label className="etiqueta">Email<input className="campo font-normal" name="email" type="email" required autoComplete="off" /></label>
          <label className="etiqueta">Contraseña<input className="campo font-normal" name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
        </ActionForm>
      </details>
    </>
  );
}
