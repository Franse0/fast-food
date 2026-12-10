import { redirect } from "next/navigation";
import { getCurrentUser, inicioDe } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  const { volver } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(inicioDe(user));
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <p className="font-display text-lg font-bold">Fast food</p>
          <h1 className="font-display text-[48px] leading-[0.95] font-extrabold tracking-[-0.03em]">Ingresar</h1>
        </div>
        <LoginForm volver={typeof volver === "string" ? volver : undefined} />
        <a href="/clave/olvide" className="text-center font-semibold">¿Olvidaste tu clave?</a>
        {typeof volver === "string" && (
          <p className="text-center">¿No tenés cuenta? <a href={`/cuenta/crear?volver=${encodeURIComponent(volver)}`} className="font-semibold">Creá una</a></p>
        )}
      </div>
    </main>
  );
}
