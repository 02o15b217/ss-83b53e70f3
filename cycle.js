// 通常時のモード・周期の推測（純関数。画面には依存しない）
//
// model は machines.js の機種データの cycle を渡す。
// input: { start, prevMode, pts, magiusCycles, hints }（magius は旧形式の個数。magiusCycles が優先）
//   start    … 'reset'（設定変更後） / 'after'（革命ボーナス・AT終了後） / 'fail'（CZ失敗後） / 'ketsusen'（決戦ボーナス後）
//   prevMode … fail / ketsusen のときの前回モード（モードID。'unknown' なら4モードの平均）
//   pts      … 当選なしで通過した周期ごとの規定pt（1周期目から順）
//   magiusCycles … マギウスマークが点灯した周期の番号の配列（4個以上は天国濃厚、通過済みの点灯周期ごとに天井が1周期短縮）
//   hints    … 出現した示唆のID（model.hints の items[].id）
//
// 内部では「モード m」と「天井が第 k 周期」の組み合わせごとに重みを持つ。
//   重み = 事前確率(m) × 規定ptの尤度(m) × 天井周期の確率(m, k) × [k > 通過周期数] × 示唆の補正
// モードの事後確率は k について、当選周期の確率は m について足し合わせて求める。

// 同じ示唆を数える回数の上限（押しすぎで確率が極端になるのを防ぐ）
const CYCLE_HINT_MAX = 20;

// 値の合計を1にそろえる（資料の「約○%」は合計が100にならないことがある）
function cycleNormalize(obj) {
  const sum = Object.values(obj).reduce((a, b) => a + b, 0);
  const out = {};
  for (const k of Object.keys(obj)) out[k] = sum > 0 ? obj[k] / sum : 0;
  return out;
}

// モードmの天井周期の確率（配列の添字0が第1周期）。cap があれば、cap周期以降はcap周期にまとめる
function cycleCeiling(model, mode, cap) {
  const raw = model.ceiling[mode];
  const total = raw.reduce((a, b) => a + b, 0);
  const p = raw.map((v) => v / total);
  if (cap && p.length > cap) {
    const head = p.slice(0, cap);
    head[cap - 1] += p.slice(cap).reduce((a, b) => a + b, 0);
    return head;
  }
  return p;
}

// n周期を当選なしで通過したあと、天井がまだ先にある確率
function cycleSurvive(dist, n) {
  return dist.slice(n).reduce((a, b) => a + b, 0);
}

function cyclePrior(model, input) {
  if (input.start === 'fail' || input.start === 'ketsusen') {
    if (input.prevMode && input.prevMode !== 'unknown' && model.prior.afterFail[input.prevMode]) {
      return cycleNormalize(model.prior.afterFail[input.prevMode]);
    }
    const mix = {};
    for (const m of model.modes) mix[m] = 0;
    for (const row of Object.values(model.prior.afterFail)) {
      const r = cycleNormalize(row);
      for (const m of model.modes) mix[m] += r[m] / 4;
    }
    return mix;
  }
  return cycleNormalize(model.prior.start);
}

// 出現した示唆のうち、確率が数値で決まっているもの（effects を持つもの）を、出た回数ぶん集める。
// 同じ示唆が複数回出たときは、それぞれ独立した根拠として重ねる（モードが同じなら出方は独立という近似）。
// hints は { 示唆のID: 回数 }。配列（同じIDを並べたもの）でも受け取る。
function cycleEffects(model, hints) {
  const counts = {};
  if (Array.isArray(hints)) hints.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
  else Object.assign(counts, hints || {});
  const out = [];
  for (const g of model.hints || []) {
    for (const h of g.items) {
      if (!h.effects) continue;
      const times = Math.min(Math.max(parseInt(counts[h.id], 10) || 0, 0), CYCLE_HINT_MAX);
      for (let i = 0; i < times; i++) out.push(...h.effects);
    }
  }
  return out;
}

// 示唆の補正係数を作る。
// 資料の「約80%が通常B以上」のような値は、示唆が出たときの確率なので、
// 通常の事前確率（設定変更後などの標準的な状況）の確率との比（尤度比）に直して使う。
function cycleFactorFn(model, effect, ctx) {
  const pi0 = cycleNormalize(model.prior.start);
  const ceil = {};
  for (const m of model.modes) ceil[m] = cycleCeiling(model, m, ctx.cap);
  const massIn = (lo, hi) => {
    // 事前確率で重みづけした、天井が lo < k <= hi となる確率
    let s = 0;
    for (const m of model.modes) for (let k = lo + 1; k <= Math.min(hi, ceil[m].length); k++) s += pi0[m] * ceil[m][k - 1];
    return s;
  };

  if (effect.kind === 'mode') {
    const q = effect.set.reduce((a, m) => a + pi0[m], 0);
    if (q <= 0 || q >= 1) return () => 1;
    return (m) => (effect.set.includes(m) ? effect.p / q : (1 - effect.p) / (1 - q));
  }

  if (effect.kind === 'cycles') {
    // cum: { 2: 0.5, 3: 0.8 } … 「2周期以内に約50%、3周期以内に約80%」
    const cuts = Object.keys(effect.cum).map(Number).sort((a, b) => a - b);
    const post = [];
    const base = [];
    let prevCut = 0;
    let prevCum = 0;
    for (const c of cuts) {
      post.push(effect.cum[c] - prevCum);
      base.push(massIn(prevCut, c));
      prevCut = c;
      prevCum = effect.cum[c];
    }
    post.push(1 - prevCum);
    base.push(massIn(prevCut, 1e9));
    return (m, k) => {
      let i = cuts.findIndex((c) => k <= c);
      if (i < 0) i = cuts.length;
      return base[i] > 0 && post[i] >= 0 ? post[i] / base[i] : 1;
    };
  }

  if (effect.kind === 'near') {
    // 「当該 or 次周期」＝ いまの周期（n+1）と次の周期（n+2）。通過済みの周期のあとの確率と比べる
    const bound = ctx.n + effect.span;
    const den = massIn(ctx.n, 1e9);
    const b = den > 0 ? massIn(ctx.n, bound) / den : 0;
    if (b <= 0 || b >= 1) return () => 1;
    return (m, k) => (k <= bound ? effect.p / b : (1 - effect.p) / (1 - b));
  }
  return () => 1;
}

// モード・当選周期をまとめて推測する
function estimateCycle(model, input) {
  const afterReset = input.start === 'reset';
  const cap = afterReset ? model.resetCap : 0;
  const pts = input.pts || [];
  const n = pts.length;
  const prior = cyclePrior(model, input);
  const effects = cycleEffects(model, input.hints);
  const factors = effects.map((e) => cycleFactorFn(model, e, { n, cap }));

  // マギウスマークが点灯した周期。点灯周期を当選なしで通過した = 前兆に失敗したとみなし、
  // 失敗するたびに天井周期が1周期短縮されるものとして計算する
  const lit = Array.isArray(input.magiusCycles)
    ? [...new Set(input.magiusCycles.filter((c) => Number.isInteger(c) && c >= 1))]
    : Array.from({ length: Math.max(0, parseInt(input.magius, 10) || 0) }, (_, i) => i + 1);
  const passedLit = lit.filter((c) => c <= n).length;

  const run = (restrictToHeaven, useHints, shorten) => {
    const sh = shorten ? passedLit : 0;
    const joint = {};
    let total = 0;
    for (const m of model.modes) {
      if (restrictToHeaven && m !== 'H') continue;
      let like = prior[m];
      for (let i = 0; i < n; i++) {
        if (i === 0) {
          // 設定変更後は1周期目の上限が資料で食い違うため、規定ptの尤度は使わない
          if (afterReset) continue;
          like *= cycleNormalize(model.firstPt[m])[pts[0]] || 0;
        } else {
          const table = (pts[i - 1] === 600 ? model.nextPt.high : model.nextPt.low)[m];
          like *= table ? cycleNormalize(table)[pts[i]] || 0 : 0;
        }
      }
      if (like === 0) continue;
      const dist = cycleCeiling(model, m, cap);
      // k は短縮後の（実際の）天井周期。元の天井周期は k + sh
      for (let k = n + 1; k + sh <= dist.length; k++) {
        if (dist[k + sh - 1] === 0) continue;
        let w = like * dist[k + sh - 1];
        if (useHints) for (const f of factors) w *= f(m, k);
        if (w <= 0) continue;
        joint[m + ':' + k] = { m, k, w };
        total += w;
      }
    }
    return { joint, total };
  };

  // 記録同士が矛盾して候補が残らないときは、「マギウスマークの絞り込み」「示唆」の順に外して計算し直す
  const heaven = lit.length >= 4;
  const base = heaven ? [[true, true], [false, true], [true, false], [false, false]] : [[false, true], [false, false]];
  const attempts = [];
  for (const shorten of passedLit > 0 ? [true, false] : [false]) for (const [a, b] of base) attempts.push([a, b, shorten]);
  let contradicted = false;
  let r = { joint: {}, total: 0 };
  for (let i = 0; i < attempts.length; i++) {
    r = run(attempts[i][0], attempts[i][1], attempts[i][2]);
    if (r.total > 0) {
      contradicted = i > 0;
      break;
    }
  }
  if (r.total === 0) {
    // どのモードも当てはまらない入力（天井を超えた周期数など）。事前確率をそのまま返す
    return { post: prior, rows: [], maxRemaining: 0, n, contradicted, impossible: true };
  }

  const post = {};
  for (const m of model.modes) post[m] = 0;
  const byK = {};
  for (const { m, k, w } of Object.values(r.joint)) {
    post[m] += w / r.total;
    byK[k] = (byK[k] || 0) + w / r.total;
  }
  const maxK = Math.max(...model.modes.map((m) => cycleCeiling(model, m, cap).length));
  const rows = [];
  let cum = 0;
  for (let k = n + 1; k <= maxK; k++) {
    const p = byK[k] || 0;
    cum += p;
    rows.push({ k, p, cum });
  }
  const last = rows.filter((x) => x.p > 0).pop();
  return { post, rows, maxRemaining: last ? last.k - n : 0, n, contradicted, impossible: false };
}

// 以前の呼び出し方との互換用
function estimateMode(model, input) {
  const r = estimateCycle(model, input);
  return { post: r.post, contradicted: r.contradicted, impossible: r.impossible };
}

function estimateWinCycle(model, input) {
  const r = estimateCycle(model, input);
  return { rows: r.rows, maxRemaining: r.maxRemaining, n: r.n };
}

if (typeof module !== 'undefined') {
  module.exports = { cycleNormalize, cycleCeiling, cycleSurvive, estimateCycle, estimateMode, estimateWinCycle };
}
