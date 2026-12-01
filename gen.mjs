// 人生を大量に回して、年ごとの「総合 → 上位何割か」の表(table.json)を作る。
// 使い方: node gen.mjs [回数=2000000]
// 1周目: 小1〜高3の表(46,000人の中の位置)。2周目: その表で大学編に進む人を決め、大学1〜4年の表(大学編に進んだ人の中の位置)を足す。
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const CORE = new Function(readFileSync(join(dir, "core.js"), "utf8") + "\nreturn CORE;")();
const N = Number(process.argv[2] ?? 2000000);
const POS = ["FW", "MF", "DF", "GK"];
const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";

// 進路: 7割は声がかかった中でいちばん上へ、3割はそれ以下からばらばらに選ぶものとする
const choose = (life) => CORE.chooseTeam(life, Math.random() < 0.7 ? life.offer : Math.floor(Math.random() * (life.offer + 1)));
function school(n, onYear) {
  const life = CORE.newLife(Math.random, POS[n & 3]);
  for (let y = 0; y < CORE.YEARS; y++) {
    const r = CORE.spin(life, Math.random);
    if (onYear) onYear(life, r, y);
    if (life.pending) choose(life);
  }
  return life;
}
const toRows = (counts, total) => counts.map((c) => {
  const row = new Array(100);
  let acc = 0;
  for (let k = 99; k >= 0; k--) { acc += c[k]; row[k] = Number((acc / total).toPrecision(4)); }
  return row;
});

// ── 1周目 ──
const counts = Array.from({ length: CORE.YEARS }, () => new Float64Array(101));
const offers = [[0, 0, 0, 0], [0, 0, 0, 0]], roles = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
let spins = 0, jack = 0, zoneSpins = 0, zoneJack = 0, livesWithJack = 0;
const finals = new Float32Array(N);
for (let n = 0; n < N; n++) {
  const life = school(n, (life, r, y) => {
    spins++; if (r.jackpot) jack++;
    if (r.wasZone) { zoneSpins++; if (r.jackpot) zoneJack++; }
    counts[y][Math.min(99, Math.floor(r.after))]++;
    if (life.pending) offers[y === 5 ? 0 : 1][life.offer]++;
    else roles[life.team][life.role]++;
  });
  if (life.jackpots) livesWithJack++;
  finals[n] = CORE.ovr(life);
}
const table = toRows(counts, N);

// ── 2周目: 大学編 ──
const ucounts = Array.from({ length: CORE.UNIV_YEARS }, () => new Float64Array(101));
const uroles = [0, 0, 0, 0], uvals = Array.from({ length: CORE.UNIV_YEARS + 1 }, () => []);
let pros = 0, youth = 0, youthPro = 0, univ = 0;
const rkYouth = [], rkHs = [];
for (let n = 0; n < N; n++) {
  const life = school(n);
  const rank = CORE.rank(table, 11, CORE.ovr(life));
  if (life.team === 3) youth++;
  if (rank <= 3000) (life.team === 3 ? rkYouth : rkHs).push(rank);
  if (rank <= CORE.proLine(life)) { pros++; if (life.team === 3) youthPro++; continue; }
  if (rank > CORE.UNIV_LINE) continue;
  univ++; CORE.enterUniv(life); uvals[0].push(CORE.ovr(life));
  for (let u = 0; u < CORE.UNIV_YEARS; u++) {
    const r = CORE.spin(life, Math.random);
    ucounts[u][Math.min(99, Math.floor(r.after))]++; uvals[u + 1].push(r.after); uroles[life.role]++;
  }
}
writeFileSync(join(dir, "table.json"), JSON.stringify([...table, ...toRows(ucounts, univ)]));

finals.sort();
const q = (p) => finals[Math.min(N - 1, Math.floor(p * N))].toFixed(1);
const med = (a) => { a.sort((x, y) => x - y); return +a[a.length >> 1].toFixed(1); };
console.log(`回数 ${N}`);
console.log(`高3の総合: 中央 ${q(0.5)} / 上位5% ${q(0.95)} / 上位1% ${q(0.99)} / 推薦の線(${CORE.UNIV_LINE}位) ${q(1 - CORE.UNIV_LINE / CORE.COHORT)} / 高卒プロ線 ${q(1 - CORE.PRO_HS / CORE.COHORT)} / 最高 ${finals[N - 1].toFixed(1)}`);
console.log("各学年の中央(REF の候補): " + JSON.stringify(table.map((row) => { const k = row.findIndex((v) => v < 0.5); return +(k - 1 + (row[k - 1] - 0.5) / (row[k - 1] - row[k])).toFixed(1); })));
for (const y of [5, 8]) { const at = (p) => table[y].findIndex((v) => v < p); console.log(`${y + 1}年目終了時: 上位25% ${at(0.25)} / 上位5% ${at(0.05)} / 上位1.5% ${at(0.015)}`); }
console.log("スカウト(小6/中3)  声なし・中堅・強豪・下部組織: " + offers.map((o) => o.map((v) => pct(v / N)).join(" ")).join(" / "));
console.log("立場 [ベンチ外 ベンチ スタメン エース]: " + roles.map((r, i) => ["ふつう", "中堅", "強豪", "下部組織"][i] + " " + r.map((v) => pct(v / r.reduce((a, b) => a + b, 0), 0)).join(" ")).join(" / "));
console.log(`覚醒: 1/${(spins / jack).toFixed(1)} / ゾーン中の継続 ${pct(zoneJack / zoneSpins)} / 1度は覚醒する人生 ${pct(livesWithJack / N)}`);
const per = (v) => (v / N * CORE.COHORT).toFixed(0);
console.log(`同い年46,000人あたり: 高3でプロ ${per(pros)}人(うちユース昇格 ${per(youthPro)}人) / 高校でユース所属 ${per(youth)}人(昇格率 ${pct(youthPro / youth)}) / 大学編へ ${per(univ)}人 → 大卒プロ ${CORE.PRO_UNIV}人(${pct(CORE.PRO_UNIV / (univ / N * CORE.COHORT))})`);
const lineOf = (a, people) => a.sort((x, y) => x - y)[Math.round(people / CORE.COHORT * N) - 1];
console.log(`プロの線の候補(この順位までがプロ): 部活 LINE_HS=${lineOf(rkHs, CORE.PRO_HS)} / ユース LINE_YOUTH=${lineOf(rkYouth, CORE.PRO_YOUTH)}  (いま ${CORE.LINE_HS} / ${CORE.LINE_YOUTH})`);
console.log("大学編 入学時と各学年の中央(REF_U の候補): " + JSON.stringify(uvals.map(med)));
console.log("大学編の立場 [ベンチ外 ベンチ スタメン エース]: " + uroles.map((v) => pct(v / uroles.reduce((a, b) => a + b, 0), 0)).join(" "));
const u4 = uvals[4]; console.log(`大4の総合: 中央 ${u4[u4.length >> 1].toFixed(1)} / 大卒プロ線 ${u4[Math.floor(u4.length * (1 - CORE.PRO_UNIV / CORE.UNIV_COHORT))].toFixed(1)} / 最高 ${u4[u4.length - 1].toFixed(1)} / 99で頭打ち ${pct(u4.filter((v) => v >= 98.9).length / u4.length)}`);
