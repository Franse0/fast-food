import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export default async function Home() {
  const user = await getCurrentUser();
  if (user?.role === "ADMIN") redirect("/admin");
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Fast food</h1>
      <p className="text-stone-600">
        {user
          ? `Hola, ${user.name}. Tu panel todavía no está disponible.`
          : "App para locales gastronómicos."}
      </p>
      {!user && (
        <Link href="/ingresar" className="btn w-fit">
          Ingresar
        </Link>
      )}
    </main>
  );
}
