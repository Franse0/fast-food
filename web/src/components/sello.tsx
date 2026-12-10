import { RESTAURANT_STATUS } from "@/lib/labels";

const COLOR: Record<string, string> = {
  PUBLISHED: "text-verde",
  PAUSED: "text-rojo",
  DRAFT: "text-[#5A5868]",
};

export function SelloEstado({ status, className = "" }: { status: string; className?: string }) {
  return <span className={`sello ${COLOR[status] ?? ""} ${className}`}>{RESTAURANT_STATUS[status] ?? status}</span>;
}

export function Sello({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`sello ${className}`}>{children}</span>;
}
