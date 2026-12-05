import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Política de seguridad de contenido. Next inyecta scripts inline para hidratar, por
 * eso script-src necesita 'unsafe-inline' (sin nonce); el resto queda cerrado: sin
 * frames, sin objetos, formularios solo hacia nosotros y los logins oficiales.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${isProd ? "" : " ws: wss:"}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://www.tiktok.com https://accounts.google.com",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Permite correr un segundo servidor (tests e2e) sin pisar el de desarrollo.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Vista previa estática de la portada en GitHub Pages (scripts/pages-snapshot.mjs): se sirve
  // bajo /<repo> y sin el optimizador de imágenes, que necesita servidor.
  ...(process.env.PAGES_BASE_PATH
    ? { basePath: process.env.PAGES_BASE_PATH, images: { unoptimized: true } }
    : {}),
  experimental: {
    // Comprobantes y capturas hasta 5 MB; la verificación de identidad envía hasta 3 fotos.
    serverActions: { bodySizeLimit: "16mb" },
  },
  async redirects() {
    // La información fiscal se retiró: la verificación de identidad la reemplaza.
    return [
      { source: "/anunciante/fiscal", destination: "/anunciante/verificacion", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Respuestas privadas: nunca en cachés compartidas.
      {
        source: "/(anunciante|clipero|admin|cuenta|api)/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
