// サッカー人生スロットの抽選ロジック。画面(src.html)と順位表づくり(gen.mjs)の両方がこの同じコードを使う。
const CORE = (() => {
  const COHORT = 46000;   // 高校サッカー部の同学年(高体連の登録 137,925人 ÷ 3学年)
  const PRO_HS = 17;      // 高卒でJクラブに入る人数(25年加入の内定者一覧から数えた)
  const PRO_UNIV = 95;    // 大学経由でJクラブに入る人数の目安(Jユース出身を含む)
  const ABROAD = 3;       // 海外へ渡る人数。これはゲーム上の設定で、出典のある数字ではない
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
    TEAM_AT: [5, 8],                // 小6・中3を終えた時点でスカウトが来る
    TEAM_CUT: [[29, 39], [40, 55]], // 総合がこの値以上なら 中堅 / 強豪 から声がかかる
    TEAM_MULT: [1, 1.05, 1.1],          // チームの格(0ふつう 1中堅 2強豪)ごとの成長倍率
    ROLE_MULT: [0.85, 0.95, 1.08, 1.15],  // 立場(0ベンチ外 1ベンチ 2スタメン 3エース)ごとの成長倍率。試合に出るほど伸びる
    REF: [9.3, 12.3, 15.2, 18.2, 21.2, 24.2, 27.2, 30.2, 33.2, 36.2, 39.2, 42.2], // 各学年を終えた時点の「ふつうの総合」。立場はこれとの比で決まる
    ROLE_CUT: [[0.8, 0.95, 1.3], [1.0, 1.3, 1.7], [1.45, 1.75, 2.2]], // 格ごとの ベンチ入り/スタメン/エース の壁(REF比)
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
      pos, stats, year: 0, zone: false, chain: 0, maxChain: 0, jackpots: 0, team: 0, role: 1, offer: 0, pending: false, hist: [],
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
  // 立場。入ったチームの格が高いほど壁が高い
  function roleOf(x, yearsDone, team) {
    if (yearsDone < 1) return 1;
    const r = x / P.REF[yearsDone - 1], c = P.ROLE_CUT[team];
    return r >= c[2] ? 3 : r >= c[1] ? 2 : r >= c[0] ? 1 : 0;
  }
  // 進路を選ぶ(スカウトの声がかかった格まで選べる)
  function chooseTeam(life, tier) {
    life.team = Math.max(0, Math.min(life.offer, tier)); life.pending = false;
    life.role = roleOf(ovr(life), life.year, life.team);
  }
  function tierOf(g) { return g >= 14 ? 5 : g >= 10 ? 4 : g >= 7 ? 3 : g >= 5 ? 2 : g >= 3 ? 1 : 0; }

  // 1年ぶんを回す。life を書き換え、その年の結果を返す
  function spin(life, rng) {
    const y = life.year;
    const t = TYPES.find((x) => x.id === life.type);
    const age = t.a + (t.b - t.a) * (y / (YEARS - 1));
    const wasZone = life.zone;
    const base = P.BASE * SETTINGS[life.setting - 1][1] * age * (wasZone ? P.ZONE : 1) * P.TEAM_MULT[life.team] * P.ROLE_MULT[life.role];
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
    const roleBefore = life.role, ti = P.TEAM_AT.indexOf(y);
    life.year = y + 1;
    // 小6・中3を終えたらスカウトの声がかかる格を決め、進路の選択待ちにする
    if (ti >= 0) { life.offer = after >= P.TEAM_CUT[ti][1] ? 2 : after >= P.TEAM_CUT[ti][0] ? 1 : 0; life.pending = true; }
    else life.role = roleOf(after, life.year, life.team);
    return { year: y, growth, tiers: growth.map(tierOf), hot, jackpot, wasZone, before, after, roleBefore, roleAfter: life.role };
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

  return { COHORT, PRO_HS, PRO_UNIV, ABROAD, YEARS, SETTINGS, TYPES, P, KEYS, newLife, ovr, tierOf, roleOf, chooseTeam, spin, rank };
})();
