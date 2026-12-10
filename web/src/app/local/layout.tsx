import { requireLocal } from "@/lib/session";

export default async function LocalLayout({ children }: LayoutProps<"/local">) {
  await requireLocal({ gestion: false });
  return <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-5 pb-10">{children}</main>;
}
