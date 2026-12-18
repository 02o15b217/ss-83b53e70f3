// 設定看破アプリ本体

const STORAGE_KEY = 'slot-settei:v1';

// ---- 状態の保存・復元 ----

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      // 壊れたデータや想定外の形式は読み込まず、初期状態に戻す
      if (s && typeof s === 'object' && typeof s.machineId === 'string' && s.sessions && typeof s.sessions === 'object') return s;
    }
  } catch (e) {
    // 保存領域が使えない環境でも動作を続ける
  }
  return { machineId: MACHINES[0].id, sessions: {} };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // 保存できなくても画面上の操作は継続できる
  }
}

function emptyCycle() {
  return { start: 'after', prevMode: 'unknown', pts: [], magiusCycles: [], hints: {} };
}

function emptySession() {
  return { games: 0, gamesAll: 0, counts: {}, includeUnverified: false, cycle: emptyCycle() };
}

const state = loadState();

function currentMachine() {
  return MACHINES.find((m) => m.id === state.machineId) || MACHINES[0];
}

function currentSession() {
  const id = currentMachine().id;
  if (!state.sessions[id]) state.sessions[id] = emptySession();
  return state.sessions[id];
}

// 周期の記録（以前の保存データには無いので、足りなければ作る）
function currentCycle() {
  const s = currentSession();
  if (!s.cycle || typeof s.cycle !== 'object' || !Array.isArray(s.cycle.pts)) s.cycle = emptyCycle();
  // 示唆の記録は { ID: 回数 }。以前の保存データ（無い・IDの配列）も変換する
  const h = s.cycle.hints;
  if (Array.isArray(h)) {
    s.cycle.hints = {};
    h.forEach((id) => (s.cycle.hints[id] = (s.cycle.hints[id] || 0) + 1));
  } else if (!h || typeof h !== 'object') {
    s.cycle.hints = {};
  }
  // マギウスマークは点灯した周期の配列。以前の保存データ（個数）は、1周期目から順に点灯したものとして変換する
  if (!Array.isArray(s.cycle.magiusCycles)) {
    const cnt = Math.min(Math.max(parseInt(s.cycle.magius, 10) || 0, 0), CYCLE_MAX);
    s.cycle.magiusCycles = Array.from({ length: cnt }, (_, i) => i + 1);
  }
  delete s.cycle.magius;
  return s.cycle;
}

const PAGE_LABELS = { setting: '設定推測', cycle: 'モード・周期' };

// 機種が持たないページが保存されていたら、設定推測に戻す
function currentPage(machine) {
  const pages = machine.pages || ['setting'];
  // モード推測と当選周期を統合する前の保存データ
  const page = state.page === 'mode' ? 'cycle' : state.page;
  return pages.includes(page) ? page : 'setting';
}

function getCount(key) {
  return currentSession().counts[key] || 0;
}

function addCount(key, delta) {
  const s = currentSession();
  s.counts[key] = Math.max(0, (s.counts[key] || 0) + delta);
  saveState();
  render();
}

// ---- 設定推測（ベイズ推定） ----

// 事前分布は各設定均等とし、各カウンターの尤度を対数で足し合わせる
function estimate(machine, session) {
  const settings = machine.settings;
  const logL = {};
  settings.forEach((st) => (logL[st] = 0));
  let contradicted = false;

  for (const c of machine.counters) {
    if (!c.probs) continue;
    let hits;
    let trials;
    if (c.type === 'perGame') {
      hits = session.counts[c.id] || 0;
      // games: 'total' のカウンターは、AT中を含む総ゲーム数を分母にする
      const base = c.games === 'total' ? session.gamesAll || 0 : session.games;
      // ゲーム数が未入力のうちは、回数だけでは判断できないので、このカウンターは使わない
      if (base <= 0) continue;
      trials = Math.max(base, hits);
    } else {
      hits = session.counts[c.id + ':hit'] || 0;
      trials = Math.max(session.counts[c.id + ':trial'] || 0, hits);
    }
    if (trials === 0) continue;
    for (const st of settings) {
      // 確率0（出ない）の設定は、1回でも出たらほぼ否定されるよう、ごく小さい値にそろえる
      const p = Math.min(Math.max(c.probs[st], 1e-4), 1 - 1e-4);
      logL[st] += hits * Math.log(p) + (trials - hits) * Math.log(1 - p);
    }
  }

  // 確定系の示唆：出現したら対象外の設定を除外する
  const excluded = new Set();
  for (const g of machine.hints) {
    for (const h of g.items) {
      if (!h.allow || (session.counts[h.id] || 0) === 0) continue;
      if (h.unverified && !session.includeUnverified) continue;
      settings.forEach((st) => {
        if (!h.allow.includes(st)) excluded.add(st);
      });
    }
  }
  // 設定別の出現率がある示唆（強弱・偶奇示唆など）：出た回数ぶん、出現率を尤度として掛ける
  for (const g of machine.hints) {
    for (const h of g.items) {
      const n = session.counts[h.id] || 0;
      if (!h.rates || n === 0) continue;
      for (const st of settings) {
        const r = h.rates[st];
        if (r > 0) logL[st] += n * Math.log(r);
      }
    }
  }

  let candidates = settings.filter((st) => !excluded.has(st));
  if (candidates.length === 0) {
    // 示唆同士が矛盾した場合は除外を適用せずに計算する
    contradicted = true;
    candidates = settings;
  }

  const max = Math.max(...candidates.map((st) => logL[st]));
  const weights = {};
  let sum = 0;
  for (const st of settings) {
    weights[st] = candidates.includes(st) ? Math.exp(logL[st] - max) : 0;
    sum += weights[st];
  }
  const post = {};
  settings.forEach((st) => (post[st] = weights[st] / sum));
  return { post, contradicted, excluded };
}

// ---- 表示 ----

const $ = (sel) => document.querySelector(sel);

function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    // style 属性は CSP で拒否されるため、CSSOM 経由で設定する
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    if (c != null) e.append(c);
  }
  return e;
}

function fmtOneIn(p) {
  return '1/' + (1 / p).toFixed(1);
}

function fmtPct(p, digits = 1) {
  return (p * 100).toFixed(digits) + '%';
}

function settingRangeText(allow, settings) {
  if (allow.length === 1) return '設定' + allow[0] + '濃厚';
  const min = Math.min(...allow);
  const atLeast = settings.filter((s) => s >= min);
  if (atLeast.length === allow.length) return '設定' + min + '以上';
  return '設定' + allow.join('・');
}

function renderMachineSelect() {
  const sel = $('#machine');
  sel.innerHTML = '';
  for (const m of MACHINES) {
    sel.append(el('option', { value: m.id, text: m.name }));
  }
  sel.value = currentMachine().id;
}

function renderResult(machine, session) {
  const { post, contradicted } = estimate(machine, session);
  const box = $('#result');
  box.innerHTML = '';

  const best = Math.max(...machine.settings.map((s) => post[s]));
  for (const st of machine.settings) {
    const p = post[st];
    box.append(
      el('div', { class: 'bar-row' + (p === best ? ' best' : '') }, [
        el('span', { class: 'bar-label', text: '設定' + st }),
        el('span', { class: 'bar-track' }, el('span', { class: 'bar-fill', style: 'width:' + (p * 100).toFixed(1) + '%' })),
        el('span', { class: 'bar-value', text: fmtPct(p) }),
      ])
    );
  }

  const high = machine.settings.filter((s) => s >= 4).reduce((a, s) => a + post[s], 0);
  const summary = [el('div', { class: 'stat' }, [el('span', { text: '設定4以上' }), el('strong', { text: fmtPct(high) })])];
  if (machine.payout) {
    const exp = machine.settings.reduce((a, s) => a + post[s] * machine.payout[s], 0);
    summary.push(el('div', { class: 'stat' }, [el('span', { text: '期待機械割' }), el('strong', { text: exp.toFixed(1) + '%' })]));
  }
  box.append(el('div', { class: 'stats' }, summary));

  if (contradicted) {
    box.append(el('p', { class: 'warn', text: '示唆演出の記録が矛盾しています（どの設定も残りません）。記録を見直してください。示唆による除外を外して計算しています。' }));
  }
}

function counterButton(key, label, sub) {
  return el('div', { class: 'counter' }, [
    el('button', { class: 'counter-main', type: 'button', onclick: () => addCount(key, 1) }, [
      el('span', { class: 'counter-label', text: label }),
      el('span', { class: 'counter-value', text: String(getCount(key)) }),
      sub ? el('span', { class: 'counter-sub', text: sub }) : null,
    ]),
    el('button', { class: 'counter-minus', type: 'button', 'aria-label': label + 'を1減らす', onclick: () => addCount(key, -1), text: '−' }),
  ]);
}

function renderCounters(machine, session) {
  const box = $('#counters');
  box.innerHTML = '';
  for (const c of machine.counters) {
    const s = machine.settings;
    let range;
    if (!c.probs) range = c.reference;
    else if (c.type === 'perGame') range = '設定' + s[0] + '〜' + s[s.length - 1] + '：' + fmtOneIn(c.probs[s[0]]) + ' 〜 ' + fmtOneIn(c.probs[s[s.length - 1]]);
    else range = '設定' + s[0] + '〜' + s[s.length - 1] + '：' + fmtPct(c.probs[s[0]]) + ' 〜 ' + fmtPct(c.probs[s[s.length - 1]]);
    const card = el('div', { class: 'card' }, [el('h3', { text: c.label + (c.probs ? '' : '（計算外）') }), el('p', { class: 'muted', text: range })]);
    if (c.note) card.append(el('p', { class: 'muted', text: c.note }));

    if (c.type === 'perGame') {
      const n = getCount(c.id);
      const base = c.games === 'total' ? session.gamesAll || 0 : session.games;
      const obs = n > 0 && base > 0 ? '実戦値 1/' + (base / n).toFixed(1) : '実戦値 —';
      card.append(el('div', { class: 'counter-grid' }, counterButton(c.id, '回数', obs)));
    } else {
      const t = getCount(c.id + ':trial');
      const h = getCount(c.id + ':hit');
      const obs = t > 0 ? '実戦値 ' + fmtPct(h / t) : '実戦値 —';
      card.append(el('div', { class: 'counter-grid two' }, [counterButton(c.id + ':trial', c.trialLabel, null), counterButton(c.id + ':hit', c.hitLabel, obs)]));
    }
    box.append(card);
  }
}

function renderHints(machine, session) {
  const box = $('#hints');
  box.innerHTML = '';
  const hasUnverified = machine.hints.some((g) => g.items.some((h) => h.unverified));
  if (hasUnverified) {
    const input = el('input', { type: 'checkbox' });
    input.checked = session.includeUnverified;
    input.addEventListener('change', () => {
      session.includeUnverified = input.checked;
      saveState();
      render();
    });
    box.append(el('label', { class: 'toggle' }, [input, el('span', { text: '前作準拠の示唆も計算に含める' })]));
  }

  for (const g of machine.hints) {
    const card = el('div', { class: 'card' }, el('h3', { text: g.group }));
    const grid = el('div', { class: 'counter-grid' });
    for (const h of g.items) {
      let sub;
      if (h.allow) {
        sub = settingRangeText(h.allow, machine.settings);
        if (h.unverified && !session.includeUnverified) sub += '（計算外）';
      } else {
        sub = h.weak + (h.rates ? '（出現率で計算）' : '（計算外）');
      }
      if (h.note) sub += ' / ' + h.note;
      grid.append(counterButton(h.id, h.label, sub));
    }
    card.append(grid);
    box.append(card);
  }
}

function renderInfo(machine) {
  const box = $('#info');
  box.innerHTML = '';
  const ul = el('ul');
  machine.notes.forEach((n) => ul.append(el('li', { text: n })));
  box.append(ul);
  box.append(el('p', { class: 'muted', text: '数値は、公開されている解析情報を参考にしたものです。推定値・調査中の値を含みます。結果は目安として使ってください。' }));
}

// ---- モード・周期（ヴヴヴ2など、machine.cycle を持つ機種） ----

const CYCLE_PTS = [100, 200, 300, 400, 500, 600];
const CYCLE_MAX = 6;
const CYCLE_STARTS = [
  ['after', '革命ボーナス・AT終了後'],
  ['reset', '設定変更後'],
  ['fail', 'CZ失敗後'],
  ['ketsusen', '決戦ボーナス後'],
];

function field(label, control) {
  return el('label', { class: 'field' }, [el('span', { text: label }), control]);
}

function selectOf(options, value, onChange, label) {
  const sel = el('select', { 'aria-label': label });
  for (const [v, t] of options) sel.append(el('option', { value: v, text: t }));
  sel.value = value;
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

function updateCycle(fn) {
  fn(currentCycle());
  saveState();
  render();
}

function renderCycleInput(machine) {
  const box = $('#cycle-input');
  box.innerHTML = '';
  const cyc = currentCycle();
  const model = machine.cycle;

  box.append(field('開始の契機', selectOf(CYCLE_STARTS, cyc.start, (v) => updateCycle((c) => (c.start = v)), '開始の契機')));
  if (cyc.start === 'fail' || cyc.start === 'ketsusen') {
    const opts = [['unknown', '不明'], ...model.modes.map((m) => [m, model.labels[m]])];
    box.append(field('前回のモード', selectOf(opts, cyc.prevMode, (v) => updateCycle((c) => (c.prevMode = v)), '前回のモード')));
  }

  const n = cyc.pts.length;
  box.append(el('h3', { class: 'sub', text: '当選なしで通過した周期（' + n + '周期）' }));
  box.append(el('p', { class: 'muted', text: n === 0 ? 'まだ記録していません' : cyc.pts.map((p, i) => i + 1 + '周期目 ' + p + 'pt').join(' → ') }));
  box.append(el('p', { class: 'muted', text: 'ボタンで、周期に到達したときの規定ptを順に追加します。' }));

  const chips = el('div', { class: 'chips' });
  for (const pt of CYCLE_PTS) {
    chips.append(
      el('button', {
        type: 'button',
        class: 'chip',
        text: pt + 'pt',
        onclick: () => {
          if (cyc.pts.length < CYCLE_MAX) updateCycle((c) => c.pts.push(pt));
        },
      })
    );
  }
  box.append(chips);
  box.append(
    el('div', { class: 'row-buttons' }, [
      el('button', { type: 'button', class: 'ghost', text: '1つ取り消す', onclick: () => updateCycle((c) => c.pts.pop()) }),
      el('button', { type: 'button', class: 'ghost', text: '周期の記録をクリア', onclick: () => updateCycle((c) => ((c.pts = []), (c.magiusCycles = []), (c.hints = {}))) }),
    ])
  );

  // マギウスマークが点灯している周期（押すたびに点灯／消灯を切り替える）
  const lit = cyc.magiusCycles;
  box.append(el('h3', { class: 'sub', text: 'マギウスマークが点灯した周期（' + lit.length + '個）' }));
  box.append(
    el(
      'p',
      { class: 'muted' },
      lit.length >= 4
        ? '4個以上点灯：天国濃厚として計算します。'
        : '点灯した周期を当選なしで通過すると、前兆失敗とみなして天井が1周期短縮されます。'
    )
  );
  const litChips = el('div', { class: 'chips' });
  for (let i = 1; i <= CYCLE_MAX; i++) {
    litChips.append(
      el('button', {
        type: 'button',
        class: 'chip' + (lit.includes(i) ? ' on' : ''),
        text: i + '周期目',
        'aria-pressed': lit.includes(i) ? 'true' : 'false',
        onclick: () =>
          updateCycle((c) => {
            const at = c.magiusCycles.indexOf(i);
            if (at >= 0) c.magiusCycles.splice(at, 1);
            else c.magiusCycles.push(i);
          }),
      })
    );
  }
  box.append(litChips);
}

// 示唆の回数カウンター（押すたびに+1、右の−で1減らす）
function hintCounter(h) {
  const n = currentCycle().hints[h.id] || 0;
  return el('div', { class: 'counter' }, [
    el('button', { class: 'counter-main' + (n > 0 ? ' on' : ''), type: 'button', onclick: () => updateCycle((c) => (c.hints[h.id] = (c.hints[h.id] || 0) + 1)) }, [
      el('span', { class: 'counter-label', text: h.label }),
      el('span', { class: 'counter-value', text: String(n) }),
      el('span', { class: 'counter-sub', text: h.desc }),
    ]),
    el('button', {
      class: 'counter-minus',
      type: 'button',
      'aria-label': h.label + 'を1減らす',
      text: '−',
      onclick: () =>
        updateCycle((c) => {
          const v = (c.hints[h.id] || 0) - 1;
          if (v > 0) c.hints[h.id] = v;
          else delete c.hints[h.id];
        }),
    }),
  ]);
}

function renderCycleHints(machine) {
  const box = $('#cycle-hints');
  box.innerHTML = '';
  for (const g of machine.cycle.hints || []) {
    const card = el('div', { class: 'card' }, el('h3', { text: g.group }));
    const grid = el('div', { class: 'counter-grid' });
    for (const h of g.items) grid.append(hintCounter(h));
    card.append(grid);
    box.append(card);
  }
}

// モード推測と当選周期推測は、同じ計算の結果から取り出して、1ページに並べて出す
function renderCycleResults(machine) {
  const modeBox = $('#cycle-mode');
  const box = $('#cycle-win');
  modeBox.innerHTML = '';
  box.innerHTML = '';
  const model = machine.cycle;
  const win = estimateCycle(model, currentCycle());

  if (win.impossible) {
    const text = 'この記録に当てはまるモードがありません（周期数が天井を超えています）。記録を見直してください。';
    modeBox.append(el('p', { class: 'warn', text }));
    box.append(el('p', { class: 'warn', text }));
    return;
  }
  if (win.contradicted) {
    modeBox.append(el('p', { class: 'warn', text: 'マギウスマークや示唆の記録が、周期の記録と矛盾しています。矛盾する絞り込みを外して計算しています。記録を見直してください。' }));
  }

  const best = Math.max(...model.modes.map((m) => win.post[m]));
  for (const m of model.modes) {
    const p = win.post[m];
    modeBox.append(
      el('div', { class: 'bar-row wide' + (p === best ? ' best' : '') }, [
        el('span', { class: 'bar-label', text: model.labels[m] }),
        el('span', { class: 'bar-track' }, el('span', { class: 'bar-fill', style: 'width:' + (p * 100).toFixed(1) + '%' })),
        el('span', { class: 'bar-value', text: fmtPct(p) }),
      ])
    );
  }

  const rows = win.rows.filter((r) => r.p > 0);
  const first = win.rows[0];
  box.append(
    el('div', { class: 'stats' }, [
      el('div', { class: 'stat' }, [el('span', { text: '次の周期で確定' }), el('strong', { text: first ? fmtPct(first.p) : '—' })]),
      el('div', { class: 'stat' }, [el('span', { text: '最大でもあと' }), el('strong', { text: win.maxRemaining + '周期' })]),
    ])
  );
  const table = el('table', { class: 'table' });
  table.append(el('thead', {}, el('tr', {}, [el('th', { text: '周期' }), el('th', { text: 'その周期で確定' }), el('th', { text: 'ここまでに確定' })])));
  const body = el('tbody');
  for (const r of rows) {
    body.append(el('tr', {}, [el('td', { text: '第' + r.k + '周期' }), el('td', { text: fmtPct(r.p) }), el('td', { text: fmtPct(r.cum) })]));
  }
  table.append(body);
  box.append(table);
  box.append(el('p', { class: 'muted', text: '「確定」は天井（当選確定）の周期です。規定pt到達時の抽選で、これより前に当選することもあります。' }));
}

function renderCycleInfo() {
  const box = $('#cycle-info');
  box.innerHTML = '';
  const notes = [
    '当選なしで通過した周期だけを記録します。CZ以上に当選したら「周期の記録をクリア」で消して、開始の契機を選び直してください。',
    '設定変更後は、天井が最大3周期に短縮されるものとして計算します（1周期目の規定ptは計算に使いません）。',
    'マギウスマークは、点灯した周期を選びます。4個以上は「天国濃厚」として計算します。点灯した周期を当選なしで通過したときは、前兆失敗で天井が1周期短縮されるものとして計算します（2〜3個の点灯そのものによる確率の変化は計算外）。',
    '数値の出どころとなる資料によって、1周期目の上限などが食い違うことがあります。結果は目安として使ってください。',
    '示唆は、出るたびに押して回数を増やします（−で減らせます）。同じ示唆が複数回出たときは、それぞれ独立した根拠として重ねて計算するため、回数が多いと結果が極端になります。',
    '「約80%が通常B以上」などの値は、通常の事前確率との比に直して、周期・規定ptの記録と合わせて計算しています（近似です）。',
    '「濃厚」とした示唆（火遊＝通常B以上、マリエのボイス＝当該or次周期）は、100%として当てはまらない候補を除いて計算します。記録と矛盾する場合は、その示唆を外して計算し、警告を出します。',
    '「期待大」など、数値のない示唆は記録するだけで、計算には使いません。電脳後ボイスの数値は、資料の要約部分にだけ載っていたもので、原文での確認ができていません。',
  ];
  const ul = el('ul');
  notes.forEach((t) => ul.append(el('li', { text: t })));
  box.append(ul);
}

function renderTabs(machine, page) {
  const nav = $('#tabs');
  nav.innerHTML = '';
  const pages = machine.pages || ['setting'];
  nav.hidden = pages.length < 2;
  for (const p of pages) {
    nav.append(
      el('button', {
        type: 'button',
        class: 'tab' + (p === page ? ' active' : ''),
        'aria-current': p === page ? 'page' : 'false',
        text: PAGE_LABELS[p],
        onclick: () => {
          state.page = p;
          saveState();
          render();
        },
      })
    );
  }
}

function render() {
  const machine = currentMachine();
  const session = currentSession();
  const page = currentPage(machine);

  renderTabs(machine, page);
  $('#page-setting').hidden = page !== 'setting';
  $('#page-cycle').hidden = page === 'setting';

  if (page === 'setting') {
    $('#games').value = session.games || '';
    // 総ゲーム数を分母にするカウンターがある機種だけ、総ゲーム数の入力欄を出す
    const needAll = machine.counters.some((c) => c.games === 'total');
    $('#games-all-card').hidden = !needAll;
    if (needAll) $('#gamesAll').value = session.gamesAll || '';
    renderResult(machine, session);
    renderCounters(machine, session);
    renderHints(machine, session);
    renderInfo(machine);
  } else {
    renderCycleInput(machine);
    renderCycleHints(machine);
    renderCycleResults(machine);
    renderCycleInfo();
  }
}

// ---- イベント ----

$('#machine').addEventListener('change', (e) => {
  state.machineId = e.target.value;
  saveState();
  resetArmed(false);
  render();
});

$('#games').addEventListener('input', (e) => {
  const v = parseInt(e.target.value, 10);
  currentSession().games = Number.isFinite(v) && v > 0 ? v : 0;
  saveState();
  // 入力中のフォーカスを保つため、ゲーム数欄以外を再描画する
  const machine = currentMachine();
  renderResult(machine, currentSession());
  renderCounters(machine, currentSession());
});

document.querySelectorAll('[data-games]').forEach((b) => {
  b.addEventListener('click', () => {
    const s = currentSession();
    s.games = Math.max(0, s.games + parseInt(b.dataset.games, 10));
    saveState();
    render();
  });
});

$('#gamesAll').addEventListener('input', (e) => {
  const v = parseInt(e.target.value, 10);
  currentSession().gamesAll = Number.isFinite(v) && v > 0 ? v : 0;
  saveState();
  const machine = currentMachine();
  renderResult(machine, currentSession());
  renderCounters(machine, currentSession());
});

document.querySelectorAll('[data-games-all]').forEach((b) => {
  b.addEventListener('click', () => {
    const s = currentSession();
    s.gamesAll = Math.max(0, (s.gamesAll || 0) + parseInt(b.dataset.gamesAll, 10));
    saveState();
    render();
  });
});

// リセットは2回タップで実行（確認ダイアログが使えない環境向け）
let resetTimer = null;
function resetArmed(on) {
  const b = $('#reset');
  clearTimeout(resetTimer);
  b.classList.toggle('armed', on);
  b.textContent = on ? 'もう一度タップでリセット' : 'この機種の記録をリセット';
  if (on) resetTimer = setTimeout(() => resetArmed(false), 3000);
}
$('#reset').addEventListener('click', (e) => {
  if (e.currentTarget.classList.contains('armed')) {
    state.sessions[currentMachine().id] = emptySession();
    saveState();
    resetArmed(false);
    render();
  } else {
    resetArmed(true);
  }
});

renderMachineSelect();
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
