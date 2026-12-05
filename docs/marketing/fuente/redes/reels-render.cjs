// node reels-render.cjs <outDir> [ids...]          → MP4 1080×1920 30 fps con audio
// node reels-render.cjs --stills <id> t1 t2 ...     → PNG de control en out/stills
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { chromium } = require("C:/Users/flcru/Desktop/mvp 1/node_modules/@playwright/test");
const FF = "C:/Users/flcru/AppData/Local/CapCut/Apps/9.1.0.3879/ffmpeg.exe";
const OUT = path.join(__dirname, "out");
const FPS = 30;
const url = (id) => "file:///" + path.join(OUT, `${id}.html`).split(String.fromCharCode(92)).join("/");

async function open(browser, id) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(url(id));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await page.evaluate(() => window.seek(0));
  return page;
}

(async () => {
  const args = process.argv.slice(2);
  const browser = await chromium.launch({ channel: "msedge", args: ["--allow-file-access-from-files"] });
  if (args[0] === "--stills") {
    const [, id, ...ts] = args;
    fs.mkdirSync(path.join(OUT, "stills"), { recursive: true });
    const page = await open(browser, id);
    for (const t of ts) {
      await page.evaluate((x) => window.seek(x), +t);
      await page.screenshot({ path: path.join(OUT, "stills", `${id}-${t}.png`) });
    }
    await browser.close();
    return console.log("stills ok");
  }
  const [dest, ...ids] = args;
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, "meta.json"), "utf8"));
  fs.mkdirSync(dest, { recursive: true });
  for (const m of meta) {
    if (ids.length && !ids.includes(m.id)) continue;
    const t0 = Date.now();
    const page = await open(browser, m.id);
    const file = path.join(dest, `${m.id}-${m.slug}.mp4`);
    const ff = spawn(FF, [
      "-y", "-hide_banner", "-loglevel", "error",
      "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-i", path.join(OUT, `${m.id}.wav`),
      "-c:v", "h264_mf", "-b:v", "9M", "-pix_fmt", "nv12", "-r", String(FPS),
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
      "-shortest", "-movflags", "+faststart", file,
    ], { stdio: ["pipe", "inherit", "inherit"] });
    const frames = Math.ceil(m.total * FPS);
    for (let f = 0; f < frames; f++) {
      await page.evaluate((x) => window.seek(x), f / FPS);
      const buf = await page.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg " + c)))));
    await page.close();
    console.log(m.id, frames, "frames", ((Date.now() - t0) / 1000).toFixed(0) + "s");
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
