import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Cliply · Paga solo por vistas verificadas",
    template: "%s · Cliply",
  },
  description:
    "Cliply conecta anunciantes con cliperos de El Salvador. Los cliperos crean clips en TikTok y el anunciante paga solo por vistas verificadas.",
  applicationName: "Cliply",
};

export const viewport: Viewport = {
  themeColor: "#fbfaf6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es-SV"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable}`}
    >
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster position="top-center" richColors theme="light" />
      </body>
    </html>
  );
}
