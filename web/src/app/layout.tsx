import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fast food · Panel",
  description: "App para locales gastronómicos",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
