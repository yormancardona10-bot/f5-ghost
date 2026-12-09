import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "F5 Ghost 3D",
  description: "Contrarreloj 3D con fantasmas, DLCs y telemetría en vivo",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
