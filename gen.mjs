// 人生を大量に回して、年ごとの「総合 → 上位何割か」の表(table.json)を作る。
// 使い方: node gen.mjs [回数=2000000]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const CORE = new Function(readFileSync(join(dir, "core.js"), "utf8") + "\nreturn CORE;")();
const N = Number(process.argv[2] ?? 2000000);
const POS = ["FW", "MF", "DF", "GK"];

const counts = Array.from({ length: CORE.YEARS }, () => new Float64Array(101));
const offers = [[0, 0, 0], [0, 0, 0]], roles = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
let spins = 0, jack = 0, zoneSpins = 0, zoneJack = 0, livesWithJack = 0, maxChainSum = 0;
const finals = new Float32Array(N);
for (let n = 0; n < N; n++) {
  const life = CORE.newLife(Math.random, POS[n & 3]);
  for (let y = 0; y < CORE.YEARS; y++) {
    const r = CORE.spin(life, Math.random);
    spins++; if (r.jackpot) jack++;
    if (r.wasZone) { zoneSpins++; if (r.jackpot) zoneJack++; }
    counts[y][Math.min(99, Math.floor(r.after))]++;
    // 進路: 7割は声がかかった中でいちばん上へ、3割はそれ以下からばらばらに選ぶものとする
    if (life.pending) { offers[y === 5 ? 0 : 1][life.offer]++; CORE.chooseTeam(life, Math.random() < 0.7 ? life.offer : Math.floor(Math.random() * (life.offer + 1))); }
    roles[life.team][life.role]++;
  }
  if (life.jackpots) livesWithJack++;
  maxChainSum += life.maxChain;
  finals[n] = CORE.ovr(life);
}
// table[y][k] = P(総合 >= k)
const table = counts.map((c) => {
  const row = new Array(100);
  let acc = 0;
  for (let k = 99; k >= 0; k--) { acc += c[k]; row[k] = Number((acc / N).toPrecision(4)); }
  return row;
});
writeFileSync(join(dir, "table.json"), JSON.stringify(table));

finals.sort();
const q = (p) => finals[Math.min(N - 1, Math.floor(p * N))].toFixed(1);
console.log(`回数 ${N}`);
console.log(`高3の総合: 中央 ${q(0.5)} / 上位25% ${q(0.75)} / 上位5% ${q(0.95)} / 上位1% ${q(0.99)} / 大学経由プロ線 ${q(1 - (CORE.PRO_HS + CORE.PRO_UNIV) / CORE.COHORT)} / 高卒プロ線 ${q(1 - CORE.PRO_HS / CORE.COHORT)} / 最高 ${finals[N - 1].toFixed(1)}`);
const med = table.map((row) => { const k = row.findIndex((v) => v < 0.5); return +(k - 1 + (row[k - 1] - 0.5) / (row[k - 1] - row[k])).toFixed(1); });
console.log("各学年の中央(REF の候補): " + JSON.stringify(med));
console.log("スカウト(小6/中3)  声なし・中堅・強豪: " + offers.map((o) => o.map((v) => (v / N * 100).toFixed(1) + "%").join(" ")).join(" / "));
console.log("立場の割合 [ベンチ外 ベンチ スタメン エース]: " + roles.map((r, i) => ["ふつう", "中堅", "強豪"][i] + " " + r.map((v) => (v / r.reduce((a, b) => a + b, 0) * 100).toFixed(0) + "%").join(" ")).join(" / "));
for (const y of [5, 8]) {
  const row = table[y];
  const at = (p) => row.findIndex((v) => v < p);
  console.log(`${y + 1}年目終了時: 上位25%の総合 ${at(0.25)} / 上位5% ${at(0.05)}`);
}
console.log(`覚醒: 1回転あたり ${(jack / spins * 100).toFixed(1)}% (1/${(spins / jack).toFixed(1)}) / ゾーン中の継続 ${(zoneJack / zoneSpins * 100).toFixed(1)}% / 1度は覚醒する人生 ${(livesWithJack / N * 100).toFixed(1)}% / 平均最大連 ${(maxChainSum / N).toFixed(2)}`);
