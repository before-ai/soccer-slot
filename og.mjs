// LINE などで URL を貼ったときに出る画像(docs/og.png、1200x630)を作る。使い方: node og.mjs
// 監督と選手の絵は src.html の同じ関数を使い、Playwright が入れた画面なし Chrome で撮る。
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, "src.html"), "utf8");
const art = src.slice(src.indexOf("// 監督の絵"), src.indexOf("const PK_SVG"));
const { coachSVG, playerSVG } = new Function(art + "\nreturn { coachSVG, playerSVG };")();

const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&display=swap">
<style>
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; color: #fff; font-family: "Dela Gothic One", "Hiragino Sans", sans-serif;
    background: #06120d repeating-linear-gradient(90deg, transparent 0 100px, #0c2a1c 100px 200px); }
  div { position: absolute; white-space: nowrap; }
  .t { left: 56px; top: 90px; font-size: 90px; line-height: 1.25; color: #ffcb3d; text-shadow: 0 5px 0 #7a4b00, 0 0 40px #ffcb3d88; }
  .s { left: 60px; top: 340px; font-size: 40px; line-height: 1.6; }
  .c { left: 60px; top: 495px; font-size: 38px; background: #ff3b57; border: 5px solid #fff; border-radius: 60px; padding: 8px 40px; }
  .card { right: 50px; top: 70px; width: 400px; height: 453px; border: 8px solid #ffcb3d; border-radius: 24px; overflow: hidden; transform: rotate(5deg); box-shadow: 0 0 60px #ffcb3dcc; }
  .card svg, .coach svg { width: 100%; height: 100%; display: block; }
  .coach { right: 390px; bottom: -14px; width: 220px; height: 257px; filter: drop-shadow(0 6px 0 #000); }
</style>
<div class="t">サッカー人生<br>スロット</div>
<div class="s">12年蹴って回して<br>君は何位になる?</div>
<div class="c">音を出して遊ぼう</div>
<div class="card">${playerSVG("青井 蓮", "FW", 3, 10)}</div>
<div class="coach">${coachSVG("shout")}</div>`;

const tmp = mkdtempSync(join(tmpdir(), "og-"));
writeFileSync(join(tmp, "og.html"), html);
const cache = join(homedir(), "Library/Caches/ms-playwright");
const found = readdirSync(cache, { recursive: true }).find((f) => f.endsWith("/chrome-headless-shell"));
if (!found) throw new Error("画面なし Chrome が見つからない。npx playwright install chromium-headless-shell が必要");
execFileSync(join(cache, found), [
  "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--user-data-dir=${join(tmp, "profile")}`,
  "--window-size=1200,630", "--virtual-time-budget=8000", `--screenshot=${join(dir, "docs", "og.png")}`, pathToFileURL(join(tmp, "og.html")).href,
], { stdio: "pipe", timeout: 60000 });
console.log("docs/og.png を書き出した");
