// Exporta cada lámina de posts.html a PNG 1080×1350.
const path = require("path");
const fs = require("fs");
const { chromium } = require("C:/Users/flcru/Desktop/mvp 1/node_modules/@playwright/test");
const OUT = process.argv[2];
(async () => {
  const posts = JSON.parse(fs.readFileSync(path.join(__dirname, "posts.json"), "utf8"));
  const browser = await chromium.launch({ channel: "msedge", args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await page.goto("file:///" + path.join(__dirname, "posts.html").split(String.fromCharCode(92)).join("/"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  for (let pi = 0; pi < posts.length; pi++) {
    const dir = path.join(OUT, posts[pi].dir);
    fs.mkdirSync(dir, { recursive: true });
    for (let si = 0; si < posts[pi].n; si++) {
      const el = await page.$(`section[data-id="${pi}-${si}"]`);
      const name = posts[pi].n === 1 ? "post.png" : `${String(si + 1).padStart(2, "0")}.png`;
      await el.screenshot({ path: path.join(dir, name) });
    }
  }
  await browser.close();
  console.log("ok");
})();
