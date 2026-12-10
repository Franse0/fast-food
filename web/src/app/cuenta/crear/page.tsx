import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { crearCuenta } from "@/app/socio-actions";

export default async function CrearCuenta({ searchParams }: PageProps<"/cuenta/crear">) {
  const { volver } = await searchParams;
  const v = typeof volver === "string" ? volver : "/socio";
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <p className="font-display text-lg font-bold">Fast food</p>
          <h1 className="font-display text-[44px] leading-[0.95] font-extrabold tracking-[-0.03em]">Creá tu cuenta</h1>
          <p className="mt-2">Para ser socio y tener tu credencial. Para pedir no hace falta.</p>
        </div>
        <ActionForm action={crearCuenta} submitLabel="Crear cuenta" buttonFull className="ticket flex flex-col gap-4 px-5 pt-5 pb-10">
          <input type="hidden" name="volver" value={v} />
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={80} autoComplete="name" /></label>
          <label className="etiqueta">Email<input className="campo font-normal" name="email" type="email" required autoComplete="email" /></label>
          <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" required maxLength={25} autoComplete="tel" /></label>
          <label className="etiqueta">Contraseña<input className="campo font-normal" name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
        </ActionForm>
        <p className="text-center">¿Ya tenés cuenta? <Link href={`/ingresar?volver=${encodeURIComponent(v)}`} className="font-semibold">Ingresá</Link></p>
      </div>
    </main>
  );
}
