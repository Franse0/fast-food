import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, inicioDe } from "@/lib/session";

export default async function Home() {
  const user = await getCurrentUser();
  if (user && inicioDe(user) !== "/") redirect(inicioDe(user));
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-5 p-5 pb-10 sm:justify-center">
        <h1 className="font-display text-[48px] leading-[0.95] font-extrabold tracking-[-0.03em]">Fast food</h1>
        <p className="text-lg">
          {user ? `Hola, ${user.name}. Tu panel todavía no está disponible.` : "Pedí, reservá y sumate al club de tus locales."}
        </p>
        {!user && <Link href="/ingresar" className="btn w-full">Ingresar</Link>}
      </div>
    </main>
  );
}
