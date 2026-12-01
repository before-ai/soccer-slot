// サッカー人生スロットの抽選ロジック。画面(src.html)と順位表づくり(gen.mjs)の両方がこの同じコードを使う。
const CORE = (() => {
  const COHORT = 46000;   // 高校サッカー部の同学年(高体連の登録 137,925人 ÷ 3学年)
  const PRO_HS = 17;      // 高卒でJクラブに入る人数(25年加入の内定者一覧から数えた)
  const PRO_UNIV = 95;    // 大学経由でJクラブに入る人数の目安(Jユース出身を含む)
  const YEARS = 12;       // 小1〜高3

  // 素質設定1〜6: [出現率, 成長倍率]
  const SETTINGS = [[0.34, 0.78], [0.26, 0.9], [0.18, 1.0], [0.12, 1.12], [0.07, 1.26], [0.03, 1.45]];
  // 成長タイプ: 小1の倍率 a → 高3の倍率 b
  const TYPES = [
    { id: "early", p: 0.25, a: 1.3, b: 0.72 },
    { id: "normal", p: 0.5, a: 1.0, b: 1.0 },
    { id: "late", p: 0.25, a: 0.72, b: 1.3 },
  ];
  const P = {
    BASE: 2.9,     // 1能力の1年あたり平均成長
    HOT: 5,        // これ以上の成長を「熱い目」と数える
    ZONE: 1.15,     // 覚醒ゾーン中の成長倍率
    BONUS: 1,      // 覚醒した年の全能力ボーナス
    KEY: 1.15, SUB: 0.925,          // ポジションの得意能力/その他の伸び
    TEAM_AT: [5, 8],                // 小6・中3を終えた時点で進路(チームの格)を決める
    TEAM_CUT: [[28, 36], [37, 49]], // 総合がこの値以上なら 格1 / 格2
    TEAM_MULT: 0.05,
  };
  // 6能力の並び: 0シュート 1パス 2ドリブル 3スピード 4フィジカル 5守備
  const KEYS = { FW: [0, 3], MF: [1, 2], DF: [5, 4], GK: [0, 3] };

  function pick(list, r, prob) {
    let acc = 0;
    for (let i = 0; i < list.length; i++) { acc += prob(list[i]); if (r < acc) return i; }
    return list.length - 1;
  }
  function newLife(rng, pos) {
    const stats = [];
    for (let i = 0; i < 6; i++) stats.push(3 + Math.floor(rng() * 8));
    return {
      pos, stats, year: 0, zone: false, chain: 0, maxChain: 0, jackpots: 0, team: 0, hist: [],
      setting: pick(SETTINGS, rng(), (s) => s[0]) + 1,
      type: TYPES[pick(TYPES, rng(), (t) => t.p)].id,
    };
  }
  function ovr(life) {
    const k = KEYS[life.pos];
    let s = 0;
    for (let i = 0; i < 6; i++) s += life.stats[i] * (k.includes(i) ? 0.25 : 0.125);
    return s;
  }
  function tierOf(g) { return g >= 14 ? 5 : g >= 10 ? 4 : g >= 7 ? 3 : g >= 5 ? 2 : g >= 3 ? 1 : 0; }

  // 1年ぶんを回す。life を書き換え、その年の結果を返す
  function spin(life, rng) {
    const y = life.year;
    const t = TYPES.find((x) => x.id === life.type);
    const age = t.a + (t.b - t.a) * (y / (YEARS - 1));
    const wasZone = life.zone;
    const base = P.BASE * SETTINGS[life.setting - 1][1] * age * (wasZone ? P.ZONE : 1) * (1 + P.TEAM_MULT * life.team);
    const k = KEYS[life.pos];
    const growth = [];
    let hot = 0;
    for (let i = 0; i < 6; i++) {
      const mean = base * (k.includes(i) ? P.KEY : P.SUB);
      const g = Math.min(15, Math.round(-(mean / 2) * (Math.log(1 - rng()) + Math.log(1 - rng()))));
      growth.push(g);
      if (g >= P.HOT) hot++;
    }
    const jackpot = hot >= 3;
    const before = ovr(life);
    for (let i = 0; i < 6; i++) life.stats[i] = Math.min(99, life.stats[i] + growth[i] + (jackpot ? P.BONUS : 0));
    if (jackpot) { life.jackpots++; life.chain = wasZone ? life.chain + 1 : 1; life.maxChain = Math.max(life.maxChain, life.chain); }
    else life.chain = 0;
    life.zone = jackpot;
    const after = ovr(life);
    life.hist.push(after);
    const ti = P.TEAM_AT.indexOf(y);
    if (ti >= 0) life.team = after >= P.TEAM_CUT[ti][1] ? 2 : after >= P.TEAM_CUT[ti][0] ? 1 : 0;
    life.year = y + 1;
    return { year: y, growth, tiers: growth.map(tierOf), hot, jackpot, wasZone, before, after };
  }

  // 順位表 table[年][総合k] = その総合以上の人の割合。総合の小数は対数で補間する
  function rank(table, yearIdx, x) {
    const row = table[yearIdx];
    const lo = Math.max(0, Math.min(98, Math.floor(x)));
    const f = Math.max(0, Math.min(1, x - lo));
    const a = Math.log(Math.max(row[lo], 1e-9)), b = Math.log(Math.max(row[lo + 1], 1e-9));
    const frac = Math.exp(a + (b - a) * f);
    return Math.max(1, Math.min(COHORT, Math.round(frac * COHORT)));
  }

  return { COHORT, PRO_HS, PRO_UNIV, YEARS, SETTINGS, TYPES, P, KEYS, newLife, ovr, tierOf, spin, rank };
})();
