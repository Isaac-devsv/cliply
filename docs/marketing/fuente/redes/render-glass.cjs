const path = require("path");
const fs = require("fs");
const { chromium } = require("C:/Users/flcru/Desktop/mvp 1/node_modules/@playwright/test");
const OUT = process.argv[2];
(async () => {
  const { n } = JSON.parse(fs.readFileSync(path.join(__dirname, "glass.json"), "utf8"));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge", args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  await page.goto("file:///" + path.join(__dirname, "glass.html").split(String.fromCharCode(92)).join("/"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  for (let i = 0; i < n; i++) await (await page.$(`section[data-i="${i}"]`)).screenshot({ path: path.join(OUT, `${String(i + 1).padStart(2, "0")}.png`) });
  await browser.close();
  console.log("ok");
})();
