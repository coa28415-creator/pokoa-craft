/* ぽこあクラフト計画 app.js */
(() => {
'use strict';

/* ========== 小道具 ========== */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const now = () => Date.now();
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtAgo = t => { if (!t) return 'まだ'; const m = Math.floor((now() - t) / 60000); if (m < 1) return 'たった今'; if (m < 60) return m + '分前'; const h = Math.floor(m / 60); if (h < 24) return h + '時間前'; return Math.floor(h / 24) + '日前'; };
const isNarrow = () => matchMedia('(max-width: 899px)').matches;
const ICON = n => `icons/${n}.png`;

const KANJI = { '木': 'き', '大': 'おお', '小': 'こ', '石': 'いし', '鉄': 'てつ', '金': 'きん', '銀': 'ぎん', '花': 'はな', '水': 'みず', '火': 'ひ', '山': 'やま', '海': 'うみ', '本': 'ほん', '星': 'ほし', '月': 'つき' };
const SMALL = { 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お', 'っ': 'つ', 'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ', 'ゎ': 'わ', 'ゕ': 'か', 'ゖ': 'け' };
function norm(s) {
  s = String(s || '').normalize('NFKC').toLowerCase();
  s = s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  s = s.replace(/[\u4e00-\u9fff]/g, c => KANJI[c] || c);
  s = s.normalize('NFD').replace(/[\u3099\u309a]/g, '').normalize('NFC');
  s = s.replace(/[ぁぃぅぇぉっゃゅょゎゕゖ]/g, c => SMALL[c]);
  return s.replace(/[ー・\s、。,.\-（）()「」]/g, '');
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/* ========== データ ========== */
const RAW = window.POKOA_DATA || { items: [] };
const CAT_ICON = { '家具': 'cat_kagu', 'ざっか': 'cat_zakka', 'おくがい': 'cat_okugai', 'べんり': 'cat_benri', 'たてもの': 'cat_tatemono', 'ブロック': 'cat_block', 'キット': 'cat_kit', '自然': 'cat_shizen', '料理': 'cat_ryouri', '食べもの': 'cat_ryouri', '材料': 'cat_zairyou', '大切なもの': 'cat_taisetsu', 'その他': 'cat_taisetsu', '衣装': 'cat_ishou', '髪型': 'cat_kamigata', 'アクセサリー': 'cat_accessory', '柄': 'cat_gara', 'ポケモン': 'cat_pokemon', '生息地': 'cat_seisokuchi', 'ニンゲンのきろく': 'cat_kiroku', 'いにしえのもの': 'cat_inishie', 'かせき': 'cat_kaseki', 'わざ': 'cat_waza' };
const catIcon = c => ICON(CAT_ICON[c] || 'cat_taisetsu');
const ALIASES = Object.fromEntries(Object.entries(RAW.aliases || {}).map(([a, b]) => [norm(a), norm(b)]));
const PAINTS = RAW.paints || [];
const PAINT = Object.fromEntries(PAINTS.map(p => [p.name, p]));
const PROC = RAW.processing || {};
const SUSPECT_RE = /日替わり|ランダム|イベント|キラキラ|うず|渦|まれ|稀/;

let ITEMS = [], ITEM = {}, MAT_USERS = {};
function buildItems() {
  const off = (RAW.items || []).map(x => ({ ...x, official: true }));
  const offKeys = new Set(off.map(x => norm(x.name)));
  const custom = (S.custom || []).filter(c => !offKeys.has(norm(c.name))).map(c => ({ ...c, custom: true }));
  ITEMS = off.concat(custom).map(x => {
    const ov = S.matOverride[x.name];
    const it = { tags: [], mats: [], yield: 1, dlc: '本編', ...x };
    if (ov === 'none') { it.recipe = false; it.userNoRecipe = true; it.status = it.status === '確認中' ? '自分で確認' : it.status; }
    else if (ov && (!x.mats || !x.mats.length)) { it.mats = ov; it.userMats = true; if (it.status === '確認中') it.status = '自分で確認'; }
    else if (ov && x.mats && x.mats.length) { it.matConflict = JSON.stringify(ov) !== JSON.stringify(x.mats) ? ov : null; }
    it.key = norm(it.name) + '|' + norm(it.yomi || '');
    it.craft = it.kind !== 'food' && it.mats && it.mats.length > 0;
    it.hasRecipe = it.recipe !== false && (it.mats.length > 0 || it.status === '確認中');
    return it;
  });
  ITEM = Object.fromEntries(ITEMS.map(x => [x.name, x]));
  MAT_USERS = {};
  ITEMS.forEach(it => (it.mats || []).forEach(([m]) => (MAT_USERS[m] = MAT_USERS[m] || []).push(it.name)));
}
const imgUrl = it => {
  if (S.img[it.name]) return S.img[it.name];
  if (it.custom && !it.imgName) return catIcon(it.cat);
  return 'https://images.gamepedia.jp/pocoapokemon/items/' + encodeURIComponent(it.imgName || it.name) + '.jpg';
};
const imgTag = (it, cls = 'th') => `<img class="${cls}" loading="lazy" alt="" src="${esc(imgUrl(it))}" data-fb="${esc(catIcon(it.cat))}">`;
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.fb && t.src.indexOf(t.dataset.fb) < 0) t.src = t.dataset.fb; }, true);

/* ========== 保存 ========== */
const KEY = 'pokoa-craft-v1';
const blank = () => ({ v: 1, updatedAt: now(), plans: [], owned: {}, matOverride: {}, copyCost: {}, home: {}, custom: [], img: {}, recent: [], target: null,
  daily: { date: '', done: {}, items: [{ id: 'shop', label: '日替わりショップを見る' }, { id: 'yume', label: 'ゆめしまに行く' }, { id: 'kinomi', label: 'きのみを集める' }], hidden: {} },
  settings: { size: 'normal', paintPerPart: 1, lastBackup: 0, lastSent: 0, setupDone: false, backupNag: 0, seenTour: false } });
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
  const b = blank();
  for (const k in b) if (S[k] === undefined) S[k] = b[k];
  for (const k in b.settings) if (S.settings[k] === undefined) S.settings[k] = b.settings[k];
  for (const k in b.daily) if (S.daily[k] === undefined) S.daily[k] = b.daily[k];
}
let saveTimer;
function save() { S.updatedAt = now(); clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('保存できませんでした（ブラウザの容量がいっぱいかもしれません）'); } }, 150); }

/* 持っている系の印 */
const own = k => !!(S.owned[k] && S.owned[k].v);
function setOwn(k, v) { S.owned[k] = { v: !!v, t: now() }; }
function setItemOwned(name, v) { setOwn('i:' + name, v); }
function setRecipe(name, v) { setOwn('r:' + name, v); if (v) setOwn('w:' + name, false); }

/* 元に戻す */
let undoSnap = null;
function snap() { undoSnap = JSON.stringify(S); }
function undo() { if (!undoSnap) return; S = JSON.parse(undoSnap); undoSnap = null; buildItems(); save(); render(); toast('元に戻しました'); }

/* ========== 計画の計算 ========== */
const activePlans = () => S.plans.filter(p => !p.deletedAt && !p.done);
const planById = id => S.plans.find(p => p.id === id);
const PATTERN = Object.fromEntries((RAW.patterns || []).map(p => [p.name, p]));
const rowPaintParts = r => (r.parts || []).filter(p => (p.color && p.color !== '未定' && p.color !== '塗らない') || (p.pattern && PATTERN[p.pattern]));
function partCost(pt) { const pa = pt.pattern && PATTERN[pt.pattern]; if (pa && pa.cost && pa.cost.length) return pa.cost; if (pt.color && PAINT[pt.color]) return [[pt.color, S.settings.paintPerPart || 1]]; return []; }
const rowNeedsPaint = r => rowPaintParts(r).length > 0;
const rowHasUndecided = r => (r.parts || []).some(p => !p.color || p.color === '未定');
const rowDone = r => r.made >= r.qty && (!rowNeedsPaint(r) || r.painted >= r.qty);
/* ===== 3Dプリンター ===== */
const NOCOPY_CAT = new Set(['材料', '食べもの', 'キット', '大切なもの']);
const NOCOPY_NAME = /せきばん|おそなえのだい|とうめいなスズ|うみなりのスズ|ヨロイのはへん|ヨロイのカケラ|ふしぎなげん|トロフィー/;
function copyInfo(it) {
  if (!it) return { ok: null };
  if (it.custom) return { ok: true, cost: S.copyCost[it.name] || null, hint: '木はレアポケメタル、ふつうの家具はポケメタルを使うことが多い' };
  if (it.kind === 'food') return { ok: false, why: '料理はコピーできません' };
  if (NOCOPY_CAT.has(it.cat)) return { ok: false, why: it.cat === 'キット' ? '建築キットはコピーできません（建てたあとの家具やかべは撮れます）' : '素材・きのみ・食べものはコピーできません' };
  if (NOCOPY_NAME.test(it.name)) return { ok: false, why: 'このアイテムはコピーできません' };
  if (/タネ$/.test(it.name)) return { ok: false, why: 'タネはコピーできません（育った植物を撮ればコピーできます）' };
  if (it.cat === 'ブロック' && !it.craft) return { ok: false, why: '地形のブロック（土・砂・岩など）はコピーできません' };
  const tree = it.cat === '自然' && /木$/.test(it.name);
  const rare = tree || /おとしもの|ふんすい|かせき|カセキ/.test(it.name);
  return { ok: true, tree, cost: S.copyCost[it.name] || null,
    hint: tree ? '実がなった木を撮ってコピー。レアポケメタルを使うことが多い' : rare ? 'レアポケメタルを使うことが多い' : 'ふつうはポケメタルを使う' };
}
const costText = c => (c || []).filter(([, n]) => n > 0).map(([m, n]) => m + '×' + n).join('・');
function rowHow(r, it) {
  if (r.how) return r.how;
  if (!it || it.missing) return 'craft';
  if (it.hasRecipe || it.kind === 'food') return 'craft';
  return copyInfo(it).ok === false ? 'get' : 'copy';
}
function planTotals(plans) {
  const mats = {}, paints = {};
  plans.forEach(p => p.rows.forEach(r => {
    const it = ITEM[r.item]; if (!it) return;
    const remain = Math.max(0, r.qty - r.made);
    const how = rowHow(r, it);
    const crafts = how === 'copy' ? remain : Math.ceil(remain / (it.yield || 1));
    const src = how === 'copy' ? (S.copyCost[it.name] || []) : how === 'get' ? [] : (it.mats || []);
    (src).forEach(([m, n]) => {
      if (!mats[m]) mats[m] = { need: 0, users: {}, plans: {} };
      mats[m].need += n * crafts;
      if (n * crafts) { mats[m].users[r.item] = (mats[m].users[r.item] || 0) + n * crafts; mats[m].plans[p.name] = (mats[m].plans[p.name] || 0) + n * crafts; }
    });
    const unpainted = Math.max(0, r.qty - (r.painted || 0));
    rowPaintParts(r).forEach(pt => partCost(pt).forEach(([c, k]) => {
      if (!paints[c]) paints[c] = { need: 0, users: {} };
      const n = unpainted * k;
      paints[c].need += n; if (n) paints[c].users[r.item] = (paints[c].users[r.item] || 0) + n;
    }));
  }));
  Object.keys(mats).forEach(k => { if (!mats[k].need) delete mats[k]; });
  Object.keys(paints).forEach(k => { if (!paints[k].need) delete paints[k]; });
  return { mats, paints };
}
function planStats(p) {
  const { mats, paints } = planTotals([p]);
  const keys = Object.keys(mats).map(m => 'm:' + m).concat(Object.keys(paints).map(c => 'p:' + c));
  const got = keys.filter(k => matChecked(p, k, (k[0] === 'm' ? mats[k.slice(2)] : paints[k.slice(2)]).need)).length;
  const qty = p.rows.reduce((a, r) => a + r.qty, 0), made = p.rows.reduce((a, r) => a + Math.min(r.made, r.qty), 0);
  const pq = p.rows.filter(rowNeedsPaint).reduce((a, r) => a + r.qty, 0), pd = p.rows.filter(rowNeedsPaint).reduce((a, r) => a + Math.min(r.painted || 0, r.qty), 0);
  return { matTotal: keys.length, matGot: got, qty, made, pq, pd, kinds: p.rows.length };
}
function matChecked(p, key, need) { const c = p.matChecks && p.matChecks[key]; return c !== undefined && c >= need; }
function matGrew(p, key, need) { const c = p.matChecks && p.matChecks[key]; return c !== undefined && c < need; }

function touch(p) { p.touchedAt = now(); }
function newPlan(name) {
  const p = { id: uid(), name: name || `クラフト計画${S.plans.length + 1}`, createdAt: now(), touchedAt: now(), rows: [], matChecks: {}, videos: [], done: false, deletedAt: null };
  S.plans.push(p); S.target = p.id; return p;
}
function targetPlan() {
  let p = planById(S.target);
  if (!p || p.deletedAt || p.done) p = activePlans().sort((a, b) => b.touchedAt - a.touchedAt)[0];
  if (!p) p = newPlan();
  S.target = p.id; return p;
}
function makeParts(it) { const n = it.parts || 0; return Array.from({ length: n }, (_, i) => ({ name: 'パーツ' + (i + 1), color: '未定', pattern: '' })); }
function addItemToPlan(name, qty = 1, plan) {
  const it = ITEM[name]; if (!it) return;
  snap();
  const p = plan || targetPlan();
  const same = p.rows.find(r => r.item === name && r.made < r.qty && (r.parts || []).every(x => !x.color || x.color === '未定'));
  if (same) same.qty += qty;
  else p.rows.push({ id: uid(), item: name, qty, made: 0, painted: 0, parts: makeParts(it), memo: '', videoId: '', t: '' });
  S.recent = [name].concat(S.recent.filter(x => x !== name)).slice(0, 8);
  touch(p); save();
  toast(`「${p.name}」に ${name} を入れました`, true);
}

/* ========== 画面の状態 ========== */
const V = { route: 'home', planTab: 'list', zGroup: 'もの', zSub: 'アイテム', zFilter: 'all', zDlc: '', zCat: '', zQ: '', zView: 'grid', matScope: 'plan', matSort: 'name', matSel: {}, openPal: null, menu: null, panel: null, q: '', planQ: '', sumikaPoke: [], sumikaItems: [], sumikaMode: 'house', sFurn: [], sFurnQ: '', sTown: '', sOwnOnly: false, expand: {} };

/* ========== 画面の土台 ========== */
const NAV = [
  ['home', 'app', 'ホーム'], ['plan', 'plan', 'クラフト計画'], ['mats', 'materials', '集める材料'], ['doble', 'paint', 'ドーブルに頼む'],
  ['zukan', 'zukan', 'ずかん・入手チェック'], ['sumika', 'sumika', 'すみかシミュレータ']
];
function shell(inner) {
  const dob = dobleList().ready.reduce((a, x) => a + x.n, 0);
  const nav = (r, ic, label, extra = '') => `<button class="nav ${V.route === r ? 'on' : ''}" data-go="${r}"><img src="${ICON(ic)}" alt="">${label}${extra}</button>`;
  return `<div class="app">
  <nav class="side" aria-label="メニュー">
    <div class="brand"><img src="${ICON('app')}" alt="">ぽこあクラフト</div>
    ${nav('home', 'app', 'ホーム')}
    <div class="navhead">つくる</div>
    ${nav('plan', 'plan', 'クラフト計画')}${nav('mats', 'materials', '集める材料')}${nav('doble', 'paint', 'ドーブルに頼む', dob ? `<span class="badge">${dob}</span>` : '')}
    <div class="navhead">しらべる</div>
    ${nav('zukan', 'zukan', 'ずかん・入手チェック')}${nav('sumika', 'sumika', 'すみかシミュレータ')}
    <div style="margin-top:auto;border-top:1.5px solid var(--line);padding-top:8px">
      <button class="nav small ${V.route === 'tbd' ? 'on' : ''}" data-go="tbd"><img src="${ICON('search')}" alt="">確認中のもの${tbdCount() ? `<span class="badge">${tbdCount()}</span>` : ''}</button>
      <button class="nav small ${V.route === 'done' ? 'on' : ''}" data-go="done"><img src="${ICON('done')}" alt="">完了した計画</button>
      <button class="nav small ${V.route === 'trash' ? 'on' : ''}" data-go="trash"><img src="${ICON('trash')}" alt="">最近消した</button>
      <button class="nav small ${V.route === 'settings' ? 'on' : ''}" data-go="settings"><img src="${ICON('backup')}" alt="">設定・バックアップ</button>
    </div>
  </nav>
  <main class="mainc" id="main">${inner}</main>
  <nav class="tabbar" aria-label="タブ">
    ${[['home', 'app', 'ホーム'], ['plan', 'plan', '計画'], ['mats', 'materials', '材料'], ['zukan', 'zukan', 'ずかん'], ['doble', 'paint', 'ドーブル']].map(([r, ic, l]) => `<button class="${V.route === r ? 'on' : ''}" data-go="${r}"><img src="${ICON(ic)}" alt="">${l}</button>`).join('')}
  </nav>
</div>`;
}

/* ========== ホーム ========== */
function viewHome() {
  rollDaily();
  const plans = activePlans().sort((a, b) => b.touchedAt - a.touchedAt);
  const cur = plans[0];
  let html = `<label for="gq" style="font-weight:700;display:block;margin-bottom:6px">なんでもさがす</label>
  <div class="search"><img src="${ICON('search')}" alt=""><input id="gq" type="text" value="${esc(V.q)}" placeholder="アイテム・衣装・ポケモン・生息地・料理（例：べっど）" autocomplete="off"><span class="kbd">/</span></div>
  <div id="gres"></div>`;
  if (S.recent.length) html += `<div class="chips" style="margin:10px 0 0"><span class="muted" style="align-self:center">最近入れた：</span>${S.recent.slice(0, 5).map(n => `<button class="chip" data-a="detail" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
  html += `<div style="height:18px"></div>`;
  if (!S.settings.setupDone) html += `<div class="note sec"><b>はじめに：</b>ゲームの進み具合を選ぶと、持っているポケモン・生息地・レシピをまとめてチェックできます。<div style="margin-top:8px"><button class="btn main sm" data-a="setup">進み具合を設定する</button> <button class="btn sm" data-a="skipSetup">あとで</button></div></div>`;
  const days = S.settings.lastBackup ? (now() - S.settings.lastBackup) / 864e5 : 99;
  if (S.plans.length && days > 7 && (now() - (S.settings.backupNag || 0)) > 864e5) html += `<div class="note sec"><b>バックアップしますか？</b> 最後のバックアップは${S.settings.lastBackup ? fmtAgo(S.settings.lastBackup) : 'まだありません'}。ブラウザの履歴を消すと記録も消えることがあります。<div style="margin-top:8px"><button class="btn main sm" data-a="backupFile">ファイルに保存</button> <button class="btn sm" data-a="nagLater">あとで</button></div></div>`;
  if (isNarrow() && pendingSendCount()) html += `<div class="note sec">スマホでつけたチェックが ${pendingSendCount()} 件あります。<div style="margin-top:8px"><button class="btn main sm" data-a="sendPC">パソコンに送る</button></div></div>`;

  html += `<div class="cols sec">`;
  if (cur) {
    const s = planStats(cur); const d = dobleList([cur]).ready.reduce((a, x) => a + x.n, 0);
    html += `<section class="card c2"><div class="row" style="justify-content:space-between;align-items:baseline"><div><div class="muted" style="font-weight:700">つづきから</div><h2 style="margin:2px 0 0;font-size:1.4em">${esc(cur.name)}</h2></div><span class="muted">${fmtAgo(cur.touchedAt)}</span></div>
    <div class="grid g3" style="margin:12px 0 14px">${bar('材料', s.matGot, s.matTotal, 'var(--orange)')}${bar('作った', s.made, s.qty, 'var(--green)')}${bar('塗った', s.pd, s.pq, 'var(--purple)')}</div>
    <div class="row"><button class="btn main" data-a="openPlan" data-id="${cur.id}">計画を開く</button><button class="btn" data-go="mats"><img src="${ICON('materials')}" alt="">材料 あと${s.matTotal - s.matGot}種類</button><button class="btn" data-go="doble"><img src="${ICON('paint')}" alt="">ドーブル ${d}こ</button></div></section>`;
  } else {
    html += `<section class="card c2"><h2>はじめてのクラフト計画</h2><p class="muted">上の検索欄でアイテムをさがして「計画に入れる」を押すと、計画が自動でできます。</p><button class="btn main" data-a="newPlan">＋ 新しい計画をつくる</button></section>`;
  }
  const dItems = dailyItems();
  html += `<section class="card c1"><div class="row" style="justify-content:space-between"><b>毎日やること</b><span class="muted">${dItems.filter(x => S.daily.done[x.id]).length} / ${dItems.length}</span></div>
  ${dItems.map(x => `<label class="ck"><input type="checkbox" data-a="daily" data-id="${esc(x.id)}" ${S.daily.done[x.id] ? 'checked' : ''}>${esc(x.label)}</label>`).join('')}
  <button class="btn sm" data-a="dailyEdit" style="margin-top:6px">項目を編集</button></section></div>`;

  const todo = activePlans().reduce((a, p) => a + p.rows.reduce((b, r) => b + Math.max(0, r.qty - r.made), 0), 0);
  const prep = prepList();
  html += `<h2>つくる</h2><div class="grid g3 sec">
    <button class="tile" data-a="newPlan"><img src="${ICON('newplan')}" alt=""><div><b>新しい計画</b><div class="muted">アイテムや生息地から</div></div></button>
    <button class="tile" data-go="todo"><img src="${ICON('todo')}" alt=""><div><b>これから作るもの</b><div class="muted">全部の計画で ${todo}こ</div></div></button>
    <button class="tile" data-go="prep"><img src="${ICON('prepare')}" alt=""><div><b>先に始めておくこと</b><div class="muted">${prep.length ? esc(prep.slice(0, 2).map(x => x.mat + '×' + x.need).join('・')) : 'いまはなし'}</div></div></button></div>`;
  const zc = zukanCount();
  html += `<h2>しらべる</h2><div class="grid g2 sec">
    <button class="tile" data-go="zukan"><img src="${ICON('zukan')}" alt=""><div class="grow"><b>ずかん・入手チェック</b><div class="muted">アイテム・レシピ・衣装・髪型・料理・ポケモン など</div><div style="margin-top:8px">${bar('持っている', zc.got, zc.total, 'var(--blue)')}</div></div></button>
    <button class="tile" data-go="sumika"><img src="${ICON('sumika')}" alt=""><div><b>すみかシミュレータ</b><div class="muted">街ごとのおすすめの4匹・満点になる家具 → そのまま計画へ</div></div></button></div>`;
  if (plans.length) html += `<h2>クラフト計画 <span class="muted" style="font-weight:400">最近さわった順</span></h2><div class="grid g3 sec">${plans.map(p => { const s = planStats(p); return `<button class="card" style="text-align:left;cursor:pointer" data-a="openPlan" data-id="${p.id}"><div class="row" style="justify-content:space-between"><b>${esc(p.name)}</b><span class="muted">${s.kinds}種類・${s.qty}こ</span></div><div style="margin-top:10px">${bar('材料', s.matGot, s.matTotal, 'var(--orange)')}</div></button>`; }).join('')}</div>`;
  html += `<div class="row muted" style="border-top:1.5px solid var(--line);padding-top:12px;gap:18px"><span>データ：${esc(RAW.coverage || '')}（${esc(RAW.version || '')}）</span><span>最後のバックアップ：${fmtAgo(S.settings.lastBackup)}</span><a href="https://toolz.gamepedia.jp/pocoapokemon/tools/material-calc" target="_blank" rel="noopener">攻略大百科</a><a href="https://arahog-jp.github.io/" target="_blank" rel="noopener">ぽこあ施設診断</a>${tbdCount() ? `<a href="#tbd" data-go="tbd">確認中のもの ${tbdCount()}件</a>` : ''}</div>`;
  return html;
}
function bar(label, a, b, color) {
  const pct = b ? Math.round(a / b * 100) : 0;
  return `<div><div class="row" style="justify-content:space-between;font-size:.88em;margin-bottom:5px"><span>${label}</span><b>${a} / ${b}</b></div><div class="bar"><i style="width:${pct}%;background:${color}"></i></div></div>`;
}

/* 毎日やること */
function rollDaily() { if (S.daily.date !== today()) { S.daily.date = today(); S.daily.done = {}; save(); } }
function dailyItems() {
  const t = today();
  const ev = (RAW.events || []).filter(e => (!e.from || e.from <= t) && (!e.until || e.until >= t)).map(e => ({ id: 'ev:' + e.name, label: e.name + (e.until ? `（〜${e.until.slice(5).replace('-', '/')}）` : '') }));
  return S.daily.items.concat(ev).filter(x => !S.daily.hidden[x.id]);
}

/* ========== 検索 ========== */
function searchAll(q, limit = 40) {
  let nq = norm(q); if (!nq) return null;
  if (ALIASES[nq]) nq = ALIASES[nq];
  Object.entries(ALIASES).forEach(([a, b]) => { if (nq.includes(a)) nq = nq.replace(a, b); });
  const exact = [], part = [], usedIn = [];
  ITEMS.forEach(it => {
    const [k1, k2] = it.key.split('|');
    if (k1.startsWith(nq) || (k2 && k2.startsWith(nq))) exact.push(it);
    else if (k1.includes(nq) || (k2 && k2.includes(nq))) part.push(it);
  });
  const matHits = Object.keys(MAT_USERS).filter(m => norm(m).includes(nq));
  matHits.forEach(m => MAT_USERS[m].forEach(n => { const it = ITEM[n]; if (it && !exact.includes(it) && !part.includes(it) && !usedIn.includes(it)) usedIn.push(it); }));
  const habs = (RAW.habitats || []).filter(h => norm(h.name).includes(nq));
  const pokes = (RAW.pokemon || []).filter(p => norm(p.name).includes(nq));
  const cols = [];
  Object.entries(RAW.collections || {}).forEach(([type, arr]) => arr.forEach(c => { if (norm(c.name).includes(nq)) cols.push({ type, ...c }); }));
  let maybe = [];
  if (!exact.length && !part.length && nq.length >= 3) maybe = ITEMS.map(it => [it, lev(nq, it.key.split('|')[0])]).filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1]).slice(0, 5).map(x => x[0]);
  return { exact: exact.slice(0, limit), part: part.slice(0, limit), usedIn: usedIn.slice(0, 20), matHits, habs, pokes, cols, maybe };
}
function resultRow(it, withAdd = true) {
  return `<div class="item click" data-a="detail" data-n="${esc(it.name)}">${imgTag(it)}<div class="grow"><div class="row" style="gap:6px"><span class="nm">${esc(it.name)}</span>${dlcTag(it)}${it.status === '確認中' ? '<span class="tag warn">材料確認中</span>' : ''}${S.settings.setupDone && it.hasRecipe && !own('r:' + it.name) ? '<span class="tag">レシピまだ</span>' : ''}</div><div class="muted">${esc(it.cat)}｜${esc(matText(it))}</div></div>${withAdd && canPlan(it) ? `<button class="btn main sm addbtn" aria-label="${esc(it.name)}を計画に入れる" data-a="add" data-n="${esc(it.name)}">＋<span class="lbl"> 入れる</span></button>` : ''}</div>`;
}
const canPlan = it => it.craft || it.status === '確認中' || it.kind === 'food' || copyInfo(it).ok === true;
const dlcTag = it => it.dlc && it.dlc !== '本編' ? `<span class="tag dlc">${esc(it.dlc)}</span>` : '';
const matText = (it, mult = 1) => it.status === '確認中' && !(it.mats || []).length ? '材料は確認中' : ((it.mats || []).map(([m, n]) => `${m}×${n * mult}`).join('、') || (copyInfo(it).ok ? '3Dプリンターでコピー' + (S.copyCost[it.name] ? '：' + costText(S.copyCost[it.name]) : '') : 'クラフトなし')) + (it.yield > 1 ? `（1回で${it.yield}こ）` : '');
function searchResultsHTML(r, withAdd) {
  if (!r) return '';
  let h = '';
  const sec = (t, arr, fn) => arr.length ? `<div class="plabel">${t}</div><div class="list">${arr.map(fn).join('')}</div>` : '';
  h += sec('名前がぴったり', r.exact, it => resultRow(it, withAdd));
  h += sec('名前の一部', r.part, it => resultRow(it, withAdd));
  h += sec(`材料に使うもの（${r.matHits.slice(0, 3).join('・')}）`, r.usedIn, it => resultRow(it, withAdd));
  h += sec('生息地', r.habs, hb => `<div class="item click" data-a="habitat" data-n="${esc(hb.name)}"><img class="th" src="${ICON('cat_seisokuchi')}" alt=""><div class="grow"><span class="nm">${esc(hb.name)}</span><div class="muted">${esc((hb.pokemon || []).join('・'))}</div></div></div>`);
  h += sec('ポケモン', r.pokes, pk => `<div class="item click" data-a="poke" data-n="${esc(pk.name)}"><img class="th" src="${ICON('cat_pokemon')}" alt=""><div class="grow"><span class="nm">${esc(pk.name)}</span><div class="muted">${esc((pk.habitats || []).join('・'))}</div></div></div>`);
  h += sec('ずかん', r.cols, c => `<div class="item click" data-a="colDetail" data-type="${esc(c.type)}" data-n="${esc(c.name)}"><img class="th" src="${catIcon(c.type)}" alt=""><div class="grow"><span class="nm">${esc(c.name)}</span><div class="muted">${esc(c.type)}｜${esc(c.get || '')}</div></div></div>`);
  if (!h && r.maybe.length) h = sec('もしかして', r.maybe, it => resultRow(it, withAdd));
  if (!h) h = `<div class="empty" style="margin-top:10px">見つかりませんでした。<br><button class="btn sm" data-a="customNew" style="margin-top:8px">アイテムを手で追加する</button></div>`;
  return h;
}

/* ========== クラフト計画 ========== */
function viewPlan() {
  const p = targetPlan();
  const plans = activePlans().sort((a, b) => a.createdAt - b.createdAt);
  const s = planStats(p);
  const searchCol = `<section class="card c1" id="psearch"><h2>アイテムをさがす</h2>
    <div class="search" style="min-height:50px"><img src="${ICON('search')}" alt="" style="width:32px;height:32px"><input id="pq" type="text" value="${esc(V.planQ)}" placeholder="名前・材料でさがす（Enterで一番上を入れる）" autocomplete="off"></div>
    <div class="muted" style="margin:8px 0">入れる先：<b>${esc(p.name)}</b></div>
    ${!V.planQ && S.recent.length ? `<div class="plabel">最近入れた</div><div class="list">${S.recent.map(n => ITEM[n]).filter(Boolean).map(it => resultRow(it)).join('')}</div>` : ''}
    <div id="pres">${searchResultsHTML(V.planQ ? searchAll(V.planQ) : null, true)}</div>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-a="habToPlan">生息地から入れる</button><button class="btn sm" data-a="customNew">手で追加</button></div></section>`;
  const open = p.rows.filter(r => !rowDone(r)), fin = p.rows.filter(rowDone);
  const planCol = `<section class="c2">
    <div class="chips" style="margin-bottom:12px">${plans.map(x => `<button class="chip ${x.id === p.id ? 'on' : ''}" data-a="selPlan" data-id="${x.id}">${esc(x.name)}</button>`).join('')}<button class="chip" style="border-style:dashed" data-a="newPlan">＋ 計画をふやす</button></div>
    <div class="row" style="justify-content:space-between;margin-bottom:10px"><div><h1 style="margin:0">${esc(p.name)}</h1><div class="muted">${s.kinds}行・合計${s.qty}こ（作った${s.made}）</div></div>
    <div class="row"><button class="btn" data-go="mats"><img src="${ICON('materials')}" alt="">材料 ${s.matGot}/${s.matTotal}</button><div class="menu"><button class="iconbtn" aria-label="計画のメニュー" data-a="menu" data-id="plan:${p.id}">…</button>${V.menu === 'plan:' + p.id ? `<div class="menupop"><button data-a="renamePlan" data-id="${p.id}">名前を変える</button><button data-a="copyPlan" data-id="${p.id}">まるごとコピー</button><button data-a="videos" data-id="${p.id}">動画メモ（${p.videos.length}）</button><button data-a="completePlan" data-id="${p.id}">完了にする</button><button class="danger" data-a="deletePlan" data-id="${p.id}">計画を消す</button></div>` : ''}</div></div></div>
    ${!p.rows.length ? `<div class="empty">まだアイテムがありません。左の検索欄から入れてください。</div>` : ''}
    <div class="list">${open.map((r, i) => rowHTML(p, r, i, open)).join('')}</div>
    ${fin.length ? `<div class="plabel">終わったもの（${fin.length}）</div><div class="list">${fin.map((r, i) => rowHTML(p, r, i, fin)).join('')}</div>` : ''}
  </section>`;
  if (isNarrow()) {
    return `<div class="chips sec"><button class="chip ${V.planTab === 'search' ? 'on' : ''}" data-a="planTab" data-t="search">さがす</button><button class="chip ${V.planTab !== 'search' ? 'on' : ''}" data-a="planTab" data-t="list">計画</button></div>${V.planTab === 'search' ? searchCol : planCol}`;
  }
  return `<div class="cols">${searchCol}${planCol}</div>`;
}
function rowHTML(p, r, i, arr) {
  const it = ITEM[r.item] || { name: r.item, cat: 'その他', mats: [], missing: true };
  const needP = rowNeedsPaint(r);
  const vid = p.videos.find(v => v.id === r.videoId);
  const menuId = 'row:' + r.id;
  const prev = arr[i - 1];
  return `<div class="prow ${rowDone(r) ? 'done' : ''}">
  <div class="top">${imgTag(it)}
    <div class="grow" style="min-width:150px"><div class="row" style="gap:6px"><b class="click" data-a="detail" data-n="${esc(it.name)}" style="cursor:pointer">${esc(it.name)}</b>${it.missing ? '<span class="tag warn">データにないアイテム</span>' : ''}${it.status === '確認中' && !it.mats.length ? '<span class="tag warn">材料確認中</span>' : ''}</div>
    <div class="muted">${it.missing ? '' : esc(matLine(it, r))}</div></div>
    <div class="qty"><button class="iconbtn" aria-label="へらす" data-a="qty" data-p="${p.id}" data-r="${r.id}" data-d="-1">−</button><button class="num" aria-label="個数を入力" data-a="qtyEdit" data-p="${p.id}" data-r="${r.id}">${r.qty}こ</button><button class="iconbtn" aria-label="ふやす" data-a="qty" data-p="${p.id}" data-r="${r.id}" data-d="1">＋</button></div>
    <div class="menu"><button class="iconbtn" aria-label="行のメニュー" data-a="menu" data-id="${menuId}">…</button>${V.menu === menuId ? `<div class="menupop">
      <button data-a="rowDup" data-p="${p.id}" data-r="${r.id}">色ちがいをふやす</button>
      <button data-a="rowMove" data-p="${p.id}" data-r="${r.id}">ほかの計画へ移す</button>
      <button data-a="rowUp" data-p="${p.id}" data-r="${r.id}">上へ</button><button data-a="rowDown" data-p="${p.id}" data-r="${r.id}">下へ</button>
      <button data-a="rowSame" data-p="${p.id}" data-r="${r.id}">全部のパーツを同じ色に</button>
      ${prev ? `<button data-a="rowCopyPrev" data-p="${p.id}" data-r="${r.id}">上の行の色をコピー</button>` : ''}
      <button data-a="rowMemo" data-p="${p.id}" data-r="${r.id}">メモ・動画</button>
      <button class="danger" data-a="rowDel" data-p="${p.id}" data-r="${r.id}">この行を消す</button></div>` : ''}</div>
  </div>
  ${howRow(p, r, it)}
  <div class="parts"><span class="muted" style="font-weight:700">色：</span>
    ${(r.parts || []).map((pt, k) => partBtn(p, r, pt, k)).join('') || '<span class="muted">塗らない（パーツなし）</span>'}
    <button class="part" style="border-style:dashed" data-a="partAdd" data-p="${p.id}" data-r="${r.id}">＋ パーツ</button>
  </div>
  ${V.openPal && V.openPal.r === r.id ? palHTML(p, r, V.openPal.k) : ''}
  <div class="status"><span class="muted" style="font-weight:700">作った</span><button class="stbtn" aria-label="作った数をへらす" data-a="made" data-p="${p.id}" data-r="${r.id}" data-d="-1">−</button><b>${r.made} / ${r.qty}</b><button class="stbtn" data-a="made" data-p="${p.id}" data-r="${r.id}" data-d="1">＋1 作った</button>
  ${needP ? `<span class="muted" style="font-weight:700;margin-left:10px">塗った</span><button class="stbtn" aria-label="塗った数をへらす" data-a="painted" data-p="${p.id}" data-r="${r.id}" data-d="-1">−</button><b>${r.painted || 0} / ${r.qty}</b><button class="stbtn" data-a="painted" data-p="${p.id}" data-r="${r.id}" data-d="1">＋1 塗った</button>` : ''}</div>
  ${(r.memo || vid) ? `<div class="muted" style="margin-top:8px">${vid ? `<a href="${esc(videoLink(vid.url, r.t))}" target="_blank" rel="noopener">▶ ${esc(vid.label || '動画')}${r.t ? ' ' + esc(r.t) : ''}</a>　` : ''}${esc(r.memo)}</div>` : ''}
</div>`;
}
function howRow(p, r, it) {
  if (it.missing || it.kind === 'food') return '';
  const ci = copyInfo(it), how = rowHow(r, it);
  const canCraft = it.hasRecipe, canCopy = ci.ok !== false;
  if (!canCopy && how !== 'copy') return '';
  const chip = (h, l) => `<button class="chip ${how === h ? 'on' : ''}" data-a="setHow" data-p="${p.id}" data-r="${r.id}" data-h="${h}">${l}</button>`;
  return `<div class="howrow"><span class="muted" style="font-weight:700">作り方：</span>${canCraft ? chip('craft', 'クラフト') : ''}${chip('copy', '3Dプリンター')}${!canCraft ? chip('get', '拾う・もらう') : ''}
    ${how === 'copy' ? `<button class="btn sm" data-a="copyCost" data-n="${esc(it.name)}">${ci.cost ? '1こ：' + esc(costText(ci.cost)) + '（直す）' : 'コピー代を書く'}</button>` : ''}</div>`;
}
function matLine(it, r) {
  const remain = Math.max(0, r.qty - r.made); const crafts = Math.ceil(remain / (it.yield || 1));
  const how = rowHow(r, it);
  if (how === 'get') return remain ? 'クラフトもコピーもできないので、拾う・もらう' : '集め終わり';
  if (how === 'copy') { const c = S.copyCost[it.name]; if (!remain) return '作り終わり'; return c ? `3Dプリンターで あと${remain}こ：` + c.filter(([, n]) => n > 0).map(([m, n]) => m + (n * remain)).join('・') : '3Dプリンターでコピー（コピー代はまだ）'; }
  if (!it.mats.length) return it.status === '確認中' ? '材料は確認中（…から書きこめます）' : '';
  if (!remain) return '作り終わり';
  return (it.yield > 1 ? `${crafts}回クラフトで ` : `あと${remain}こで `) + it.mats.map(([m, n]) => `${m}${n * crafts}`).join('・');
}
function partBtn(p, r, pt, k) {
  const c = pt.color || '未定';
  const sw = c === '未定' ? '<span class="sw none"></span>' : c === '塗らない' ? '<span class="sw" style="background:#fff;border-style:dashed"></span>' : `<span class="sw" style="background:${esc(PAINT[c] ? PAINT[c].hex : '#ccc')}"></span>`;
  const sel = V.openPal && V.openPal.r === r.id && V.openPal.k === k;
  return `<button class="part ${sel ? 'sel' : ''}" data-a="pal" data-p="${p.id}" data-r="${r.id}" data-k="${k}">${esc(pt.name)}${sw}${esc(c === '未定' ? 'あとで' : c)}${pt.pattern ? '・' + esc(pt.pattern) : ''}</button>`;
}
function palHTML(p, r, k) {
  const pt = r.parts[k]; if (!pt) return '';
  return `<div class="pal"><div class="row" style="margin-bottom:8px"><input type="text" value="${esc(pt.name)}" aria-label="パーツの名前" data-a="partName" data-p="${p.id}" data-r="${r.id}" data-k="${k}" style="width:140px"><span class="muted">の色と柄</span><span class="grow"></span><button class="btn sm warn" data-a="partDel" data-p="${p.id}" data-r="${r.id}" data-k="${k}">このパーツを消す</button></div>
  <div class="chips">${PAINTS.map(c => `<button class="part ${pt.color === c.name ? 'sel' : ''}" data-a="setColor" data-p="${p.id}" data-r="${r.id}" data-k="${k}" data-c="${esc(c.name)}"><span class="sw" style="background:${c.hex}"></span>${esc(c.name)}</button>`).join('')}
  <button class="part ${(!pt.color || pt.color === '未定') ? 'sel' : ''}" data-a="setColor" data-p="${p.id}" data-r="${r.id}" data-k="${k}" data-c="未定"><span class="sw none"></span>あとで決める</button>
  <button class="part ${pt.color === '塗らない' ? 'sel' : ''}" data-a="setColor" data-p="${p.id}" data-r="${r.id}" data-k="${k}" data-c="塗らない">塗らない</button></div>
  ${pt.pattern && PATTERN[pt.pattern] ? `<div class="muted" style="margin-top:6px">柄「${esc(pt.pattern)}」に使うえのぐ：${PATTERN[pt.pattern].cost.map(([c, n]) => esc(c) + '×' + n).join('・')}</div>` : ''}
  <div class="row" style="margin-top:8px"><label for="pat-${r.id}-${k}" class="muted">柄：</label><input id="pat-${r.id}-${k}" type="text" list="patlist" value="${esc(pt.pattern || '')}" placeholder="柄の名前（なければ空）" data-a="setPattern" data-p="${p.id}" data-r="${r.id}" data-k="${k}" style="flex:1;min-width:160px"><button class="btn sm" data-a="palClose">閉じる</button></div></div>`;
}
function videoLink(url, t) {
  if (!url) return '#';
  if (!t) return url;
  const m = String(t).trim().match(/^(?:(\d+):)?(\d+):(\d+)$|^(\d+):(\d+)$/);
  let sec = 0; const parts = String(t).split(':').map(Number);
  if (parts.every(n => !isNaN(n))) sec = parts.reduce((a, n) => a * 60 + n, 0);
  if (!sec && !m) return url;
  try { const u = new URL(url); u.searchParams.set('t', sec + 's'); return u.toString(); } catch (e) { return url; }
}

/* ========== 材料 ========== */
function viewMats() {
  const plans = activePlans();
  const p = targetPlan();
  const scope = V.matScope;
  let sel = plans;
  if (scope === 'all') sel = plans.filter(x => V.matSel[x.id] !== false);
  else sel = [p];
  const { mats, paints } = planTotals(sel);
  let h = `<div class="row" style="justify-content:space-between"><h1 style="margin:0">集める材料</h1><div class="chips"><button class="chip ${scope !== 'all' ? 'on' : ''}" data-a="matScope" data-s="plan">この計画</button><button class="chip ${scope === 'all' ? 'on' : ''}" data-a="matScope" data-s="all">全部の計画</button></div></div>`;
  if (scope !== 'all') h += `<div class="chips" style="margin:10px 0">${plans.map(x => `<button class="chip ${x.id === p.id ? 'on' : ''}" data-a="selPlan" data-id="${x.id}" data-stay="1">${esc(x.name)}</button>`).join('')}</div>`;
  else h += `<div class="card" style="margin:10px 0;padding:12px"><div class="muted" style="margin-bottom:6px">合計に入れる計画（全部の計画の画面は見るだけです）</div>${plans.map(x => `<label class="ck"><input type="checkbox" data-a="matSel" data-id="${x.id}" ${V.matSel[x.id] !== false ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</div>`;
  const keys = Object.keys(mats); const pkeys = Object.keys(paints);
  const unk = [...new Set(sel.flatMap(x => x.rows.filter(r => r.made < r.qty && ITEM[r.item] && ITEM[r.item].status === '確認中' && !(ITEM[r.item].mats || []).length).map(r => r.item)))];
  const unc = [...new Set(sel.flatMap(x => x.rows.filter(r => r.made < r.qty && ITEM[r.item] && rowHow(r, ITEM[r.item]) === 'copy' && !S.copyCost[r.item]).map(r => r.item)))];
  if (unc.length) h += `<div class="note sec"><b>コピー代がまだのもの：</b>${unc.map(n => `<button class="btn sm" data-a="copyCost" data-n="${esc(n)}">${esc(n)}</button>`).join(' ')}<div class="muted">押して、3Dプリンターで1こ作るのに使うポケメタルの数を書くと、下の表に入ります。</div></div>`;
  if (unk.length) h += `<div class="note sec"><b>材料がまだわからないもの：</b>${unk.map(esc).join('、')}　<button class="btn sm" data-go="tbd">確認中のものに書きこむ</button></div>`;
  if (!keys.length && !pkeys.length) return h + `<div class="empty">集める材料はありません。</div>`;
  const ro = scope === 'all';
  const st = ro ? null : planStats(p);
  if (!ro) h += `<div style="margin:6px 0 14px">${bar('集めたらチェック', st.matGot, st.matTotal, 'var(--orange)')}</div>`;
  const prep = prepList(sel);
  if (prep.length) h += `<div class="note sec"><b>先に始めておくこと：</b>${prep.map(x => `${esc(x.mat)}×${x.need}（${esc(x.how)}）`).join('／')}</div>`;
  h += `<div class="chips" style="margin-bottom:8px"><span class="muted" style="align-self:center">並び：</span><button class="chip ${V.matSort === 'name' ? 'on' : ''}" data-a="matSort" data-s="name">名前順</button><button class="chip ${V.matSort === 'how' ? 'on' : ''}" data-a="matSort" data-s="how">集め方ごと</button><button class="chip ${V.matSort === 'many' ? 'on' : ''}" data-a="matSort" data-s="many">多い順</button></div>`;
  const groups = {};
  keys.forEach(m => { const g = V.matSort === 'how' ? (PROC[m] ? '加工してもらう・時間がかかる' : 'そのまま集める') : ''; (groups[g] = groups[g] || []).push(m); });
  Object.entries(groups).forEach(([g, list]) => {
    list.sort((a, b) => V.matSort === 'many' ? mats[b].need - mats[a].need : a.localeCompare(b, 'ja'));
    if (g) h += `<div class="plabel">${g}</div>`;
    h += `<table class="t sec"><thead><tr>${ro ? '' : '<th scope="col" style="width:70px">そろった</th>'}<th scope="col">素材</th><th scope="col" style="width:90px;text-align:right">いる数</th></tr></thead><tbody>`;
    list.forEach(m => {
      const need = mats[m].need, key = 'm:' + m;
      const ok = !ro && matChecked(p, key, need), grew = !ro && matGrew(p, key, need);
      const pr = PROC[m];
      const exp = V.expand[m];
      const users = ro ? Object.entries(mats[m].plans).map(([n, c]) => `${n}で${c}`).join('、') : Object.keys(mats[m].users).join('・');
      h += `<tr class="${ok ? 'got' : ''}">${ro ? '' : `<td><input type="checkbox" aria-label="${esc(m)} そろった" data-a="matCheck" data-k="${esc(key)}" data-n="${need}" ${ok ? 'checked' : ''}></td>`}
      <th scope="row"><div style="font-size:1.05em">${esc(m)} ${ok ? '<span class="tag ok">そろった</span>' : ''}${grew ? '<span class="tag warn">数がふえました</span>' : ''}</div>
      <div class="muted" style="font-weight:400">${esc(users)}</div>
      ${pr ? `<div class="muted" style="font-weight:400">とり方：${esc(pr.how)}${pr.skill ? `（得意：${esc(pr.skill)}）` : ''} ${pr.from ? `<button class="btn sm" data-a="expand" data-m="${esc(m)}" style="min-height:30px">${exp ? '▾' : '▸'} もとの材料</button>` : ''}</div>` : ''}
      ${pr && pr.from && exp ? `<div class="muted" style="font-weight:400;margin-top:4px">${pr.from.map(([fm, fn]) => `${esc(fm)} ×${Math.ceil(need / (pr.makes || 1)) * fn}`).join('、')}${pr.makes > 1 ? `（1こから${pr.makes}こできる）` : ''}</div>` : ''}
      </th><td class="n">${need}</td></tr>`;
    });
    h += `</tbody></table>`;
  });
  if (pkeys.length) {
    h += `<h2>えのぐ</h2><table class="t sec"><thead><tr>${ro ? '' : '<th scope="col" style="width:70px">そろった</th>'}<th scope="col">色</th><th scope="col" style="width:90px;text-align:right">いる数</th></tr></thead><tbody>`;
    pkeys.forEach(c => {
      const need = paints[c].need, key = 'p:' + c, pt = PAINT[c] || {};
      const ok = !ro && matChecked(p, key, need), grew = !ro && matGrew(p, key, need);
      h += `<tr class="${ok ? 'got' : ''}">${ro ? '' : `<td><input type="checkbox" aria-label="えのぐ・${esc(c)} そろった" data-a="matCheck" data-k="${esc(key)}" data-n="${need}" ${ok ? 'checked' : ''}></td>`}
      <th scope="row"><div class="row" style="gap:6px"><span class="sw" style="background:${esc(pt.hex || '#ccc')}"></span>えのぐ・${esc(c)} ${ok ? '<span class="tag ok">そろった</span>' : ''}${grew ? '<span class="tag warn">数がふえました</span>' : ''}</div><div class="muted" style="font-weight:400">もと：${esc(pt.berry || '')}／${esc(Object.keys(paints[c].users).join('・'))}</div></th><td class="n">${need}</td></tr>`;
    });
    h += `</tbody></table><p class="muted">※柄を選んだパーツは、その柄に必要なえのぐで計算しています。色だけのパーツは「1パーツにつき${S.settings.paintPerPart}こ」で計算しています（設定で変えられます）</p>`;
  }
  return h;
}
function prepList(plans) {
  const { mats } = planTotals(plans || activePlans());
  const p = planById(S.target);
  return Object.keys(mats).filter(m => PROC[m] && PROC[m].wait).filter(m => !(p && matChecked(p, 'm:' + m, mats[m].need))).map(m => ({ mat: m, need: mats[m].need, how: PROC[m].how }));
}

/* ========== ドーブル ========== */
function dobleList(plans) {
  const ready = [], undecided = [];
  (plans || activePlans()).forEach(p => p.rows.forEach(r => {
    const n = Math.max(0, Math.min(r.made, r.qty) - (r.painted || 0));
    if (!n) return;
    if (rowNeedsPaint(r)) ready.push({ p, r, n });
    else if (rowHasUndecided(r)) undecided.push({ p, r, n });
  }));
  return { ready, undecided };
}
function viewDoble() {
  const { ready, undecided } = dobleList();
  let h = `<h1>ドーブルに頼む</h1><p class="muted">作ったけれど、まだ塗っていないものです。</p>`;
  if (!ready.length && !undecided.length) return h + `<div class="empty">いま頼むものはありません。</div>`;
  const pt = {};
  ready.forEach(({ r, n }) => rowPaintParts(r).forEach(x => partCost(x).forEach(([c, k]) => pt[c] = (pt[c] || 0) + n * k)));
  if (Object.keys(pt).length) h += `<div class="card sec"><b>いるえのぐ</b><div class="chips" style="margin-top:8px">${Object.entries(pt).map(([c, n]) => `<span class="part"><span class="sw" style="background:${esc((PAINT[c] || {}).hex || '#ccc')}"></span>${esc(c)} ×${n}</span>`).join('')}</div></div>`;
  h += `<div class="list sec">${ready.map(({ p, r, n }) => { const it = ITEM[r.item] || { name: r.item, cat: 'その他' }; return `<div class="item">${imgTag(it)}<div class="grow"><div class="row" style="gap:6px"><b>${esc(r.item)}</b><span class="muted">×${n}（${esc(p.name)}）</span></div><div class="parts" style="margin-top:6px">${(r.parts || []).map(x => `<span class="part">${esc(x.name)}<span class="sw" style="background:${esc((PAINT[x.color] || {}).hex || '#fff')}"></span>${esc(x.color || 'あとで')}${x.pattern ? '・' + esc(x.pattern) : ''}</span>`).join('')}</div></div><button class="btn main sm" data-a="painted" data-p="${p.id}" data-r="${r.id}" data-d="1">＋1 塗った</button></div>`; }).join('')}</div>`;
  if (undecided.length) h += `<h2>色がまだ決まっていないもの</h2><div class="list">${undecided.map(({ p, r, n }) => `<div class="item click" data-a="openPlan" data-id="${p.id}"><img class="th" src="${catIcon((ITEM[r.item] || {}).cat)}" alt=""><div class="grow"><b>${esc(r.item)}</b> <span class="muted">×${n}（${esc(p.name)}）</span></div><span class="muted">計画で色を決める ›</span></div>`).join('')}</div>`;
  return h;
}

/* ========== これから作る／先に始める ========== */
function viewTodo() {
  const rows = [];
  activePlans().forEach(p => p.rows.forEach(r => { const n = r.qty - r.made; if (n > 0) rows.push({ p, r, n }); }));
  let h = `<h1>これから作るもの</h1>`;
  if (!rows.length) return h + `<div class="empty">全部作り終わっています。</div>`;
  return h + `<div class="list">${rows.map(({ p, r, n }) => { const it = ITEM[r.item] || { name: r.item, cat: 'その他' }; return `<div class="item">${imgTag(it)}<div class="grow"><b>${esc(r.item)}</b> <span class="muted">あと${n}こ（${esc(p.name)}）</span><div class="muted">${it.mats ? esc(matLine(it, r)) : ''}</div></div>${own('r:' + r.item) ? '' : '<span class="tag">レシピまだ？</span>'}<button class="btn sm" data-a="made" data-p="${p.id}" data-r="${r.id}" data-d="1">＋1 作った</button></div>`; }).join('')}</div>`;
}
function viewPrep() {
  const list = prepList();
  let h = `<h1>先に始めておくこと</h1><p class="muted">時間がかかる加工です。先に頼んでおくと、待ち時間に別のことができます。</p>`;
  if (!list.length) return h + `<div class="empty">いまはありません。</div>`;
  return h + `<div class="list">${list.map(x => `<div class="item"><img class="th" src="${ICON('prepare')}" alt=""><div class="grow"><b>${esc(x.mat)} ×${x.need}</b><div class="muted">${esc(x.how)}</div></div></div>`).join('')}</div>`;
}

/* ========== ずかん ========== */
const ZG = { 'もの': ['アイテム', 'レシピ', '料理', 'かせき'], 'おしゃれ': ['衣装', '髪型', 'アクセサリー', '柄'], 'いきもの': ['ポケモン', '生息地'], 'きろく': ['ニンゲンのきろく', 'いにしえのもの', 'わざ'] };
function zEntries(sub) {
  const C = RAW.collections || {};
  if (sub === 'アイテム') return ITEMS.filter(x => x.kind !== 'food').map(it => ({ key: 'i:' + it.name, name: it.name, img: imgUrl(it), fb: catIcon(it.cat), dlc: it.dlc, cat: it.cat, sub: it.get || it.recipeGet || '', it }));
  if (sub === 'レシピ') return ITEMS.filter(x => x.hasRecipe && x.kind !== 'food').map(it => ({ key: 'r:' + it.name, name: it.name, img: imgUrl(it), fb: catIcon(it.cat), dlc: it.dlc, cat: it.cat, sub: it.recipeGet || '', it, suspect: SUSPECT_RE.test(it.recipeGet || '') || it.dlc === 'イベント' }));
  if (sub === '料理') return ITEMS.filter(x => x.kind === 'food').map(it => ({ key: 'i:' + it.name, name: it.name, img: imgUrl(it), fb: catIcon('料理'), dlc: it.dlc, cat: '料理', sub: (it.how || '') + (it.effect ? '／' + it.effect : ''), it }));
  if (sub === 'ポケモン') return (RAW.pokemon || []).map(p => ({ key: 'p:' + p.name, name: p.name, img: ICON('cat_pokemon'), fb: ICON('cat_pokemon'), dlc: p.dlc, cat: 'ポケモン', sub: (p.habitats || []).join('・'), poke: p }));
  if (sub === '生息地') return (RAW.habitats || []).map(h => ({ key: 'h:' + h.name, name: h.name, img: ICON('cat_seisokuchi'), fb: ICON('cat_seisokuchi'), dlc: h.dlc, cat: '生息地', sub: (h.pokemon || []).join('・'), hab: h }));
  if (sub === '柄') return (RAW.patterns || []).map(n => ({ key: 'c:柄:' + n.name, name: n.name, img: ICON('cat_gara'), fb: ICON('cat_gara'), dlc: n.dlc || '本編', cat: n.group || '柄', sub: 'えのぐ：' + (n.cost || []).map(([c, k]) => c + '×' + k).join('・'), col: { type: '柄', name: n.name, get: (n.group || '') + '／えのぐ：' + (n.cost || []).map(([c, k]) => c + '×' + k).join('・') } }));
  return (C[sub] || []).map(c => ({ key: 'c:' + sub + ':' + c.name, name: c.name, img: c.img || catIcon(sub), fb: catIcon(sub), dlc: c.dlc || '本編', cat: sub, sub: c.get || '', col: { type: sub, ...c } }));
}
function zukanCount() {
  let got = 0, total = 0;
  Object.values(ZG).flat().forEach(s => zEntries(s).forEach(e => { total++; if (own(e.key)) got++; }));
  return { got, total };
}
function zFiltered() {
  let list = zEntries(V.zSub);
  const f = V.zFilter;
  if (f === 'own') list = list.filter(e => own(e.key));
  if (f === 'not') list = list.filter(e => !own(e.key));
  if (f === 'wish') list = list.filter(e => own('w:' + e.name));
  if (f === 'suspect') list = list.filter(e => e.suspect);
  if (V.zDlc) list = list.filter(e => (e.dlc || '本編') === V.zDlc);
  if (V.zCat) list = list.filter(e => e.cat === V.zCat);
  if (V.zQ) { const q = norm(V.zQ); list = list.filter(e => norm(e.name).includes(q) || norm(e.sub).includes(q) || (e.it && (e.it.mats || []).some(([m]) => norm(m).includes(q)))); }
  return list;
}
function viewZukan() {
  const subs = ZG[V.zGroup];
  const all = zEntries(V.zSub), list = zFiltered();
  const got = all.filter(e => own(e.key)).length;
  const cats = [...new Set(all.map(e => e.cat))];
  const dlcs = [...new Set(all.map(e => e.dlc || '本編'))];
  let h = `<div class="row" style="justify-content:space-between"><h1 style="margin:0">ずかん・入手チェック</h1><button class="btn sm" data-a="setup">進み具合でまとめて設定</button></div>
  <div class="chips" style="margin:12px 0 8px">${Object.keys(ZG).map(g => `<button class="chip ${V.zGroup === g ? 'on' : ''}" data-a="zGroup" data-g="${g}">${g}</button>`).join('')}</div>
  <div class="chips" style="margin-bottom:12px">${subs.map(s => { const e = zEntries(s); return `<button class="chip ${V.zSub === s ? 'on' : ''}" data-a="zSub" data-s="${s}"><img src="${catIcon(s === 'アイテム' || s === 'レシピ' ? '家具' : s)}" alt="" style="width:22px;height:22px;display:inline-block;vertical-align:middle;margin-right:4px">${s} ${e.filter(x => own(x.key)).length}/${e.length}</button>`; }).join('')}</div>
  <div class="search" style="min-height:48px;margin-bottom:10px"><img src="${ICON('search')}" alt="" style="width:30px;height:30px"><input id="zq" type="text" value="${esc(V.zQ)}" placeholder="名前・材料・入手場所でさがす" autocomplete="off"></div>
  <div class="chips" style="margin-bottom:8px">${[['all', 'すべて'], ['not', '持っていない'], ['own', '持っている'], ['wish', '♡ ほしい']].concat(V.zSub === 'レシピ' ? [['suspect', '怪しいかも']] : []).map(([k, l]) => `<button class="chip ${V.zFilter === k ? 'on' : ''}" data-a="zFilter" data-f="${k}">${l}</button>`).join('')}</div>
  <div class="chips" style="margin-bottom:8px">${dlcs.length > 1 ? `<button class="chip ${!V.zDlc ? 'on' : ''}" data-a="zDlc" data-d="">ぜんぶ</button>` + dlcs.map(d => `<button class="chip ${V.zDlc === d ? 'on' : ''}" data-a="zDlc" data-d="${esc(d)}">${esc(d)}</button>`).join('') : ''}</div>
  ${cats.length > 1 ? `<div class="chips" style="margin-bottom:8px"><button class="chip ${!V.zCat ? 'on' : ''}" data-a="zCat" data-c="">全カテゴリ</button>${cats.map(c => `<button class="chip ${V.zCat === c ? 'on' : ''}" data-a="zCat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
  <div class="row" style="margin:12px 0"><span class="muted">表示中 ${list.length}件（持っている ${got}/${all.length}）</span><span class="grow"></span><button class="btn sm" data-a="bulk" data-v="1">表示中を全部「持っている」</button><button class="btn sm" data-a="bulk" data-v="0">表示中を全部「持っていない」</button></div>
  <p class="muted" style="margin:0 0 8px">マスを押すたびに「持っている」が切りかわります。くわしく見るときは名前の下の「くわしく」を押してください。</p>`;
  if (!list.length) return h + `<div class="empty">${all.length ? 'この条件のものはありません。' : 'このデータはまだ入っていません（データ更新で追加されます）。'}</div>`;
  h += `<div class="zg">${list.slice(0, 600).map(e => `<div class="zc ${own(e.key) ? 'own' : ''}" role="button" tabindex="0" aria-pressed="${own(e.key)}" data-a="zToggle" data-k="${esc(e.key)}"><span class="mk">✓</span>${own('w:' + e.name) ? '<span class="wish" aria-label="ほしい">♥</span>' : ''}<img loading="lazy" alt="" src="${esc(e.img)}" data-fb="${esc(e.fb)}">${esc(e.name)}<br><button class="btn sm" style="min-height:28px;padding:0 8px;margin-top:4px;font-size:1em" data-a="zMore" data-k="${esc(e.key)}">くわしく</button></div>`).join('')}</div>`;
  if (list.length > 600) h += `<p class="muted">先頭の600件だけ表示しています。絞りこむと残りも見られます。</p>`;
  return h;
}

/* ========== すみか診断 ========== */
/* ========== すみかシミュレータ ========== */
const SKR = RAW.sumika || { pk: {}, fu: [] };
const SPK = name => { const r = SKR.pk[name]; return r ? { likes: r[0], dis: r[1], size: r[2], L: { t: r[3], d: r[4], r: r[5] }, perch: r[6], face: r[7] } : null; };
const FU = SKR.fu.map(([name, c, attrs, size, note]) => ({ name, c, attrs, size, note }));
const FUN = Object.fromEntries(FU.map(f => [f.name, f]));
const CATN = { t: 'おもちゃ', d: 'かざりつけ', r: 'きゅうけい' };
const TOWNS = ['パサパサこうやの街', 'ドンヨリうみべの街', 'ゴツゴツやまの街', 'キラキラうきしまの街', 'まっさらな街', 'ブクブクうみぞこの街', 'おかしなゆめしま', 'クラウド島'];
const PK = Object.fromEntries((RAW.pokemon || []).map(p => [p.name, p]));
const homeOf = p => (S.home && S.home[p.name] !== undefined) ? S.home[p.name] : (p.town || '');
const patLabel = s => s ? `${s.L.t}${s.L.d}${s.L.r}型（おもちゃ${s.L.t}・かざり${s.L.d}・きゅうけい${s.L.r}）` : '';
const sizeLabel = n => ({ 1: '小（1マス）', 2: '中（2マス）', 4: '大（4マス）' }[n] || '');
function usable(s, f) {
  if (f.name === 'とまり木') return s.perch;
  if (f.name === 'かおだしパネル') return s.face;
  if (f.c === 'r') return f.size >= s.size;
  return true;
}
const fmatch = (s, f) => f.attrs.filter(a => s.likes.includes(a)).length;
const disl = (s, f) => !!(s.dis && f.attrs.includes(s.dis));
function comfort(s, placed) {
  const out = { t: 0, d: 0, r: 0, bad: [] };
  ['t', 'd'].forEach(c => {
    const L = s.L[c]; if (!L) return;
    const ms = placed.filter(f => f.c === c && usable(s, f)).map(f => disl(s, f) ? 0 : fmatch(s, f)).sort((a, b) => b - a).slice(0, L);
    out[c] = Math.min(L, ms.reduce((a, b) => a + b, 0));
  });
  out.r = placed.some(f => f.c === 'r' && usable(s, f) && !disl(s, f) && fmatch(s, f) > 0) ? 1 : 0;
  out.bad = placed.filter(f => disl(s, f)).map(f => f.name);
  out.sum = out.t + out.d + out.r; out.max = s.L.t + s.L.d + s.L.r;
  return out;
}
const furnOk = f => !/トロフィー|カセキ|うよく|ずがい|とうめいなスズ|うみなりのスズ|せきばん/.test(f.name);
function furnPref(f) { const it = ITEM[f.name]; let v = 0; if (it && it.craft) v += 2; if (it && own('i:' + f.name)) v += 3; if (it && it.dlc === 'イベント') v -= 1; if (!it) v -= 2; return v; }
function optimize(names, base = []) {
  const mem = names.map(n => ({ n, s: SPK(n) })).filter(x => x.s);
  const placed = base.map(n => FUN[n]).filter(Boolean);
  const cand = FU.filter(f => f.c !== 'r' && furnOk(f) && !mem.some(m => disl(m.s, f)) && !placed.includes(f));
  const total = () => mem.reduce((a, m) => a + comfort(m.s, placed).sum, 0);
  let cur = total();
  for (let k = 0; k < 12; k++) {
    let best = null, bg = 0, bp = -99;
    for (const f of cand) {
      if (placed.includes(f)) continue;
      placed.push(f); const g = total() - cur; placed.pop();
      const pref = furnPref(f) + mem.filter(m => fmatch(m.s, f) > 0).length;
      if (g > bg || (g === bg && g > 0 && pref > bp)) { best = f; bg = g; bp = pref; }
    }
    if (!best || bg <= 0) break;
    placed.push(best); cur += bg;
  }
  const rest = {};
  mem.forEach(m => {
    if (placed.some(f => f.c === 'r' && usable(m.s, f) && !disl(m.s, f) && fmatch(m.s, f) > 0 && base.includes(f.name))) return;
    const opts = FU.filter(f => f.c === 'r' && furnOk(f) && usable(m.s, f) && !disl(m.s, f) && fmatch(m.s, f) > 0)
      .map(f => ({ f, v: furnPref(f) * 2 + mem.filter(o => usable(o.s, f) && fmatch(o.s, f) > 0).length * 3 + fmatch(m.s, f) + (rest[f.name] ? 4 : 0) }))
      .sort((a, b) => b.v - a.v);
    if (opts.length) (rest[opts[0].f.name] = rest[opts[0].f.name] || []).push(m.n);
  });
  const list = placed.filter(f => !base.includes(f.name)).map(f => ({ name: f.name, c: f.c, n: 1, for: mem.filter(m => fmatch(m.s, f) > 0 && usable(m.s, f)).map(m => m.n) }));
  Object.entries(rest).forEach(([name, who]) => list.push({ name, c: 'r', n: who.length, for: who }));
  const all = placed.concat(Object.keys(rest).map(n => FUN[n]));
  const scores = mem.map(m => ({ n: m.n, ...comfort(m.s, all) }));
  return { list, scores, full: scores.every(x => x.sum === x.max), pct: Math.round(100 * scores.reduce((a, x) => a + x.sum, 0) / Math.max(1, scores.reduce((a, x) => a + x.max, 0))) };
}
/* 組み合わせ */
function pairScore(a, b) {
  const sa = SPK(a.name), sb = SPK(b.name); if (!sa || !sb) return -9;
  let v = 2 * sa.likes.filter(l => sb.likes.includes(l)).length;
  if (a.fam && a.fam === b.fam) v += 6;
  if ((a.habitats || []).some(h => (b.habitats || []).includes(h))) v += 3;
  if ((a.types || [])[0] && (a.types || [])[0] === (b.types || [])[0]) v += 1;
  if (`${sa.L.t}${sa.L.d}` === `${sb.L.t}${sb.L.d}`) v += 1;
  if ((sa.dis && sb.likes.includes(sa.dis)) || (sb.dis && sa.likes.includes(sb.dis))) v -= 4;
  return v;
}
function makeGroups(pool, size = 4, mixEnv = false) {
  const byEnv = {};
  pool.filter(p => SPK(p.name)).forEach(p => { const e = (p.env || [])[0] || 'わからない'; (byEnv[e] = byEnv[e] || []).push(p); });
  const groups = [];
  Object.entries(byEnv).forEach(([env, list]) => {
    const left = [...list];
    const famSize = p => p.fam ? left.filter(x => x.fam === p.fam).length : 0;
    while (left.length) {
      left.sort((a, b) => famSize(b) - famSize(a) || (a.nat || 999) - (b.nat || 999));
      const g = [left.shift()];
      while (g.length < size && left.length) {
        let bi = 0, bv = -99;
        left.forEach((x, i) => { const v = g.reduce((a, y) => a + pairScore(x, y), 0) / g.length; if (v > bv) { bv = v; bi = i; } });
        if (bv < 2 && g.length >= 2) break;
        g.push(left.splice(bi, 1)[0]);
      }
      groups.push({ env, mem: g });
    }
  });
  if (mixEnv) {
    for (;;) {
      const small = groups.filter(g => g.mem.length < size).sort((a, b) => a.mem.length - b.mem.length);
      let best = null, bv = -99;
      small.forEach((g, i) => small.slice(i + 1).forEach(h => {
        if (g.mem.length + h.mem.length > size) return;
        const v = g.mem.reduce((a, p) => a + h.mem.reduce((b, q) => b + pairScore(p, q), 0), 0) / (g.mem.length * h.mem.length);
        if (v > bv) { bv = v; best = [g, h]; }
      }));
      if (!best) break;
      best[0].mem.push(...best[1].mem); best[0].env = 'まぜる'; groups.splice(groups.indexOf(best[1]), 1);
    }
  }
  groups.forEach(G => {
    const ns = G.mem.map(p => p.name);
    G.opt = optimize(ns);
    const tags = [];
    if (G.mem.length > 1 && G.mem.every(p => p.fam && p.fam === G.mem[0].fam)) tags.push('同じ系統');
    else if (G.mem.some((p, i) => G.mem.some((q, j) => i < j && p.fam && p.fam === q.fam))) tags.push('なかまがいる');
    const hb = (G.mem[0].habitats || []).find(h => G.mem.every(p => (p.habitats || []).includes(h)));
    if (hb && G.mem.length > 1) tags.push('同じ生息地：' + hb);
    const t1 = (G.mem[0].types || [])[0];
    if (t1 && G.mem.length > 1 && G.mem.every(p => (p.types || [])[0] === t1)) tags.push(t1 + 'タイプ');
    const cnt = {}; G.mem.forEach(p => SPK(p.name).likes.forEach(l => cnt[l] = (cnt[l] || 0) + 1));
    G.common = Object.entries(cnt).filter(([, c]) => c >= Math.max(2, G.mem.length - 1)).sort((a, b) => b[1] - a[1]).map(([l]) => l).slice(0, 4);
    if (G.env === 'まぜる') { const es = [...new Set(G.mem.map(p => (p.env || [])[0] || '？'))]; G.env = es.length > 1 ? 'ばらばら（' + es.join('・') + '）' : es[0]; }
    G.tags = tags;
    G.score = G.mem.reduce((a, p, i) => a + G.mem.slice(i + 1).reduce((b, q) => b + pairScore(p, q), 0), 0) / Math.max(1, G.mem.length * (G.mem.length - 1) / 2);
  });
  return groups.sort((a, b) => b.mem.length - a.mem.length || b.score - a.score);
}
/* 画面 */
function sPokeChip(n, act, on) { const p = PK[n] || {}; return `<button class="chip ${on ? 'on' : ''}" data-a="${act}" data-n="${esc(n)}">${esc(n)}${on ? ' ×' : ''}${!on && homeOf(p) ? `<span class="muted" style="font-weight:400;font-size:.8em;margin-left:4px">${esc(homeOf(p).replace('の街', ''))}</span>` : ''}</button>`; }
function furnRow(x, names) {
  const f = FUN[x.name], it = ITEM[x.name];
  return `<div class="item">${it ? imgTag(it) : `<img class="th" src="${ICON('cat_kagu')}" alt="">`}<div class="grow"><b class="${it ? 'click' : ''}" ${it ? `data-a="detail" data-n="${esc(x.name)}"` : ''}>${esc(x.name)}</b>${x.n > 1 ? ` ×${x.n}` : ''} <span class="tag">${CATN[x.c]}${f.c === 'r' ? '・' + sizeLabel(f.size) : ''}</span>
    <div class="muted">${esc(f.attrs.join('・'))}${x.for && x.for.length ? `／よろこぶ：${esc(x.for.join('・'))}` : ''}</div>${it ? '' : '<div class="muted">※アプリのアイテム一覧にない家具です</div>'}</div>
    ${names ? `<button class="iconbtn" aria-label="${esc(x.name)}をはずす" data-a="sFurnDel" data-n="${esc(x.name)}">×</button>` : ''}</div>`;
}
function scoreBars(scores) {
  return `<div class="list">${scores.map(x => { const s = SPK(x.n); return `<div class="item" style="display:block"><div class="row" style="justify-content:space-between"><b class="click" data-a="poke" data-n="${esc(x.n)}">${esc(x.n)}</b><span style="font-weight:700;color:${x.sum === x.max ? 'var(--green)' : 'var(--orange)'}">${x.sum === x.max ? '満点' : `${x.sum} / ${x.max}`}</span></div>
    <div class="muted">${['t', 'd', 'r'].filter(c => s.L[c]).map(c => `${CATN[c]} ${x[c]}/${s.L[c]}`).join('　')}${x.bad.length ? `<br><span style="color:#B42318;font-weight:700">苦手：${esc(x.bad.join('・'))}</span>` : ''}</div></div>`; }).join('')}</div>`;
}
function pokeCards(names) {
  const envs = new Set(names.map(n => ((PK[n] || {}).env || [])[0]).filter(Boolean));
  let h = '';
  if (envs.size > 1) h += `<div class="note sec"><b>好きな環境がちがいます：</b>${esc([...envs].join('・'))}。同じ家だと、だれかの住み心地が下がります。</div>`;
  const clash = [];
  names.forEach(a => names.forEach(b => { const sa = SPK(a), sb = SPK(b); if (a !== b && sa && sb && sa.dis && sb.likes.includes(sa.dis)) clash.push(`${a}は「${sa.dis}」が苦手、${b}は好き`); }));
  if (clash.length) h += `<div class="note sec"><b>好みがぶつかります：</b>${esc(clash.join('／'))}</div>`;
  h += `<div class="sgrid">${names.map(n => { const p = PK[n] || {}, s = SPK(n); return `<div class="card" style="padding:12px"><div class="row" style="justify-content:space-between"><b class="click" data-a="poke" data-n="${esc(n)}">${esc(n)}</b><button class="iconbtn" aria-label="${esc(n)}をはずす" data-a="sPoke" data-n="${esc(n)}">×</button></div>
    ${s ? `<div class="muted">${esc(patLabel(s))}<br>きゅうけい：${esc(sizeLabel(s.size))}${s.perch ? '・とまり木OK' : ''}${s.face ? '・かおだしパネルOK' : ''}</div>
    <div style="margin-top:6px">好き：${esc(s.likes.join('・'))}</div>${s.dis ? `<div style="color:#B42318;font-weight:700">苦手：${esc(s.dis)}</div>` : ''}` : '<div class="muted">すみかのデータがありません</div>'}
    <div class="muted" style="margin-top:4px">${p.env && p.env.length ? '環境：' + esc(p.env.join('・')) : ''}${homeOf(p) ? '　街：' + esc(homeOf(p)) : ''}</div></div>`; }).join('')}</div>`;
  return h;
}
function viewSumika() {
  const mode = V.sumikaMode === 'item' ? 'furn' : (V.sumikaMode === 'group' || V.sumikaMode === 'poke') ? (V.sumikaMode === 'group' ? 'town' : 'house') : (V.sumikaMode || 'house');
  let h = `<h1>すみかシミュレータ</h1><div class="chips sec">${[['house', '家をつくる'], ['town', '街ごとのおすすめ'], ['furn', '家具から']].map(([m, l]) => `<button class="chip ${mode === m ? 'on' : ''}" data-a="sMode" data-m="${m}">${l}</button>`).join('')}</div>`;
  if (mode === 'house') {
    const sel = V.sumikaPoke.filter(n => SPK(n));
    h += `<h2>住むポケモン（1〜4匹）</h2><div class="search" style="min-height:48px;margin-bottom:10px"><img src="${ICON('search')}" alt="" style="width:30px;height:30px"><input id="spq" type="text" value="${esc(V.sumikaQ || '')}" placeholder="ポケモンの名前でさがす" autocomplete="off"></div><div id="spres">${sPickRes()}</div>`;
    if (!sel.length) return h + `<div class="empty">ポケモンを選ぶと、住み心地が満点になる家具の組み合わせを出します。「街ごとのおすすめ」から4匹まとめて選ぶこともできます。</div>`;
    h += pokeCards(sel);
    const placed = V.sFurn.map(n => FUN[n]).filter(Boolean);
    const opt = optimize(sel, V.sFurn);
    const cur = sel.map(n => ({ n, ...comfort(SPK(n), placed) }));
    h += `<h2 style="margin-top:18px">おすすめの家具 <span class="muted" style="font-size:.7em;font-weight:400">${opt.list.reduce((a, x) => a + x.n, 0)}こで ${opt.full ? '全員満点' : `住み心地 ${opt.pct}%`}</span></h2>
      <div class="muted" style="margin-bottom:8px">少ない数で全員が満点になるように選んでいます。きゅうけい家具は1匹に1つずつ出しています。</div>
      ${opt.list.length ? `<div class="list">${opt.list.map(x => furnRow(x)).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="btn main" data-a="sPlan">このセットを計画に入れる</button><button class="btn" data-a="sPlace">置いたことにする</button></div>` : '<p class="muted">追加の家具はいりません。</p>'}
      <h3>おすすめどおりに置いたときの住み心地</h3>${scoreBars(opt.scores)}
      <h2 style="margin-top:18px">置いた家具 <span class="muted" style="font-size:.7em;font-weight:400">${placed.length}こ</span></h2>
      <div class="search" style="min-height:44px;margin-bottom:8px"><img src="${ICON('search')}" alt="" style="width:28px;height:28px"><input id="sfq" type="text" value="${esc(V.sFurnQ || '')}" placeholder="家具を足す（名前でさがす）" autocomplete="off"></div><div id="sfres">${sFurnRes(sel)}</div>
      ${placed.length ? `<div class="list">${placed.map(f => furnRow({ name: f.name, c: f.c, n: 1, for: sel.filter(n => fmatch(SPK(n), f) > 0 && usable(SPK(n), f)) }, true)).join('')}</div><button class="btn sm" data-a="sFurnClear" style="margin-top:8px">全部はずす</button>
      <h3>いまの住み心地</h3>${scoreBars(cur)}` : '<p class="muted">すでに家にある家具を足すと、残りのおすすめだけが出ます。</p>'}`;
    return h;
  }
  if (mode === 'town') {
    const town = V.sTown || TOWNS[0];
    const onlyOwn = V.sOwnOnly && Object.keys(S.owned).some(k => k.startsWith('p:'));
    h += `<div class="chips" style="margin-bottom:8px">${TOWNS.concat(['どの街でも']).map(t => `<button class="chip ${town === t ? 'on' : ''}" data-a="sTown" data-t="${esc(t)}">${esc(t === 'どの街でも' ? t : t.replace('の街', ''))} ${(RAW.pokemon || []).filter(p => SPK(p.name) && (t === 'どの街でも' ? !homeOf(p) : homeOf(p) === t)).length}</button>`).join('')}</div>
      <div style="margin-bottom:10px"><label class="chk"><input type="checkbox" data-a="sOwnOnly" ${V.sOwnOnly ? 'checked' : ''}><span>仲間になったポケモンだけ</span></label><label class="chk"><input type="checkbox" data-a="sMixEnv" ${V.sMixEnv ? 'checked' : ''}><span>好きな環境がちがってもまとめる（ひとり暮らしを減らす）</span></label></div>`;
    let pool = (RAW.pokemon || []).filter(p => SPK(p.name) && (town === 'どの街でも' ? !homeOf(p) : homeOf(p) === town));
    if (onlyOwn) pool = pool.filter(p => own('p:' + p.name));
    h += `<p class="muted">${town === 'どの街でも' ? 'どの街の生息地にも出てくるポケモンです。' : `「${esc(town)}」で出てくるポケモンです（その街だけの生息地に出るポケモン。ポケモンのくわしい画面で住む街を変えられます）。`}好きな環境が同じポケモンだけで組み、同じ系統・同じ生息地・好きなものがそろう相手を優先しています。</p>`;
    if (!pool.length) return h + '<div class="empty">この条件のポケモンはいません。</div>';
    const key = town + '|' + onlyOwn + '|' + !!V.sMixEnv + '|' + pool.length + '|' + JSON.stringify(S.home || {}).length;
    if (V.sGroupsKey !== key) { V.sGroups = makeGroups(pool, 4, !!V.sMixEnv); V.sGroupsKey = key; }
    h += `<div class="sgrid">${V.sGroups.map((G, i) => `<div class="card" style="padding:14px"><div class="row" style="justify-content:space-between"><b>${G.mem.length}匹の家 ${i + 1}</b><span class="tag ${/ばらばら/.test(G.env) ? 'warn' : ''}">環境：${esc(G.env)}</span></div>
      <div style="margin:6px 0;font-weight:700">${G.mem.map(p => `<span class="click" data-a="poke" data-n="${esc(p.name)}">${esc(p.name)}</span>`).join('・')}</div>
      ${G.tags.length || G.common.length ? `<div class="chips" style="margin-bottom:6px">${G.tags.map(t => `<span class="tag dlc">${esc(t)}</span>`).join('')}${G.common.length ? `<span class="tag">好き：${esc(G.common.join('・'))}</span>` : ''}</div>` : ''}
      <div class="muted">家具 ${G.opt.list.reduce((a, x) => a + x.n, 0)}こで${G.opt.full ? '全員満点' : `住み心地 ${G.opt.pct}%`}：${esc(G.opt.list.filter(x => x.c !== 'r').map(x => x.name).join('・'))}</div>
      <button class="btn sm main" style="margin-top:8px" data-a="sOpen" data-i="${i}">この家をくわしく見る</button></div>`).join('')}</div>`;
    return h;
  }
  /* 家具から */
  const fs = V.sumikaItems.map(n => FUN[n]).filter(Boolean);
  h += `<h2>家具を選ぶ</h2><div class="search" style="min-height:48px;margin-bottom:10px"><img src="${ICON('search')}" alt="" style="width:30px;height:30px"><input id="sfq" type="text" value="${esc(V.sFurnQ || '')}" placeholder="家具の名前" autocomplete="off"></div><div id="sfres">${sFurnRes(null)}</div>
    ${fs.length ? `<div class="list">${fs.map(f => `<div class="item"><div class="grow"><b>${esc(f.name)}</b> <span class="tag">${CATN[f.c]}</span><div class="muted">${esc(f.attrs.join('・'))}</div></div><button class="iconbtn" aria-label="はずす" data-a="sItem" data-n="${esc(f.name)}">×</button></div>`).join('')}</div>` : ''}`;
  if (fs.length) {
    const res = (RAW.pokemon || []).map(p => { const s = SPK(p.name); if (!s) return null; const m = fs.reduce((a, f) => a + (usable(s, f) && !disl(s, f) ? fmatch(s, f) : 0), 0); const bad = fs.filter(f => disl(s, f)).length; return { p, m, bad }; }).filter(x => x && x.m > 0 && !x.bad).sort((a, b) => b.m - a.m).slice(0, 80);
    h += `<h2>この家具をよろこぶポケモン</h2><div class="list">${res.map(x => `<div class="item"><div class="grow"><b class="click" data-a="poke" data-n="${esc(x.p.name)}">${esc(x.p.name)}</b> <span class="muted">一致 ${x.m}</span><div class="muted">${esc(homeOf(x.p) || 'どの街でも')}・${esc((x.p.env || []).join('・'))}</div></div><button class="btn sm" data-a="sPoke" data-n="${esc(x.p.name)}" data-go2="house">家に入れる</button></div>`).join('')}</div>`;
  }
  return h;
}
function sPickRes() {
  const sel = V.sumikaPoke, nq = norm(V.sumikaQ || '');
  const list = (RAW.pokemon || []).filter(p => SPK(p.name) && !sel.includes(p.name) && (!nq || norm(p.name).includes(nq))).slice(0, nq ? 40 : 0);
  return `${sel.length ? `<div class="chips" style="margin-bottom:8px">${sel.map(n => sPokeChip(n, 'sPoke', true)).join('')}</div>` : ''}${list.length ? `<div class="chips sec">${list.map(p => sPokeChip(p.name, 'sPoke', false)).join('')}</div>` : nq ? '<p class="muted">見つかりません</p>' : ''}<p class="muted">${sel.length}/4匹</p>`;
}
function sFurnRes(sel) {
  const nq = norm(V.sFurnQ || ''); if (!nq) return '';
  const have = V.sumikaMode === 'item' || V.sumikaMode === 'furn' ? V.sumikaItems : V.sFurn;
  const list = FU.filter(f => norm(f.name).includes(nq) && !have.includes(f.name)).slice(0, 12);
  return list.length ? `<div class="list" style="margin-bottom:10px">${list.map(f => `<button class="item click" style="text-align:left;width:100%" data-a="${sel ? 'sFurnAdd' : 'sItem'}" data-n="${esc(f.name)}"><div class="grow"><b>${esc(f.name)}</b> <span class="tag">${CATN[f.c]}</span><div class="muted">${esc(f.attrs.join('・'))}${sel ? '／一致：' + esc(sel.map(n => n + fmatch(SPK(n), f)).join(' ')) : ''}</div></div></button>`).join('')}</div>` : '<p class="muted">見つかりません</p>';
}
const sim = (a, b) => (a.likes || []).filter(l => (b.likes || []).includes(l)).length;

/* ========== 完了・ゴミ箱 ========== */
function viewDone() {
  const list = S.plans.filter(p => p.done && !p.deletedAt);
  return `<h1>完了した計画</h1>` + (list.length ? `<div class="list">${list.map(p => `<div class="item"><img class="th" src="${ICON('done')}" alt=""><div class="grow"><b>${esc(p.name)}</b><div class="muted">${p.rows.length}種類</div></div><button class="btn sm" data-a="reopen" data-id="${p.id}">元に戻す</button><button class="btn sm warn" data-a="deletePlan" data-id="${p.id}">消す</button></div>`).join('')}</div>` : `<div class="empty">完了した計画はありません。</div>`);
}
function viewTrash() {
  const lim = now() - 30 * 864e5;
  S.plans = S.plans.filter(p => !p.deletedAt || p.deletedAt > lim);
  const list = S.plans.filter(p => p.deletedAt);
  return `<h1>最近消した計画</h1><p class="muted">30日たつと自動で消えます。</p>` + (list.length ? `<div class="list">${list.map(p => `<div class="item"><img class="th" src="${ICON('trash')}" alt=""><div class="grow"><b>${esc(p.name)}</b><div class="muted">${fmtAgo(p.deletedAt)}に消した</div></div><button class="btn sm" data-a="restore" data-id="${p.id}">元に戻す</button><button class="btn sm warn" data-a="purge" data-id="${p.id}">完全に消す</button></div>`).join('')}</div>` : `<div class="empty">ありません。</div>`);
}

/* ========== 確認中のもの ========== */
const tbdItems = () => ITEMS.filter(i => i.official && (i.status === '確認中' || i.status === '自分で確認'));
const tbdCount = () => ITEMS.filter(i => i.official && i.status === '確認中').length;
function viewTbd() {
  const list = tbdItems();
  const left = list.filter(i => i.status === '確認中'), done = list.filter(i => i.status !== '確認中');
  const row = it => `<div class="item tbdrow">${imgTag(it)}<div class="grow"><b class="click" data-a="detail" data-n="${esc(it.name)}">${esc(it.name)}</b> <span class="tag">${esc(it.dlc)}</span>
    <div class="muted">${it.userNoRecipe ? 'レシピなし（拾うだけ）' : it.userMats ? '材料：' + esc(it.mats.map(([m, n]) => m + '×' + n).join('、')) : '材料：まだ'}${it.recipeGet ? '／レシピ：' + esc(it.recipeGet) : ''}${it.get ? '／入手：' + esc(it.get) : ''}</div></div>
    <div class="acts"><a class="btn sm" href="https://www.google.com/search?q=${encodeURIComponent('site:gamewith.jp ぽこあポケモン ' + it.name)}" target="_blank" rel="noopener">GameWithで開く</a>
    <button class="btn sm ${it.status === '確認中' ? 'main' : ''}" data-a="editMats" data-n="${esc(it.name)}">${it.status === '確認中' ? '材料を書く' : '直す'}</button>
    ${it.status === '確認中' ? `<button class="btn sm" data-a="noRecipe" data-n="${esc(it.name)}">レシピなし</button>` : `<button class="btn sm" data-a="dropOverride" data-n="${esc(it.name)}">もとに戻す</button>`}</div></div>`;
  return `<h1>確認中のもの</h1>
  <p class="muted">攻略大百科などにまだ材料が載っていないアイテムです。「GameWithで開く」で調べて、「材料を書く」で入れてください。拾うだけでクラフトできないものは「レシピなし」を押します。書いた内容はバックアップにも入ります。</p>
  ${left.length ? `<h2>まだのもの（${left.length}件）</h2><div class="list">${left.map(row).join('')}</div>` : '<div class="empty">全部書きこみました。</div>'}
  ${done.length ? `<h2 style="margin-top:18px">書きこんだもの（${done.length}件）</h2><div class="list">${done.map(row).join('')}</div>` : ''}`;
}

/* ========== 設定 ========== */
function viewSettings() {
  return `<h1>設定・バックアップ</h1>
  <section class="card sec"><h2>文字の大きさ</h2><div class="chips"><button class="chip ${S.settings.size !== 'large' ? 'on' : ''}" data-a="size" data-s="normal">ふつう</button><button class="chip ${S.settings.size === 'large' ? 'on' : ''}" data-a="size" data-s="large">大きい</button></div></section>
  <section class="card sec"><h2>えのぐの数</h2><label class="row">1パーツを塗るのに使うえのぐ：<input type="number" min="1" max="20" value="${S.settings.paintPerPart}" data-a="ppp" aria-label="1パーツのえのぐの数">こ</label><p class="muted">ゲームで実際の数がわかったら直してください。</p></section>
  <section class="card sec"><h2>進み具合でまとめて設定</h2><p class="muted">ポケモン・生息地・レシピを、進み具合に合わせてまとめてチェックします。</p><button class="btn main" data-a="setup">設定画面を開く</button></section>
  <section class="card sec"><h2>バックアップ</h2><p class="muted">最後のバックアップ：${fmtAgo(S.settings.lastBackup)}</p>
    <div class="row"><button class="btn main" data-a="backupFile">ファイルに保存</button><button class="btn" data-a="backupCopy">文字でコピー</button></div>
    <h3>読みこむ</h3><div class="row"><label class="btn" style="cursor:pointer">ファイルを選ぶ<input type="file" accept=".json,.txt,application/json" data-a="importFile" class="hide"></label><button class="btn" data-a="importPaste">文字を貼って読みこむ</button></div>
    <p class="muted">読みこむと、計画ごと・チェックごとに新しいほうを残して合わせます。</p></section>
  <section class="card sec"><h2>スマホ → パソコン</h2><p class="muted">スマホでつけたチェックをパソコンに移します。スマホで「パソコンに送る」→ LINEの自分用メモなどに貼る → パソコンの「文字を貼って読みこむ」に貼ります。</p><button class="btn" data-a="sendPC">パソコンに送る（スマホで押す）</button></section>
  <section class="card sec"><h2>自分で追加したアイテム</h2>${S.custom.length ? `<div class="list">${S.custom.map(c => `<div class="item">${imgTag(ITEM[c.name] || { name: c.name, cat: c.cat, custom: true })}<div class="grow"><b>${esc(c.name)}</b><div class="muted">${esc((c.mats || []).map(([m, n]) => m + '×' + n).join('、'))}</div></div><button class="btn sm" data-a="detail" data-n="${esc(c.name)}">開く</button></div>`).join('')}</div>` : '<p class="muted">まだありません。</p>'}<button class="btn" data-a="customNew" style="margin-top:8px">＋ アイテムを手で追加</button></section>
  <section class="card sec"><h2>データについて</h2><p>データ：${esc(RAW.coverage || '')}<br>版：${esc(RAW.version || '')}<br>アイテム ${ITEMS.length}件</p>${tbdCount() ? `<button class="btn" data-go="tbd" style="margin-bottom:8px">確認中のもの（${tbdCount()}件）を見る</button>` : ''}<p class="muted">新しいDLCが出たら、Claudeに「ぽこあクラフトのデータを更新して」と頼んでください。data.js を差しかえるだけで、作った計画はそのまま残ります。画像は攻略大百科のものを表示しています。</p></section>
  <section class="card sec"><h2>キーボード</h2><p class="muted">「/」：検索欄へ　Enter（計画の検索欄）：一番上を入れる　Esc：閉じる</p></section>`;
}

/* ========== パネル・モーダル ========== */
function detailPanel(name) {
  const it = ITEM[name]; if (!it) return '';
  const plans = activePlans();
  const t = targetPlan();
  const habs = (RAW.habitats || []).filter(h => (h.needs || []).some(([n]) => n === name));
  const likers = (RAW.pokemon || []).filter(p => it.likes && (p.likes || []).some(l => it.likes.includes(l)));
  const gp = it.slug ? 'https://toolz.gamepedia.jp/pocoapokemon/item/' + encodeURIComponent(it.slug) : 'https://toolz.gamepedia.jp/pocoapokemon/tools/material-calc';
  const gw = 'https://www.google.com/search?q=' + encodeURIComponent('site:gamewith.jp ぽこあポケモン ' + name);
  return `<div class="row" style="justify-content:space-between"><span class="muted" style="font-weight:700">アイテムのくわしい情報</span><button class="iconbtn" aria-label="閉じる" data-a="closePanel">×</button></div>
  <div class="row" style="margin:10px 0 12px;align-items:center">${imgTag(it, 'th lg')}<div class="grow"><h2 style="margin:0;font-size:1.3em">${esc(it.name)}</h2><div class="chips" style="margin-top:6px"><span class="tag">${esc(it.cat)}</span>${dlcTag(it)}${(it.tags || []).map(x => `<span class="tag">${esc(x)}</span>`).join('')}${it.parts ? `<span class="tag">塗れる：${it.parts}パーツ</span>` : ''}${it.custom ? '<span class="tag">自分で追加</span>' : ''}</div></div></div>
  <div class="row sec">
    <button class="btn ${own('i:' + name) ? 'main' : ''}" data-a="togOwn" data-k="i:${esc(name)}">${own('i:' + name) ? '✓ 持っている' : '持っていない'}</button>
    ${it.hasRecipe ? `<button class="btn ${own('r:' + name) ? 'main' : ''}" data-a="togOwn" data-k="r:${esc(name)}">${own('r:' + name) ? '✓ レシピ持っている' : 'レシピまだ'}</button>` : ''}
    ${!own('r:' + name) ? `<button class="btn" data-a="togOwn" data-k="w:${esc(name)}" style="color:#9F1239">${own('w:' + name) ? '♥ ほしい' : '♡ ほしい'}</button>` : ''}
  </div>
  <h3>${it.kind === 'food' ? '作り方' : '材料'}</h3>
  ${it.kind === 'food' && it.how ? `<p style="margin:0 0 4px">${esc(it.how)}</p>` : ''}
  ${(it.mats || []).length ? `<div style="line-height:1.9">${it.mats.map(([m, n]) => `${esc(m)} ×${n}${PROC[m] ? `<span class="muted">（${esc(PROC[m].how)}）</span>` : ''}`).join('<br>')}${it.yield > 1 ? `<div class="muted">1回のクラフトで${it.yield}こできます</div>` : ''}</div>` : `<p class="muted">${it.status === '確認中' ? 'まだ確かめられていません。ゲームのクラフト画面で見たら書きこんでください。' : 'クラフトでは作れません。'}</p>`}
  ${it.userMats ? '<p class="muted">※自分で書きこんだ材料です</p>' : ''}${it.dataStatus ? '<p class="muted">※攻略大百科で「確認中・推定」とされているデータです</p>' : ''}
  ${it.matConflict ? `<div class="note">正式データの材料と、前に書きこんだ材料がちがいます（書きこんだもの：${esc(it.matConflict.map(([m, n]) => m + '×' + n).join('、'))}）。いまは正式データを使っています。<button class="btn sm" data-a="dropOverride" data-n="${esc(name)}">書きこみを消す</button></div>` : ''}
  ${(() => { const ci = copyInfo(it); if (ci.ok === null) return ''; return `<h3>3Dプリンターでコピー</h3>${ci.ok ? `<p style="margin:0">${ci.cost ? '1こあたり：<b>' + esc(costText(ci.cost)) + '</b>' : '<span class="muted">コピー代はまだ書かれていません。プリンターの画面で見たら書いておくと、計画の材料に入ります。</span>'}</p><p class="muted" style="margin:4px 0">${esc(ci.hint)}</p><button class="btn sm" data-a="copyCost" data-n="${esc(name)}">${ci.cost ? 'コピー代を直す' : 'コピー代を書く'}</button>` : `<p class="muted" style="margin:0">${esc(ci.why)}</p>`}`; })()}
  ${(it.status === '確認中' || it.custom || it.userMats) ? `<button class="btn sm" data-a="editMats" data-n="${esc(name)}" style="margin-top:6px">材料を書きこむ・直す</button>` : ''}
  ${it.effect ? `<h3>効果</h3><p style="margin:0">${esc(it.effect)}</p>` : ''}
  ${it.recipeGet ? `<h3>レシピの入手方法</h3><p style="margin:0">${esc(it.recipeGet)}</p>` : ''}
  ${it.get ? `<h3>アイテムの入手方法</h3><p style="margin:0">${esc(it.get)}</p>` : ''}
  ${it.note ? `<p class="muted">${esc(it.note)}</p>` : ''}
  ${habs.length ? `<h3>この家具を使う生息地</h3><div class="chips">${habs.map(h => `<button class="chip" data-a="habitat" data-n="${esc(h.name)}">${esc(h.name)}</button>`).join('')}</div>` : ''}
  ${likers.length ? `<h3>このアイテムが好きなポケモン</h3><p style="margin:0">${likers.map(p => esc(p.name)).join('・')}</p>` : ''}
  ${canPlan(it) ? `<div class="card" style="margin-top:16px;padding:14px"><div class="row"><button class="btn main" data-a="addFromPanel" data-n="${esc(name)}">＋ 計画に入れる</button><label class="row muted">個数<input type="number" id="addQty" min="1" value="1"></label></div>
    <label class="row muted" style="margin-top:8px">入れる先 <select id="addTo">${plans.map(p => `<option value="${p.id}" ${p.id === t.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__new">＋ 新しい計画</option></select></label></div>` : ''}
  <div class="row" style="margin-top:14px;border-top:1.5px solid var(--line);padding-top:12px">${it.official ? `<a href="${gp}" target="_blank" rel="noopener">攻略大百科で見る</a>` : ''}<a href="${gw}" target="_blank" rel="noopener">GameWithで探す</a></div>
  <div class="row" style="margin-top:10px"><label class="btn sm" style="cursor:pointer">自分の画像を使う<input type="file" accept="image/*" class="hide" data-a="imgFile" data-n="${esc(name)}"></label>${S.img[name] ? `<button class="btn sm" data-a="imgClear" data-n="${esc(name)}">画像を元に戻す</button>` : ''}${it.custom ? `<button class="btn sm warn" data-a="customDel" data-n="${esc(name)}">このアイテムを消す</button>` : ''}</div>`;
}
function colPanel(type, name) {
  const c = type === '柄' ? (e => ({ name, get: e ? (e.group || '') + '／えのぐ：' + e.cost.map(([a, b]) => a + '×' + b).join('・') : '' }))(PATTERN[name]) : (((RAW.collections || {})[type] || []).find(x => x.name === name) || { name });
  const k = 'c:' + type + ':' + name;
  return `<div class="row" style="justify-content:space-between"><span class="muted" style="font-weight:700">${esc(type)}</span><button class="iconbtn" aria-label="閉じる" data-a="closePanel">×</button></div>
  <div class="row" style="margin:10px 0"><img class="th lg" src="${esc(c.img || catIcon(type))}" alt=""><h2 style="margin:0">${esc(name)}</h2></div>
  <button class="btn ${own(k) ? 'main' : ''}" data-a="togOwn" data-k="${esc(k)}">${own(k) ? '✓ 持っている' : '持っていない'}</button>
  <h3>入手方法</h3><p>${esc(c.get || '（データなし）')}</p>
  <a href="https://www.google.com/search?q=${encodeURIComponent('site:gamewith.jp ぽこあポケモン ' + name)}" target="_blank" rel="noopener">GameWithで探す</a>`;
}
function habPanel(name) {
  const h = (RAW.habitats || []).find(x => x.name === name); if (!h) return '';
  return `<div class="row" style="justify-content:space-between"><span class="muted" style="font-weight:700">生息地</span><button class="iconbtn" aria-label="閉じる" data-a="closePanel">×</button></div>
  <div class="row" style="margin:10px 0"><img class="th lg" src="${ICON('cat_seisokuchi')}" alt=""><div><h2 style="margin:0">${esc(h.name)}</h2><div class="chips" style="margin-top:6px">${dlcTag(h)}</div></div></div>
  <button class="btn ${own('h:' + name) ? 'main' : ''}" data-a="togOwn" data-k="h:${esc(name)}">${own('h:' + name) ? '✓ 作った' : 'まだ作っていない'}</button>
  <h3>来るポケモン</h3><p style="margin:0">${esc((h.pokemon || []).join('・'))}</p>
  <h3>必要なもの</h3>${h.tbd ? '<p class="muted">必要な家具はまだ確認中です。</p>' : ''}<div class="list">${(h.needs || []).map(([n, c, opt]) => ITEM[n] ? `<div class="item click" data-a="detail" data-n="${esc(n)}">${imgTag(ITEM[n], 'th sm')}<div class="grow"><b>${esc(n)}</b> ×${c}${opt ? ' <span class="tag">なくてもよい</span>' : ''}</div></div>` : `<div class="item"><img class="th sm" src="${ICON('cat_shizen')}" alt=""><div class="grow"><b>${esc(n)}</b> ×${c}${opt ? ' <span class="tag">なくてもよい</span>' : ''}</div></div>`).join('')}</div>
  <button class="btn main" style="margin-top:14px" data-a="habAdd" data-n="${esc(name)}">＋ 必要なものを計画に入れる</button>`;
}
function pokePanel(name) {
  const p = (RAW.pokemon || []).find(x => x.name === name); if (!p) return '';
  return `<div class="row" style="justify-content:space-between"><span class="muted" style="font-weight:700">ポケモン</span><button class="iconbtn" aria-label="閉じる" data-a="closePanel">×</button></div>
  <div class="row" style="margin:10px 0"><img class="th lg" src="${ICON('cat_pokemon')}" alt=""><h2 style="margin:0">${esc(p.name)}</h2></div>
  <button class="btn ${own('p:' + name) ? 'main' : ''}" data-a="togOwn" data-k="p:${esc(name)}">${own('p:' + name) ? '✓ 仲間になった' : 'まだ'}</button>
  ${p.types ? `<p class="muted">タイプ：${esc(p.types.join('・'))}</p>` : ''}${p.env && p.env.length ? `<h3>好きな環境</h3><p style="margin:0">${esc(p.env.join('・'))}</p>` : ''}
  ${(() => { const s = SPK(name); if (!s) return ''; return `<h3>すみか</h3><p style="margin:0">${esc(patLabel(s))}<br>きゅうけい：${esc(sizeLabel(s.size))}${s.perch ? '・とまり木OK' : ''}${s.face ? '・かおだしパネルOK' : ''}</p>${s.dis ? `<p style="margin:4px 0 0;color:#B42318;font-weight:700">苦手：${esc(s.dis)}</p>` : ''}
    <label class="row" style="margin-top:8px">住む街：<select data-a="sHome" data-n="${esc(name)}"><option value="__auto">${esc(p.town ? p.town + '（出てくる街）' : 'どの街でも')}</option>${TOWNS.map(t => `<option value="${esc(t)}" ${S.home && S.home[name] === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="" ${S.home && S.home[name] === '' ? 'selected' : ''}>どの街でも</option></select></label>`; })()}
  ${p.skills && p.skills.length ? `<h3>得意なこと</h3><p style="margin:0">${esc(p.skills.join('・'))}</p>` : ''}
  ${p.likes && p.likes.length ? `<h3>好きなもの</h3><p style="margin:0">${esc(p.likes.join('・'))}</p>` : ''}<button class="btn sm" style="margin-top:10px" data-a="sumikaFrom" data-n="${esc(p.name)}">このポケモンの家を考える</button>
  <h3>生息地</h3><div class="chips">${(p.habitats || []).map(h => `<button class="chip" data-a="habitat" data-n="${esc(h)}">${esc(h)}</button>`).join('')}</div>`;
}
function modal(html) { $('#modal').innerHTML = `<div class="overlay" style="justify-content:center" data-a="modalBg"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`; const f = $('#modal input,#modal select,#modal textarea'); if (f) f.focus(); }
function closeModal() { $('#modal').innerHTML = ''; }
function ask(title, body, okLabel, fn, danger) {
  modal(`<h2>${title}</h2><div style="margin-bottom:14px">${body}</div><div class="row" style="justify-content:flex-end"><button class="btn" data-a="mClose">やめる</button><button class="btn ${danger ? 'warn' : 'main'}" id="mOk">${okLabel}</button></div>`);
  $('#mOk').onclick = () => { closeModal(); fn(); };
}
function prompt2(title, label, value, fn, type = 'text') {
  modal(`<h2>${title}</h2><label style="display:block;margin-bottom:12px">${label}<br><input id="mIn" type="${type}" value="${esc(value)}" style="width:100%;margin-top:6px"></label><div class="row" style="justify-content:flex-end"><button class="btn" data-a="mClose">やめる</button><button class="btn main" id="mOk">決定</button></div>`);
  const go = () => { const v = $('#mIn').value; closeModal(); fn(v); };
  $('#mOk').onclick = go; $('#mIn').onkeydown = e => { if (e.key === 'Enter') go(); };
}

/* トースト */
let toastTimer;
function toast(msg, withUndo) {
  const el = $('#toast');
  el.innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${withUndo && undoSnap ? '<button data-a="undo">元に戻す</button>' : ''}</div>`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.innerHTML = ''; }, withUndo ? 6000 : 3000);
}

/* ========== 描画 ========== */
const VIEWS = { home: viewHome, plan: viewPlan, mats: viewMats, doble: viewDoble, zukan: viewZukan, sumika: viewSumika, done: viewDone, trash: viewTrash, settings: viewSettings, todo: viewTodo, prep: viewPrep, tbd: viewTbd };
function render() {
  document.documentElement.dataset.size = S.settings.size;
  const fn = VIEWS[V.route] || viewHome;
  const scroll = window.scrollY;
  const active = document.activeElement && document.activeElement.id;
  const pos = active && document.activeElement.selectionStart;
  $('#root').innerHTML = shell(fn());
  if (!$('#patlist')) { const dl = document.createElement('datalist'); dl.id = 'patlist'; dl.innerHTML = (RAW.patterns || []).map(n => `<option value="${esc(n.name || n)}">`).join(''); document.body.appendChild(dl); }
  if (V.panel) renderPanel();
  window.scrollTo(0, scroll);
  if (active && $('#' + active)) { const el = $('#' + active); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { } }
  if (V.route === 'home' && V.q) $('#gres').innerHTML = `<div class="card" style="margin-top:10px">${searchResultsHTML(searchAll(V.q), true)}</div>`;
}
function renderPanel() {
  const p = V.panel; let html = '';
  if (p.type === 'item') html = detailPanel(p.name);
  if (p.type === 'col') html = colPanel(p.colType, p.name);
  if (p.type === 'hab') html = habPanel(p.name);
  if (p.type === 'poke') html = pokePanel(p.name);
  $('#panel').innerHTML = html ? `<div class="overlay" data-a="panelBg"><aside class="panel" role="dialog" aria-modal="true">${html}</aside></div>` : '';
}
function go(route) { V.route = route; V.menu = null; V.openPal = null; location.hash = route; window.scrollTo(0, 0); render(); }

/* ========== 最初の設定 ========== */
function setupModal() {
  modal(`<h2>進み具合でまとめて設定</h2>
  <p class="muted">選んだ範囲を「持っている」にします。あとでずかんから1つずつ直せます。</p>
  <h3>ポケモン・生息地</h3><select id="suPoke" style="width:100%"><option value="">変えない</option><option value="本編">本編まで全部</option><option value="DLC1" selected>DLC第1弾（ブクブクうみぞこの街）まで全部</option><option value="DLC2">DLC第2弾まで全部</option></select>
  <h3>レシピ</h3><select id="suRecipe" style="width:100%"><option value="">変えない</option><option value="DLC1" selected>だいたい持っている（本編と第1弾を全部チェック）</option><option value="本編">本編だけだいたい持っている</option><option value="all">全部持っている</option></select>
  <p class="muted">レシピを「だいたい」にした場合は、あとでずかんの「レシピ」→「怪しいかも」で、運しだいで手に入るレシピだけを確かめられます。</p>
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-a="mClose">やめる</button><button class="btn main" id="mOk">まとめて設定する</button></div>`);
  $('#mOk').onclick = () => {
    const rank = { '本編': 0, 'Ver2': 1, 'DLC1': 1, 'DLC2': 2, 'Ver3': 2, 'イベント': 9 };
    const lp = $('#suPoke').value, lr = $('#suRecipe').value; snap(); let n = 0;
    if (lp) { const lim = rank[lp]; (RAW.pokemon || []).forEach(p => { if ((rank[p.dlc || '本編'] ?? 0) <= lim) { setOwn('p:' + p.name, true); n++; } }); (RAW.habitats || []).forEach(h => { if ((rank[h.dlc || '本編'] ?? 0) <= lim) { setOwn('h:' + h.name, true); n++; } }); }
    if (lr) { const lim = lr === 'all' ? 8 : rank[lr]; ITEMS.filter(i => i.hasRecipe).forEach(i => { if ((rank[i.dlc || '本編'] ?? 0) <= lim) { setRecipe(i.name, true); n++; } }); }
    S.settings.setupDone = true; save(); closeModal(); render(); toast(`${n}件を「持っている」にしました`, true);
  };
}

/* ========== 手で追加・材料の書きこみ ========== */
function matsEditor(title, name, cat, mats, onSave, isNew) {
  const allMats = [...new Set(Object.keys(MAT_USERS))].sort((a, b) => a.localeCompare(b, 'ja'));
  const rowsH = m => (m.length ? m : [['', 1]]).map(([a, b]) => `<div class="row me" style="margin-bottom:6px"><input type="text" list="matlist" value="${esc(a)}" placeholder="材料の名前" style="flex:1"><input type="number" min="1" value="${b}" aria-label="個数"></div>`).join('');
  modal(`<h2>${title}</h2>
  ${isNew ? `<label style="display:block">名前<br><input id="ceName" type="text" value="${esc(name)}" style="width:100%"></label>
  <label style="display:block;margin-top:8px">カテゴリ<br><select id="ceCat" style="width:100%">${['家具', 'ざっか', 'おくがい', 'べんり', 'たてもの', 'ブロック', 'キット', '料理', 'その他'].map(c => `<option ${c === cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` : `<p><b>${esc(name)}</b></p>`}
  <h3>材料（1回のクラフトあたり）</h3><div id="meRows">${rowsH(mats)}</div><button class="btn sm" id="meAdd">＋ 材料をふやす</button>
  <datalist id="matlist">${allMats.map(m => `<option value="${esc(m)}">`).join('')}</datalist>
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-a="mClose">やめる</button><button class="btn main" id="mOk">保存</button></div>`);
  $('#meAdd').onclick = () => $('#meRows').insertAdjacentHTML('beforeend', rowsH([['', 1]]));
  $('#mOk').onclick = () => {
    const m = [...document.querySelectorAll('#meRows .me')].map(r => [r.children[0].value.trim(), Math.max(1, parseInt(r.children[1].value) || 1)]).filter(x => x[0]);
    const nm = isNew ? $('#ceName').value.trim() : name; if (!nm) return;
    onSave(nm, isNew ? $('#ceCat').value : cat, m); closeModal();
  };
}

/* ========== 書き出し・読み込み・合わせる ========== */
async function packText(obj) {
  const json = JSON.stringify(obj);
  try {
    const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(new TextEncoder().encode(json)); w.close();
    const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    let s = ''; buf.forEach(b => s += String.fromCharCode(b)); return 'POKOA1Z:' + btoa(s);
  } catch (e) { return 'POKOA1:' + btoa(unescape(encodeURIComponent(json))); }
}
async function unpackText(t) {
  t = t.trim();
  if (t.startsWith('{')) return JSON.parse(t);
  if (t.startsWith('POKOA1Z:')) { const bin = atob(t.slice(8)); const u = Uint8Array.from(bin, c => c.charCodeAt(0)); const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(u); w.close(); return JSON.parse(new TextDecoder().decode(await new Response(ds.readable).arrayBuffer())); }
  if (t.startsWith('POKOA1:')) return JSON.parse(decodeURIComponent(escape(atob(t.slice(7)))));
  throw new Error('形式がちがいます');
}
function merge(inc) {
  if (!inc || !inc.plans) throw new Error('ぽこあクラフトのデータではありません');
  snap(); let pa = 0, pu = 0, oc = 0;
  inc.plans.forEach(ip => { const lp = planById(ip.id); if (!lp) { S.plans.push(ip); pa++; } else if ((ip.touchedAt || 0) > (lp.touchedAt || 0)) { Object.assign(lp, ip); pu++; } });
  Object.entries(inc.owned || {}).forEach(([k, v]) => { const l = S.owned[k]; if (!l || (v.t || 0) > (l.t || 0)) { S.owned[k] = v; oc++; } });
  (inc.custom || []).forEach(c => { const i = S.custom.findIndex(x => x.name === c.name); if (i < 0) S.custom.push(c); else if ((c.t || 0) > (S.custom[i].t || 0)) S.custom[i] = c; });
  Object.assign(S.matOverride, Object.fromEntries(Object.entries(inc.matOverride || {}).filter(([k]) => !S.matOverride[k])));
  Object.assign(S.home, Object.fromEntries(Object.entries(inc.home || {}).filter(([k]) => S.home[k] === undefined)));
  Object.assign(S.copyCost, Object.fromEntries(Object.entries(inc.copyCost || {}).filter(([k]) => !S.copyCost[k])));
  Object.assign(S.img, Object.fromEntries(Object.entries(inc.img || {}).filter(([k]) => !S.img[k])));
  if (inc.daily && inc.daily.date === S.daily.date) Object.assign(S.daily.done, inc.daily.done);
  buildItems(); save(); render();
  toast(`読みこみました：計画 追加${pa}・更新${pu}、チェック ${oc}件`, true);
}
function pendingSendCount() {
  const t = S.settings.lastSent || 0;
  return Object.values(S.owned).filter(v => v.t > t).length + S.plans.filter(p => p.touchedAt > t).length;
}
function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(t, label) {
  try { await navigator.clipboard.writeText(t); toast(label + 'をコピーしました'); }
  catch (e) { modal(`<h2>${label}</h2><p class="muted">下の文字を全部選んでコピーしてください。</p><textarea style="width:100%;height:160px" readonly>${esc(t)}</textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">閉じる</button></div>`); }
}
function resizeImage(file, cb) {
  const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); const s = 160; c.width = c.height = s; const g = c.getContext('2d'); const k = Math.min(s / img.width, s / img.height); const w = img.width * k, h = img.height * k; g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.drawImage(img, (s - w) / 2, (s - h) / 2, w, h); cb(c.toDataURL('image/jpeg', .85)); }; img.src = r.result; }; r.readAsDataURL(file);
}

/* ========== 操作 ========== */
function getRow(d) { const p = planById(d.p); return [p, p && p.rows.find(r => r.id === d.r)]; }
const A = {
  detail: d => { V.panel = { type: 'item', name: d.n }; renderPanel(); },
  habitat: d => { V.panel = { type: 'hab', name: d.n }; renderPanel(); },
  poke: d => { V.panel = { type: 'poke', name: d.n }; renderPanel(); },
  colDetail: d => { V.panel = { type: 'col', colType: d.type, name: d.n }; renderPanel(); },
  closePanel: () => { V.panel = null; $('#panel').innerHTML = ''; },
  add: d => { addItemToPlan(d.n, 1); render(); },
  addFromPanel: d => { const q = Math.max(1, parseInt($('#addQty').value) || 1); let to = $('#addTo').value; let p = to === '__new' ? newPlan() : planById(to); S.target = p.id; addItemToPlan(d.n, q, p); render(); },
  newPlan: () => prompt2('新しい計画', '計画の名前', `クラフト計画${S.plans.length + 1}`, v => { snap(); newPlan(v.trim() || undefined); save(); go('plan'); }),
  openPlan: d => { S.target = d.id; save(); V.planTab = 'list'; go('plan'); },
  selPlan: d => { S.target = d.id; save(); V.menu = null; render(); },
  planTab: d => { V.planTab = d.t; render(); if (d.t === 'search') setTimeout(() => $('#pq') && $('#pq').focus(), 0); },
  menu: d => { V.menu = V.menu === d.id ? null : d.id; render(); },
  renamePlan: d => { const p = planById(d.id); prompt2('名前を変える', '計画の名前', p.name, v => { if (v.trim()) { p.name = v.trim(); touch(p); save(); render(); } }); },
  copyPlan: d => { const p = planById(d.id); snap(); const c = JSON.parse(JSON.stringify(p)); c.id = uid(); c.name = p.name + 'のコピー'; c.createdAt = c.touchedAt = now(); c.matChecks = {}; c.rows.forEach(r => { r.id = uid(); r.made = 0; r.painted = 0; }); S.plans.push(c); S.target = c.id; save(); V.menu = null; render(); toast('計画をコピーしました', true); },
  completePlan: d => { const p = planById(d.id); snap(); p.done = true; touch(p); save(); V.menu = null; go('home'); toast(`「${p.name}」を完了にしました`, true); },
  reopen: d => { const p = planById(d.id); p.done = false; touch(p); save(); render(); },
  deletePlan: d => { const p = planById(d.id); ask('計画を消しますか？', `「${esc(p.name)}」を消します。30日以内なら「最近消した」から戻せます。`, '消す', () => { snap(); p.deletedAt = now(); if (S.target === p.id) S.target = null; save(); V.menu = null; render(); toast('計画を消しました', true); }, true); },
  restore: d => { const p = planById(d.id); p.deletedAt = null; p.done = false; touch(p); save(); render(); toast('元に戻しました'); },
  purge: d => ask('完全に消しますか？', 'もう元に戻せません。', '完全に消す', () => { S.plans = S.plans.filter(p => p.id !== d.id); save(); render(); }, true),
  videos: d => {
    const p = planById(d.id); V.menu = null;
    const draw = () => modal(`<h2>動画メモ（${esc(p.name)}）</h2><p class="muted">参考にした動画を登録すると、各行から選べます。</p><div class="list">${p.videos.map(v => `<div class="item"><div class="grow"><b>${esc(v.label)}</b><div class="muted" style="word-break:break-all">${esc(v.url)}</div></div><button class="btn sm warn" data-vdel="${v.id}">消す</button></div>`).join('') || '<p class="muted">まだありません。</p>'}</div>
      <h3>追加する</h3><input id="vLabel" type="text" placeholder="名前（例：カフェの作り方）" style="width:100%;margin-bottom:6px"><input id="vUrl" type="url" placeholder="https://www.youtube.com/watch?v=…" style="width:100%">
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">閉じる</button><button class="btn main" id="vAdd">追加</button></div>`);
    const bind = () => { draw(); $('#vAdd').onclick = () => { const u = $('#vUrl').value.trim(); if (!u) return; p.videos.push({ id: uid(), label: $('#vLabel').value.trim() || '動画' + (p.videos.length + 1), url: u }); touch(p); save(); bind(); render(); }; document.querySelectorAll('[data-vdel]').forEach(b => b.onclick = () => { p.videos = p.videos.filter(v => v.id !== b.dataset.vdel); touch(p); save(); bind(); render(); }); };
    bind();
  },
  qty: d => { const [p, r] = getRow(d); r.qty = Math.max(1, r.qty + Number(d.d)); r.made = Math.min(r.made, r.qty); r.painted = Math.min(r.painted || 0, r.made); touch(p); save(); render(); },
  qtyEdit: d => { const [p, r] = getRow(d); prompt2('個数', `${esc(r.item)} を何こ作りますか？`, r.qty, v => { const n = parseInt(v); if (n > 0) { r.qty = n; r.made = Math.min(r.made, n); r.painted = Math.min(r.painted || 0, r.made); touch(p); save(); render(); } }, 'number'); },
  made: d => { const [p, r] = getRow(d); const before = r.made; r.made = Math.max(0, Math.min(r.qty, r.made + Number(d.d))); r.painted = Math.min(r.painted || 0, r.made); if (r.made > before) { setItemOwned(r.item, true); setRecipe(r.item, true); } touch(p); save(); render(); if (rowDone(r) && r.made > before) toast(`${r.item} が終わりました`); },
  painted: d => { const [p, r] = getRow(d); r.painted = Math.max(0, Math.min(r.made, (r.painted || 0) + Number(d.d))); touch(p); save(); render(); },
  pal: d => { V.openPal = V.openPal && V.openPal.r === d.r && V.openPal.k === Number(d.k) ? null : { r: d.r, k: Number(d.k) }; render(); },
  palClose: () => { V.openPal = null; render(); },
  setColor: d => { const [p, r] = getRow(d); r.parts[d.k].color = d.c; touch(p); save(); render(); },
  partAdd: d => { const [p, r] = getRow(d); r.parts = r.parts || []; r.parts.push({ name: 'パーツ' + (r.parts.length + 1), color: '未定', pattern: '' }); V.openPal = { r: r.id, k: r.parts.length - 1 }; touch(p); save(); render(); },
  partDel: d => { const [p, r] = getRow(d); r.parts.splice(Number(d.k), 1); V.openPal = null; touch(p); save(); render(); },
  rowDup: d => { const [p, r] = getRow(d); snap(); const c = JSON.parse(JSON.stringify(r)); c.id = uid(); c.qty = 1; c.made = 0; c.painted = 0; c.parts.forEach(x => { x.color = '未定'; x.pattern = ''; }); p.rows.splice(p.rows.indexOf(r) + 1, 0, c); V.menu = null; touch(p); save(); render(); toast('色ちがいの行をふやしました', true); },
  rowMove: d => {
    const [p, r] = getRow(d); V.menu = null; const others = activePlans().filter(x => x.id !== p.id);
    modal(`<h2>ほかの計画へ移す</h2><div class="list">${others.map(o => `<button class="item click" style="text-align:left;width:100%" data-mv="${o.id}"><b>${esc(o.name)}</b></button>`).join('')}<button class="item click" style="text-align:left;width:100%" data-mv="__new"><b>＋ 新しい計画へ</b></button></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">やめる</button></div>`);
    document.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { snap(); const to = b.dataset.mv === '__new' ? newPlan() : planById(b.dataset.mv); p.rows = p.rows.filter(x => x.id !== r.id); to.rows.push(r); S.target = p.id; touch(p); touch(to); save(); closeModal(); render(); toast(`「${to.name}」へ移しました`, true); });
  },
  rowUp: d => { const [p, r] = getRow(d); const i = p.rows.indexOf(r); if (i > 0) { [p.rows[i - 1], p.rows[i]] = [p.rows[i], p.rows[i - 1]]; } V.menu = null; touch(p); save(); render(); },
  rowDown: d => { const [p, r] = getRow(d); const i = p.rows.indexOf(r); if (i < p.rows.length - 1) { [p.rows[i + 1], p.rows[i]] = [p.rows[i], p.rows[i + 1]]; } V.menu = null; touch(p); save(); render(); },
  rowSame: d => { const [p, r] = getRow(d); V.menu = null; if (!r.parts.length) { render(); return toast('パーツがありません'); } modal(`<h2>全部のパーツを同じ色に</h2><div class="chips">${PAINTS.map(c => `<button class="part" data-sc="${esc(c.name)}"><span class="sw" style="background:${c.hex}"></span>${esc(c.name)}</button>`).join('')}</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-a="mClose">やめる</button></div>`); document.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { r.parts.forEach(x => x.color = b.dataset.sc); touch(p); save(); closeModal(); render(); }); },
  rowCopyPrev: d => { const [p, r] = getRow(d); const open = p.rows.filter(x => !rowDone(x)); const i = open.indexOf(r); const prev = open[i - 1] || p.rows[p.rows.indexOf(r) - 1]; if (prev) { r.parts = JSON.parse(JSON.stringify(prev.parts)); } V.menu = null; touch(p); save(); render(); },
  rowMemo: d => {
    const [p, r] = getRow(d); V.menu = null; render();
    modal(`<h2>メモ・動画（${esc(r.item)}）</h2><label style="display:block">メモ<br><input id="rmMemo" type="text" value="${esc(r.memo)}" style="width:100%" placeholder="どこに置く、など"></label>
    <label style="display:block;margin-top:8px">参考にした動画<br><select id="rmVid" style="width:100%"><option value="">なし</option>${p.videos.map(v => `<option value="${v.id}" ${v.id === r.videoId ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
    <label style="display:block;margin-top:8px">動画の時間（例：2:15）<br><input id="rmT" type="text" value="${esc(r.t)}" style="width:100%"></label>
    <p class="muted">動画は計画の「…」→「動画メモ」で登録できます。</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-a="mClose">やめる</button><button class="btn main" id="mOk">保存</button></div>`);
    $('#mOk').onclick = () => { r.memo = $('#rmMemo').value; r.videoId = $('#rmVid').value; r.t = $('#rmT').value.trim(); touch(p); save(); closeModal(); render(); };
  },
  rowDel: d => { const [p, r] = getRow(d); snap(); p.rows = p.rows.filter(x => x.id !== r.id); V.menu = null; touch(p); save(); render(); toast(`${r.item} の行を消しました`, true); },
  matScope: d => { V.matScope = d.s; render(); },
  matSort: d => { V.matSort = d.s; render(); },
  matSel: (d, el) => { V.matSel[d.id] = el.checked; render(); },
  matCheck: (d, el) => { const p = targetPlan(); p.matChecks = p.matChecks || {}; if (el.checked) p.matChecks[d.k] = Number(d.n); else delete p.matChecks[d.k]; touch(p); save(); render(); },
  expand: d => { V.expand[d.m] = !V.expand[d.m]; render(); },
  zGroup: d => { V.zGroup = d.g; V.zSub = ZG[d.g][0]; V.zCat = ''; V.zDlc = ''; if (V.zFilter === 'suspect') V.zFilter = 'all'; render(); },
  zSub: d => { V.zSub = d.s; V.zCat = ''; V.zDlc = ''; if (V.zFilter === 'suspect' && d.s !== 'レシピ') V.zFilter = 'all'; render(); },
  zFilter: d => { V.zFilter = d.f; render(); },
  zDlc: d => { V.zDlc = d.d; render(); },
  zCat: d => { V.zCat = d.c; render(); },
  zToggle: d => { const k = d.k; const v = !own(k); if (k.startsWith('r:')) setRecipe(k.slice(2), v); else setOwn(k, v); save(); render(); },
  zMore: d => { const k = d.k; const [t, ...rest] = k.split(':'); if (t === 'i' || t === 'r') V.panel = { type: 'item', name: rest.join(':') }; else if (t === 'h') V.panel = { type: 'hab', name: rest.join(':') }; else if (t === 'p') V.panel = { type: 'poke', name: rest.join(':') }; else V.panel = { type: 'col', colType: rest[0], name: rest.slice(1).join(':') }; renderPanel(); },
  bulk: d => {
    const list = zFiltered(); if (!list.length) return;
    const v = d.v === '1';
    const cond = [V.zGroup, V.zSub, V.zDlc, V.zCat, { all: '', not: '持っていない', own: '持っている', wish: 'ほしい', suspect: '怪しいかも' }[V.zFilter], V.zQ ? `「${V.zQ}」` : ''].filter(Boolean).join('・');
    ask(`${list.length}件を「${v ? '持っている' : '持っていない'}」にしますか？`, `<p>条件：${esc(cond)}</p><p class="muted">${esc(list.slice(0, 6).map(e => e.name).join('、'))}${list.length > 6 ? ' ほか' : ''}</p><p class="muted">あとで「元に戻す」で戻せます。</p>`, 'まとめて変える', () => { snap(); list.forEach(e => { if (e.key.startsWith('r:')) setRecipe(e.name, v); else setOwn(e.key, v); }); save(); render(); toast(`${list.length}件を変えました`, true); });
  },
  togOwn: d => { const k = d.k; const v = !own(k); if (k.startsWith('r:')) setRecipe(k.slice(2), v); else setOwn(k, v); save(); renderPanel(); render(); },
  habAdd: d => { const h = (RAW.habitats || []).find(x => x.name === d.n); const p = targetPlan(); const miss = []; snap(); (h.needs || []).filter(x => !x[2]).forEach(([n, c]) => { if (ITEM[n] && (ITEM[n].craft || ITEM[n].status === '確認中')) { const same = p.rows.find(r => r.item === n && r.made < r.qty); if (same) same.qty += c; else p.rows.push({ id: uid(), item: n, qty: c, made: 0, painted: 0, parts: makeParts(ITEM[n]), memo: '', videoId: '', t: '' }); } else miss.push(n + '×' + c); }); touch(p); save(); V.panel = null; $('#panel').innerHTML = ''; render(); toast(`「${p.name}」に入れました${miss.length ? '（' + miss.join('・') + 'は自分で用意）' : ''}`, true); },
  habToPlan: () => modal(`<h2>生息地から入れる</h2><div class="list">${(RAW.habitats || []).map(h => `<button class="item click" style="text-align:left;width:100%" data-a="habitat" data-n="${esc(h.name)}"><img class="th sm" src="${ICON('cat_seisokuchi')}" alt=""><div class="grow"><b>${esc(h.name)}</b><div class="muted">${esc((h.pokemon || []).join('・'))}</div></div></button>`).join('')}</div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">閉じる</button></div>`),
  editMats: d => { const it = ITEM[d.n]; matsEditor('材料を書きこむ', it.name, it.cat, it.mats || [], (nm, cat, m) => { if (it.custom) { const c = S.custom.find(x => x.name === nm); c.mats = m; c.t = now(); } else S.matOverride[nm] = m; buildItems(); save(); render(); renderPanel(); toast('材料を保存しました'); }); },
  setHow: d => { const [p, r] = getRow(d); r.how = d.h; touch(p); save(); render(); },
  copyCost: d => {
    const c = Object.fromEntries(S.copyCost[d.n] || []);
    modal(`<h2>コピー代</h2><p class="muted">${esc(d.n)} を3Dプリンターで<b>1こ</b>コピーするのに使う数を書いてください。</p>
      <label class="row" style="margin-bottom:8px">ポケメタル <input id="cc1" type="number" min="0" value="${c['ポケメタル'] || 0}" style="width:90px"> こ</label>
      <label class="row" style="margin-bottom:12px">レアポケメタル <input id="cc2" type="number" min="0" value="${c['レアポケメタル'] || 0}" style="width:90px"> こ</label>
      <div class="row" style="justify-content:flex-end">${S.copyCost[d.n] ? '<button class="btn warn" id="ccDel">消す</button>' : ''}<button class="btn" data-a="mClose">やめる</button><button class="btn main" id="ccOk">保存</button></div>`);
    $('#ccOk').onclick = () => { const v = [['ポケメタル', +$('#cc1').value || 0], ['レアポケメタル', +$('#cc2').value || 0]].filter(([, n]) => n > 0); if (v.length) S.copyCost[d.n] = v; else delete S.copyCost[d.n]; S.copyCostT = now(); closeModal(); save(); render(); renderPanel(); toast('コピー代を保存しました'); };
    if ($('#ccDel')) $('#ccDel').onclick = () => { delete S.copyCost[d.n]; closeModal(); save(); render(); renderPanel(); };
  },
  noRecipe: d => { S.matOverride[d.n] = 'none'; buildItems(); save(); render(); toast(`${d.n} を「レシピなし」にしました`); },
  dropOverride: d => { delete S.matOverride[d.n]; buildItems(); save(); renderPanel(); render(); },
  customNew: () => matsEditor('アイテムを手で追加', V.planQ || V.q || '', '家具', [], (nm, cat, m) => { if (ITEM[nm]) return toast('同じ名前のアイテムがもうあります'); S.custom.push({ name: nm, cat, mats: m, dlc: '自分で追加', t: now() }); buildItems(); save(); render(); toast(`${nm} を追加しました`); V.panel = { type: 'item', name: nm }; renderPanel(); }, true),
  customDel: d => ask('このアイテムを消しますか？', '計画に入っている行は残ります。', '消す', () => { S.custom = S.custom.filter(c => c.name !== d.n); buildItems(); save(); V.panel = null; $('#panel').innerHTML = ''; render(); }, true),
  imgClear: d => { delete S.img[d.n]; save(); renderPanel(); render(); },
  daily: (d, el) => { S.daily.done[d.id] = el.checked; save(); render(); },
  dailyEdit: () => {
    const draw = () => { modal(`<h2>毎日やること</h2><div class="list">${S.daily.items.map(x => `<div class="item"><div class="grow">${esc(x.label)}</div><button class="btn sm warn" data-ddel="${esc(x.id)}">消す</button></div>`).join('')}</div><p class="muted">イベントは期間が終わると自動で消えます。</p><div class="row" style="margin-top:8px"><input id="dNew" type="text" placeholder="新しい項目" style="flex:1"><button class="btn main" id="dAdd">追加</button></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">閉じる</button></div>`);
      $('#dAdd').onclick = () => { const v = $('#dNew').value.trim(); if (v) { S.daily.items.push({ id: uid(), label: v }); save(); draw(); render(); } };
      document.querySelectorAll('[data-ddel]').forEach(b => b.onclick = () => { S.daily.items = S.daily.items.filter(x => x.id !== b.dataset.ddel); save(); draw(); render(); }); };
    draw();
  },
  setup: () => setupModal(),
  skipSetup: () => { S.settings.setupDone = true; save(); render(); },
  nagLater: () => { S.settings.backupNag = now(); save(); render(); },
  size: d => { S.settings.size = d.s; save(); render(); },
  backupFile: async () => { download(`pokoa-backup-${today()}.json`, JSON.stringify(S)); S.settings.lastBackup = now(); save(); render(); toast('バックアップを保存しました'); },
  backupCopy: async () => { await copyText(await packText(S), 'バックアップの文字'); S.settings.lastBackup = now(); save(); },
  importPaste: () => { modal(`<h2>文字を貼って読みこむ</h2><textarea id="impT" style="width:100%;height:160px" placeholder="ここに貼りつけ"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="mClose">やめる</button><button class="btn main" id="mOk">読みこむ</button></div>`); $('#mOk').onclick = async () => { try { const o = await unpackText($('#impT').value); closeModal(); merge(o); } catch (e) { toast('読みこめませんでした：' + e.message); } }; },
  sendPC: async () => { await copyText(await packText(S), 'パソコンに送る文字'); S.settings.lastSent = now(); save(); render(); },
  sMode: d => { V.sumikaMode = d.m; V.sFurnQ = ''; render(); },
  sTown: d => { V.sTown = d.t; render(); },
  sOwnOnly: () => { V.sOwnOnly = !V.sOwnOnly; render(); },
  sMixEnv: () => { V.sMixEnv = !V.sMixEnv; render(); },
  sOpen: d => { const G = V.sGroups[+d.i]; V.sumikaPoke = G.mem.map(p => p.name); V.sFurn = []; V.sumikaMode = 'house'; render(); window.scrollTo(0, 0); },
  sFurnAdd: d => { if (!V.sFurn.includes(d.n)) V.sFurn.push(d.n); V.sFurnQ = ''; render(); },
  sFurnDel: d => { V.sFurn = V.sFurn.filter(n => n !== d.n); render(); },
  sFurnClear: () => { V.sFurn = []; render(); },
  sPlace: () => { const o = optimize(V.sumikaPoke, V.sFurn); o.list.forEach(x => { if (!V.sFurn.includes(x.name)) V.sFurn.push(x.name); }); render(); toast('おすすめの家具を置いたことにしました'); },
  sPlan: () => { const o = optimize(V.sumikaPoke, V.sFurn); const t = targetPlan(); let ok = 0; const ng = []; o.list.forEach(x => { const it = ITEM[x.name]; if (it && canPlan(it)) { addItemToPlan(x.name, x.n, t); ok++; } else ng.push(x.name); }); save(); render(); toast(`「${t.name}」に${ok}種類入れました` + (ng.length ? `（入れられない：${ng.join('・')}）` : ''), true); },
  sHome: () => {},
  sumikaFrom: d => { V.sumikaMode = 'house'; V.sFurn = []; V.sumikaPoke = [d.n]; V.panel = null; $('#panel').innerHTML = ''; go('sumika'); },
  tbdList: () => go('tbd'),
  sPoke: d => { if (d.go2) { V.sumikaMode = d.go2; } const max = 4; const i = V.sumikaPoke.indexOf(d.n); if (i >= 0) V.sumikaPoke.splice(i, 1); else if (V.sumikaPoke.length < max) V.sumikaPoke.push(d.n); else toast(`${max}匹までです`); render(); },
  sItem: d => { const i = V.sumikaItems.indexOf(d.n); if (i >= 0) V.sumikaItems.splice(i, 1); else if (V.sumikaItems.length < 12) V.sumikaItems.push(d.n); render(); },
  undo: () => { $('#toast').innerHTML = ''; undo(); },
  mClose: () => closeModal(),
  modalBg: (d, el, e) => { if (e.target === el) closeModal(); },
  panelBg: (d, el, e) => { if (e.target === el) A.closePanel(); }
};
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const el = e.target.closest('[data-a]'); if (!el) { if (V.menu && !e.target.closest('.menu')) { V.menu = null; render(); } return; }
  const a = el.dataset.a;
  if (['matCheck', 'daily', 'matSel', 'importFile', 'imgFile', 'ppp'].includes(a)) return; // change で処理
  if (el.tagName === 'INPUT' && el.type === 'text') return;
  if (A[a]) { if (a !== 'modalBg' && a !== 'panelBg') e.stopPropagation(); A[a](el.dataset, el, e); }
});
document.addEventListener('change', e => {
  const el = e.target; const a = el.dataset && el.dataset.a; if (!a) return;
  if (a === 'matCheck' || a === 'daily' || a === 'matSel') return A[a](el.dataset, el);
  if (a === 'sHome') { S.home = S.home || {}; if (el.value === '__auto') delete S.home[el.dataset.n]; else S.home[el.dataset.n] = el.value; V.sGroupsKey = ''; save(); render(); renderPanel(); return; }
  if (a === 'ppp') { S.settings.paintPerPart = Math.max(1, parseInt(el.value) || 1); save(); return; }
  if (a === 'partName') { const [p, r] = getRow(el.dataset); r.parts[el.dataset.k].name = el.value.trim() || r.parts[el.dataset.k].name; touch(p); save(); render(); return; }
  if (a === 'setPattern') { const [p, r] = getRow(el.dataset); r.parts[el.dataset.k].pattern = el.value.trim(); touch(p); save(); render(); return; }
  if (a === 'importFile' && el.files[0]) { el.files[0].text().then(unpackText).then(merge).catch(err => toast('読みこめませんでした：' + err.message)); return; }
  if (a === 'imgFile' && el.files[0]) { resizeImage(el.files[0], url => { S.img[el.dataset.n] = url; save(); renderPanel(); render(); }); return; }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape') { if ($('#modal').innerHTML) closeModal(); else if (V.panel) A.closePanel(); else if (V.menu) { V.menu = null; render(); } return; }
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); const s = $('#pq') || $('#gq') || $('#zq'); if (s) s.focus(); else { go('home'); setTimeout(() => $('#gq').focus(), 0); } return; }
  if (e.key === 'Enter' && t.id === 'pq') { const r = searchAll(t.value); const top = r && (r.exact[0] || r.part[0] || r.usedIn[0]); if (top && (top.craft || top.status === '確認中' || top.kind === 'food')) { addItemToPlan(top.name, 1); V.planQ = ''; render(); setTimeout(() => $('#pq') && $('#pq').focus(), 0); } return; }
  if ((e.key === 'Enter' || e.key === ' ') && t.classList && t.classList.contains('zc')) { e.preventDefault(); A.zToggle(t.dataset); }
});
let inputTimer;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'gq') { V.q = t.value; clearTimeout(inputTimer); inputTimer = setTimeout(() => { $('#gres').innerHTML = V.q ? `<div class="card" style="margin-top:10px">${searchResultsHTML(searchAll(V.q), true)}</div>` : ''; }, 120); }
  if (t.id === 'pq') { V.planQ = t.value; clearTimeout(inputTimer); inputTimer = setTimeout(() => { $('#pres').innerHTML = searchResultsHTML(V.planQ ? searchAll(V.planQ) : null, true); }, 120); }
  if (t.id === 'zq') { V.zQ = t.value; clearTimeout(inputTimer); inputTimer = setTimeout(render, 250); }
  if (t.id === 'spq') { V.sumikaQ = t.value; clearTimeout(inputTimer); inputTimer = setTimeout(() => { const el = $('#spres'); if (el) el.innerHTML = sPickRes(); }, 150); }
  if (t.id === 'sfq') { V.sFurnQ = t.value; clearTimeout(inputTimer); inputTimer = setTimeout(() => { const el = $('#sfres'); if (el) el.innerHTML = sFurnRes(V.sumikaMode === 'furn' ? null : V.sumikaPoke); }, 150); }
  if (t.id === 'sq') { const r = searchAll(t.value, 10); $('#sres').innerHTML = r ? `<div class="list">${r.exact.concat(r.part).slice(0, 8).map(it => `<button class="item click" style="text-align:left;width:100%" data-a="sItem" data-n="${esc(it.name)}">${imgTag(it, 'th sm')}<b>${esc(it.name)}</b></button>`).join('')}</div>` : ''; }
});
document.addEventListener('paste', e => {
  if (!V.panel || V.panel.type !== 'item') return;
  const f = [...(e.clipboardData || {}).files || []].find(x => x.type.startsWith('image/'));
  if (f) { resizeImage(f, url => { S.img[V.panel.name] = url; save(); renderPanel(); render(); toast('画像を貼りつけました'); }); }
});
window.addEventListener('hashchange', () => { const r = location.hash.slice(1); if (r && r !== V.route && VIEWS[r]) { V.route = r; render(); } });
let lastNarrow = isNarrow();
window.addEventListener('resize', () => { if (isNarrow() !== lastNarrow) { lastNarrow = isNarrow(); render(); } });

/* ========== 起動 ========== */
load();
buildItems();
const h0 = location.hash.slice(1);
V.route = 'home';
if (h0 && VIEWS[h0] && h0 !== 'home') V.route = 'home';
location.hash = 'home';
render();
window.__pokoa = { packText, unpackText, merge, V: () => V, A: () => A, go, render, S: () => S, planTotals, searchAll, norm, ITEMS: () => ITEMS };
})();
