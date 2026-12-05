// Genera posts.html (todas las láminas 1080×1350) y la lista de láminas a exportar.
const fs = require("fs");
const path = require("path");
const ROOT = "C:/Users/flcru/Desktop/mvp 1";
const ICON3D = "file:///" + ROOT.replace(/ /g, "%20") + "/public/brand/cliply-icon-3d.webp";
const brandCss = fs.readFileSync(ROOT + "/docs/marketing/fuente/brand.css", "utf8").split("\n")[0]; // solo el @import de fuentes

const MARK = (s = 52) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="17" fill="#0A0D14" stroke="#BDF043" stroke-width="4"/><rect x="18" y="19" width="8.5" height="26" rx="4.25" fill="#BDF043"/><path d="M33 22.5 45.5 32 33 41.5Z" fill="#BDF043" stroke="#BDF043" stroke-width="5" stroke-linejoin="round"/></svg>`;
const LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;

const css = `${brandCss}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000;font-family:Geist,Segoe UI,sans-serif}
.s{width:1080px;height:1350px;position:relative;overflow:hidden;color:#fff;padding:88px;display:flex;flex-direction:column;
  background-color:#0A0D14;background-image:radial-gradient(60% 42% at 82% 10%,rgba(189,240,67,.20),transparent 70%),radial-gradient(50% 35% at 5% 100%,rgba(189,240,67,.08),transparent 70%)}
.s.alt{background-image:radial-gradient(55% 40% at 12% 8%,rgba(189,240,67,.18),transparent 70%),radial-gradient(50% 40% at 100% 100%,rgba(189,240,67,.10),transparent 70%)}
.s.lime{background:#BDF043;color:#0A0D14}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:72px 72px;-webkit-mask-image:radial-gradient(ellipse 85% 60% at 60% 35%,#000 20%,transparent 80%);pointer-events:none}
.s.lime .grid{background-image:linear-gradient(rgba(10,13,20,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(10,13,20,.07) 1px,transparent 1px)}
.top,.foot{position:relative;z-index:3;display:flex;justify-content:space-between;align-items:center}
.eb{font-family:'Geist Mono',monospace;font-size:24px;letter-spacing:.18em;text-transform:uppercase;color:#BDF043;display:flex;align-items:center;gap:14px}
.eb:before{content:"";width:12px;height:12px;border-radius:50%;background:#BDF043;box-shadow:0 0 14px #BDF043}
.s.lime .eb{color:#0A0D14}.s.lime .eb:before{background:#0A0D14;box-shadow:none}
.cnt{font-family:'Geist Mono',monospace;font-size:22px;letter-spacing:.14em;color:rgba(255,255,255,.45)}
.mid{position:relative;z-index:3;flex:1;display:flex;flex-direction:column;justify-content:center}
h1{font-family:'Inter Tight',sans-serif;font-weight:600;letter-spacing:-.045em;line-height:.98;font-size:124px}
h1.m{font-size:104px}h1.s2{font-size:88px}
.ac{font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:-.015em;color:#BDF043;text-shadow:0 0 34px rgba(189,240,67,.55)}
.s.lime .ac{color:#0A0D14;text-shadow:none}
.sub{font-size:38px;line-height:1.3;color:rgba(255,255,255,.72);margin-top:40px;max-width:820px;letter-spacing:-.01em}
.s.lime .sub{color:rgba(10,13,20,.75)}
.logo{display:flex;align-items:center;gap:16px;font-family:'Inter Tight';font-weight:600;letter-spacing:-.04em;font-size:44px}
.logo svg{filter:drop-shadow(0 0 12px rgba(189,240,67,.55))}
.s.lime .logo svg{filter:none}
.cta{font-family:'Geist Mono',monospace;font-size:24px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.6)}
.s.lime .cta{color:rgba(10,13,20,.7)}
.pill{display:inline-flex;align-items:center;gap:14px;background:#BDF043;color:#121F0B;font-family:'Inter Tight';font-weight:600;font-size:36px;letter-spacing:-.02em;border-radius:99px;padding:22px 40px;box-shadow:0 0 40px rgba(189,240,67,.45)}
.icon3d{position:absolute;z-index:1;mix-blend-mode:screen;-webkit-mask-image:radial-gradient(closest-side,#000 62%,transparent 100%)}
.big{font-family:'Inter Tight';font-weight:600;letter-spacing:-.06em;line-height:.85;color:#BDF043;text-shadow:0 0 60px rgba(189,240,67,.5)}
.bar{height:18px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:56px}
.bar i{display:block;height:100%;background:#BDF043;box-shadow:0 0 24px #BDF043;border-radius:99px}
.segs{display:flex;gap:12px;margin-top:56px}.segs i{flex:1;height:18px;border-radius:99px;background:#BDF043;box-shadow:0 0 18px rgba(189,240,67,.7)}
.num{font-family:'Geist Mono',monospace;font-size:30px;letter-spacing:.14em;color:#BDF043;margin-bottom:36px}
.stepn{font-family:"Inter Tight";font-weight:600;font-size:250px;letter-spacing:-.07em;line-height:.8;color:#BDF043;text-shadow:0 0 50px rgba(189,240,67,.45);margin-bottom:60px}
.glass{background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.12);border-radius:36px;padding:40px 44px;backdrop-filter:blur(10px)}
.note{font-family:'Geist Mono',monospace;font-size:20px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.4)}
.ring{position:absolute;border-radius:50%;border:3px solid #BDF043;box-shadow:0 0 40px rgba(189,240,67,.6),inset 0 0 40px rgba(189,240,67,.35)}
.ring.f{border:1.5px solid rgba(255,255,255,.08);box-shadow:none}
.cmp{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:56px}
.cmp .glass h3{font-family:'Geist Mono';font-weight:400;font-size:22px;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.5);margin-bottom:22px}
.cmp ul{list-style:none;font-size:32px;line-height:1.35}.cmp li{margin-bottom:18px;padding-left:44px;position:relative}
.cmp li:before{position:absolute;left:0;top:0;font-family:'Geist Mono'}
.cmp .no li:before{content:"✗";color:rgba(255,255,255,.4)}.cmp .yes li:before{content:"✓";color:#BDF043}
.cmp .yes{border-color:rgba(189,240,67,.5);box-shadow:0 0 50px rgba(189,240,67,.12)}
/* Teléfono */
.phone{position:absolute;z-index:2;width:430px;height:880px;border-radius:64px;background:#05070B;border:10px solid #1b1f27;box-shadow:0 40px 120px rgba(0,0,0,.6),0 0 80px rgba(189,240,67,.18);padding:56px 30px 30px;transform:rotate(-6deg)}
.phone:before{content:"";position:absolute;top:18px;left:50%;width:120px;height:30px;border-radius:99px;background:#000;transform:translateX(-50%)}
.app{font-family:Geist}.app .k{font-size:20px;color:rgba(255,255,255,.55)}.app .v{font-family:'Inter Tight';font-weight:600;font-size:66px;letter-spacing:-.04em}
.app .btn{margin-top:22px;height:64px;border-radius:99px;background:#BDF043;color:#121F0B;font-family:'Inter Tight';font-weight:600;font-size:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 30px rgba(189,240,67,.45)}
.app .row{display:flex;justify-content:space-between;align-items:center;padding:20px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:21px}
.app .row b{font-family:'Inter Tight';font-weight:600;font-size:23px}
.app .tag{font-size:16px;color:#BDF043;font-family:'Geist Mono';letter-spacing:.06em}
.app .card{background:#141A29;border:1px solid rgba(255,255,255,.08);border-radius:28px;padding:28px}
`;

const foot = (right = "Link en la bio") =>
  `<div class="foot"><div class="logo">${MARK()}<span>cliply</span></div><div class="cta">${right}</div></div>`;
const slide = ({ cls = "", eb, cnt = "", body, right, extra = "" }) =>
  `<section class="s ${cls}"><div class="grid"></div>${extra}<div class="top"><div class="eb">${eb}</div><div class="cnt">${cnt}</div></div><div class="mid">${body}</div>${foot(right)}</section>`;

// Lista de posts: { dir, slides: [html] }
const posts = [];
const carousel = (dir, eb, items) => {
  const n = items.length;
  posts.push({ dir, slides: items.map((it, i) => slide({ eb, cnt: `${i + 1}/${n}`, right: i < n - 1 ? "Desliza →" : "Link en la bio", ...it })) });
};

// 01 · Carrusel ¿Qué es Cliply? (plantilla 6)
carousel("01-carrusel-que-es-cliply", "Clipping 101", [
  {
    body: `<h1>¿Qué es<br><span class="ac">Cliply?</span></h1><p class="sub">El marketplace de clipping verificado, hecho en El Salvador. Te lo explicamos en 4 pasos.</p>`,
    extra: `<img class="icon3d" src="${ICON3D}" style="width:620px;right:-90px;top:250px;opacity:.9">`,
  },
  { cls: "alt", body: `<div class="stepn">01</div><h1 class="s2">El anunciante lanza su <span class="ac">campaña.</span></h1><p class="sub">Sube su material, define cuánto paga por mil vistas y deposita el presupuesto. Cliply lo guarda en garantía.</p>` },
  { body: `<div class="stepn">02</div><h1 class="s2">Los cliperos crean y <span class="ac">publican.</span></h1><p class="sub">Hacen clips originales con ese material y los suben a su propio TikTok, con la etiqueta de contenido pagado activada.</p>` },
  { cls: "alt", body: `<div class="stepn">03</div><h1 class="s2">Cliply verifica las <span class="ac">vistas.</span></h1><p class="sub">Las contamos con la API oficial de TikTok, nunca con estimaciones. La IA y una persona revisan cada clip.</p>` },
  { body: `<div class="stepn">04</div><h1 class="s2">Se paga solo lo <span class="ac">verificado.</span></h1><p class="sub">El anunciante paga por vistas reales. El clipero cobra en su billetera tras 7 días de retención antifraude.</p>` },
  {
    cls: "alt",
    body: `<h1 class="m">La beta privada ya está <span class="ac">abierta.</span></h1><p class="sub">Cliperos, streamers, podcasters, artistas y marcas: solicita tu acceso y te contactamos.</p><div style="margin-top:56px"><span class="pill">Solicita tu acceso →</span></div>`,
    extra: `<img class="icon3d" src="${ICON3D}" style="width:460px;right:-70px;top:800px;opacity:.6">`,
  },
]);

// 02 · Frase acento (plantilla 1)
posts.push({
  dir: "02-frase-paga-por-vistas-reales",
  slides: [slide({ eb: "Clipping 101", right: "cliply →", body: `<h1>Paga por<br><span class="ac">vistas reales.</span></h1><p class="sub">No por impresiones que nadie ve.</p>` })],
});

// 03 · Golpe de color (plantilla 5)
posts.push({
  dir: "03-golpe-beta-abierta",
  slides: [slide({ cls: "lime", eb: "Beta privada", right: "Link en la bio", body: `<h1>La beta está abierta.<br><span class="ac">Súmate.</span></h1><p class="sub">Cliperos y anunciantes de El Salvador: solicita tu acceso. Revisamos cada solicitud y te contactamos.</p>` })],
});

// 04 · Dato gigante 75 % (plantilla 2)
posts.push({
  dir: "04-dato-75-para-ti",
  slides: [
    slide({
      eb: "Para cliperos",
      right: "Modo clipero",
      body: `<div class="big" style="font-size:420px">75%</div><h1 class="s2" style="margin-top:40px">de cada mil vistas verificadas es <span class="ac">tuyo.</span></h1><div class="bar"><i style="width:75%"></i></div><p class="note" style="margin-top:22px">Del pago del anunciante por cada 1,000 vistas (CPM)</p>`,
    }),
  ],
});

// 05 · Carrusel guía de arranque (plantilla 6)
carousel("05-carrusel-guia-clipero", "Modo clipero", [
  { body: `<h1 class="m">Clipero: tu guía de <span class="ac">arranque.</span></h1><p class="sub">5 pasos para empezar a cobrar por tus clips en Cliply. Guárdalo para cuando te admitamos.</p>`, extra: `<img class="icon3d" src="${ICON3D}" style="width:470px;right:-70px;top:800px;opacity:.75">` },
  { cls: "alt", body: `<div class="stepn">01</div><h1 class="s2">Solicita tu <span class="ac">acceso.</span></h1><p class="sub">Llena la solicitud de la beta. Revisamos tu perfil y te escribimos.</p>` },
  { body: `<div class="stepn">02</div><h1 class="s2">Conecta tu <span class="ac">TikTok.</span></h1><p class="sub">Con el login oficial de TikTok. Nunca te pedimos tu contraseña.</p>` },
  { cls: "alt", body: `<div class="stepn">03</div><h1 class="s2">Elige una <span class="ac">campaña.</span></h1><p class="sub">Mira cuánto paga por cada mil vistas, sus reglas y descarga el material.</p>` },
  { body: `<div class="stepn">04</div><h1 class="s2">Crea y <span class="ac">publica.</span></h1><p class="sub">Edita tu clip, publícalo en tu TikTok con la etiqueta de contenido pagado y envíalo en Cliply.</p>` },
  { cls: "alt", body: `<div class="stepn">05</div><h1 class="s2">Cobra por vistas <span class="ac">verificadas.</span></h1><p class="sub">El 75 % es tuyo. Tus ganancias se liberan a los 7 días y retiras desde $20.</p>` },
  { body: `<h1 class="m">¿Listo para tu primer <span class="ac">clip?</span></h1><p class="sub">La beta privada está abierta para cliperos de El Salvador.</p><div style="margin-top:56px"><span class="pill">Solicita tu acceso →</span></div>`, extra: `<img class="icon3d" src="${ICON3D}" style="width:460px;right:-70px;top:800px;opacity:.6">` },
]);

// 06 · Producto en mano: la billetera (plantilla 4, sin foto: teléfono sobre tinta)
posts.push({
  dir: "06-producto-billetera",
  slides: [
    slide({
      cls: "alt",
      eb: "Modo clipero",
      right: "Ejemplo ilustrativo",
      extra: `<div class="phone" style="right:40px;top:230px"><div class="app">
        <div class="card"><div class="k">Disponible</div><div class="v">$72.31</div><div class="btn">Retirar</div></div>
        <div style="margin-top:26px">
          <div class="row"><span>Clip · Podcast<br><span class="tag">VERIFICADO</span></span><b>+$31.80</b></div>
          <div class="row"><span>Clip · Concierto<br><span class="tag">VERIFICADO</span></span><b>+$24.06</b></div>
          <div class="row"><span>Clip · Stream<br><span class="tag">EN RETENCIÓN</span></span><b>+$16.45</b></div>
        </div></div></div>`,
      body: `<h1 class="s2" style="max-width:470px">Tus vistas, en tu <span class="ac">bolsillo.</span></h1><p class="sub" style="max-width:470px;font-size:34px">Mira tu saldo y tus vistas verificadas en tiempo real, y retira desde $20.</p>`,
    }),
  ],
});

// 07 · Pregunta-gancho (plantilla 3, en versión oscura) — abre carrusel
carousel("07-pregunta-impresiones", "¿Sabías que...?", [
  { body: `<h1 class="m">Con la pauta tradicional pagas por <span class="ac">impresiones,</span> aunque nadie vea tu video.</h1>` },
  {
    cls: "alt",
    body: `<h1 class="s2">No es lo <span class="ac">mismo.</span></h1><div class="cmp"><div class="glass no"><h3>Impresiones</h3><ul><li>Cuentan aunque nadie mire</li><li>Pagas por adelantado</li><li>Difícil saber qué funcionó</li></ul></div><div class="glass yes"><h3>Vistas verificadas</h3><ul><li>Leídas de la API oficial de TikTok</li><li>Presupuesto en garantía</li><li>Tope por clip</li></ul></div></div>`,
  },
  { body: `<h1 class="m">Con Cliply pagas solo lo <span class="ac">verificado.</span></h1><p class="sub">Y si sobra presupuesto al cerrar la campaña, vuelve a ti.</p><div style="margin-top:56px"><span class="pill">Lanza tu campaña →</span></div>`, extra: `<img class="icon3d" src="${ICON3D}" style="width:460px;right:-70px;top:800px;opacity:.6">` },
]);

// 08 · Carrusel cómo lanzar tu campaña (plantilla 6)
carousel("08-carrusel-lanza-tu-campana", "Tu marca, en todas partes", [
  { body: `<h1 class="m">Cómo lanzar tu campaña en <span class="ac">Cliply.</span></h1><p class="sub">De la idea a cientos de clips en TikTok, en 5 pasos.</p>`, extra: `<img class="icon3d" src="${ICON3D}" style="width:470px;right:-70px;top:800px;opacity:.75">` },
  { cls: "alt", body: `<div class="stepn">01</div><h1 class="s2">Cuéntanos tu <span class="ac">objetivo.</span></h1><p class="sub">Título, qué quieres lograr y qué tipo de anunciante eres: marca, artista, streamer o podcaster.</p>` },
  { body: `<div class="stepn">02</div><h1 class="s2">Sube tu <span class="ac">material.</span></h1><p class="sub">Tu stream, podcast, canción o video. Agrega las reglas y los hashtags que deben llevar los clips.</p>` },
  { cls: "alt", body: `<div class="stepn">03</div><h1 class="s2">Genera el brief con <span class="ac">IA.</span></h1><p class="sub">Ideas de gancho, duración y qué evitar. Lo editas a tu gusto antes de publicar.</p>` },
  { body: `<div class="stepn">04</div><h1 class="s2">Define tu <span class="ac">presupuesto.</span></h1><p class="sub">Cuánto pagas por cada mil vistas (CPM), el tope por clip y los seguidores mínimos del clipero.</p>` },
  { cls: "alt", body: `<div class="stepn">05</div><h1 class="s2">Deposita y <span class="ac">lanza.</span></h1><p class="sub">Tu presupuesto queda en garantía y solo se descuenta por vistas verificadas. Lo que sobra, vuelve a ti.</p>` },
  { body: `<h1 class="m">Tu contenido, en cientos de <span class="ac">cuentas.</span></h1><p class="sub">La beta privada está abierta para anunciantes de El Salvador.</p><div style="margin-top:56px"><span class="pill">Solicita tu acceso →</span></div>`, extra: `<img class="icon3d" src="${ICON3D}" style="width:460px;right:-70px;top:800px;opacity:.6">` },
]);

// 09 · Anuncio de función (plantilla 7)
posts.push({
  dir: "09-funcion-campanas-confidenciales",
  slides: [
    slide({
      eb: "Nuevo en Cliply",
      right: "Link en la bio",
      extra: `<div class="ring f" style="width:800px;height:800px;left:140px;top:90px"></div><div class="ring" style="width:540px;height:540px;left:270px;top:220px"></div>
        <div style="position:absolute;left:240px;top:250px;width:600px;height:600px;display:flex;align-items:center;justify-content:center;color:#BDF043;filter:drop-shadow(0 0 30px rgba(189,240,67,.7));z-index:2"><div style="width:220px;height:220px">${LOCK}</div></div>`,
      body: `<div style="margin-top:auto;margin-bottom:56px"><h1 class="m">Campañas <span class="ac">confidenciales.</span></h1><p class="sub" style="font-size:34px;margin-top:28px">Los cliperos se postulan y tú decides quién ve el brief completo.</p></div>`,
    }),
  ],
});

// 10 · Dato gigante 7 días (plantilla 2)
posts.push({
  dir: "10-dato-7-dias-retencion",
  slides: [
    slide({
      cls: "alt",
      eb: "Cuentas claras",
      right: "Así trabaja Cliply",
      body: `<div class="big" style="font-size:520px">7</div><h1 class="s2" style="margin-top:20px">días de <span class="ac">retención</span> antes de liberar las ganancias.</h1><div class="segs"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p class="note" style="margin-top:22px">Para detectar vistas falsas antes de pagar</p>`,
    }),
  ],
});

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head><body>${posts
  .map((p, pi) => p.slides.map((s, si) => s.replace("<section", `<section data-id="${pi}-${si}"`)).join(""))
  .join("")}</body></html>`;
fs.writeFileSync(path.join(__dirname, "posts.html"), html);
fs.writeFileSync(path.join(__dirname, "posts.json"), JSON.stringify(posts.map((p) => ({ dir: p.dir, n: p.slides.length }))));
console.log(posts.map((p) => p.dir + " (" + p.slides.length + ")").join("\n"));
