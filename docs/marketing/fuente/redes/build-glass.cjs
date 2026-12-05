// Carrusel "Cinco principios" con objetos de vidrio 3D (SVG) al estilo Cliply. Escribe glass.html + glass.json.
const fs = require("fs");
const path = require("path");
const ROOT = "C:/Users/flcru/Desktop/mvp 1";
const ICON3D = "file:///" + ROOT.replace(/ /g, "%20") + "/public/brand/cliply-icon-3d.webp";
const FONTS = fs.readFileSync(ROOT + "/docs/marketing/fuente/brand.css", "utf8").split("\n")[0];
const MARK = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="17" fill="#0A0D14" stroke="#BDF043" stroke-width="4"/><rect x="18" y="19" width="8.5" height="26" rx="4.25" fill="#BDF043"/><path d="M33 22.5 45.5 32 33 41.5Z" fill="#BDF043" stroke="#BDF043" stroke-width="5" stroke-linejoin="round"/></svg>`;

// ---------- Formas (viewBox 400×400) ----------
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rrect = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const rot = (d, deg, cx, cy) => ({ d, t: `rotate(${deg} ${cx} ${cy})` });
const P = (d) => ({ d });

const SHAPES = {
  lupa: [P(circle(165, 165, 118) + circle(165, 165, 86)), rot(rrect(255, 230, 150, 50, 25), 45, 255, 255)],
  lock: [P("M118 196V146a82 82 0 0 1 164 0V196H244V146a44 44 0 0 0-88 0V196Z"), P(rrect(80, 186, 240, 186, 40) + circle(200, 258, 22) + rrect(191, 262, 18, 58, 9))],
  folder: [P("M40 120a22 22 0 0 1 22-22h86a22 22 0 0 1 16 7l22 24h152a22 22 0 0 1 22 22v190a22 22 0 0 1-22 22H62a22 22 0 0 1-22-22Z"), P("M22 196a20 20 0 0 1 20-22h316a20 20 0 0 1 20 22l-14 160a22 22 0 0 1-22 20H58a22 22 0 0 1-22-20Z")],
  persona: [P(circle(160, 120, 70)), P("M30 360c0-90 58-150 130-150s130 60 130 150Z"), P(circle(278, 268, 72) + circle(278, 268, 50)), rot(rrect(320, 315, 104, 36, 18), 45, 330, 330)],
  balanza: [
    P(rrect(186, 70, 28, 250, 12)), P(rrect(110, 312, 180, 34, 14)), P(rrect(56, 96, 288, 22, 11)), P(circle(200, 72, 18)),
    P("M80 112l-48 128h16l40-108 40 108h16l-48-128Z"), P("M320 112l-48 128h16l40-108 40 108h16l-48-128Z"),
    P("M20 236h136a68 52 0 0 1-136 0Z"), P("M244 236h136a68 52 0 0 1-136 0Z"),
  ],
  escudo: [P("M200 40 330 88V196c0 86-58 140-130 172C128 336 70 282 70 196V88Z"), P("M146 204l38 38 74-84 22 20-96 108-60-60Z")],
};

let gid = 0;
function glass(kind, size) {
  const shapes = SHAPES[kind];
  const id = "g" + gid++;
  const depth = 16;
  let layers = "";
  for (let i = depth; i >= 1; i--) {
    layers += `<g transform="translate(${i * 1.1} ${i * 1.25})">${shapes
      .map((s) => `<path d="${s.d}" ${s.t ? `transform="${s.t}"` : ""} fill-rule="evenodd" fill="rgba(189,240,67,${i === depth ? 0.1 : 0.035})" stroke="rgba(214,255,140,${i === depth ? 0.5 : 0.07})" stroke-width="${i === depth ? 2 : 1}"/>`)
      .join("")}</g>`;
  }
  const face = shapes
    .map((s) => {
      const tr = s.t ? `transform="${s.t}"` : "";
      return `<path d="${s.d}" ${tr} fill-rule="evenodd" fill="url(#${id}f)"/>
        <path d="${s.d}" ${tr} fill-rule="evenodd" fill="url(#${id}s)" opacity=".9"/>
        <path d="${s.d}" ${tr} fill="none" stroke="url(#${id}e)" stroke-width="4"/>
        <g clip-path="url(#${id}c${shapes.indexOf(s)})"><path d="${s.d}" ${tr} fill="none" stroke="#fff" stroke-width="9" opacity=".55" filter="url(#${id}b)"/></g>`;
    })
    .join("");
  const clips = shapes.map((s, i) => `<clipPath id="${id}c${i}"><path d="${s.d}" ${s.t ? `transform="${s.t}"` : ""} fill-rule="evenodd"/></clipPath>`).join("");
  return `<svg width="${size}" height="${size}" viewBox="-30 -30 470 470" style="overflow:visible">
  <defs>
    <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4FFD9" stop-opacity=".55"/><stop offset=".45" stop-color="#BDF043" stop-opacity=".22"/><stop offset="1" stop-color="#5E7F1A" stop-opacity=".38"/></linearGradient>
    <radialGradient id="${id}s" cx=".3" cy=".22" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#E4FF9E"/><stop offset=".55" stop-color="#8FF0D8"/><stop offset=".75" stop-color="#BDF043"/><stop offset="1" stop-color="#F0C8FF"/></linearGradient>
    <filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    ${clips}
  </defs>
  ${layers}${face}</svg>`;
}

const obj = (kind, size, tf, extra = "") => `<div class="obj" style="${extra}"><div style="transform:perspective(1600px) ${tf};filter:drop-shadow(0 50px 60px rgba(0,0,0,.55)) drop-shadow(0 0 50px rgba(189,240,67,.22))">${glass(kind, size)}</div></div>`;
const callout = (x, y, w, label, dir = "right") =>
  `<div class="co" style="left:${x}px;top:${y}px;width:${w}px"><div class="ln" style="${dir === "left" ? "border-left:none;border-right:1.5px solid rgba(255,255,255,.4)" : ""}"></div><div class="lb" style="${dir === "left" ? "left:auto;right:-14px;text-align:right" : ""}"><i></i>${label}</div></div>`;

const CSS = `${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.s{width:1080px;height:1350px;position:relative;overflow:hidden;color:#fff;font-family:Geist,sans-serif;
 background:radial-gradient(70% 55% at 0% 100%,rgba(189,240,67,.30),transparent 70%),radial-gradient(60% 50% at 100% 0%,rgba(10,13,20,1),transparent 70%),linear-gradient(200deg,#07090E 0%,#0E1422 45%,#17221A 100%)}
.tag{position:absolute;left:88px;top:84px;font-family:'Geist Mono',monospace;font-size:21px;letter-spacing:.12em;line-height:1.35;text-transform:uppercase;color:rgba(255,255,255,.5)}
.tag b{display:inline-block;width:20px;height:14px;background:#BDF043;border-radius:2px;margin-left:8px;vertical-align:-1px;box-shadow:0 0 10px rgba(189,240,67,.6)}
.txt{position:absolute;left:88px;right:88px}
.nb{display:inline-flex;align-items:center;justify-content:center;width:84px;height:68px;border:1.5px solid rgba(255,255,255,.55);font-family:'Inter Tight';font-weight:300;font-size:36px;color:rgba(255,255,255,.85);margin-bottom:34px}
h2{font-family:'Inter Tight';font-weight:600;font-size:66px;letter-spacing:-.035em;line-height:1.05}
.pa{font-family:'Inter Tight';font-weight:300;font-size:46px;letter-spacing:-.02em;color:rgba(255,255,255,.85);margin-top:6px}
.pa .ac,h2 .ac,h1 .ac{font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;color:#BDF043;text-shadow:0 0 30px rgba(189,240,67,.5)}
.bd{font-family:'Inter Tight';font-weight:300;font-size:42px;line-height:1.3;letter-spacing:-.01em;color:rgba(255,255,255,.9);margin-top:42px;max-width:860px}
h1{font-family:'Inter Tight';font-weight:600;font-size:104px;letter-spacing:-.045em;line-height:1}
.obj{position:absolute}
.co{position:absolute;height:110px}
.co .ln{position:absolute;inset:0 0 auto 0;height:90px;border-top:1.5px solid rgba(255,255,255,.4);border-left:none;border-right:1.5px solid rgba(255,255,255,.4)}
.co .lb{position:absolute;top:84px;right:-14px;font-family:'Geist Mono';font-size:20px;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.65);line-height:1.35;white-space:nowrap;text-align:left;transform:translateX(100%) translateX(-20px)}
.co .lb i{display:block;width:16px;height:16px;border:1.5px solid rgba(255,255,255,.6);margin-bottom:12px}
.ghost{position:absolute;font-family:'Geist Mono';font-size:20px;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.18);line-height:1.35}
.ft{position:absolute;left:88px;right:88px;bottom:70px;display:flex;justify-content:space-between;align-items:center}
.logo{display:flex;align-items:center;gap:14px;font-family:'Inter Tight';font-weight:600;font-size:42px;letter-spacing:-.04em}
.logo svg{filter:drop-shadow(0 0 12px rgba(189,240,67,.55))}
.ft .r{font-family:'Geist Mono';font-size:20px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.6)}
.pill{display:inline-flex;align-items:center;gap:14px;background:#BDF043;color:#121F0B;font-family:'Inter Tight';font-weight:600;font-size:38px;letter-spacing:-.02em;border-radius:99px;padding:24px 44px;box-shadow:0 0 50px rgba(189,240,67,.5)}
.icon3d{position:absolute;mix-blend-mode:screen;-webkit-mask-image:radial-gradient(closest-side,#000 62%,transparent 100%)}
`;
const TAG = `<div class="tag">Cliply<b></b><br>Cuentas claras</div>`;
const FT = (r) => `<div class="ft"><div class="logo">${MARK(50)}<span>cliply</span></div><div class="r">${r}</div></div>`;
const slide = (inner, i, n) => `<section class="s" data-i="${i}">${TAG}${inner}${FT(i < n - 1 ? `${i + 1}/${n} · Desliza →` : "Link en la bio")}</section>`;
const textBlock = (top, n, title, paren, body) => `<div class="txt" style="top:${top}px"><div class="nb">${n}</div><h2>${title}</h2><div class="pa">${paren}</div><div class="bd">${body}</div></div>`;

const slides = [
  // Portada
  `<div class="txt" style="top:230px"><h1>Cinco principios de las <span class="ac">cuentas claras</span> de Cliply</h1></div>
   ${obj("folder", 640, "rotateY(-22deg) rotateX(14deg) rotateZ(-6deg)", "left:210px;top:640px")}
   <div class="obj" style="left:470px;top:560px"><div style="transform:perspective(1600px) rotateY(-14deg) rotateX(10deg) rotateZ(8deg);filter:drop-shadow(0 40px 50px rgba(0,0,0,.5)) drop-shadow(0 0 40px rgba(189,240,67,.25))">${glass("lock", 300)}</div></div>`,
  // 01 · Lupa
  `${textBlock(200, "01", "Vistas reales", "(El punto de partida):", "Cada vista se lee de la API oficial de TikTok, con permiso del clipero. Nada de estimaciones.")}
   ${obj("lupa", 560, "rotateY(24deg) rotateX(10deg) rotateZ(-4deg)", "left:150px;top:690px")}
   ${callout(560, 860, 210, "API oficial<br>de TikTok")}
   <div class="ghost" style="left:560px;top:1120px">Vistas<br>verificadas</div>`,
  // 02 · Candado (objeto arriba, texto abajo)
  `${obj("lock", 470, "rotateY(-24deg) rotateX(12deg) rotateZ(5deg)", "left:300px;top:150px")}
   ${callout(160, 330, 190, "Presupuesto<br>en garantía", "left")}
   ${textBlock(720, "02", "Presupuesto protegido", "(Garantía):", "Tu presupuesto queda en garantía y solo se descuenta por vistas verificadas. Lo que sobra, <span class='ac' style=\"font-family:'Instrument Serif';font-style:italic;color:#BDF043\">vuelve a ti.</span>")}`,
  // 03 · Persona + lupa
  `${textBlock(200, "03", "Revisión doble", "(IA + una persona):", "Cada clip lo revisa una inteligencia artificial y lo aprueba una persona antes de pagar.")}
   ${obj("persona", 560, "rotateY(-20deg) rotateX(10deg)", "left:170px;top:680px")}
   ${callout(560, 790, 230, "Revisión<br>antes de pagar")}`,
  // 04 · Balanza (objeto arriba, texto abajo)
  `${obj("balanza", 560, "rotateY(26deg) rotateX(14deg) rotateZ(-4deg)", "left:250px;top:110px")}
   <div class="ghost" style="left:140px;top:540px;color:rgba(255,255,255,.55)"><span style="display:block;width:16px;height:16px;border:1.5px solid rgba(255,255,255,.6);margin-bottom:12px"></span>75 % para<br>el clipero</div>
   ${textBlock(690, "04", "Pago justo", "(Equilibrio):", "El clipero se lleva el 75 % de cada mil vistas verificadas. El anunciante paga solo por lo que funciona.")}`,
  // 05 · Escudo
  `${textBlock(200, "05", "Reglas claras", "(Retención y registro):", "Retenemos las ganancias 7 días para detectar vistas falsas, y cada centavo queda registrado.")}
   ${obj("escudo", 540, "rotateY(22deg) rotateX(10deg) rotateZ(-3deg)", "left:190px;top:690px")}
   ${callout(600, 840, 200, "7 días de<br>retención")}`,
  // Cierre
  `<div class="txt" style="top:230px"><h1>Así trabaja <span class="ac">Cliply.</span></h1><div class="bd" style="margin-top:36px">Clipping verificado, hecho en El Salvador. La beta privada está abierta.</div><div style="margin-top:56px"><span class="pill">Solicita tu acceso →</span></div></div>
   <img class="icon3d" src="${ICON3D}" style="width:720px;left:250px;top:560px">`,
];
const n = slides.length;
fs.writeFileSync(path.join(__dirname, "glass.html"), `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${slides.map((s, i) => slide(s, i, n)).join("")}</body></html>`);
fs.writeFileSync(path.join(__dirname, "glass.json"), JSON.stringify({ n }));
console.log("slides", n);
