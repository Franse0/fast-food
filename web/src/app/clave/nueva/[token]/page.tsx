import { ActionForm } from "@/components/action-form";
import { nuevaClave } from "../../actions";

export default async function NuevaClavePage({ params }: PageProps<"/clave/nueva/[token]">) {
  const { token } = await params;
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <h1 className="font-display text-[44px] leading-[0.95] font-extrabold tracking-[-0.03em]">Clave nueva</h1>
          <p className="mt-2">Elegí una de al menos 8 caracteres. Después entrás con tu mail y esta clave.</p>
        </div>
        <ActionForm action={nuevaClave} submitLabel="Guardar clave" buttonFull className="ticket flex flex-col gap-4 px-5 pt-5 pb-10">
          <input type="hidden" name="token" value={token} />
          <label className="etiqueta">Contraseña nueva<input className="campo font-normal" name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
          <label className="etiqueta">Repetila<input className="campo font-normal" name="password2" type="password" minLength={8} required autoComplete="new-password" /></label>
        </ActionForm>
        <a href="/ingresar" className="text-center font-semibold">Ir a ingresar</a>
      </div>
    </main>
  );
}
