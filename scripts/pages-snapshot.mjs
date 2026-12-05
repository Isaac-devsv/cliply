/**
 * Genera una vista previa ESTÁTICA de la portada para GitHub Pages.
 *
 * GitHub Pages solo sirve archivos: el panel, el login, la base de datos y las server actions
 * no pueden funcionar ahí. Este script toma la portada ya renderizada por un servidor de
 * producción local (compilado con PAGES_BASE_PATH) y copia el HTML y los recursos que usa.
 *
 *   PAGES_BASE_PATH=/cliply NEXT_DIST_DIR=.next-pages pnpm next build
 *   PAGES_BASE_PATH=/cliply NEXT_DIST_DIR=.next-pages pnpm next start -p 3100
 *   node scripts/pages-snapshot.mjs http://localhost:3100 /cliply pages-out
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const [origin = "http://localhost:3100", base = "/cliply", outDir = "pages-out"] =
  process.argv.slice(2);

const seen = new Set();
// Portada y páginas legales: son contenido sin servidor.
const PAGES = [
  "/",
  "/legal/terminos",
  "/legal/privacidad",
  "/legal/datos-tiktok",
  "/legal/acuerdo-anunciante",
];
const queue = PAGES.map((p) => base + p);

/** Rutas propias (bajo base) citadas en HTML, CSS o JS. */
function refs(text) {
  const out = new Set();
  const esc = base.replace(/\//g, "\\/");
  const re = new RegExp(
    `${esc}/(?:_next/static|brand|icon|apple-icon|favicon|og|manifest|fonts)[^"'\\s\\\\]*`,
    "g",
  );
  for (const m of text.matchAll(re)) out.add(m[0]);
  return out;
}

function fileFor(path) {
  let rel = path.slice(base.length).split("?")[0];
  if (rel === "/" || rel === "") rel = "/index.html";
  else if (PAGES.includes(rel)) rel = `${rel}.html`;
  return join(outDir, decodeURIComponent(rel));
}

while (queue.length) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);
  const res = await fetch(origin + path);
  if (!res.ok) {
    console.warn(`omitido ${res.status} ${path}`);
    continue;
  }
  const type = res.headers.get("content-type") ?? "";
  let buf = Buffer.from(await res.arrayBuffer());
  // next/image con src de texto no agrega el basePath: se corrige en el HTML.
  if (type.includes("html")) {
    buf = Buffer.from(buf.toString("utf8").replace(/(["\s,])\/brand\//g, `$1${base}/brand/`));
  }
  const file = fileFor(path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, buf);
  if (/text|javascript|json|css|svg/.test(type)) {
    const text = buf.toString("utf8");
    // Fuentes y otros recursos relativos dentro de CSS (url(../media/x.woff2)).
    if (type.includes("css")) {
      for (const m of text.matchAll(/url\((?!data:)['"]?([^'")]+)['"]?\)/g)) {
        const u = new URL(m[1], origin + path);
        if (u.pathname.startsWith(base)) queue.push(u.pathname);
      }
    }
    for (const r of refs(text)) queue.push(r);
  }
}

// Las demás rutas necesitan el servidor: página 404 que lo explica.
const notFound = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vista previa · Cliply</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0d0f14;color:#e8eaf0;font-family:system-ui,sans-serif;padding:24px;text-align:center}a{color:#c6f432}</style></head>
<body><main><h1>Esta sección necesita el servidor de Cliply</h1><p>GitHub Pages solo muestra la portada como vista previa. El panel, el registro y la comunidad funcionan en el servidor de la aplicación.</p><p><a href="${base}/">Volver a la portada</a></p></main></body></html>`;
await writeFile(join(outDir, "404.html"), notFound);
await writeFile(join(outDir, ".nojekyll"), "");
console.log(`Listo: ${seen.size} archivos en ${outDir}/`);
