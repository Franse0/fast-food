import { requireAdmin } from "@/lib/session";
import { AdminNav } from "@/components/admin-nav";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-col md:gap-6 md:bg-tinta md:p-5">
        <p className="hidden font-display text-2xl font-extrabold text-mostaza md:block">Fast food</p>
        <AdminNav />
        <p className="mt-auto hidden truncate text-sm text-[#D6D4E0] md:block">{admin.name}</p>
      </aside>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-10">
        {children}
      </main>
    </div>
  );
}
