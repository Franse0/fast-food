import { ActionForm } from "@/components/action-form";
import { olvideClave } from "../actions";

export default function OlvidePage() {
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <a href="/ingresar" className="inline-flex min-h-11 items-center font-semibold">← Ingresar</a>
          <h1 className="font-display text-[44px] leading-[0.95] font-extrabold tracking-[-0.03em]">¿Olvidaste tu clave?</h1>
          <p className="mt-2">Te mandamos un link a tu mail para elegir una nueva. Vence en 1 hora.</p>
        </div>
        <ActionForm action={olvideClave} submitLabel="Mandarme el link" buttonFull className="ticket flex flex-col gap-4 px-5 pt-5 pb-10">
          <label className="etiqueta">Tu mail<input className="campo font-normal" name="email" type="email" required autoComplete="email" /></label>
        </ActionForm>
      </div>
    </main>
  );
}
