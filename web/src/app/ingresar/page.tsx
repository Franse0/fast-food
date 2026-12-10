import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function IngresarPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/");
  return (
    <main className="flex flex-1 flex-col bg-mostaza">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-end gap-6 p-5 pb-10 sm:justify-center">
        <div>
          <p className="font-display text-lg font-bold">Fast food</p>
          <h1 className="font-display text-[48px] leading-[0.95] font-extrabold tracking-[-0.03em]">Ingresar</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
