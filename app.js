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

function emptySession() {
  return { games: 0, counts: {}, includeUnverified: false };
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
      trials = Math.max(session.games, hits);
    } else {
      hits = session.counts[c.id + ':hit'] || 0;
      trials = Math.max(session.counts[c.id + ':trial'] || 0, hits);
    }
    if (trials === 0) continue;
    for (const st of settings) {
      const p = c.probs[st];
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
      const obs = n > 0 && session.games > 0 ? '実戦値 1/' + (session.games / n).toFixed(1) : '実戦値 —';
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
        sub = h.weak + '（計算外）';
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

function render() {
  const machine = currentMachine();
  const session = currentSession();
  $('#games').value = session.games || '';
  renderResult(machine, session);
  renderCounters(machine, session);
  renderHints(machine, session);
  renderInfo(machine);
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
