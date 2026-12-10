"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import type { FormResult } from "@/app/admin/actions";

type Action = (state: FormResult, formData: FormData) => Promise<FormResult>;

// Formulario que muestra el resultado de una acción del servidor: error, aviso y contraseña temporal.
export function ActionForm({
  action,
  children,
  submitLabel,
  className = "flex flex-col gap-4",
  resetOnSuccess = false,
  linkToRestaurant = false,
  buttonClass = "btn",
}: {
  action: Action;
  children?: ReactNode;
  submitLabel: string;
  className?: string;
  resetOnSuccess?: boolean;
  linkToRestaurant?: boolean;
  buttonClass?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Vaciamos el formulario solo después de un alta exitosa, no cuando hay error.
  const [prevState, setPrevState] = useState(state);
  const [resetKey, setResetKey] = useState(0);
  if (state !== prevState) {
    setPrevState(state);
    if (resetOnSuccess && state?.ok) setResetKey((k) => k + 1);
  }
  // Enviamos a mano para que React no vacíe el formulario cuando hay un error.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };
  return (
    <form
      onSubmit={onSubmit}
      className={className}
      key={resetKey}
    >
      {children}
      {state?.error && <p className="col-span-full text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="col-span-full text-sm text-green-700">{state.ok}</p>}
      {state?.tempPassword && (
        <div className="col-span-full rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          Contraseña temporal: <code className="font-mono font-semibold">{state.tempPassword}</code>
          <br />
          Pasásela al dueño. No se vuelve a mostrar.
        </div>
      )}
      {linkToRestaurant && state?.restaurantId && (
        <Link className="col-span-full text-sm underline" href={`/admin/locales/${state.restaurantId}`}>Ir al local</Link>
      )}
      <div className="col-span-full">
        <button className={buttonClass} disabled={pending}>{pending ? "Guardando…" : submitLabel}</button>
      </div>
    </form>
  );
}
