import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { Toaster } from "@/components/ui/sonner";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf6" },
    { media: "(prefers-color-scheme: dark)", color: "#15171f" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="es-SV"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable}${theme === "dark" ? "dark" : ""}`}
      style={{ colorScheme: theme }}
    >
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster position="top-center" richColors theme={theme} />
      </body>
    </html>
  );
}
