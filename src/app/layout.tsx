import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif, Inter_Tight } from "next/font/google";
import { cookies } from "next/headers";
import { Toaster } from "@/components/ui/sonner";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Títulos: grotesca compacta (tracking negativo). Acentos: serif itálica, como en las referencias.
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: {
    default: "Cliply · Paga solo por vistas verificadas",
    template: "%s · Cliply",
  },
  description:
    "Cliply conecta anunciantes con cliperos de El Salvador. Los cliperos crean clips en TikTok y el anunciante paga solo por vistas verificadas.",
  applicationName: "Cliply",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  openGraph: { siteName: "Cliply", locale: "es_SV", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0d14" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="es-SV"
      className={`${geistSans.variable} ${geistMono.variable} ${interTight.variable} ${instrumentSerif.variable}${theme === "dark" ? "dark" : ""}`}
      style={{ colorScheme: theme }}
    >
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster position="top-center" richColors theme={theme} />
      </body>
    </html>
  );
}
