// Construye, por reel: línea de tiempo (a partir de la duración de cada locución), HTML animado y audio mezclado.
const fs = require("fs");
const path = require("path");
const reels = require("./reels-data.cjs");
const DIR = __dirname;
const ROOT = "C:/Users/flcru/Desktop/mvp 1";
const ICON3D = "file:///" + ROOT.replace(/ /g, "%20") + "/public/brand/cliply-icon-3d.webp";
const FONTS = fs.readFileSync(ROOT + "/docs/marketing/fuente/brand.css", "utf8").split("\n")[0];
const SR = 48000;
const CLOSING_MIN = 2.6; // cierre fijo (≥ 2 s)

// ---------- Audio ----------
function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt, data;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === "fmt ") fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === "data") { data = b.subarray(p + 8, p + 8 + size); break; }
    p += 8 + size + (size % 2);
  }
  const n = data.length / 2 / fmt.ch, out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = data.readInt16LE(i * 2 * fmt.ch) / 32768;
  // recorta silencios de los extremos
  let a = 0, z = n - 1;
  while (a < n && Math.abs(out[a]) < 0.01) a++;
  while (z > a && Math.abs(out[z]) < 0.01) z--;
  a = Math.max(0, a - Math.round(fmt.sr * 0.03)); z = Math.min(n - 1, z + Math.round(fmt.sr * 0.08));
  const trimmed = out.subarray(a, z + 1);
  // remuestreo lineal a 48 kHz
  const ratio = fmt.sr / SR, m = Math.floor(trimmed.length / ratio), res = new Float32Array(m);
  for (let i = 0; i < m; i++) { const x = i * ratio, k = Math.floor(x), f = x - k; res[i] = (trimmed[k] || 0) * (1 - f) + (trimmed[k + 1] || 0) * f; }
  return res;
}
function music(dur, seed) {
  // Fondo electrónico suave generado (sin derechos de terceros): pad + bajo + bombo suave + hi-hat.
  const n = Math.ceil(dur * SR), L = new Float32Array(n), R = new Float32Array(n);
  const bpm = 104, beat = 60 / bpm;
  const prog = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 60], [55, 59, 62, 67]][seed % 1 === 0 ? 0 : 0] && [
    [57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66],
  ];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let rnd = 12345 + seed;
  const noise = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  let hp = 0, lastN = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, bar = Math.floor(t / (beat * 4)) % 4, chord = prog[bar];
    const tb = t % (beat * 4);
    let pad = 0;
    for (let k = 0; k < 4; k++) { const f = hz(chord[k]); pad += Math.sin(2 * Math.PI * f * t) * 0.5 + Math.sin(2 * Math.PI * f * 1.003 * t) * 0.5; }
    pad *= 0.05 * (0.75 + 0.25 * Math.sin(2 * Math.PI * t / (beat * 2)));
    const env = Math.min(1, tb / 0.4) * Math.min(1, (beat * 4 - tb) / 0.15);
    pad *= env;
    const tk = t % beat; // bombo
    const kick = Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-tk * 30)) * tk) * Math.exp(-tk * 9) * 0.38;
    const bassF = hz(chord[0] - 24), tq = t % (beat / 2);
    const bass = Math.sin(2 * Math.PI * bassF * t) * Math.exp(-tq * 5) * 0.16;
    const th = (t + beat / 2) % beat; // hi-hat a contratiempo
    const nz = noise(); hp = 0.6 * (hp + nz - lastN); lastN = nz;
    const hat = hp * Math.exp(-th * 45) * 0.07;
    const s = pad + kick + bass + hat;
    L[i] = s + pad * 0.15; R[i] = s - pad * 0.15;
  }
  // fundido de entrada y salida
  const fi = SR * 0.6, fo = SR * 1.2;
  for (let i = 0; i < n; i++) { const g = Math.min(1, i / fi, (n - i) / fo); L[i] *= g; R[i] *= g; }
  return [L, R];
}
function writeWav(file, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32767 | 0, 44 + i * 4);
    b.writeInt16LE(Math.max(-1, Math.min(1, R[i])) * 32767 | 0, 46 + i * 4);
  }
  fs.writeFileSync(file, b);
}

// ---------- Íconos ----------
const MARK = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="17" fill="#0A0D14" stroke="#BDF043" stroke-width="4"/><rect x="18" y="19" width="8.5" height="26" rx="4.25" fill="#BDF043"/><path d="M33 22.5 45.5 32 33 41.5Z" fill="#BDF043" stroke="#BDF043" stroke-width="5" stroke-linejoin="round"/></svg>`;
const IC = {
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2Z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8Z"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const ico = (k, s = 64, sw = 1.7) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;

// ---------- Animación ----------
const A = (name, start, dur, ease = "cubic-bezier(.2,.8,.2,1)", fill = "both", extra = "") => `${name} ${dur.toFixed(3)}s ${ease} ${start.toFixed(3)}s ${extra} ${fill}`;
const st = (...anims) => `animation:${anims.join(",")};`;
const accent = (h) => h.replace(/<i>/g, '<span class="ac">').replace(/<\/i>/g, "</span>");

const CSS = `${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:#0A0D14}
#v{position:relative;width:1080px;height:1920px;overflow:hidden;color:#fff;font-family:Geist,sans-serif;background-color:#0A0D14;
 background-image:radial-gradient(55% 32% at 85% 12%,rgba(189,240,67,.17),transparent 70%),radial-gradient(50% 30% at 0% 95%,rgba(189,240,67,.10),transparent 70%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:90px 90px;-webkit-mask-image:radial-gradient(ellipse 80% 55% at 50% 42%,#000 20%,transparent 80%)}
.waves{position:absolute;left:0;top:0;width:1080px;height:1920px;pointer-events:none}
.waves svg{position:absolute;left:0;width:3240px;height:600px;filter:drop-shadow(0 0 10px #BDF043) drop-shadow(0 0 26px rgba(189,240,67,.6))}
.wm{position:absolute;left:72px;top:262px;display:flex;align-items:center;gap:12px;font-family:'Inter Tight';font-weight:600;font-size:38px;letter-spacing:-.04em;z-index:20}
.wm svg{filter:drop-shadow(0 0 10px rgba(189,240,67,.6))}
.sc{position:absolute;left:0;right:0;top:330px;height:900px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px;z-index:10}
h1{font-family:'Inter Tight',sans-serif;font-weight:600;letter-spacing:-.045em;line-height:1;font-size:120px}
.ac{font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:-.015em;color:#BDF043;text-shadow:0 0 40px rgba(189,240,67,.6)}
.lime{color:#BDF043}
.eb{font-family:'Geist Mono',monospace;font-size:28px;letter-spacing:.2em;text-transform:uppercase;color:#BDF043}
.glass{background:rgba(255,255,255,.055);border:1.5px solid rgba(255,255,255,.13);border-radius:40px;box-shadow:0 30px 80px rgba(0,0,0,.45)}
.pill{display:inline-flex;align-items:center;gap:14px;background:#BDF043;color:#121F0B;font-family:'Inter Tight';font-weight:600;font-size:42px;letter-spacing:-.02em;border-radius:99px;padding:26px 50px;box-shadow:0 0 50px rgba(189,240,67,.5)}
.chip{display:inline-flex;align-items:center;gap:12px;border:1.5px solid rgba(189,240,67,.5);color:#BDF043;border-radius:99px;padding:14px 30px;font-family:'Geist Mono';font-size:28px;letter-spacing:.08em;text-transform:uppercase;background:rgba(189,240,67,.07)}
.sub{position:absolute;left:60px;right:60px;top:1300px;height:240px;display:flex;align-items:center;justify-content:center;text-align:center;z-index:30}
.sub span.c{position:absolute;font-family:'Inter Tight';font-weight:600;font-size:74px;letter-spacing:-.03em;line-height:1.08;text-shadow:0 4px 24px rgba(0,0,0,.85);max-width:940px}
.sub b{color:#BDF043;font-weight:600;text-shadow:0 0 30px rgba(189,240,67,.55),0 4px 24px rgba(0,0,0,.85)}
.icon3d{mix-blend-mode:screen;-webkit-mask-image:radial-gradient(closest-side,#000 62%,transparent 100%)}
.phone{width:300px;height:600px;border-radius:52px;background:#05070B;border:9px solid #1d212a;box-shadow:0 30px 90px rgba(0,0,0,.6),0 0 60px rgba(189,240,67,.18);padding:46px 22px 22px;position:relative;overflow:hidden}
.phone:before{content:"";position:absolute;top:14px;left:50%;width:96px;height:24px;border-radius:99px;background:#000;transform:translateX(-50%)}
.scr{position:absolute;inset:0;border-radius:42px;background:linear-gradient(160deg,#1b2333,#0A0D14 60%,#24320f)}
.app{position:relative;text-align:left;font-size:20px}
.app .k{font-size:17px;color:rgba(255,255,255,.55)}
.app .f{height:52px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);margin:8px 0 16px}
.app .btn{height:56px;border-radius:99px;background:#BDF043;color:#121F0B;font-family:'Inter Tight';font-weight:600;font-size:21px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 26px rgba(189,240,67,.45)}
.app .row{display:flex;justify-content:space-between;align-items:center;padding:16px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:18px}
.app .row b{font-family:'Inter Tight';font-weight:600}
.app .ttl{font-family:'Inter Tight';font-weight:600;font-size:26px;letter-spacing:-.03em;margin-bottom:16px}
.note{font-family:'Geist Mono';font-size:20px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.4)}
@keyframes fin{from{opacity:0}to{opacity:1}}
@keyframes fout{from{opacity:1}to{opacity:0}}
@keyframes pop{from{opacity:0;transform:translateY(50px) scale(.94);filter:blur(14px)}to{opacity:1;transform:none;filter:blur(0)}}
@keyframes popS{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes subin{from{opacity:0;transform:translateY(16px) scale(.92)}to{opacity:1;transform:none}}
@keyframes drift{from{transform:translateX(0)}to{transform:translateX(-1080px)}}
@keyframes float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-26px) rotate(2deg)}}
@keyframes light{from{opacity:.18;filter:saturate(0)}to{opacity:1;filter:none}}
@keyframes glowp{0%,100%{box-shadow:0 0 30px rgba(189,240,67,.3)}50%{box-shadow:0 0 70px rgba(189,240,67,.75)}}
@keyframes strike{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes fall{from{transform:none;opacity:1}to{transform:translateY(700px) rotate(14deg);opacity:0}}
@keyframes fillx{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes drainx{from{transform:scaleX(1)}to{transform:scaleX(.38)}}
@keyframes spread{from{transform:translateX(0) scale(1)}to{transform:translateX(var(--dx)) translateY(var(--dy)) rotate(var(--r)) scale(var(--s))}}
@keyframes pulseDown{from{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:1}to{transform:translateY(150px);opacity:0}}
@keyframes flick{0%{opacity:0}8%{opacity:.8}10%{opacity:.1}18%{opacity:.9}20%{opacity:.2}30%{opacity:1}100%{opacity:1}}
@keyframes shackle{from{transform:translateY(0)}to{transform:translateY(-3.5px) rotate(-18deg)}}
@keyframes burst{from{transform:scale(.4);opacity:.9}to{transform:scale(2.4);opacity:0}}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes wordcycle{0%{opacity:0;transform:translateY(40px)}12%{opacity:1;transform:none}88%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-40px)}}
@keyframes bar{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}
@keyframes cut{from{opacity:1}to{opacity:0;transform:scaleY(0)}}
`;

// Ondas de luz del fondo
function waves(r, total) {
  const path = (amp, y, ph) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= 3240; x += 30) d += ` L${x} ${(y + amp * Math.sin((x / 1080) * 2 * Math.PI * 1 + ph) + amp * 0.35 * Math.sin((x / 1080) * 6 * Math.PI + ph * 2)).toFixed(1)}`;
    return d;
  };
  const ws = [
    { top: 1080, amp: 70, ph: 0, op: 0.55, w: 3, dur: 9 },
    { top: 1140, amp: 110, ph: 1.7, op: 0.28, w: 2, dur: 13 },
    { top: 120, amp: 60, ph: 3.1, op: 0.22, w: 2, dur: 11 },
  ];
  const delay = r.dark ? r.t[1].start : 0; // R10: empieza en oscuro total
  return `<div class="waves" style="${st(A("fin", delay, 1.2, "ease-out"))}">${ws
    .map((w) => `<svg viewBox="0 0 3240 600" style="top:${w.top - 300}px;opacity:${w.op};${st(A("drift", 0, w.dur, "linear", "both", "infinite"))}"><path d="${path(w.amp, 300, w.ph)}" fill="none" stroke="#BDF043" stroke-width="${w.w}"/></svg>`)
    .join("")}</div>`;
}

// Momento (s) en que se dice una palabra dentro de un segmento (proporcional a caracteres).
const wordAt = (seg, word) => {
  const i = seg.say.indexOf(word);
  return seg.start + (i < 0 ? 0 : (i / seg.say.length) * seg.dur);
};

// ---------- Escenas ----------
function scene(seg, s0, s1, total) {
  const sc = seg.scene, T = (d) => s0 + d;
  const wrap = (inner, extraStyle = "") => `<div class="sc" style="${extraStyle}${st(A("fin", s0, 0.25, "ease-out"), s1 >= total ? A("fin", s0, 0.01) : A("fout", s1 - 0.3, 0.3, "ease-in", "forwards"))}">${inner}</div>`;
  const P = (d, extra = "") => `style="${extra}${st(A("pop", T(d), 0.7))}"`;
  switch (sc.t) {
    case "title": {
      const icon = sc.icon === "phone"
        ? `<img class="icon3d" src="${ICON3D}" style="width:420px;margin-bottom:30px;${st(A("popS", T(0.1), 0.8), A("float", 0, 5, "ease-in-out", "both", "infinite"))}">`
        : sc.icon ? `<div class="lime" style="margin-bottom:50px;filter:drop-shadow(0 0 24px rgba(189,240,67,.7));${st(A("popS", T(0.05), 0.6))}">${ico(sc.icon, 170, 1.5)}</div>` : "";
      const chip = sc.chip ? `<div style="margin-top:50px" ><span class="chip" ${P(0.6)}>${sc.chip}</span></div>` : "";
      return wrap(`${icon}<h1 ${P(0.12, `font-size:${sc.size || 120}px;`)}>${accent(sc.html)}</h1>${chip}`);
    }
    case "reveal": {
      const tb = wordAt(seg, sc.at) - s0;
      return wrap(`<h1 ${P(0.05, "font-size:104px;color:rgba(255,255,255,.75);")}>${sc.a}</h1><h1 ${P(tb, "font-size:150px;margin-top:40px;")}>${accent(sc.b)}</h1>`);
    }
    case "phones": {
      let cells = "";
      for (let i = 0; i < 9; i++) {
        cells += `<div style="width:140px;height:250px;border-radius:26px;border:5px solid #20252e;background:linear-gradient(160deg,#1b2333,#0A0D14 60%,#24320f);display:flex;align-items:center;justify-content:center;position:relative;${st(A("light", T(0.3 + i * 0.22), 0.5, "ease-out"), A("glowp", T(0.3 + i * 0.22), 1.6, "ease-in-out", "both", "infinite"))}">
          <div style="width:64px;height:64px;border-radius:50%;background:rgba(189,240,67,.95);display:flex;align-items:center;justify-content:center;color:#121F0B">${'<svg width="30" height="30" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8Z" fill="#121F0B"/></svg>'}</div>
          <div style="position:absolute;bottom:22px;left:18px;right:18px;height:10px;border-radius:9px;background:rgba(255,255,255,.12)"><div style="width:${40 + ((i * 23) % 50)}%;height:100%;border-radius:9px;background:#BDF043"></div></div></div>`;
      }
      return wrap(`<div style="display:grid;grid-template-columns:repeat(3,140px);gap:20px">${cells}</div><div style="margin-top:44px"><span class="chip" ${P(0.25)}>${sc.label}</span></div>`);
    }
    case "cut": {
      let pcs = "";
      const n = 5;
      for (let i = 0; i < n; i++) {
        const dx = (i - 2) * 46, r = (i - 2) * 3;
        pcs += `<div style="--dx:${dx}px;--dy:${(i % 2 ? 1 : -1) * 18}px;--r:${r}deg;--s:1;width:164px;height:220px;background:linear-gradient(160deg,#2a3a12,#141A29);border-top:5px solid #BDF043;border-bottom:5px solid #BDF043;display:flex;align-items:center;justify-content:center;box-shadow:0 0 30px rgba(189,240,67,.25);${st(A("spread", T(1.0 + i * 0.12), 0.7))}"><div style="font-family:'Geist Mono';font-size:24px;color:#BDF043">0${i + 1}</div></div>`;
      }
      return wrap(`<h1 ${P(0.05, "font-size:130px;margin-bottom:90px;")}>${accent(sc.label)}</h1><div style="position:relative;display:flex">${pcs}<div style="position:absolute;left:-40px;right:-40px;top:50%;height:6px;background:#BDF043;box-shadow:0 0 30px #BDF043;transform-origin:left;${st(A("strike", T(0.5), 0.5, "ease-in-out"), A("fout", T(1.0), 0.3, "ease-out", "forwards"))}"></div></div>`);
    }
    case "counter": {
      return wrap(`<div class="eb" ${P(0.05)}>${sc.label}</div><div data-count="${sc.to}" data-s="${T(0.3)}" data-d="${Math.max(1.5, s1 - s0 - 1.2)}" style="font-family:'Inter Tight';font-weight:600;font-size:200px;letter-spacing:-.05em;color:#BDF043;text-shadow:0 0 60px rgba(189,240,67,.5);margin:24px 0 50px;font-variant-numeric:tabular-nums;${st(A("pop", T(0.1), 0.6))}">0</div><span class="chip" ${P(0.8)}>${ico("check", 30, 2.4)} ${sc.badge}</span><div class="note" style="margin-top:40px;${st(A("fin", T(1), 0.5))}">Ejemplo ilustrativo</div>`);
    }
    case "strike": {
      const ts = wordAt(seg, sc.at) - s0 + 0.5;
      return wrap(`<div style="position:relative;display:inline-block;${st(A("pop", T(0.05), 0.6), A("fall", T(ts + 0.7), 0.9, "cubic-bezier(.5,0,.9,.4)", "forwards"))}"><h1 style="font-size:150px;color:rgba(255,255,255,.85)">${sc.word}</h1><div style="position:absolute;left:-20px;right:-20px;top:54%;height:12px;border-radius:9px;background:#BDF043;box-shadow:0 0 30px #BDF043;transform-origin:left;${st(A("strike", T(ts), 0.45, "ease-in-out"))}"></div></div><div class="note" style="margin-top:60px;${st(A("fin", T(ts + 0.2), 0.4))}">que nadie ve</div>`);
    }
    case "meter": {
      return wrap(`<h1 ${P(0.05, "font-size:160px;")}>${accent(sc.html)}</h1><div style="width:820px;height:28px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:90px;${st(A("fin", T(0.4), 0.3))}"><div style="height:100%;width:100%;border-radius:99px;background:#BDF043;box-shadow:0 0 30px #BDF043;transform-origin:left;${st(A("fillx", T(0.6), Math.max(2, s1 - s0 - 1.2), "cubic-bezier(.3,.7,.3,1)"))}"></div></div><div style="display:flex;justify-content:space-between;width:820px;margin-top:22px" class="note"><span>0</span><span>Solo lo verificado</span></div>`);
    }
    case "icons3": {
      return wrap(`<div style="display:flex;flex-direction:column;gap:34px;width:820px">${sc.items
        .map(([k, l], i) => `<div class="glass" style="display:flex;align-items:center;gap:36px;padding:36px 46px;text-align:left;${st(A("pop", T(0.2 + i * 0.55), 0.6))}"><div class="lime" style="filter:drop-shadow(0 0 16px rgba(189,240,67,.7))">${ico(k, 84, 1.6)}</div><div style="font-family:'Inter Tight';font-weight:600;font-size:60px;letter-spacing:-.035em">${l}</div></div>`)
        .join("")}</div>`);
    }
    case "card": {
      return wrap(`<div class="glass" style="padding:70px 70px 60px;width:820px;${st(A("pop", T(0.1), 0.7))}"><div class="lime" style="display:flex;justify-content:center;margin-bottom:36px;filter:drop-shadow(0 0 24px rgba(189,240,67,.7))">${ico(sc.icon, 160, 1.5)}</div><div style="font-family:'Inter Tight';font-weight:600;font-size:76px;letter-spacing:-.04em;line-height:1.02">${sc.title}</div><div style="font-size:36px;color:rgba(255,255,255,.65);margin-top:22px">${sc.sub}</div><div style="margin-top:44px;font-family:'Inter Tight';font-weight:600;font-size:110px;letter-spacing:-.05em;color:#BDF043;text-shadow:0 0 40px rgba(189,240,67,.5);${st(A("pop", T(0.8), 0.6))}">$500.00</div><div class="note">Ejemplo ilustrativo</div></div>`);
    }
    case "drain": {
      const d = Math.max(2, s1 - s0 - 1);
      return wrap(`<div style="width:840px;text-align:left">
        <div class="eb" ${P(0.05)}>Presupuesto en garantía</div>
        <div style="height:40px;border-radius:99px;background:rgba(255,255,255,.08);margin:26px 0 70px;overflow:hidden;${st(A("fin", T(0.1), 0.3))}"><div style="height:100%;border-radius:99px;background:linear-gradient(90deg,#BDF043,#d8ff7a);transform-origin:left;${st(A("drainx", T(0.6), d, "linear"))}"></div></div>
        <div class="eb" ${P(0.3)}>Vistas verificadas</div>
        <div data-count="31480" data-s="${T(0.6)}" data-d="${d}" style="font-family:'Inter Tight';font-weight:600;font-size:150px;letter-spacing:-.05em;font-variant-numeric:tabular-nums;margin-top:6px;${st(A("pop", T(0.3), 0.6))}">0</div>
        <div style="margin-top:60px;display:flex;gap:20px;flex-wrap:wrap"><span class="chip" ${P(wordAt(seg, "tope") - s0)}>Tope por clip</span><span class="chip" ${P(wordAt(seg, "API") - s0)}>API oficial</span></div>
        <div class="note" style="margin-top:40px">Ejemplo ilustrativo</div></div>`);
    }
    case "split": {
      let pcs = "";
      for (let i = 0; i < 4; i++) {
        const dx = (i - 1.5) * 70;
        pcs += `<div style="--dx:${dx}px;--dy:0px;--r:0deg;--s:1;width:210px;height:472px;background:linear-gradient(${150 + i * 10}deg,#2a3a12,#141A29 60%);border:3px solid rgba(189,240,67,.0);position:relative;${st(A("spread", T(0.9), 0.8))}">
        <div style="position:absolute;inset:0;border:3px solid #BDF043;border-radius:24px;box-shadow:0 0 30px rgba(189,240,67,.4);${st(A("fin", T(1.3), 0.5))}"></div></div>`;
      }
      return wrap(`<div class="eb" style="margin-bottom:60px;${st(A("pop", T(0.05), 0.6))}">De un directo largo…</div><div style="display:flex;border-radius:24px;overflow:visible">${pcs}</div><div class="eb" style="margin-top:60px;${st(A("pop", T(1.4), 0.6))}">…a muchos clips verticales</div>`);
    }
    case "step": {
      return wrap(`<div style="display:flex;align-items:center;gap:40px;margin-bottom:50px"><div style="font-family:'Inter Tight';font-weight:600;font-size:170px;letter-spacing:-.07em;line-height:.8;color:#BDF043;text-shadow:0 0 50px rgba(189,240,67,.45);${st(A("popS", T(0.05), 0.5))}">${sc.n}</div><h1 ${P(0.2, "font-size:96px;text-align:left;")}>${accent(sc.title)}</h1></div><div class="phone" style="transform:rotate(-4deg) scale(1.15);margin-top:40px;${st(A("pop", T(0.35), 0.8))}"><div class="scr"></div><div class="app">${appScreen(sc.app, T)}</div></div>`);
    }
    case "hook": {
      let extra = "";
      if (sc.q) extra = `<div class="glass" style="margin-top:60px;padding:30px 50px;font-family:'Inter Tight';font-weight:600;font-size:58px;letter-spacing:-.03em;${st(A("pop", T(wordAt(seg, "¿Qué") - s0), 0.5))}">${sc.q}</div>`;
      if (sc.wave) {
        let bars = "";
        for (let i = 0; i < 26; i++) {
          const gap = i >= 9 && i <= 13; // silencio que se corta
          bars += `<div style="width:16px;height:${gap ? 14 : 60 + ((i * 37) % 120)}px;border-radius:9px;background:${gap ? "rgba(255,255,255,.25)" : "#BDF043"};${gap ? st(A("cut", T(1.6), 0.4, "ease-in", "forwards")) : "box-shadow:0 0 14px rgba(189,240,67,.6);"}"></div>`;
        }
        extra = `<div style="display:flex;align-items:center;gap:12px;height:200px;margin-top:70px;${st(A("fin", T(0.4), 0.4))}">${bars}</div>`;
      }
      if (!sc.q && !sc.wave) extra = `<div style="display:flex;gap:14px;margin-top:70px;align-items:flex-end;${st(A("fin", T(0.4), 0.4))}">${[30, 40, 55, 70, 90, 120, 160, 210].map((h, i) => `<div style="width:60px;height:${h}px;border-radius:12px;background:${i === 7 ? "#BDF043" : "rgba(255,255,255,.15)"};${i === 7 ? "box-shadow:0 0 40px #BDF043;" : ""}${st(A("popS", T(0.5 + i * 0.08), 0.4))}"></div>`).join("")}</div><div class="note" style="margin-top:20px;${st(A("fin", T(1.3), 0.4))}">Lo más fuerte, primero</div>`;
      return wrap(`<div style="font-family:'Inter Tight';font-weight:600;font-size:260px;letter-spacing:-.07em;line-height:.8;color:#BDF043;text-shadow:0 0 60px rgba(189,240,67,.5);margin-bottom:50px;${st(A("popS", T(0.05), 0.5))}">${sc.n}</div><h1 ${P(0.2, "font-size:104px;")}>${accent(sc.title)}</h1>${extra}`);
    }
    case "flow": {
      const node = (inner, d) => `<div class="glass" style="width:620px;padding:34px 40px;display:flex;align-items:center;justify-content:center;gap:26px;font-family:'Inter Tight';font-weight:600;font-size:54px;letter-spacing:-.03em;${st(A("pop", T(d), 0.6))}">${inner}</div>`;
      const line = (d) => `<div style="position:relative;width:6px;height:150px;background:rgba(189,240,67,.25);${st(A("fin", T(d), 0.3))}"><div style="position:absolute;left:-7px;top:0;width:20px;height:20px;border-radius:50%;background:#BDF043;box-shadow:0 0 24px #BDF043;${st(A("pulseDown", T(d), 1.1, "ease-in-out", "both", "infinite"))}"></div></div>`;
      return wrap(`${node('<span style="font-size:60px">♪</span> TikTok', 0.05)}${line(0.5)}${node(`<span class="lime">API oficial</span>`, 0.7)}${line(1.1)}${node(`${MARK(64)} cliply`, 1.3)}<div class="note" style="margin-top:40px;${st(A("fin", T(wordAt(seg, "Nada") - s0), 0.4))}">Nada de estimaciones</div>`);
    }
    case "review": {
      const row = (k, l, d) => `<div style="display:flex;align-items:center;justify-content:space-between;padding:34px 0;border-bottom:1px solid rgba(255,255,255,.1)"><div style="display:flex;align-items:center;gap:26px;font-family:'Inter Tight';font-weight:600;font-size:58px;letter-spacing:-.03em">${ico(k, 70, 1.6)} ${l}</div><div style="width:84px;height:84px;border-radius:50%;background:#BDF043;color:#121F0B;display:flex;align-items:center;justify-content:center;box-shadow:0 0 30px rgba(189,240,67,.6);${st(A("popS", T(d), 0.45))}">${ico("check", 50, 2.6)}</div></div>`;
      return wrap(`<div class="glass" style="width:840px;padding:50px 60px;text-align:left;${st(A("pop", T(0.05), 0.6))}"><div class="eb">Revisión de cada clip</div>${row("bot", "Inteligencia artificial", wordAt(seg, "artificial") - s0)}${row("user", "Una persona", wordAt(seg, "persona") - s0 + 0.2)}<div style="margin-top:34px;font-size:32px;color:rgba(255,255,255,.6)">Antes de pagar</div></div>`);
    }
    case "big": {
      return wrap(`<div style="font-family:'Inter Tight';font-weight:600;font-size:560px;letter-spacing:-.07em;line-height:.8;color:#BDF043;text-shadow:0 0 80px rgba(189,240,67,.55);${st(A("popS", T(0.05), 0.6))}">${sc.n}</div><h1 ${P(0.3, "font-size:100px;margin-top:40px;")}>${accent(sc.label)}</h1><div style="display:flex;gap:14px;margin-top:60px;width:760px">${Array.from({ length: 7 }, (_, i) => `<div style="flex:1;height:20px;border-radius:99px;background:#BDF043;box-shadow:0 0 18px rgba(189,240,67,.7);${st(A("popS", T(0.6 + i * 0.15), 0.3))}"></div>`).join("")}</div>`);
    }
    case "ledger": {
      const rows = [["Presupuesto depositado", "+"], ["Pagos a cliperos", "−"], ["Comisión de Cliply", "−"], ["Devuelto al anunciante", "−"]];
      return wrap(`<h1 ${P(0.05, "font-size:130px;margin-bottom:50px;")}>Cuentas <span class="ac">claras.</span></h1><div class="glass" style="width:820px;padding:30px 50px;text-align:left;font-size:36px">${rows
        .map(([l, s], i) => `<div style="display:flex;justify-content:space-between;padding:22px 0;border-bottom:1px solid rgba(255,255,255,.1);${st(A("pop", T(0.4 + i * 0.25), 0.5))}"><span>${l}</span><span class="lime" style="font-family:'Geist Mono'">${s}</span></div>`)
        .join("")}<div style="display:flex;justify-content:space-between;padding:26px 0 10px;font-family:'Inter Tight';font-weight:600;font-size:48px;${st(A("pop", T(1.5), 0.5))}"><span>Saldo</span><span class="lime">0.00 ✓</span></div></div>`);
    }
    case "mitos": {
      return wrap(`<div style="display:flex;gap:30px"><div class="glass" style="width:400px;padding:60px 30px;${st(A("pop", T(0.05), 0.6))}"><div style="font-family:'Inter Tight';font-weight:600;font-size:90px;letter-spacing:-.04em;color:rgba(255,255,255,.6)">MITO</div><div style="font-size:120px;color:rgba(255,255,255,.4)">✗</div></div><div class="glass" style="width:400px;padding:60px 30px;border-color:rgba(189,240,67,.6);box-shadow:0 0 60px rgba(189,240,67,.18);${st(A("pop", T(0.4), 0.6))}"><div style="font-family:'Inter Tight';font-weight:600;font-size:90px;letter-spacing:-.04em;color:#BDF043">REALIDAD</div><div style="font-size:120px;color:#BDF043">✓</div></div></div><h1 ${P(0.8, "font-size:110px;margin-top:70px;")}>3 <span class="ac">mitos</span> del clipping</h1>`);
    }
    case "myth": {
      const tr = wordAt(seg, "Realidad") - s0;
      return wrap(`<div class="glass" style="width:860px;padding:44px 50px;text-align:left;${st(A("pop", T(0.05), 0.6))}"><div class="eb" style="color:rgba(255,255,255,.5)">Mito ✗</div><div style="font-family:'Inter Tight';font-weight:600;font-size:66px;letter-spacing:-.035em;margin-top:16px;line-height:1.05;color:rgba(255,255,255,.75);position:relative">${sc.m}<div style="position:absolute;left:0;right:0;top:50%;height:8px;border-radius:9px;background:rgba(255,255,255,.55);transform-origin:left;${st(A("strike", T(tr - 0.2), 0.4))}"></div></div></div>
      <div class="glass" style="width:860px;padding:44px 50px;text-align:left;margin-top:40px;border-color:rgba(189,240,67,.6);box-shadow:0 0 60px rgba(189,240,67,.18);${st(A("pop", T(tr), 0.6))}"><div class="eb">Realidad ✓</div><div style="font-family:'Inter Tight';font-weight:600;font-size:66px;letter-spacing:-.035em;margin-top:16px;line-height:1.05">${sc.r}</div></div>`);
    }
    case "lock": {
      const open = sc.open;
      return wrap(`<div style="position:relative;width:700px;height:700px;display:flex;align-items:center;justify-content:center;${st(A("popS", T(0.05), 0.7))}">
        <div style="position:absolute;inset:0;border-radius:50%;border:1.5px dashed rgba(255,255,255,.12);${st(A("spin", 0, 40, "linear", "both", "infinite"))}"></div>
        <div style="position:absolute;inset:90px;border-radius:50%;border:4px solid #BDF043;box-shadow:0 0 50px rgba(189,240,67,.6),inset 0 0 50px rgba(189,240,67,.35)"></div>
        ${open ? `<div style="position:absolute;inset:200px;border-radius:50%;background:radial-gradient(#BDF043,transparent 70%);${st(A("burst", T(0.9), 1.4, "ease-out"))}"></div>` : ""}
        <svg width="260" height="300" viewBox="0 0 24 28" fill="none" stroke="#BDF043" stroke-width="1.6" stroke-linecap="round" style="filter:drop-shadow(0 0 20px rgba(189,240,67,.8))"><rect x="3" y="14" width="18" height="12" rx="2.5"/><path d="M7 14V9a5 5 0 0 1 10 0v5" style="transform-origin:17px 14px;${open ? st(A("shackle", T(0.7), 0.5, "cubic-bezier(.3,1.6,.5,1)")) : ""}"/><circle cx="12" cy="20" r="1.4" fill="#BDF043"/></svg>
      </div>${open ? `<h1 ${P(1.0, "font-size:96px;margin-top:20px;")}>Tu sorpresa, <span class="ac">protegida.</span></h1>` : `<div style="margin-top:20px"><span class="chip" ${P(0.6)}>shhh…</span></div>`}`);
    }
    case "blur": {
      const lines = [90, 70, 82, 55].map((w) => `<div style="height:22px;width:${w}%;border-radius:9px;background:rgba(255,255,255,.18);margin-top:20px;filter:blur(6px)"></div>`).join("");
      return wrap(`<h1 ${P(0.05, "font-size:108px;margin-bottom:60px;")}>Campañas <span class="ac">confidenciales</span></h1><div class="glass" style="width:820px;padding:44px 50px;text-align:left;${st(A("pop", T(0.5), 0.6))}"><div style="display:flex;align-items:center;gap:22px"><div style="width:84px;height:84px;border-radius:24px;background:rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center" class="lime">${ico("lock", 46, 1.8)}</div><div><div style="font-family:'Inter Tight';font-weight:600;font-size:44px">Anunciante confidencial</div><div style="font-size:26px;color:rgba(255,255,255,.55)">Solo ves una descripción general</div></div></div>${lines}</div>`);
    }
    case "apply": {
      const ppl = [["CL", true], ["MR", false], ["AV", true]];
      const t0 = wordAt(seg, "decides") - s0;
      return wrap(`<div class="eb" style="margin-bottom:40px;${st(A("pop", T(0.05), 0.5))}">Postulaciones</div><div style="display:flex;flex-direction:column;gap:26px;width:860px">${ppl
        .map(([ini, ok], i) => `<div class="glass" style="display:flex;align-items:center;justify-content:space-between;padding:28px 34px;${st(A("pop", T(0.3 + i * 0.35), 0.5))}${ok ? "" : `;opacity:1`}"><div style="display:flex;align-items:center;gap:22px"><div style="width:80px;height:80px;border-radius:50%;background:#22262F;display:flex;align-items:center;justify-content:center;font-family:'Inter Tight';font-weight:600;font-size:30px">${ini}</div><div style="text-align:left"><div style="font-family:'Inter Tight';font-weight:600;font-size:38px">Clipero ${i + 1}</div><div style="font-size:24px;color:rgba(255,255,255,.5)">Quiere participar</div></div></div>
        <div style="position:relative;width:250px;height:72px"><div style="position:absolute;inset:0;display:flex;gap:12px;${st(A("fout", T(t0 + i * 0.35), 0.25, "ease-in", "forwards"))}"><div style="flex:1;border-radius:99px;border:1.5px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:22px">Rechazar</div><div style="flex:1;border-radius:99px;background:#BDF043;color:#121F0B;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:600">Admitir</div></div>
        <div style="position:absolute;inset:0;border-radius:99px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:26px;font-weight:600;${ok ? "background:rgba(189,240,67,.15);color:#BDF043;border:1.5px solid rgba(189,240,67,.6)" : "color:rgba(255,255,255,.45);border:1.5px solid rgba(255,255,255,.15)"};${st(A("popS", T(t0 + i * 0.35 + 0.2), 0.35))}">${ok ? ico("check", 30, 2.6) + " Admitido" : "No admitido"}</div></div></div>`)
        .join("")}</div><div class="note" style="margin-top:40px;${st(A("fin", T(wordAt(seg, "Solo") - s0), 0.4))}">Solo los admitidos ven el brief completo</div>`);
    }
    case "neon": {
      return wrap(`<img class="icon3d" src="${ICON3D}" style="width:640px;${st(A("flick", T(0.2), 1.6, "linear"), A("float", 0, 5, "ease-in-out", "both", "infinite"))}"><div class="eb" style="margin-top:20px;${st(A("fin", T(1.6), 0.6))}">Hecho en El Salvador</div>`);
    }
    case "words": {
      const per = Math.max(0.6, (s1 - s0 - 0.8) / sc.words.length);
      return wrap(`<h1 ${P(0.05, "font-size:130px;")}>${accent(sc.html)}</h1><div style="position:relative;height:120px;width:900px;margin-top:70px">${sc.words
        .map((w, i) => `<div style="position:absolute;inset:0;font-family:'Inter Tight';font-weight:600;font-size:96px;letter-spacing:-.04em;color:rgba(255,255,255,.85);${st(A("wordcycle", T(0.6 + i * per), per, "ease-in-out"))}">${w}</div>`)
        .join("")}</div>`);
    }
  }
  throw new Error("escena desconocida " + sc.t);
}

function appScreen(kind, T) {
  const d = 0.9;
  const p = (x, extra = "") => `style="${extra}${st(A("pop", T(x), 0.5))}"`;
  switch (kind) {
    case "form": return `<div class="ttl">Solicita tu acceso</div><div class="k">Nombre</div><div class="f"></div><div class="k">TikTok</div><div class="f"></div><div class="k">¿Qué haces?</div><div class="f"></div><div class="btn" ${p(d)}>Enviar solicitud</div>`;
    case "login": return `<div class="ttl">Conecta tu cuenta</div><div style="font-size:18px;color:rgba(255,255,255,.6);margin-bottom:30px">Usamos el login oficial de TikTok. Nunca vemos tu contraseña.</div><div class="btn" ${p(d, "background:#fff;color:#000;box-shadow:none")}>♪ Continuar con TikTok</div><div ${p(d + 0.6, "margin-top:26px;display:flex;align-items:center;gap:10px;color:#BDF043;font-size:18px")}>${ico("check", 24, 2.6)} Cuenta conectada</div>`;
    case "list": return `<div class="ttl">Campañas</div>${["Podcast", "Concierto", "Lanzamiento"].map((n, i) => `<div class="row" ${p(d + i * 0.2)}><span>${n}<br><span style="font-size:14px;color:rgba(255,255,255,.5)">CPM · tope por clip</span></span><b class="lime">Ver</b></div>`).join("")}`;
    case "toggle": return `<div class="ttl">Publicar en TikTok</div><div style="height:200px;border-radius:20px;background:linear-gradient(160deg,#2a3a12,#141A29);display:flex;align-items:center;justify-content:center;margin-bottom:22px"><svg width="60" height="60" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8Z" fill="#BDF043"/></svg></div><div style="display:flex;justify-content:space-between;align-items:center;font-size:19px">Contenido de marca<div style="width:70px;height:40px;border-radius:99px;background:#BDF043;position:relative;box-shadow:0 0 20px rgba(189,240,67,.5)"><div style="position:absolute;right:4px;top:4px;width:32px;height:32px;border-radius:50%;background:#121F0B"></div></div></div><div class="btn" ${p(d, "margin-top:26px")}>Enviar a Cliply</div>`;
    case "wallet": return `<div style="background:#141A29;border:1px solid rgba(255,255,255,.08);border-radius:24px;padding:24px"><div class="k">Disponible</div><div style="font-family:'Inter Tight';font-weight:600;font-size:52px;letter-spacing:-.04em">$72.31</div><div class="btn" style="margin-top:16px">Retirar</div></div><div class="row" ${p(d)}><span>Tu parte</span><b class="lime">75 %</b></div><div class="row" ${p(d + 0.2)}><span>Retención</span><b>7 días</b></div><div style="font-size:13px;color:rgba(255,255,255,.4);margin-top:12px;font-family:'Geist Mono'">EJEMPLO ILUSTRATIVO</div>`;
  }
}

function closing(c0, total) {
  return `<div class="sc" style="top:300px;${st(A("fin", c0, 0.4, "ease-out"))}">
    <div style="position:relative;width:560px;height:560px;display:flex;align-items:center;justify-content:center">
      <div style="position:absolute;inset:60px;border-radius:50%;background:radial-gradient(rgba(189,240,67,.35),transparent 70%);${st(A("popS", c0, 1))}"></div>
      <img class="icon3d" src="${ICON3D}" style="width:560px;position:relative;${st(A("popS", c0, 0.8, "cubic-bezier(.3,1.4,.5,1)"), A("float", 0, 5, "ease-in-out", "both", "infinite"))}">
    </div>
    <div style="display:flex;align-items:center;gap:22px;font-family:'Inter Tight';font-weight:600;font-size:130px;letter-spacing:-.05em;margin-top:-10px;${st(A("pop", c0 + 0.25, 0.6))}">cliply</div>
    <div style="margin-top:40px"><span class="pill" style="${st(A("pop", c0 + 0.5, 0.6))}">Solicita tu acceso a la beta</span></div>
    <div class="note" style="margin-top:34px;${st(A("fin", c0 + 0.8, 0.5))}">Link en la bio</div>
  </div>`;
}

// Subtítulos: grupos de 3–4 palabras, tiempo proporcional a los caracteres.
function subtitles(seg) {
  const text = seg.sub || seg.say;
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(" ").length;
    if (cur.length >= 4 || len >= 20 || /[.?!,:]$/.test(w) && cur.length >= 2) { chunks.push(cur); cur = []; }
  }
  if (cur.length) chunks.push(cur);
  const totalChars = chunks.reduce((s, c) => s + c.join(" ").length + 2, 0);
  let t = seg.start;
  return chunks.map((c, i) => {
    const d = ((c.join(" ").length + 2) / totalChars) * seg.dur;
    const a = t, b = i === chunks.length - 1 ? seg.start + seg.dur + 0.25 : t + d;
    t += d;
    const html = c.map((w) => (seg.kw || []).some((k) => w.replace(/[«»"]/g, "").startsWith(k.replace(/[.,?!]$/, ""))) ? `<b>${w}</b>` : w).join(" ");
    return `<span class="c" style="${st(A("subin", a, 0.16, "ease-out"), A("fout", b - 0.06, 0.06, "linear", "forwards"))}">${html}</span>`;
  }).join("");
}

// ---------- Construcción ----------
const only = process.argv[2];
const meta = [];
for (const r of reels) {
  if (only && r.id !== only) continue;
  const voices = r.segs.map((s, i) => readWav(path.join(DIR, "tts", `${r.id}-${i}.wav`)));
  let cur = 0.35;
  r.t = r.segs.map((s, i) => {
    const dur = voices[i].length / SR;
    const seg = { ...s, start: cur, dur };
    cur += dur + (i === r.segs.length - 1 ? 0 : 0.45);
    return seg;
  });
  const last = r.t[r.t.length - 1];
  const hasClosingVo = !!last.closing;
  const c0 = hasClosingVo ? last.start - 0.15 : last.start + last.dur + 0.5;
  const total = Math.max(c0 + CLOSING_MIN, last.start + last.dur + 0.9);

  // Audio: música + locución (voz normalizada, música ≈ −18 dB bajo la voz)
  const n = Math.ceil(total * SR);
  const [mL, mR] = music(total, parseInt(r.id.slice(1)));
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 0;
  voices.forEach((v) => v.forEach((x) => (peak = Math.max(peak, Math.abs(x)))));
  const vg = 0.89 / peak;
  const voiceMask = new Float32Array(n);
  r.t.forEach((seg, i) => {
    const o = Math.round(seg.start * SR), v = voices[i];
    for (let k = 0; k < v.length && o + k < n; k++) { L[o + k] += v[k] * vg; R[o + k] += v[k] * vg; voiceMask[o + k] = 1; }
  });
  // ducking suave de la música mientras hay voz
  let env = 0;
  const att = 1 / (SR * 0.05), rel = 1 / (SR * 0.4);
  for (let i = 0; i < n; i++) {
    const target = voiceMask[i];
    env += (target - env) * (target > env ? att * 8 : rel * 2);
    const g = 0.33 * (1 - 0.55 * env);
    L[i] += mL[i] * g; R[i] += mR[i] * g;
  }
  writeWav(path.join(DIR, "out", `${r.id}.wav`), L, R);

  // HTML
  const scenes = r.t.map((seg, i) => {
    if (seg.closing) return "";
    const s0 = i === 0 ? 0 : seg.start - 0.2;
    const next = r.t[i + 1];
    const s1 = next ? (next.closing ? c0 : next.start - 0.2) : c0;
    return scene(seg, s0, s1, total);
  }).join("");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="v"><div class="grid"></div>${waves(r, total)}
<div class="wm" style="${st(A("fin", r.dark ? r.t[1].start : 0.2, 0.5), A("fout", c0, 0.3, "ease-in", "forwards"))}">${MARK(50)}<span>cliply</span></div>
${scenes}${closing(c0, total)}
<div class="sub">${r.t.map(subtitles).join("")}</div></div>
<script>
const counters=[...document.querySelectorAll('[data-count]')];
window.seek=function(t){document.getAnimations().forEach(a=>{a.pause();a.currentTime=t*1000});
counters.forEach(el=>{const s=+el.dataset.s,d=+el.dataset.d,to=+el.dataset.count;let p=Math.min(1,Math.max(0,(t-s)/d));p=1-Math.pow(1-p,3);el.textContent=Math.round(to*p).toLocaleString('en-US')});};
</script></body></html>`;
  fs.writeFileSync(path.join(DIR, "out", `${r.id}.html`), html);
  meta.push({ id: r.id, slug: r.slug, total: +total.toFixed(3) });
  console.log(r.id, total.toFixed(2) + "s");
}
fs.writeFileSync(path.join(DIR, "out", only ? `meta-${only}.json` : "meta.json"), JSON.stringify(meta));
