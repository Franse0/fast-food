import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { createRestaurant } from "../../actions";
import { ActionForm } from "@/components/action-form";

export default async function NuevoLocalPage() {
  await requireAdmin();
  return (
    <>
      <Link href="/admin/locales" className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        Locales
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="titulo">Dar de alta</h1>
        <p className="text-sm text-gris">Se crea el local en borrador y el usuario del dueño con una contraseña temporal. Por ahora cada dueño tiene un solo local.</p>
      </header>
      <ActionForm action={createRestaurant} submitLabel="Crear local" resetOnSuccess linkToRestaurant buttonFull className="flex flex-col gap-4">
        <fieldset className="ticket flex flex-col gap-3 px-4 pt-3 pb-8">
          <legend className="sr-only">El local</legend>
          <p className="subtitulo" aria-hidden="true">1 · El local</p>
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required placeholder="Lomitos Don Tito" /></label>
          <label className="etiqueta">Dirección<input className="campo font-normal" name="address" placeholder="Tucumán 1250, General Roca" /></label>
          <label className="etiqueta">Teléfono del local<input className="campo font-normal" name="phone" type="tel" /></label>
        </fieldset>
        <fieldset className="ticket flex flex-col gap-3 px-4 pt-3 pb-8">
          <legend className="sr-only">El dueño</legend>
          <p className="subtitulo" aria-hidden="true">2 · El dueño</p>
          <label className="etiqueta">Nombre<input className="campo font-normal" name="ownerName" required autoComplete="off" /></label>
          <label className="etiqueta">Email<input className="campo font-normal" name="ownerEmail" type="email" required autoComplete="off" /></label>
          <label className="etiqueta">Teléfono<input className="campo font-normal" name="ownerPhone" type="tel" /></label>
        </fieldset>
        <label className="etiqueta">Notas internas (contacto, acuerdos)<textarea className="campo font-normal" name="internalNotes" rows={3} /></label>
      </ActionForm>
    </>
  );
}
