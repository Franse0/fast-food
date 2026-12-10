import { redirect } from "next/navigation";
import { getCurrentUser, inicioDe } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { cambiarClave } from "@/app/local/actions";

export default async function ClavePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  if (!user.mustChangePassword) redirect(inicioDe(user));
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <p className="font-display text-lg font-bold">Hola, {user.name.split(" ")[0]}</p>
          <h1 className="font-display text-[44px] leading-[0.95] font-extrabold tracking-[-0.03em]">Elegí tu contraseña</h1>
          <p className="mt-2">Entraste con una clave temporal. Cambiala por una tuya para seguir.</p>
        </div>
        <ActionForm action={cambiarClave} submitLabel="Guardar y entrar" buttonFull className="ticket flex flex-col gap-4 px-5 pt-5 pb-10">
          <label className="etiqueta">Contraseña nueva<input className="campo font-normal" name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
          <label className="etiqueta">Repetila<input className="campo font-normal" name="password2" type="password" minLength={8} required autoComplete="new-password" /></label>
        </ActionForm>
      </div>
    </main>
  );
}
