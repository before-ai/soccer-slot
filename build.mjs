// src.html に core.js と table.json を埋め込んで、index.html(アーティファクト用)と docs/index.html(Web公開用)を作る。
// 使い方: node build.mjs   (抽選を変えたら先に node gen.mjs 3000000)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), "utf8");
const html = read("src.html")
  .replace("/*CORE*/", () => read("core.js").trim())
  .replace("/*TABLE*/", () => read("table.json").trim());
writeFileSync(join(dir, "index.html"), html);
// Web公開用(GitHub Pages)。アーティファクトが足してくれる外枠と、LINE などで出るプレビュー情報をこちらで付ける
const URL_ = "https://before-ai.github.io/soccer-slot/";
const TITLE = "サッカー人生スロット";
const DESC = "小1から高3までの12年を蹴って回し、同い年4万6千人の中の順位と進路が決まるスロット。音を出して遊んでください。";
const cut = html.indexOf('<div class="app">');
const head = html.slice(0, cut).replace(/<meta name="claude:[^>]*>\n/, "");
mkdirSync(join(dir, "docs"), { recursive: true });
writeFileSync(join(dir, "docs", "index.html"), `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#06120d">
<meta property="og:type" content="website">
<meta property="og:url" content="${URL_}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="${URL_}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%23fff' stroke='%23111' stroke-width='2'/%3E%3Cpath d='M16 9l7 5-3 8h-8l-3-8z' fill='%23111'/%3E%3C/svg%3E">
<script>window.WEB_BUILD = true; // 画像の保存はWeb版だけ(claude.ai 版は保存が止められている)</script>
<style>html{padding-block:env(safe-area-inset-top,0px) env(safe-area-inset-bottom,0px);background:#06120d}body{margin:0}[hidden]{display:none!important}</style>
${head}</head>
<body>
${html.slice(cut)}
</body>
</html>
`);

// 埋め込んだあとのスクリプトが構文として通るかだけ確かめる
const js = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
new Function(js);
console.log(`index.html を書き出した(${(html.length / 1024).toFixed(1)} KB、スクリプト構文OK)`);
