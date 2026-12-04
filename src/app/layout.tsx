import type { Metadata, Viewport } from "next";
import { Archivo_Black, Sacramento, Inter } from "next/font/google";
import Sky from "@/components/Sky";
import "./globals.css";

const archivo = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-archivo", display: "swap" });
const sacramento = Sacramento({ weight: "400", subsets: ["latin"], variable: "--font-sacramento", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Under the Stars — Winter Dance Vote",
  description: "Sous les étoiles · Vote for the winter dance winners",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#141027",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${sacramento.variable} ${body.variable}`}>
      <body className="min-h-dvh antialiased">
        <Sky />
        {children}
      </body>
    </html>
  );
}
