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
  buttonFull = false,
}: {
  action: Action;
  children?: ReactNode;
  submitLabel: string;
  className?: string;
  resetOnSuccess?: boolean;
  linkToRestaurant?: boolean;
  buttonClass?: string;
  buttonFull?: boolean;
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
      {state?.error && <p role="alert" className="col-span-full rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{state.error}</p>}
      {state?.ok && !state.tempPassword && <p role="status" className="col-span-full text-sm font-semibold text-verde">{state.ok}</p>}
      {state?.tempPassword && (
        <div role="status" className="ticket col-span-full flex flex-col gap-2 border-2 border-b-0 border-tinta px-4 pt-3 text-sm leading-snug">
          <span>{state.ok}</span>
          <span className="text-gris">Contraseña temporal</span>
          <strong className="font-display text-2xl font-extrabold tracking-wider">{state.tempPassword}</strong>
          <span>Pasásela a esa persona. No se vuelve a mostrar.</span>
          <a
            className="btn-claro w-full"
            target="_blank"
            rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(`Tu contraseña temporal para entrar es: ${state.tempPassword}. Cambiala al entrar.`)}`}
          >
            Mandar por WhatsApp
          </a>
        </div>
      )}
      {linkToRestaurant && state?.restaurantId && (
        <Link className="col-span-full font-semibold underline" href={`/admin/locales/${state.restaurantId}`}>Ir al local</Link>
      )}
      <div className="col-span-full">
        <button className={`${buttonClass} ${buttonFull ? "w-full" : ""}`} disabled={pending}>{pending ? "Guardando…" : submitLabel}</button>
      </div>
    </form>
  );
}
