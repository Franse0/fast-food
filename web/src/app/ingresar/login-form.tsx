"use client";

import { startTransition, useActionState } from "react";
import { login } from "./actions";

export function LoginForm({ volver }: { volver?: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form
      className="ticket flex flex-col gap-4 px-5 pt-5 pb-10"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {volver && <input type="hidden" name="volver" value={volver} />}
      <div>
        <label className="etiqueta mb-1.5" htmlFor="email">Email</label>
        <input className="campo" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="etiqueta mb-1.5" htmlFor="password">Contraseña</label>
        <input className="campo" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state?.error && <p role="alert" className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}
