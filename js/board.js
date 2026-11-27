// 戦場：虹の床と、くすんだ床。アリアと精霊が、穢れだけを切り分ける
const Board = (() => {
  const $id = (s) => document.getElementById(s);
  const screen = $id('boardScreen');
  const cv = $id('boardCanvas');
  const g = cv.getContext('2d');
  const floatLayer = $id('floatLayer');
  const hintEl = $id('hint');
  const hintTextEl = $id('hintText');
  const subjEl = $id('boardSubject');
  const vignette = $id('vignette');
  const cmdMenu = $id('cmdMenu');
  const unitInfo = $id('unitInfo');
  const bannerEl = $id('phaseBanner');
  const skillEl = $id('skillName');
  const cutinEl = $id('cutin');
  const endBtn = $id('endTurn');
  const phaseLabel = $id('phaseLabel');
  const spiritBox = $id('skills');
  const guardianHud = document.createElement('div');
  guardianHud.id = 'guardianHud'; guardianHud.className = 'hidden'; screen.append(guardianHud);
  guardianHud.addEventListener('click', e => { e.stopPropagation(); if (!busy && !over) GuardianJourney.history(guardianHistory, cfg.guardian || (cfg.finale ? 'chrome' : undefined)); });

  // ---------- 画像 ----------
  const IMG = {}; let META = null;
  const PIC = {};
  const RAINBOW_FLOOR_ALPHA = 0.45;
  const FLOOR_AURAS = {};
  const ready = Promise.all([
    fetch('assets/tiles/meta.json').then(r => r.json()).then(m => {
      META = m;
      return Promise.all(Object.keys(m).map(k => new Promise(res => { const i = new Image(); i.onload = res; i.onerror = res; i.src = `assets/tiles/${k}.png`; IMG[k] = i; })));
    }),
    ...['aria', 'gran', 'gran_front', 'sword'].map(k => new Promise(res => { const i = new Image(); i.onload = res; i.onerror = res; i.src = `assets/img/${k}.png`; PIC[k] = i; })),
  ]);

  // ---------- 定数 ----------
  const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const FACING = [{ arrow: '↗', name: '右上' }, { arrow: '↘', name: '右下' }, { arrow: '↙', name: '左下' }, { arrow: '↖', name: '左上' }];
  const APPROACH = { front: '正面から', side: '側面から +10%', back: '背後から +25%' };
  const BLOCK = new Set(['sea_deep', 'sea_rough', 'rocks', 'mt_small', 'mt_mid', 'mt_big']);
  const OBST = new Set(['rocks', 'mt_small', 'mt_mid', 'mt_big']);
  // [基礎, LVごとの伸び]
  const GROW = {
    aria: { hp: [60, 10], atk: [18, 3.2], def: [8, 2.2], mov: 4, jump: 1, rng: [1, 1], h: 1.3 },
    chrome_human: { hp: [80, 10], atk: [26, 3.5], def: [12, 2.4], mov: 4, jump: 1, rng: [1, 1], h: 1.3 },
    gran: { hp: [70, 9], atk: [16, 2.8], def: [9, 2], mov: 5, jump: 9, rng: [1, 2], fly: true, h: 1.12 },
    ivy: { hp: [48, 7], atk: [15, 2.8], def: [6, 1.6], mov: 3, jump: 1, rng: [2, 3], h: 0.95 },
    spinel: { hp: [80, 10], atk: [14, 2.4], def: [13, 2.6], mov: 3, jump: 1, rng: [1, 1], h: 0.95 },
    king: { hp: [60, 8], atk: [18, 3.1], def: [8, 2], mov: 4, jump: 2, rng: [1, 3], h: 1.05 },
    mari: { hp:[44,7],atk:[13,2.5],def:[5,1.5],mov:4,jump:9,rng:[2,3],fly:true,h:.85 },
    vard: { hp: [80, 9], atk: [22, 3.2], def: [7, 1.6], mov: 3, jump: 1, rng: [1, 1], h: 1.05 },
    shade: { hp: [20, 5], atk: [9, 2.4], def: [3, 1.2], mov: 3, jump: 1, rng: [1, 1], h: 0.78 },
    thorn: { hp: [16, 4.5], atk: [9, 2.3], def: [2, 1.1], mov: 2, jump: 1, rng: [2, 3], h: 0.82 },
    lead: { hp: [22, 5], atk: [9, 2.3], def: [5, 1.8], mov: 2, jump: 1, rng: [1, 1], armor: 2, h: 0.82 },
    boss: { hp: [60, 14], atk: [12, 3], def: [5, 1.8], mov: 2, jump: 1, rng: [1, 2], h: 1.1 },
    membrane: { hp: [20, 5], atk: [9, 2.4], def: [3, 1.2], mov: 3, jump: 1, rng: [1, 2], h: 0.82 },
    chrome: { hp: [60, 24], atk: [14, 2.6], def: [4, 1.6], mov: 2, jump: 2, rng: [1, 2], h: 1.3 },
    noir: { hp: [36, 6], atk: [8, 1.6], def: [4, 1.2], mov: 4, jump: 1, rng: [1, 1], h: 0.7 },
    // 王の遣い兵（遭遇戦）。穢れではなく、黒く塗られた人間の兵。
    s_lance: { hp: [26, 6], atk: [10, 2.6], def: [5, 1.6], mov: 4, jump: 1, rng: [1, 1], h: 0.95 },
    s_sword: { hp: [22, 5.5], atk: [11, 2.7], def: [4, 1.3], mov: 5, jump: 1, rng: [1, 1], h: 0.95 },
    s_bow: { hp: [18, 4.5], atk: [10, 2.6], def: [3, 1.1], mov: 4, jump: 1, rng: [2, 3], h: 0.9 },
    s_heavy: { hp: [32, 7], atk: [10, 2.4], def: [8, 2.4], mov: 3, jump: 1, rng: [1, 1], armor: 2, h: 1.05 },
    s_cavalry: { hp: [26, 6], atk: [11, 2.7], def: [5, 1.5], mov: 6, jump: 1, rng: [1, 1], h: 1.05 },
    s_captain: { hp: [50, 10], atk: [13, 3], def: [7, 2], mov: 4, jump: 1, rng: [1, 2], h: 1.2 },
    villager: { hp: [60, 9], atk: [0, 0], def: [7, 2], mov: 0, jump: 0, rng: [1, 1], h: 0.85 },
  };
  // 遣い兵の姿は、いまある敵の絵を暗く塗って使う（兵の専用絵はない）。
  const SOLDIER_ART = { s_lance: 'lead', s_sword: 'shade', s_bow: 'thorn', s_heavy: 'lead', s_cavalry: 'membrane', s_captain: 'boss', villager: 'fisher' };
  const KIND_NAME = { aria: 'アリア', chrome_human: 'クロム', noir: 'ノアール', s_lance: '遣いの槍兵', s_sword: '遣いの剣兵', s_bow: '遣いの弓兵', s_heavy: '遣いの重装兵', s_cavalry: '遣いの騎兵', s_captain: '遣いの隊長', villager: '村の人', shade: '穢れの影', thorn: '茨の影', lead: '鉛の殻', boss: '穢れの核', membrane: '白い膜', chrome: 'クロム' };
  const SPIRITS = {
    gran: {
      name: 'グラン', color: '#3fb4c9', rgb: '110,205,240',
      summon: { name: '潮騒の帰還', desc: '降り立った周り2マスの穢れを押し流し、床を虹に染める', rad: 2 },
      enchant: { name: '深碧の刃', desc: '射程が2に。当てた場所から十字に虹が広がり、敵を押し流す' },
    },
    ivy: {
      name: 'アイビー', color: '#5fd07a', rgb: '130,230,150',
      summon: { name: '茨ほどき', desc: '周り3マスの穢れを縛り、1ターン動けなくする', rad: 3 },
      enchant: { name: '翠蔦の刃', desc: '当てた穢れを縛る。与えた傷の3割を癒す' },
    },
    spinel: {
      name: 'スピネル', color: '#ffd25e', rgb: '255,215,120',
      summon: { name: '黄金の傷の光', desc: '味方全員を癒し、2ターン守りを固める', rad: 2 },
      enchant: { name: '金継ぎの刃', desc: '鉛を一太刀で砕き、守りを無視して切る' },
    },
    king: {
      name: 'パレット王', color: '#b48cff', rgb: '200,160,255',
      summon: { name: '虹の尖塔', desc: '戦場すべての穢れを打ち、周り3マスを虹に染める', rad: 3 },
      enchant: { name: '虹彩の刃', desc: '攻撃+25%。当てた周り3×3を虹に染める' },
    },
  };
  SPIRITS.vard = { name: 'ヴァルド', color: '#f57965', rgb: '245,121,101',
    summon: { name: '憤怒の顕現', rad: 2, desc: '周り2マスへ咆哮。自身の攻撃+15〜55%、失ったHPが多いほど強い。3ターン同行' },
    enchant: { name: '紅角の刃', desc: '攻撃+15〜55%。失ったHPが多いほど怒りが攻撃力へ変わる。回復で上昇分も戻る' } };
  SPIRITS.mari = { name:'マリー',color:'#ffe08a',rgb:'255,224,138',
    summon:{name:'帰り道の羽音',rad:2,desc:'全味方に2ターン追い風（移動+1）。周り2マスを虹に戻す。3ターン同行'},
    enchant:{name:'渡りの羽',desc:'移動+1。命中した周り1マスを虹に戻す。追い風とは重複しない'} };
  const effMov=u=>u.mov+(u.windTurns>0||u.kind==='aria'&&u.enchant?.id==='mari'?1:0);
  const furyBonus = u => u.side === 'ally' && (u.kind === 'vard' || u.kind === 'aria' && u.enchant?.id === 'vard') ? Progression.furyPower(u.hp,u.mhp) : 1;
  const learnedForBattle=(id,route)=>Progression.learned(party,id,route).filter(s=>s.spirit!=='king'&&(!['vard','mari'].includes(s.spirit)||cfg?.spirits?.includes(s.spirit)));
  // 床の加護（割合 25% / 45% / 65%）
  const TIER = [
    { atk: 1, def: 1, sp: 0, regen: 0 },
    { atk: 1.1, def: 1, sp: 0, regen: 0 },
    { atk: 1.2, def: 1.15, sp: 1, regen: 0 },
    { atk: 1.3, def: 1.25, sp: 2, regen: 0.08 },
  ];
  const TIER_AT = [0.25, 0.45, 0.65];
  const ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];
  const SP_MAX = 12, COST_SUMMON = 6, COST_ENCHANT = 3, COST_PRAY = 2;
  const spCap = () => SP_MAX + GB.spMax;
  // 貫く技（line）だけ、透明の鞘などの共鳴軽減を受ける。
  const skillPay = skill => Math.max(1, skill.cost - (skill.line ? GB.flashCost || 0 : 0));

  // ---------- 仲間の記録（LV） ----------
  const PARTY_KEY = 'cr_party';
  function loadParty() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PARTY_KEY) || 'null'); } catch (e) {}
    if (!p || !p.aria) p = { aria: { lv: 1, exp: 0 }, spirits: {} };
    return fillParty(p);
  }
  function fillParty(p) {
    p.spirits = p.spirits || {};
    if (p.gold == null) p.gold = 0;
    p.items = p.items || { i_tea: 2 };
    p.owned = p.owned || [];
    p.equip = Object.assign({ blade: null, cloth: null, charm: null }, p.equip || {});
    p.stages = p.stages || {};
    Progression.migrate(p); reconcilePartyRewards(p); return p;
  }
  function reconcilePartyRewards(p) {
    // 初回のパーティ読込は戦場定義より先。全定義の読込後にだけ旧報酬を照合する。
    if (typeof BOARDS === 'undefined' || typeof FREE_STAGES === 'undefined' || typeof RESTORATION_STAGES === 'undefined' || typeof EQUIP === 'undefined') return [];
    return Progression.reconcileRewards(p,[...Object.values(BOARDS),...Object.values(FREE_STAGES),...Object.values(SIDE_QUESTS),...Object.values(RESTORATION_STAGES)],EQUIP);
  }
  // 装備の効果を合計する
  function gearBonus(equip) {
    const b = { atk: 0, def: 0, hp: 0, mov: 0, jump: 0, crit: 0, spMax: 0, spTurn: 0, spStart: 0, back: 0, enchantTurns: 0, summonTurns: 0, paintStep: 0, splash: 0, dullGuard: 0, killHeal: 0, evade: 0, rng: 0, flashCost: 0, regen: 0, killSp: 0 };
    Object.values(equip || {}).forEach(id => { const e = id && typeof EQUIP !== 'undefined' && EQUIP[id]; if (e) for (const k in e.fx) b[k] = (b[k] || 0) + e.fx[k]; });
    return b;
  }
  let GB = gearBonus(null);
  function saveParty() { try { localStorage.setItem(PARTY_KEY, JSON.stringify(party)); } catch (e) {} }
  let party = loadParty();
  function rec(kind) { if (kind === 'aria') return party.aria; if (kind === 'chrome_human') return party.chrome; if (kind === 'noir') return party.noir; return party.spirits[kind] || (party.spirits[kind] = { lv: party.aria.lv, exp: 0, bond: 0, uses: 0, training: { enchant: 0, summon: 0 } }); }
  const bondRank = id => Progression.rank(rec(id).bond);
  function gainBond(id, amount, use = false, route = null) {
    const r = rec(id), before = bondRank(id);
    r.bond += amount;
    if (use) { r.uses++; stats.bondUses[id] = (stats.bondUses[id] || 0) + 1; }
    stats.bondGains[id] = (stats.bondGains[id] || 0) + amount;
    const learned = route ? Progression.practice(party, id, route, amount) : [];
    if (route) {
      const gains = stats.trainingGains[id] || (stats.trainingGains[id] = { enchant: 0, summon: 0 });
      gains[route] += amount;
    }
    learned.forEach(s => stats.learned.push(s.id));
    if (learned.length) { Engine.toast('アリアが「' + learned.map(s => s.name).join('」「') + '」を覚えた！'); Audio2.sfx.levelup(); }
    if (bondRank(id) > before) {
      const u = live().find(o => o.kind === id);
      if (u) { const next = statsFor(id, u.lv); u.hp += next.mhp - u.mhp; Object.assign(u, next); }
    }
    saveParty();
  }

  // ---------- 状態 ----------
  let cfg = null, baseCfg = null, onDone = null;
  let cells = [], cellsFront = [], cellsOrder = [], cols = 0, rows = 0, units = [], uid = 1;
  // 視点はFFタクティクスと同じ。4方向のどれかへ90度ずつ回り、回るあいだだけ滑らかに動く。
  // viewRotation は確定した向き（入力や向きの計算に使う）、viewQ は表示中の角度（90度を1とした小数）。
  let viewRotation = 0, viewQ = 0, viewAnim = null;
  const defeatedSpirits = new Set();
  let tw = 80, th = 43, hStep = 18, ox = 0, oy = 0, W = 0, H = 0, dpr = 1;
  const cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
  // 指でつまむ拡大縮小（演出のカメラとは別の層）。画面座標 = 演出後の座標 × z + o
  const view = { z: 1, ox: 0, oy: 0 }, VIEW_MIN = 0.75, VIEW_MAX = 2.5;
  const fxp = [];
  const artEffects = [];
  let cutinCancel = null, cutinToken = 0;
  let shakeAnimation = null;
  let t0 = performance.now(), running = false, sess = 0, renderFrame = null;
  let turn = 0, phase = 'player', stage = 1, busy = false, over = false, paused = false;
  let sel = null, mode = 'idle', moveInfo = null, targets = null, targetCmd = null, hover = null, threat = null, menuSub = null, infoU = null;
  let sp = 0, skyCharges = 0, enchantUsed = false, renoirUsed = false, summonsThisTurn = 0, cp = 0, cpMax = 0;
  // パレット王の宝具「双彩の王笏」：1ターンに2体まで召喚できる（1体目の召喚では手番が残り、2体目の召喚か待機だけを選べる）。
  const hasRelic = () => typeof Progression.paletteRelic === 'function' && Progression.paletteRelic(Engine.unlocked());
  let region = null, drained = 0; // 国の色：敵のバリエーションと特性（regions.js）
  let rescueTurn = 0, awakened = 0; // 終章：ノアールの救援が入ったターンと、夜空に還った精霊の数
  let stats = null, difficulty = 'normal', tierA = 0, tierE = 0, ratioA = 0, ratioE = 0, kegIdx = 0, colorIdx = 0, totalFoes = 0;
  let hudReady = false;
  let guardianHistory = [];
  let guardianVoicePending = false;

  // 終了・やり直しをまたいで、古い戦闘の演出や行動を続けない。
  const cancelled = Symbol('battle cancelled');
  const pending = new Set();
  const runTask = (work) => work.catch(e => { if (e !== cancelled) throw e; });
  function cancelPending() { for (const cancel of [...pending]) cancel(); }
  function later(fn, ms) {
    const my = sess;
    const cancel = () => { clearTimeout(timer); pending.delete(cancel); };
    const timer = setTimeout(() => { pending.delete(cancel); if (my === sess && running) fn(); }, ms);
    pending.add(cancel);
    return cancel;
  }
  function wait(ms) {
    const my = sess;
    return new Promise((resolve, reject) => {
      const cancel = () => { clearTimeout(timer); pending.delete(cancel); reject(cancelled); };
      const timer = setTimeout(() => { pending.delete(cancel); if (my === sess && running) resolve(); else reject(cancelled); }, ms);
      pending.add(cancel);
    });
  }
  // 画面が隠れていても止まらないように（タブを切り替えたときなど）
  function tween(dur, fn) {
    const my = sess;
    return new Promise((res, reject) => {
      const s = performance.now();
      let frame, timer;
      const cancel = () => { cancelAnimationFrame(frame); clearTimeout(timer); pending.delete(cancel); reject(cancelled); };
      const next = () => { if (document.hidden) timer = setTimeout(step, 16); else frame = requestAnimationFrame(step); };
      const step = () => {
        if (my !== sess || !running) { cancel(); return; }
        const k = Math.min(1, (performance.now() - s) / dur); fn(k);
        if (k < 1) next(); else { pending.delete(cancel); res(); }
      };
      pending.add(cancel);
      next();
    });
  }

  // ---------- 盤 ----------
  const idx = (r, c) => r * cols + c;
  const cellAt = (r, c) => (r >= 0 && r < rows && c >= 0 && c < cols) ? cells[idx(r, c)] : null;
  const cellOf = (u) => cells[idx(u.r, u.c)];
  const live = () => units.filter(u => !u.dead && !u.hidden);
  const unitAt = (cell) => cell ? units.find(u => !u.dead && !u.hidden && u.r === cell.r && u.c === cell.c) : null;
  const dist = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
  const nb4 = (cell) => DIRS.map(([dr, dc]) => cellAt(cell.r + dr, cell.c + dc)).filter(Boolean);
  const nb8 = (cell) => { const o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const x = cellAt(cell.r + dr, cell.c + dc); if (x) o.push(x); } return o; };
  const pickOf = (arr) => arr[(Math.random() * arr.length) | 0];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ariaU = () => units.find(u => u.kind === 'aria' && !u.dead);
  // 終章：夜が戻るまで、クロムには刃が届かない
  const veiled = u => !!cfg?.finale && u.kind === 'chrome' && stage < 2;
  const foe = (a, b) => (a.side === 'ally' && b.side === 'enemy') || (a.side === 'enemy' && b.side === 'ally');
  const areaCells = (center, rad) => cells.filter(c => dist(c, center) <= rad);

  function buildCells(M, flat) {
    cells = [];
    const s1 = Math.random() * 9, s2 = Math.random() * 9;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let h = 0;
      if (!flat) {
        const n = (Math.sin(c * 0.62 + s1) + Math.cos(r * 0.57 - s2) + Math.sin((c - r) * 0.41 + s2 * 1.3)) / 3;
        const hv = (n + 1) / 2 * 0.86 + Math.random() * 0.14;
        h = hv > 1 - M.hills * 0.42 ? 2 : hv > 1 - M.hills ? 1 : 0;
      }
      cells.push({ r, c, h, t: pickOf(h === 2 ? M.high : h === 1 ? M.mid : M.low), walk: true, floor: 'neutral', prev: 'neutral', flipT: 0, sd: Math.random() * 100 });
    }
    if (flat) return;
    if (M.water) {
      let seeds = Math.round(cells.length * M.waterAmt / 3);
      while (seeds-- > 0) {
        let c = pickOf(cells.filter(x => x.h === 0 && x.t !== M.water)); if (!c) break;
        for (let k = 0; k < 3; k++) { c.t = M.water; c = pickOf(nb4(c).filter(x => x.h === 0)) || c; }
      }
    }
    let obs = Math.round(cells.length * M.obsAmt);
    while (obs-- > 0) pickOf(cells).t = pickOf(M.obstacles);
    if(cfg.regionalField && !cfg.tutorial && M.hills>0) for(const cell of cells){
      const shape=Regions.landform(region,cell.r,cell.c,rows,cols);
      if(shape) [cell.t,cell.h]=shape;
    }
  }
  function flood(start) {
    const seen = new Set([start]), q = [start];
    while (q.length) { const c = q.shift(); nb4(c).forEach(n => { if (!seen.has(n) && n.walk && Math.abs(n.h - c.h) <= 1) { seen.add(n); q.push(n); } }); }
    return seen;
  }
  // 手で描いた盤（陣取り戦）。ground は地形の文字、marks は旗・兵・土嚢の印の文字。どちらも行ごとの文字列。
  //   ground: . 平地  : 段（高さ1）  # 高台（高さ2）  , 浅瀬  ~ 深い海（通れない）  = 桟橋  r 岩  m 山  H 家  W 城壁
  //   marks : A 味方の本陣（アリアの初めの位置）  E 敵の本陣（隊長）  n 中立の旗  e 敵の旗  1〜9 兵の持ち場（隊長を除いた並び順）  s 土嚢
  const GROUND = { '.': ['land_flat', 0], ':': ['land_step', 1], '#': ['land_high', 2], ',': ['sea_shallow', 0], '~': ['sea_deep', 0], '=': ['sea_calm', 0], r: ['rocks', 0], m: ['mt_small', 0], H: ['land_flat', 0], W: ['land_flat', 0] };
  let layoutCamps = null;
  function layoutMap() {
    const L = cfg.layout, at = {}, slots = [];
    layoutCamps = { n: [], e: [] };
    cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ch = L.ground[r][c], [t, h] = GROUND[ch] || GROUND['.'], mk = L.marks[r][c];
      const cell = { r, c, h, t, walk: !BLOCK.has(t) && ch !== 'H' && ch !== 'W', floor: 'neutral', prev: 'neutral', flipT: 0, sd: (r * 37 + c * 61) % 100 };
      if (ch === 'H') cell.house = true;
      if (ch === 'W') cell.wall = true;
      if (ch === '=') cell.pier = true;
      if (mk === 's') cell.cover = true;
      if (mk === 'A' || mk === 'E') at[mk] = cell;
      if (mk === 'n' || mk === 'e') layoutCamps[mk].push(cell);
      if (mk >= '1' && mk <= '9') slots.push({ n: +mk, cell });
      cells.push(cell);
    }
    // 家と城壁は、まわりの地面の高さに建つ
    cells.forEach(c => { if (c.house || c.wall) c.h = Math.max(0, ...nb4(c).filter(n => !n.house && !n.wall && !OBST.has(n.t)).map(n => n.h)); });
    slots.sort((a, b) => a.n - b.n);
    layoutCamps.A = at.A; layoutCamps.E = at.E;
    const used = new Set([at.A, at.E]), plan = [];
    let i = 0;
    (cfg.enemies || []).forEach(e => { for (let k = 0; k < (e.n || 1); k++) {
      let cell = e.kind === 's_captain' ? at.E : slots[i++] && slots[i - 1].cell;
      // 持ち場が足りないときは、敵の本陣に近い空いた床へ
      if (!cell || (used.has(cell) && e.kind !== 's_captain')) cell = cells.filter(c => c.walk && !used.has(c)).sort((x, y) => dist(x, at.E) - dist(y, at.E))[0];
      used.add(cell); plan.push({ spec: e, cell });
    } });
    return { aria: at.A, enemies: plan };
  }
  function genMap() {
    if (cfg.layout) return layoutMap();
    layoutCamps = null;
    const M = Object.assign({ low: ['sea_flat', 'sea_calm'], mid: ['land_flat'], high: ['land_high'], water: null, waterAmt: 0, hills: 0.3, obstacles: ['rocks'], obsAmt: 0.04 }, cfg.map || {});
    const list = [];
    (cfg.enemies || []).forEach(e => { for (let i = 0; i < (e.n || 1); i++) list.push(e); });
    list.sort((a, b) => (b.kind === 'boss' || b.kind === 'chrome') - (a.kind === 'boss' || a.kind === 'chrome'));
    for (let tries = 0; tries < 160; tries++) {
      buildCells(M, tries >= 110);
      const relax = tries > 60 ? 2 : 0;
      const aCell = cellAt(rows - 2, Math.min(cols - 2, Math.floor(cols * 0.55)));
      const used = [aCell], plan = [];
      let ok = true;
      for (const spec of list) {
        const boss = spec.kind === 'boss' || spec.kind === 'chrome';
        const lim = boss ? (rows + cols) * 0.32 + 1 + relax : (rows + cols) * 0.62 + relax;
        const cand = cells.filter(c => !used.includes(c) && dist(c, aCell) >= (boss ? 6 : 4) - relax && c.r + c.c <= lim && used.every(u => dist(u, c) >= 2));
        if (!cand.length) { ok = false; break; }
        const cell = pickOf(cand); used.push(cell); plan.push({ spec, cell });
      }
      if (!ok) continue;
      used.forEach(c => [c, ...nb4(c)].forEach(x => { if (BLOCK.has(x.t)) x.t = pickOf(x.h === 2 ? M.high : x.h === 1 ? M.mid : M.low); }));
      cells.forEach(c => { c.walk = !BLOCK.has(c.t); });
      const seen = flood(aCell);
      if (!plan.every(p => seen.has(p.cell))) continue;
      if (seen.size < cells.filter(c => c.walk).length * 0.8) continue;
      return { aria: aCell, enemies: plan };
    }
    // 万一のとき：平らな盤に置く
    buildCells(M, true); cells.forEach(c => { c.t = M.low[0]; c.walk = true; });
    const aCell = cellAt(rows - 1, cols - 1);
    return { aria: aCell, enemies: list.map((spec, i) => ({ spec, cell: cells[(i * 3) % (cells.length - 1)] })) };
  }
  function initFloors(plan) {
    cells.forEach(c => { c.floor = c.prev = c.walk ? 'neutral' : 'none'; c.flipT = 0; });
    // 終章：はじめは盤のすべてが白い膜。夜空はノアールが連れてくる。
    if (cfg.finale) { cells.forEach(c => { if (c.walk) c.floor = c.prev = 'dull'; }); return; }
    const set = (c, f) => { if (c.walk) c.floor = c.prev = f; };
    areaCells(plan.aria, 2).forEach(c => set(c, 'rainbow'));
    plan.enemies.forEach(p => { if (p.spec.kind === 'chrome' || p.spec.phase === 1) return; areaCells(p.cell, p.spec.kind === 'boss' ? 2 : 1).forEach(c => set(c, 'dull')); });
    if (cfg.dullStart) {
      let n = Math.round(cells.length * cfg.dullStart / 4);
      while (n-- > 0) { const c = pickOf(cells.filter(x => x.walk && x.floor === 'neutral' && dist(x, plan.aria) > 3)); if (!c) break; [c, ...nb4(c)].forEach(x => { if (x.floor === 'neutral') set(x, 'dull'); }); }
    }
  }
  // 序章と終章には置かない。アリアの足元も空けて、最初の一歩を床の説明にしない。
  function placeGimmicks(plan) {
    if (!region || cfg.finale || cfg.tutorial || (cfg.map && cfg.map.gimmick === false) || typeof Regions === 'undefined' || !Regions.gimmickLayout) return;
    const spec = Regions.GIMMICKS[region];
    if (!spec) return;
    const avoid = new Set(areaCells(plan.aria, 2).map(c => idx(c.r, c.c)));
    const reachable=flood(plan.aria);
    const density=GameStudio.stage(cfg.id).density ?? 2;
    if(density===0)return;
    const pattern=Regions.gimmickLayout(region, cfg.id, rows, cols);
    const candidates=pattern.filter((_,i)=>density>1 || i%2===0);
    if(density===3) for(const t of pattern) candidates.push({...t,r:t.r-1});
    for (const t of candidates) {
      const c = cellAt(t.r, t.c);
      if (!c || !reachable.has(c) || avoid.has(idx(c.r, c.c)) || c.gimmick || c.camp || c.cover || c.beacon || c.decree || unitAt(c)) continue;
      c.gimmick = { id: spec.id, dir: t.dir || 0, cracked: false };
    }
  }
  function gimmickCaption() {
    const g = region && typeof Regions !== 'undefined' && Regions.GIMMICKS[region];
    if (!g || !cells.some(c => c.gimmick)) return '';
    return `床・${g.name}。${g.desc}`;
  }
  const gimmickQuiet = (c) => c && c.floor === 'rainbow' && c.gimmick && ['current', 'ember', 'vine', 'mist'].includes(c.gimmick.id);

  // ---------- 床を染める ----------
  function paint(c, f, delay = 0) {
    if (!c || !c.walk || c.floor === f) return false;
    c.prev = c.floor; c.floor = f; c.flipT = performance.now() + delay;
    return true;
  }
  function paintArea(center, rad, f, stagger = 70) {
    let n = 0;
    areaCells(center, rad).forEach(c => { if (paint(c, f, dist(c, center) * stagger)) n++; });
    if (n) refreshHud();
    return n;
  }
  function ratios() {
    let R = 0, D = 0, N = 0;
    cells.forEach(c => { if (!c.walk) return; N++; if (c.floor === 'rainbow') R++; else if (c.floor === 'dull') D++; });
    return { R: N ? R / N : 0, D: N ? D / N : 0 };
  }
  const tierOf = (x) => x >= TIER_AT[2] ? 3 : x >= TIER_AT[1] ? 2 : x >= TIER_AT[0] ? 1 : 0;
  const floorNames = () => cfg.inverted ? ['夜空', '白い膜'] : ['虹', 'くすみ'];
  const ownFloor = (u, c) => (u.side === 'ally' && c.floor === 'rainbow') || (u.side === 'enemy' && c.floor === 'dull');
  const oppFloor = (u, c) => (u.side === 'ally' && c.floor === 'dull') || (u.side === 'enemy' && c.floor === 'rainbow');

  // ---------- 配置計算 ----------
  function layout() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const narrow = matchMedia('(max-width: 820px), (max-height: 500px)').matches;
    const short = narrow && H <= 500 && W > H;
    screen.classList.toggle('compact', narrow);
    screen.classList.toggle('short', short);
    // 縦画面の余白は css/portrait.css の下帯（操作76+精霊50+情報60）と上のチップ列に合わせる。
    const portrait = narrow && !short;
    const bossBand = (cfg.guardian || cfg.finale) && !short;
    let top = portrait ? (bossBand ? 170 : 100) : (narrow ? 74 : 96) + (bossBand ? 44 : 0);
    const bottom = portrait ? 208 : (narrow ? 70 : 84);
    const availW = Math.max(80, narrow ? W - (short ? 340 : 12) : W - 60);
    const span = (cols + rows) / 2;
    // 縦のボス戦で盤が大きいとき、上の余白だけを縮めてマスが指で選べる大きさに保つ。下の操作帯は動かさない。
    if (portrait && bossBand && span > 0) {
      const need = 18 * (span * 0.54 + 1.05);
      const avail = H - top - bottom;
      if (avail < need) top = Math.max(128, top - (need - avail));
    }
    const availH = Math.max(60, H - top - bottom);
    frame = portrait ? { top, bottom } : null;
    tw = Math.min(availW / span, availH / (span * 0.54 + 1.05), 116);
    th = tw * 0.54; hStep = th * 0.44;
    updateOx();
    oy = top + (availH - span * th) / 2 + th / 2 + tw * 0.62;
  }
  // 縦長・横長の盤が回っても、盤の中心が画面の同じ場所に残るように
  function updateOx() { const k = Math.sin(viewQ * Math.PI / 2) ** 2; ox = W / 2 + (rows - cols) * (1 - 2 * k) * tw / 4; }
  const quarter = () => ((Math.round(viewQ) % 4) + 4) % 4;
  function viewCell(r, c) {
    if (viewQ !== viewRotation) {
      // 回っている途中：盤の中心を軸に、実際の角度で回す
      const a = viewQ * Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a), k = sn * sn;
      const rc = (rows - 1) / 2, cc = (cols - 1) / 2, dr = r - rc, dc = c - cc;
      return { r: dr * cs + dc * sn + rc * (1 - k) + cc * k, c: -dr * sn + dc * cs + cc * (1 - k) + rc * k };
    }
    if (viewRotation === 1) return { r: c, c: rows - 1 - r };
    if (viewRotation === 2) return { r: rows - 1 - r, c: cols - 1 - c };
    if (viewRotation === 3) return { r: cols - 1 - c, c: r };
    return { r, c };
  }
  const viewDir = dir => (dir + quarter()) % 4;
  const worldDir = dir => (dir - viewRotation + 4) % 4;
  const facingOf = dir => FACING[viewDir(dir)];
  const viewDepth = cell => { const p = viewCell(cell.r, cell.c); return p.r + p.c; };
  function orderCells() {
    cellsOrder = cells.slice().sort((a, b) => viewDepth(a) - viewDepth(b) || viewCell(a.r, a.c).c - viewCell(b.r, b.c).c);
    cellsFront = cellsOrder.slice().reverse();
    decor.sort((a, b) => viewDepth(a) - viewDepth(b));
    decor.forEach(d => { d.back = viewDepth(d) < (cols + rows - 2) / 2; });
  }
  const base = (r, c) => { const p = viewCell(r, c); return { x: ox + (p.c - p.r) * tw / 2, y: oy + (p.c + p.r) * th / 2 }; };
  function topOf(cell) { const b = base(cell.r, cell.c); return { x: b.x, y: b.y - cell.h * hStep }; }
  const toScreen = (x, y) => ({ x: ((x - cam.x) * cam.z + cam.x) * view.z + view.ox, y: ((y - cam.y) * cam.z + cam.y) * view.z + view.oy });
  const toWorld = (x, y) => { const vx = (x - view.ox) / view.z, vy = (y - view.oy) / view.z; return { x: (vx - cam.x) / cam.z + cam.x, y: (vy - cam.y) / cam.z + cam.y }; };
  // 盤が画面の外へ飛んでいかないよう、画面の真ん中に盤のどこかが残る範囲へ収める。
  function clampView() {
    view.z = Math.max(VIEW_MIN, Math.min(VIEW_MAX, view.z));
    if (Math.abs(view.z - 1) < 0.04) view.z = 1;
    if (view.z === 1) { view.ox = view.oy = 0; return; }
    const fit = (o, size) => Math.min(Math.max(o, size * 0.5 - size * view.z), size * 0.5);
    view.ox = fit(view.ox, W); view.oy = fit(view.oy, H);
  }
  function zoomView(z, cx, cy) {
    const qx = (cx - view.ox) / view.z, qy = (cy - view.oy) / view.z;
    view.z = Math.max(VIEW_MIN, Math.min(VIEW_MAX, z));
    view.ox = cx - qx * view.z; view.oy = cy - qy * view.z;
    clampView();
  }
  function resetView() { view.z = 1; view.ox = view.oy = 0; viewManual = false; }
  // 縦のスマホでは、仲間を選んでいるあいだ、その仲間が空いている所（上のチップと下の操作帯・行動メニューのあいだ）の
  // 真ん中に来るよう盤を動かす。盤の大きさ（倍率）は変えない。選んでいなければ、盤の全体を元の位置に戻す。
  // 2本指でつまんだらその倍率と位置を優先し、次の仲間を選ぶと自動に戻る。動きを減らす設定では動かさない。
  let frame = null, viewManual = false, autoT = 0;
  function autoView() {
    if (!frame || viewManual || reducedMotion() || pinch) return null;
    if (over || phase !== 'player' || !sel || sel.dead) return { z: 1, ox: 0, oy: 0 };
    if (mode === 'acting') return 'keep';
    const p = unitXY(sel), cx = p.x, cy = p.y - tw * (sel.hgt || 1) * 0.5;
    // 下は操作帯、行動メニューが出ていればその上まで
    const menuTop = cmdMenu.classList.contains('hidden') ? H : cmdMenu.offsetTop;
    const y0 = frame.top, y1 = Math.max(y0 + 40, Math.min(H - frame.bottom, menuTop - 8));
    return { z: 1, ox: W / 2 - cx, oy: (y0 + y1) / 2 - cy };
  }
  // 寄せの途中を飛ばして、いまの目標の位置へすぐ置く（画面の向きや大きさが変わったとき）
  function settleView() {
    const goal = autoView();
    if (goal && goal !== 'keep') { view.z = goal.z; view.ox = goal.ox; view.oy = goal.oy; }
    autoT = 0;
  }
  function easeView(now) {
    const dt = Math.min(100, now - (autoT || now)); autoT = now;
    const goal = autoView();
    if (!goal || goal === 'keep') return;
    const k = 1 - Math.exp(-dt / 110);
    view.z += (goal.z - view.z) * k; view.ox += (goal.ox - view.ox) * k; view.oy += (goal.oy - view.oy) * k;
    if (Math.abs(goal.z - view.z) < 0.002 && Math.abs(goal.ox - view.ox) < 0.3 && Math.abs(goal.oy - view.oy) < 0.3) { view.z = goal.z; view.ox = goal.ox; view.oy = goal.oy; }
  }
  const reducedMotion = () => document.documentElement.dataset.motion === 'reduced';
  // 指で遊ぶ画面（マウスもキーボードもない）では、右クリックやEscの案内を出さない
  const touchUI = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
  function focus(x, y, z = 1.15) { cam.tx = x; cam.ty = y; cam.tz = reducedMotion() ? 1 : z; }
  function unfocus() { cam.tz = 1; }

  function unitXY(u, now = performance.now()) {
    let x, y;
    if (u.mv) { x = u.mv.x; y = u.mv.y; } else { const p = topOf(cellAt(u.r, u.c)); x = p.x; y = p.y; }
    if (u.lunge) {
      const k = (now - u.lunge.t0) / u.lunge.dur;
      if (k >= 1) u.lunge = null; else { const e = Math.sin(Math.PI * Math.min(1, k * 1.15)); x += u.lunge.dx * e; y += u.lunge.dy * e; }
    }
    if (u.knock) {
      const k = (now - u.knock.t0) / 320;
      if (k >= 1) u.knock = null; else { const e = Math.sin(Math.PI * k) * (1 - k); x += u.knock.dx * e + Math.sin(k * 40) * 3 * (1 - k); y += u.knock.dy * e; }
    }
    return { x, y };
  }
  function pick(sx, sy, touch = false) {
    const { x: mx, y: my } = toWorld(sx, sy);
    // 床：上面に加えて、段の側面も「その床」として拾う（手前から順に）
    let tile = null;
    for (const c of cellsFront) {
      const p = topOf(c), yb = base(c.r, c.c).y;
      const yy = Math.max(p.y, Math.min(yb, my));
      if (Math.abs(mx - p.x) / (tw / 2) + Math.abs(my - yy) / (th / 2) <= 1) { tile = c; break; }
    }
    let hitUnit = null;
    const us = live().sort((a, b) => viewDepth(b) - viewDepth(a));
    for (const u of us) {
      const p = unitXY(u), hw = tw * (touch ? 0.3 : 0.22), top = p.y - tw * u.hgt * 0.9;
      if (mx > p.x - hw && mx < p.x + hw && my > top && my < p.y + th * 0.2) { hitUnit = u; break; }
    }
    // 指は細い床の端を外しやすい。光っている床（移動先・対象）の縁の近くに触れたら、そちらを選ぶ（人の体に触れたときは、その人を優先）。
    // 光っていない床の真ん中に触れたときは、そのまま（行けない理由を知らせるため）。
    const ok = !touch ? null : mode === 'selected' && sel && !sel.moved && moveInfo ? moveInfo.ends : mode === 'target' ? targets : null;
    if (ok && !hitUnit && !(tile && ok.has(idx(tile.r, tile.c)))) {
      let best = null, bd = 1.4;
      ok.forEach(id => {
        const c = cells[id], p = topOf(c), yb = base(c.r, c.c).y, yy = Math.max(p.y, Math.min(yb, my));
        const d = Math.abs(mx - p.x) / (tw / 2) + Math.abs(my - yy) / (th / 2);
        if (d < bd) { bd = d; best = c; }
      });
      if (best) tile = best;
    }
    const tid = tile ? idx(tile.r, tile.c) : -1;
    const uid = hitUnit ? idx(hitUnit.r, hitUnit.c) : -1;
    // 本人・味方・届く敵の体に触れたら、その者を選ぶ。
    // それ以外の体に隠れた移動先は、床を選べるようにしておく。
    if (hitUnit && mode === 'selected' && sel && (hitUnit === sel || hitUnit.side === 'ally' || attackTargets(sel).has(uid))) return cellOf(hitUnit);
    if (hitUnit && mode === 'target' && targets && targets.has(uid)) return cellOf(hitUnit);
    if (tile && mode === 'selected' && sel && !sel.moved && moveInfo && moveInfo.ends.has(tid)) return tile;
    if (tile && mode === 'target' && targets && targets.has(tid)) return tile;
    return hitUnit ? cellOf(hitUnit) : tile;
  }

  // ---------- 描画 ----------
  function diamond(x, y, w, h) { g.beginPath(); g.moveTo(x, y - h / 2); g.lineTo(x + w / 2, y); g.lineTo(x, y + h / 2); g.lineTo(x - w / 2, y); g.closePath(); }
  function sprite(name, x, y, alpha = 1, scale = 1) {
    const m = META[name], im = IMG[name]; if (!m || !im || !im.complete || alpha <= 0) return;
    const s = (tw / m.w) * 1.035 * scale;
    g.globalAlpha = alpha;
    g.drawImage(im, x - (m.w * s) / 2, y - m.vy * s, m.w * s, m.h * s);
    g.globalAlpha = 1;
  }

  function floorAura(x, y, amount, night = false) {
    if (amount <= 0) return;
    const key = night ? 'night' : 'rainbow';
    let im = FLOOR_AURAS[key];
    if (!im) {
      im = document.createElement('canvas'); im.width = 256; im.height = 139;
      const ctx = im.getContext('2d'), w = im.width, h = im.height;
      ctx.beginPath(); ctx.moveTo(w / 2, h * .01); ctx.lineTo(w * .99, h / 2);
      ctx.lineTo(w / 2, h * .99); ctx.lineTo(w * .01, h / 2); ctx.closePath();
      const color = night ? ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .6) : ctx.createLinearGradient(0, 0, w, h);
      const colors = night ? [[0, '#465ac8'], [1, '#141e5a']] : [[0, '#7fd7dd'], [.22, '#b6a6ec'], [.44, '#ecaac9'], [.65, '#f3d89b'], [.84, '#c3e3a3'], [1, '#9ce0c8']];
      colors.forEach(([at, c]) => color.addColorStop(at, c)); ctx.fillStyle = color; ctx.fill();
      if (!night) {
        const edge = ctx.createLinearGradient(0, h / 2, w, h / 2);
        edge.addColorStop(0, '#cab8f4'); edge.addColorStop(.5, '#f6ddb1'); edge.addColorStop(1, '#b2e2cf');
        ctx.strokeStyle = edge; ctx.lineWidth = 2.5; ctx.stroke();
      }
      FLOOR_AURAS[key] = im;
    }
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = (GameStudio.value('floorOpacity', RAINBOW_FLOOR_ALPHA * 100) / 100) * amount;
    g.drawImage(im, x - tw / 2, y - th / 2, tw, th); g.restore();
  }

  function render(now) {
    if (!running) return;
    const t = (now - t0) / 1000;
    if (reducedMotion()) cam.z = cam.tz = 1;
    if (viewAnim) {
      const k = Math.max(0, Math.min(1, (now - viewAnim.t0) / viewAnim.dur)), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      viewQ = k >= 1 ? viewRotation : viewAnim.from + (viewAnim.to - viewAnim.from) * e;
      if (k >= 1) viewAnim = null;
      updateOx(); orderCells(); showCompass();
    }
    cam.z += (cam.tz - cam.z) * 0.12; cam.x += (cam.tx - cam.x) * 0.12; cam.y += (cam.ty - cam.y) * 0.12;
    easeView(now);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(dpr * cam.z * view.z, 0, 0, dpr * cam.z * view.z, dpr * (view.z * cam.x * (1 - cam.z) + view.ox), dpr * (view.z * cam.y * (1 - cam.z) + view.oy));
    const inv = cfg.inverted;
    // 足元の影
    const bc = base((rows - 1) / 2, (cols - 1) / 2);
    const sh = g.createRadialGradient(bc.x, bc.y + th, 10, bc.x, bc.y + th, (cols + rows) * tw * 0.42);
    // 背景は #bgLayer にある章ごとの風景。影を薄くし、虹の光を柔らかく見せる。
    sh.addColorStop(0, inv ? 'rgba(0,0,10,.24)' : 'rgba(5,10,30,.18)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(-W, -H, W * 3, H * 3);
    drawDecor(true);

    fogVis = FOG() ? visibleSet() : null;
    const byCell = new Map();
    for (const u of units) {
      if (u.hidden || (fogVis && lurking(u, fogVis))) continue;
      if (u.dead && (!u.dieT || now - u.dieT > 950)) continue;
      const k = u.dk != null ? u.dk : idx(u.r, u.c);
      if (!byCell.has(k)) byCell.set(k, []);
      byCell.get(k).push(u);
    }
    const area = mode === 'target' && hover ? areaOf(targetCmd, hover) : null;
    const path = mode === 'selected' && sel && moveInfo && hover && moveInfo.ends.has(idx(hover.r, hover.c)) ? new Set(pathTo(moveInfo, idx(hover.r, hover.c))) : null;
    const atkSet = mode === 'selected' && sel ? attackTargets(sel) : null;
    for (const cell of cellsOrder) {
      drawCell(cell, t, now, area, path, atkSet);
      if (cell.beacon) drawBeacon(cell, t);
      if (cell.decree) drawDecree(cell, t);
      if (cell.camp) drawCamp(cell, t);
      const us = byCell.get(idx(cell.r, cell.c));
      if (us) us.forEach(u => drawUnit(u, t, now));
      if (cell.cover) drawCover(cell);
    }
    drawDecor(false);
    drawArtEffects(now);
    drawParticles();
    for (const u of units) if (!u.hidden && !u.dead && (!u.bornT || now - u.bornT > 300) && !(fogVis && lurking(u, fogVis))) {
      const p = unitXY(u, now);
      if (u.side === 'enemy') drawFacing(u, p);
      drawBar(u, p.x, p.y);
    }
    updateBar();
    // 穢れの気配
    if (Math.random() < 0.3) {
      const v = cells.filter(c => c.floor === 'dull');
      if (v.length) { const c = pickOf(v); const p = topOf(c); fxp.push({ k: 'smoke', x: p.x + (Math.random() - .5) * tw * 0.4, y: p.y - 4, vx: (Math.random() - .5) * 0.2, vy: -0.25 - Math.random() * 0.3, r: 2, a: inv ? 0.22 : 0.18, col: inv ? '235,240,255' : '20,12,24', life: 0, max: 3 }); }
    }
    if (Math.random() < 0.18 && !inv) {
      const v = cells.filter(c => c.floor === 'rainbow');
      if (v.length) { const c = pickOf(v); const p = topOf(c); fxp.push({ k: 'spark', x: p.x + (Math.random() - .5) * tw * 0.5, y: p.y - Math.random() * 6, vx: 0, vy: -0.3, r: 4, h: [190, 260, 320, 50, 150][(Math.random() * 5) | 0], life: 0, max: 1.2, nograv: true }); }
    }
    renderFrame = requestAnimationFrame(render);
  }

  function initBeacons(start) {
    if (!cfg.restoreBeacons) return;
    // Keep every objective reachable by a walking human, independent of random hills.
    const reachableCells = new Set([start]), queue = [start];
    for (let i = 0; i < queue.length; i++) for (const c of nb4(queue[i])) {
      if (c.walk && Math.abs(c.h - queue[i].h) <= 1 && !reachableCells.has(c)) { reachableCells.add(c); queue.push(c); }
    }
    const chosen = [];
    for (let n = 0; n < cfg.restoreBeacons; n++) {
      const candidates = [...reachableCells].filter(c => !chosen.includes(c) && dist(c, start) >= 3 && !unitAt(c));
      candidates.sort((a, b) => Math.min(dist(b, start), ...chosen.map(c => dist(b, c))) - Math.min(dist(a, start), ...chosen.map(c => dist(a, c))));
      const cell = candidates[0]; if (cell) { cell.beacon = n + 1; cell.beaconOn = false; chosen.push(cell); }
    }
    cfg.restoreBeacons = chosen.length;
  }
  // 布告の掲示板（遭遇戦の「たどり着く」目標）
  function drawDecree(c, t) {
    const p = topOf(c); g.save();
    g.fillStyle = '#2a1f38'; g.strokeStyle = '#e8c97a'; g.lineWidth = 2;
    g.fillRect(p.x - tw * .16, p.y - th * 1.05, tw * .32, th * .62); g.strokeRect(p.x - tw * .16, p.y - th * 1.05, tw * .32, th * .62);
    g.fillStyle = '#f3e3b0'; g.font = `bold ${Math.max(10, tw * .18)}px sans-serif`; g.textAlign = 'center'; g.fillText('令', p.x, p.y - th * .6);
    g.globalAlpha = reducedMotion() ? .45 : .35 + Math.sin(t * 2) * .15; g.beginPath(); g.ellipse(p.x, p.y, tw * .3, th * .27, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  function drawBeacon(c, t) {
    const p = topOf(c); g.save();
    g.strokeStyle = c.beaconOn ? '#adf0cf' : '#ffd696'; g.fillStyle = c.beaconOn ? '#153d32' : '#352642'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(p.x, p.y - th * .7); g.lineTo(p.x + tw * .14, p.y - th * .15); g.lineTo(p.x, p.y + th * .2); g.lineTo(p.x - tw * .14, p.y - th * .15); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = c.beaconOn ? '#d6ffea' : '#ffe9bd'; g.font = `bold ${Math.max(10, tw * .2)}px sans-serif`; g.textAlign = 'center'; g.fillText(c.beaconOn ? '✓' : c.beacon, p.x, p.y - th * .12);
    if (!c.beaconOn) { g.globalAlpha = reducedMotion() ? .4 : .35 + Math.sin(t * 2) * .15; g.beginPath(); g.ellipse(p.x, p.y, tw * .25, th * .23, 0, 0, Math.PI * 2); g.stroke(); }
    g.restore();
  }
  function drawCell(c, t, now, area, path, atkSet) {
    const b = base(c.r, c.c), x = b.x;
    const inv = cfg.inverted;
    let k = 1;
    if (c.flipT) { k = (now - c.flipT) / 480; if (k < 0) k = 0; if (k >= 1) { k = 1; c.flipT = 0; c.prev = c.floor; } }
    const lift = k > 0 && k < 1 ? -Math.sin(Math.PI * k) * th * 0.22 : 0;
    const y = b.y - c.h * hStep + lift;
    // 味方になっても地形素材は通常の床のまま。虹は上面の光として重ねる。
    const layer = (name, yy) => {
      if (!c.walk && (OBST.has(c.t) || c.t === name)) { sprite('dark_' + name, x, yy, 1 - ratioA * 0.9); sprite('crys_' + name, x, yy, ratioA * 0.9); }
      else sprite('dark_' + name, x, yy, 1);
    };
    const colName = OBST.has(c.t) ? 'land_flat' : c.t;
    for (let i = 0; i < c.h; i++) layer(colName, b.y - i * hStep + lift * (i / Math.max(1, c.h)));
    if (OBST.has(c.t) && c.h > 0) layer('land_flat', y);
    layer(c.t, y);
    const fogged = fogVis && !fogVis.has(idx(c.r, c.c));
    if (c.house || c.wall) { drawBuilding(c, x, y, fogged); return; }
    if (c.pier) drawPier(x, y);
    if (!c.walk) {
      if (!OBST.has(c.t)) { g.save(); diamond(x, y, tw * 0.98, th * 0.98); g.fillStyle = 'rgba(4,10,24,.42)'; g.fill(); g.strokeStyle = `rgba(120,170,220,${0.12 + 0.08 * Math.sin(t * 2 + c.sd)})`; g.lineWidth = 1; g.stroke(); g.restore(); }
      if (fogged) drawFog(c, x, y, t, 0.72);
      return;
    }
    // 床の色
    const wDull = c.floor === 'dull' ? k : c.prev === 'dull' ? 1 - k : 0;
    const wRain = c.floor === 'rainbow' ? k : c.prev === 'rainbow' ? 1 - k : 0;
    if (!inv) {
      if (wDull > 0) {
        g.save(); diamond(x, y, tw * 0.99, th * 0.99);
        g.globalAlpha = wDull; g.globalCompositeOperation = 'color'; g.fillStyle = '#6f6458'; g.fill();
        g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(30,22,28,.34)'; g.fill();
        g.clip();
        for (let i = 0; i < 3; i++) {
          const bx = x + Math.sin(c.sd + i * 2.1) * tw * 0.22, by = y + Math.cos(c.sd * 1.7 + i) * th * 0.2, br = tw * (0.12 + 0.05 * Math.sin(t * 0.7 + i + c.sd));
          const gr = g.createRadialGradient(bx, by, 0, bx, by, br); gr.addColorStop(0, 'rgba(40,30,34,.45)'); gr.addColorStop(1, 'rgba(40,30,34,0)');
          g.fillStyle = gr; g.fillRect(bx - br, by - br, br * 2, br * 2);
        }
        g.restore();
      } else if (wRain <= 0) {
        g.save(); diamond(x, y, tw * 0.98, th * 0.98); g.fillStyle = 'rgba(10,16,34,.12)'; g.fill(); g.restore();
      }
      if (wRain > 0) {
        // 虹の光は再利用し、毎フレーム・全マスでグラデーションを作り直さない。
        floorAura(x, y, wRain);
        const sw = (t * 0.55 + (c.c + c.r) * 0.13) % 3.2;
        if (sw < 1) { g.save(); diamond(x, y, tw, th); g.clip(); const gx = x - tw + sw * tw * 2; const gr = g.createLinearGradient(gx - 30, y, gx + 30, y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,241,215,${0.09 * wRain})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - tw, y - th, tw * 2, th * 2); g.restore(); }
      }
    } else {
      // 終章：味方の床は夜空、敵の床は白い膜
      g.save(); diamond(x, y, tw * 0.99, th * 0.99);
      g.fillStyle = `rgba(2,3,9,${0.5 - wRain * 0.38})`; g.fill();
      floorAura(x, y, wRain, true);
      if (wDull > 0) { const gr = g.createLinearGradient(x - tw / 2, y - th / 2, x + tw / 2, y + th / 2); gr.addColorStop(0, `rgba(250,250,255,${0.78 * wDull})`); gr.addColorStop(1, `rgba(210,220,238,${0.6 * wDull})`); g.fillStyle = gr; g.fill(); }
      g.restore();
      if (wRain > 0) drawStars(c, x, y, t, wRain);
    }
    // 霧は範囲の色より先に塗る（霧の中でも、歩ける床と狙える敵の光が見えるように）
    if (fogVis) { if (fogged) drawFog(c, x, y, t, 0.8); else if (nb4(c).some(n => !fogVis.has(idx(n.r, n.c)))) drawFog(c, x, y, t, 0.22); }
    // 範囲
    const id = idx(c.r, c.c);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    if (mode === 'selected' && moveInfo && moveInfo.ends.has(id)) tint(x, y, '120,215,255', (fogged ? 0.3 : 0.14) + 0.04 * pulse, 0.95, true);
    // 移動力の内側なのに行けない床（段差・敵にさえぎられている）は、小さな×で示す。霧の中は示さない。
    else if (mode === 'selected' && moveInfo && sel && !sel.moved && !fogged && dist(c, sel) <= effMov(sel) && dist(c, sel) > 0 && !moveInfo.d.has(id) && !unitAt(c)) {
      g.save(); g.globalAlpha = 0.55; g.strokeStyle = '#ffb3a8'; g.lineWidth = Math.max(1.2, tw * 0.025); const k = tw * 0.08;
      g.beginPath(); g.moveTo(x - k, y - k * 0.54); g.lineTo(x + k, y + k * 0.54); g.moveTo(x + k, y - k * 0.54); g.lineTo(x - k, y + k * 0.54); g.stroke(); g.restore();
    }
    if (threat && threat.ends.has(id)) tint(x, y, '255,120,150', 0.13, 0.35);
    if (dangerOn && dangerSet && dangerSet.has(id)) tint(x, y, '255,90,90', 0.16, 0.5);
    if (c.waveWarn) { tint(x, y, '255,160,90', 0.22 + 0.14 * pulse, 0.95, true); g.save(); g.font = `bold ${Math.max(9, tw * .2)}px sans-serif`; g.textAlign = 'center'; g.fillStyle = '#ffe2c4'; g.fillText('増', x, y + tw * .07); g.restore(); }
    if (atkSet && atkSet.has(id)) tint(x, y, '255,120,140', 0.2 + 0.1 * pulse, 0.85);
    if (mode === 'target' && targets && targets.has(id)) tint(x, y, targetCmd === 'pray' ? '150,255,190' : targetCmd && (targetCmd.startsWith('summon') || targetCmd === 'sky') ? '200,170,255' : '255,120,150', 0.32 + 0.12 * pulse, 0.95, true);
    if (area && area.has(id)) tint(x, y, '255,245,200', 0.28, 0.9);
    if (path && path.has(id)) { g.save(); g.fillStyle = 'rgba(230,245,255,.9)'; g.shadowColor = '#bfe3ff'; g.shadowBlur = 8; g.beginPath(); g.arc(x, y, Math.max(2.5, tw * 0.05), 0, 6.29); g.fill(); g.restore(); }
    if (hover === c && !busy && !over) { g.save(); diamond(x, y, tw * 0.96, th * 0.96); g.shadowColor = 'rgba(230,240,255,1)'; g.shadowBlur = 14; g.strokeStyle = 'rgba(235,245,255,.9)'; g.lineWidth = 2; g.stroke(); g.restore(); }
    if (c.gimmick) drawGimmick(c, x, y, t);
    const warning = units.some(u => !u.dead && u.guardian && u.intent?.ids.has(id));
    if (warning) {
      const safe = c.floor === 'rainbow';
      g.save(); diamond(x, y, tw * .9, th * .9); g.fillStyle = safe ? 'rgba(107,230,193,.1)' : 'rgba(240,137,131,.22)'; g.fill();
      g.strokeStyle = safe ? '#83edca' : '#ffbb9c'; g.lineWidth = 1.8; g.setLineDash([4,3]); g.stroke(); g.setLineDash([]);
      g.font = `bold ${Math.max(8,tw*.18)}px sans-serif`; g.textAlign = 'center'; g.fillStyle = safe ? '#b1ffde' : '#ffe1c7'; g.fillText(safe ? '◇' : '!',x,y+tw*.055); g.restore();
    }
  }
  // ---------- 手で描いた盤の建物・桟橋・土嚢 ----------
  const quad = pts => { g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); };
  function drawBuilding(c, x, y, fogged) {
    const P = fogged ? { wall: '#262a3c', wallDark: '#191c2b', roof: '#20243a', roofDark: '#151827', glow: '#2c2f40' }
      : Object.assign({ wall: '#8d8aa0', wallDark: '#5c5970', roof: '#4d5f7a', roofDark: '#36445a', glow: '#ffd99a' }, cfg.layout.palette || {});
    const k = 0.84, hw = tw / 2 * k, hh = th / 2 * k, H = c.wall ? th * 1.25 : th * (0.95 + (c.sd % 3) * 0.12);
    const T = [x, y - hh], R = [x + hw, y], B = [x, y + hh], L = [x - hw, y], up = ([px, py]) => [px, py - H];
    // 後ろに人が隠れるときは、建物を透かす
    const behind = live().some(u => dist(u, c) <= 2 && viewDepth(cellOf(u)) < viewDepth(c))
      || (mode === 'selected' && moveInfo && [...moveInfo.ends].some(i => dist(cells[i], c) <= 2 && viewDepth(cells[i]) < viewDepth(c)));
    g.save(); g.globalAlpha = behind ? 0.42 : 1; g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,.3)'; quad([T, R, B, L]); g.fill();
    g.fillStyle = P.wallDark; quad([L, B, up(B), up(L)]); g.fill();
    g.fillStyle = P.wall; quad([B, R, up(R), up(B)]); g.fill();
    g.strokeStyle = 'rgba(10,8,20,.45)'; g.lineWidth = 1;
    quad([L, B, up(B), up(L)]); g.stroke(); quad([B, R, up(R), up(B)]); g.stroke();
    if (c.wall) {
      // 城壁：平らな上面と狭間
      g.fillStyle = P.wall; quad([up(T), up(R), up(B), up(L)]); g.fill(); g.stroke();
      g.fillStyle = P.wallDark;
      for (let i = 0; i < 3; i++) { const f = (i + 0.5) / 3, mx = L[0] + (B[0] - L[0]) * f, my = L[1] + (B[1] - L[1]) * f - H; g.fillRect(mx - tw * .04, my - th * .22, tw * .08, th * .22); }
      for (let i = 0; i < 3; i++) { const f = (i + 0.5) / 3, mx = B[0] + (R[0] - B[0]) * f, my = B[1] + (R[1] - B[1]) * f - H; g.fillRect(mx - tw * .04, my - th * .22, tw * .08, th * .22); }
    } else {
      // 家：窓の灯と、四方へ下る屋根
      g.fillStyle = P.glow; g.globalAlpha *= 0.85;
      const win = (A, Bp, f) => { const wx = A[0] + (Bp[0] - A[0]) * f, wy = A[1] + (Bp[1] - A[1]) * f - H * 0.55; g.fillRect(wx - tw * .035, wy - th * .12, tw * .07, th * .2); };
      win(L, B, 0.5); win(B, R, 0.35); win(B, R, 0.72);
      g.globalAlpha = behind ? 0.42 : 1;
      const apex = [x, y - H - th * 0.55], o = 1.08, e = ([px, py]) => [x + (px - x) * o, y - H + (py - y) * o];
      g.fillStyle = P.roofDark; quad([e(T), e(L), apex]); g.fill(); quad([e(T), e(R), apex]); g.fill();
      g.fillStyle = P.roofDark; quad([e(L), e(B), apex]); g.fill(); g.stroke();
      g.fillStyle = P.roof; quad([e(B), e(R), apex]); g.fill(); g.stroke();
    }
    g.restore();
  }
  // 霧：見えない床を夜の靄で覆う。見える範囲の縁は薄く。
  function drawFog(c, x, y, t, a) {
    g.save(); diamond(x, y, tw * 1.02, th * 1.02);
    g.fillStyle = `rgba(6,8,20,${a})`; g.fill();
    if (a > 0.5) {
      g.clip();
      const drift = reducedMotion() ? 0 : Math.sin(t * 0.4 + c.sd) * tw * 0.12;
      const gr = g.createRadialGradient(x + drift, y, 0, x + drift, y, tw * 0.5);
      gr.addColorStop(0, 'rgba(70,78,110,.18)'); gr.addColorStop(1, 'rgba(70,78,110,0)');
      g.fillStyle = gr; g.fillRect(x - tw, y - th, tw * 2, th * 2);
    }
    g.restore();
  }
  function drawPier(x, y) {
    g.save(); diamond(x, y, tw * 0.9, th * 0.9); g.clip();
    g.fillStyle = '#5b4a3c'; g.fillRect(x - tw / 2, y - th / 2, tw, th);
    g.strokeStyle = 'rgba(20,12,8,.55)'; g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x + i * tw * .13 - tw * .3, y - th * .3); g.lineTo(x + i * tw * .13 + tw * .3, y + th * .3); g.stroke(); }
    g.restore();
  }
  function drawCover(c) {
    const p = topOf(c), hw = tw * 0.36, hh = th * 0.36;
    g.save(); if (fogVis && !fogVis.has(idx(c.r, c.c))) g.globalAlpha = 0.3;
    g.fillStyle = '#b7a37a'; g.strokeStyle = 'rgba(40,30,15,.6)'; g.lineWidth = 1;
    // 手前の二辺に沿って、土嚢を低く積む
    for (const [ax, ay, bx, by] of [[p.x - hw, p.y, p.x, p.y + hh], [p.x, p.y + hh, p.x + hw, p.y]]) {
      for (let i = 0; i < 3; i++) { const f = (i + 0.5) / 3, bxp = ax + (bx - ax) * f, byp = ay + (by - ay) * f;
        g.beginPath(); g.ellipse(bxp, byp - th * .08, tw * .09, th * .11, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(bxp, byp - th * .24, tw * .085, th * .1, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    }
    g.restore();
  }
  function drawGimmick(c, x, y, t) {
    const gmk = c.gimmick;
    if (!gmk) return;
    const quiet = gimmickQuiet(c);
    g.save();
    g.lineJoin = 'round';
    g.lineWidth = Math.max(1.4, tw * 0.035);
    if (gmk.id === 'current' && !gmk.cracked) {
      const [dr, dc] = DIRS[gmk.dir] || [0, 1];
      const a = base(c.r, c.c), b = base(c.r + dr, c.c + dc);
      let dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      dx /= L; dy /= L;
      const len = tw * 0.2, px = x + dx * len * 0.1, py = y + dy * len * 0.1;
      g.globalAlpha = quiet ? 0.28 : 0.95;
      g.strokeStyle = quiet ? '#d7f7ff' : '#7ee7f2';
      g.beginPath();
      g.moveTo(px - dx * len + dy * len * 0.5, py - dy * len - dx * len * 0.5);
      g.lineTo(px + dx * len * 0.2, py + dy * len * 0.2);
      g.lineTo(px - dx * len - dy * len * 0.5, py - dy * len + dx * len * 0.5);
      g.stroke();
    } else if (gmk.id === 'ember') {
      g.globalAlpha = quiet ? 0.22 : 0.55 + 0.2 * Math.sin(t * 3 + c.sd);
      g.fillStyle = quiet ? '#ffd0bc' : '#ff7a45';
      g.beginPath(); g.ellipse(x, y, tw * 0.16, th * 0.13, 0, 0, 6.29); g.fill();
    } else if (gmk.id === 'vine') {
      g.globalAlpha = quiet ? 0.28 : 0.9;
      g.strokeStyle = quiet ? '#dff8df' : '#8ee09a';
      g.beginPath(); g.ellipse(x, y, tw * 0.28, th * 0.2, 0.5, 0.4, 5.5); g.stroke();
    } else if (gmk.id === 'film') {
      g.globalAlpha = gmk.cracked ? 0.35 : 0.9;
      g.strokeStyle = gmk.cracked ? 'rgba(255,220,140,.7)' : '#ffe08a';
      g.beginPath(); g.ellipse(x, y, tw * (gmk.cracked ? 0.16 : 0.26), th * (gmk.cracked ? 0.12 : 0.2), 0, 0, 6.29); g.stroke();
    } else if (gmk.id === 'siphon') {
      const giving = c.floor === 'rainbow';
      g.globalAlpha = 0.95;
      g.strokeStyle = giving ? '#b7fff0' : '#d2b8ff';
      g.beginPath(); g.moveTo(x, y - th * 0.2); g.lineTo(x + tw * 0.11, y); g.lineTo(x, y + th * 0.2); g.lineTo(x - tw * 0.11, y); g.closePath(); g.stroke();
    } else if (gmk.id === 'mist') {
      g.globalAlpha = quiet ? 0.12 : 0.22 + 0.06 * Math.sin(t + c.sd);
      g.fillStyle = '#e7eeff';
      g.beginPath(); g.ellipse(x, y, tw * 0.34, th * 0.26, 0, 0, 6.29); g.fill();
    }
    if (hover === c && region && Regions.GIMMICKS[region]) {
      const label = Regions.GIMMICKS[region].name + (gmk.cracked ? '・割れ' : quiet ? '・凪' : c.floor === 'rainbow' && gmk.id === 'siphon' ? '・還る' : '');
      g.globalAlpha = 1;
      g.font = `600 ${Math.max(10, tw * 0.16)}px sans-serif`;
      g.textAlign = 'center';
      const w = g.measureText(label).width + 12, bh = Math.max(14, tw * 0.22);
      g.fillStyle = 'rgba(8,14,28,.78)';
      g.fillRect(x - w / 2, y - th * 1.05, w, bh);
      g.fillStyle = '#f4fbff';
      g.fillText(label, x, y - th * 1.05 + bh * 0.78);
    }
    g.restore();
  }
  function tint(x, y, col, a, sa, glow) {
    g.save(); diamond(x, y, tw * 0.9, th * 0.9);
    g.fillStyle = `rgba(${col},${a})`; g.fill();
    if (glow) { g.shadowColor = `rgba(${col},1)`; g.shadowBlur = 10; }
    g.strokeStyle = `rgba(${col},${sa})`; g.lineWidth = 1.6; g.stroke(); g.restore();
  }
  function drawStars(c, x, y, t, a) {
    g.save(); diamond(x, y, tw * 0.92, th * 0.92); g.clip();
    const cols4 = ['190,230,255', '170,255,190', '255,230,150', '220,190,255'];
    for (let i = 0; i < 7; i++) {
      const sd = (c.r * 31 + c.c * 17 + i * 7.3);
      const px = x + Math.sin(sd) * tw * 0.3, py = y + Math.cos(sd * 1.3) * th * 0.3;
      const tw2 = 0.5 + 0.5 * Math.sin(t * (1 + i * 0.37) + sd);
      const col = i % 3 === 0 ? cols4[(c.r + c.c + i) % 4] : '235,240,255';
      g.fillStyle = `rgba(${col},${a * (0.4 + tw2 * 0.6)})`;
      g.beginPath(); g.arc(px, py, (i % 3 === 0 ? 1.6 : 1) * (tw / 80), 0, 6.29); g.fill();
      if (i % 3 === 0) FX.drawSpark(g, px, py, 4 * tw2 * (tw / 80), `rgba(${col},${a * tw2 * 0.8})`);
    }
    g.restore();
  }

  const decor = [];
  function makeDecor() {
    decor.length = 0;
    if (!cfg.decor) return;
    const spots = [[-1.6, -1.2], [cols + 0.4, -1.4], [-1.4, rows + 0.4], [cols + 0.6, rows + 0.6], [-1.2, rows * 0.5], [cols * 0.5, -1.5]];
    spots.forEach(([c, r]) => decor.push({ c, r, name: pickOf(cfg.decor), back: c + r < (cols + rows) / 2, s: 0.9 + Math.random() * 0.4 }));
  }
  function drawDecor(back) {
    decor.forEach(d => {
      if (d.back !== back) return;
      const { x, y } = base(d.r, d.c);
      if (cfg.inverted) { sprite('dark_' + d.name, x, y, 0.7, d.s); return; }
      sprite('dark_' + d.name, x, y, 0.85 * (1 - ratioA), d.s);
      sprite('crys_' + d.name, x, y, 0.85 * ratioA, d.s);
    });
  }

  // ---------- 者を描く ----------
  function drawUnit(u, t, now) {
    const p = unitXY(u, now);
    let alpha = 1;
    if (u.dieT) { const k = (now - u.dieT) / 900; if (k >= 1) return; alpha = 1 - k; }
    if (u.bornT) { const k = (now - u.bornT) / 600; if (k < 1) alpha *= Math.max(0, k); }
    const done = u.side === 'ally' && phase === 'player' && u.acted;
    g.save();
    g.globalAlpha = alpha;
    // 影
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(p.x, p.y + 1, tw * 0.22, th * 0.2, 0, 0, 6.29); g.fill();
    // 足元の環
    if (u === sel) {
      g.strokeStyle = 'rgba(225,240,255,.95)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.lineDashOffset = -t * 24;
      g.beginPath(); g.ellipse(p.x, p.y, tw * 0.34, th * 0.34, 0, 0, 6.29); g.stroke(); g.setLineDash([]);
    } else if (u.side === 'ally' && phase === 'player' && !u.acted && !busy) {
      g.strokeStyle = `rgba(150,215,255,${0.35 + 0.25 * Math.sin(t * 3)})`; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(p.x, p.y, tw * 0.3, th * 0.3, 0, 0, 6.29); g.stroke();
    }
    if (u.root) { g.strokeStyle = 'rgba(120,230,140,.8)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(p.x, p.y - tw * 0.1 * i - 4, tw * (0.26 - i * 0.03), th * (0.22 - i * 0.03), Math.sin(t + i) * 0.2, 0.3, 5.9); g.stroke(); } }
    if (u.guard) { g.strokeStyle = `rgba(255,220,130,${0.5 + 0.3 * Math.sin(t * 3)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y - tw * 0.45, tw * 0.32, tw * 0.55, 0, 0, 6.29); g.stroke(); }
    if (u.guardian) {
      g.strokeStyle = ['#8c769e','#bfa5da','#a1e5d6'][u.guardianPhase]; g.lineWidth = 2;
      g.beginPath(); g.ellipse(p.x,p.y,tw*.36,th*.36,0,0,Math.PI*2); g.stroke();
    }
    if (done) g.globalAlpha = alpha * 0.6;
    const flash = u.flash > now ? (u.flash - now) / 220 : 0;
    if (resolvedArt(u)) drawGenerated(u, p, now, flash);
    else if (u.kind === 'aria') drawAria(u, p.x, p.y, t, flash);
    else if (SPIRITS[u.kind]) drawSpirit(u, p.x, p.y, t, flash);
    else drawKegare(u, p.x, p.y, t, flash);
    g.restore();
  }
  function playMotion(u, action, rate = 1, offset = 0) { u.artMotion = { action, rate, offset, t0: performance.now() }; }
  // 1枚絵の土地の敵・守り手・ヴァルドを、姿に合わせた動きで描く。足元を軸にする。
  const POSE_STYLE = {
    sea_shade: 'drip', sea_thorn: 'flare', sea_lead: 'heavy', sea_membrane: 'bobble',
    hill_shade: 'ember', hill_thorn: 'flare', hill_lead: 'heavy', hill_membrane: 'hem',
    forest_shade: 'hood', forest_thorn: 'vine', forest_lead: 'heavy', forest_membrane: 'cap',
    canyon_shade: 'sand', canyon_thorn: 'reeds', canyon_lead: 'heavy', canyon_membrane: 'hem',
    spire_shade: 'patch', spire_thorn: 'flare', spire_lead: 'gem', spire_membrane: 'hem',
    veil_shade: 'mist', veil_thorn: 'flower', veil_lead: 'glass', veil_membrane: 'porcelain',
    vard: 'bull',
    guardian_tokinel: 'hop', guardian_nephra: 'slink', guardian_farol: 'wing', guardian_rivela: 'ribbon',
    guardian_pomela: 'hop', guardian_folio: 'wing', guardian_fiamma: 'ember', guardian_lucerna: 'wing',
    guardian_coronel: 'hood', guardian_aster: 'wing',
  };
  function spritePose(id, action, elapsed) {
    const style = POSE_STYLE[id];
    if (!style || reducedMotion()) return null;
    const wave = (ms) => Math.sin(elapsed / ms * Math.PI * 2);
    const walk = action === 'walk';
    let rot = 0, sx = 1, sy = 1, ox = 0, oy = 0;
    if (action === 'hurt') {
      rot = style === 'vine' || style === 'reeds' ? -0.2 : -0.14;
      return { rot, sx: 1.05, sy: 0.88, ox: -0.05, oy: 0.02 };
    }
    if (action === 'attack' || action === 'summon') {
      const dur = GameArt.animation(id, action)?.durationMs || 1000;
      const k = Math.min(1, Math.max(0, elapsed) / dur);
      const swing = k < 0.4 ? -k / 0.4 : k < 0.7 ? -1 + (k - 0.4) / 0.3 * 2 : 1 - (k - 0.7) / 0.3;
      const amp = { vine: 0.28, reeds: 0.24, flare: 0.2, wing: 0.22, ribbon: 0.2, hop: 0.16, bull: 0.1, heavy: 0.1, porcelain: 0.08 }[style] || 0.16;
      rot = swing * amp;
      sy = 1 - Math.max(0, -swing) * (style === 'heavy' || style === 'bull' ? 0.1 : 0.05);
      sx = 1 + Math.max(0, swing) * (style === 'flare' || style === 'wing' || style === 'flower' ? 0.08 : 0.03);
      oy = style === 'drip' || style === 'bobble' ? swing * 0.04 : style === 'hop' ? -Math.max(0, swing) * 0.08 : 0;
      return { rot, sx, sy, ox: swing * 0.03, oy };
    }
    const s = wave(walk ? 420 : 1600);
    const fast = wave(walk ? 210 : 700);
    if (style === 'drip') { rot = s * (walk ? 0.1 : 0.045); sy = 1 + fast * (walk ? 0.07 : 0.035); oy = -Math.abs(fast) * (walk ? 0.05 : 0.02); }
    else if (style === 'flare') { rot = s * (walk ? 0.12 : 0.05); sx = 1 + Math.abs(fast) * (walk ? 0.07 : 0.04); }
    else if (style === 'heavy' || style === 'bull') { sy = 1 - Math.abs(fast) * (walk ? 0.08 : 0.03); rot = s * (walk ? 0.06 : 0.02); oy = Math.abs(fast) * (walk ? 0.03 : 0.01); }
    else if (style === 'bobble') { oy = fast * (walk ? 0.08 : 0.045); rot = s * 0.04; }
    else if (style === 'ember') { oy = -Math.abs(fast) * (walk ? 0.06 : 0.03); rot = s * (walk ? 0.08 : 0.04); sy = 1 + Math.abs(s) * 0.03; }
    else if (style === 'hem') { rot = s * (walk ? 0.14 : 0.06); ox = fast * (walk ? 0.03 : 0.012); }
    else if (style === 'hood' || style === 'mist') { rot = s * (walk ? 0.16 : 0.07); ox = fast * (style === 'mist' ? 0.04 : 0.02); }
    else if (style === 'vine' || style === 'reeds') { rot = s * (walk ? 0.2 : 0.09); }
    else if (style === 'cap') { oy = fast * (walk ? 0.06 : 0.035); rot = s * 0.04; sy = 1 - Math.abs(s) * 0.03; }
    else if (style === 'sand') { ox = fast * (walk ? 0.05 : 0.02); rot = s * (walk ? 0.08 : 0.03); }
    else if (style === 'flower') { sx = 1 + Math.abs(fast) * (walk ? 0.08 : 0.045); sy = 1 - Math.abs(fast) * 0.03; rot = s * 0.04; }
    else if (style === 'glass') { sx = 1 + fast * 0.035; rot = s * (walk ? 0.07 : 0.025); }
    else if (style === 'porcelain') { rot = s * (walk ? 0.06 : 0.025); sy = 1 - Math.abs(fast) * 0.02; }
    else if (style === 'gem') { sy = 1 + Math.abs(fast) * (walk ? 0.05 : 0.03); rot = s * (walk ? 0.08 : 0.03); }
    else if (style === 'patch') { rot = s * (walk ? 0.14 : 0.07); sx = 1 + Math.abs(fast) * 0.04; }
    else if (style === 'hop') { oy = -Math.abs(fast) * (walk ? 0.1 : 0.045); rot = s * (walk ? 0.08 : 0.04); }
    else if (style === 'slink') { ox = s * (walk ? 0.07 : 0.03); rot = s * (walk ? 0.1 : 0.04); sy = 1 - Math.abs(fast) * 0.04; }
    else if (style === 'wing') { sx = 1 + Math.abs(fast) * (walk ? 0.1 : 0.06); rot = s * (walk ? 0.12 : 0.05); oy = -Math.abs(fast) * 0.02; }
    else if (style === 'ribbon') { rot = s * (walk ? 0.18 : 0.08); ox = fast * 0.03; }
    return { rot, sx, sy, ox, oy };
  }
  function resolvedArt(u) {
    if (u.artId && GameArt.available(u.artId)) return u.artId;
    return GameArt.available(u.kind) ? u.kind : null;
  }
  function drawGenerated(u, p, now, flash) {
    const baseId = resolvedArt(u) || u.kind;
    let action = u.mv ? 'walk' : 'idle', elapsed = now - (u.walkT || u.bornT || 0);
    const m = u.artMotion;
    if (m && (now - m.t0) * m.rate + m.offset < (GameArt.animation(baseId, m.action)?.durationMs || 0)) {
      action = m.action; elapsed = (now - m.t0) * m.rate + m.offset;
    }
    if (u.resonance) {
      for (const [i, colour] of ['#65d8ed', '#94e4a7', '#ffdc8d', '#cab0ef'].entries()) { g.strokeStyle = colour; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y - tw * .05 * i, tw * (.26 + i * .04), th * (.22 + i * .025), 0, (reducedMotion() ? 0 : now / 600) + i * 1.57, (reducedMotion() ? 0 : now / 600) + i * 1.57 + 1.2); g.stroke(); }
    }
    if (u.enchant) {
      const s = SPIRITS[u.enchant.id], h = tw * u.hgt;
      const glow = g.createRadialGradient(p.x, p.y - h * .4, 0, p.x, p.y - h * .4, h * .55);
      glow.addColorStop(0, `rgba(${s.rgb},.35)`); glow.addColorStop(1, `rgba(${s.rgb},0)`);
      g.fillStyle = glow; g.fillRect(p.x - h, p.y - h, h * 2, h);
      g.strokeStyle = s.color; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, tw * .3, th * .3, 0, now / 500, now / 500 + 4.5); g.stroke();
    }
    const dir = viewDir(u.dir);
    const facingId = u.kind === 'aria' ? 'aria_d' + dir : null;
    const artId = facingId && GameArt.available(facingId) && GameArt.animation(facingId, action) ? facingId : baseId;
    const flip = artId.startsWith('aria_d') ? false : artId === 'gran' ? dir === 0 || dir === 1 : dir === 2 || dir === 3;
    const spriteScale = GameStudio.value('unitScale',100) / 100;
    const height = tw * u.hgt * spriteScale, width = tw * spriteScale * (artId === 'gran' ? (u.guardian?1.6:1.25) : artId==='vard'?1.3:.98);
    g.save();
    const artOptions={flip,...(u.guardian && u.kind !== 'chrome'?{tone:u.guardianPhase}:(artId===u.kind||u.soldier) && u.variant?{tint:u.variant.tint}:{})};
    const pose = spritePose(artId, action, elapsed);
    const bob = !pose && u.guardian && !reducedMotion() ? Math.sin(now/680+u.id)*tw*.025 : 0;
    if (pose) {
      g.translate(p.x, p.y + th * .08);
      g.rotate(pose.rot);
      g.scale(pose.sx, pose.sy);
      g.translate(pose.ox * tw, pose.oy * tw);
      GameArt.drawMotion(g, artId, action, elapsed, 0, 0, height, width, artOptions);
    } else GameArt.drawMotion(g, artId, action, elapsed, p.x, p.y + th * .08 + bob, height, width, artOptions);
    g.restore();
    if (flash > 0) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= flash;
      if (pose) {
        g.translate(p.x, p.y + th * .08);
        g.rotate(pose.rot);
        g.scale(pose.sx, pose.sy);
        g.translate(pose.ox * tw, pose.oy * tw);
        GameArt.drawMotion(g, artId, action, elapsed, 0, 0, height, width, artOptions);
      } else GameArt.drawMotion(g, artId, action, elapsed, p.x, p.y + th * .08, height, width, artOptions);
      g.restore();
    }
    if (u.armor > 0) { g.strokeStyle = 'rgba(200,210,225,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y - tw * .28, tw * .29, th * .3, 0, 0, 6.29); g.stroke(); }
  }
  function artEffect(id, cell, size = 2) { if (id) artEffects.push({ id, r: cell.r, c: cell.c, size, t0: performance.now() }); }
  function drawArtEffects(now) {
    for (let i = artEffects.length - 1; i >= 0; i--) {
      const e = artEffects[i], elapsed = now - e.t0;
      if (elapsed >= (GameArt.animation(e.id, 'effect')?.durationMs || 0)) { artEffects.splice(i, 1); continue; }
      const p = topOf(cellAt(e.r, e.c));
      g.save(); g.globalAlpha = .82;
      GameArt.drawMotion(g, e.id, 'effect', elapsed, p.x, p.y - tw * .45, tw * e.size, tw * e.size * 1.2, { center: true }); g.restore();
    }
  }
  function drawAria(u, x, y, t, flash) {
    const im = PIC.aria; if (!im || !im.complete) return;
    const Hh = tw * 1.3, Ww = Hh * im.width / im.height, bob = Math.sin(t * 2 + u.id) * 1.2;
    if (u.enchant) {
      const s = SPIRITS[u.enchant.id];
      const gr = g.createRadialGradient(x, y - Hh * 0.45, 0, x, y - Hh * 0.45, Hh * 0.6);
      gr.addColorStop(0, `rgba(${s.rgb},${0.6 + 0.2 * Math.sin(t * 3)})`); gr.addColorStop(1, `rgba(${s.rgb},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y - Hh * 0.45, Hh * 0.6, 0, 6.29); g.fill();
      g.strokeStyle = `rgba(${s.rgb},.9)`; g.lineWidth = 2; g.shadowColor = `rgba(${s.rgb},1)`; g.shadowBlur = 12;
      g.beginPath(); g.ellipse(x, y, tw * 0.3, th * 0.3, 0, t * 2, t * 2 + 4.5); g.stroke(); g.shadowBlur = 0;
      if (Math.random() < 0.35) fxp.push({ k: 'spark', x: x + (Math.random() - .5) * tw * 0.5, y: y - Math.random() * Hh, vx: 0, vy: -0.6, r: 5, col: s.rgb, life: 0, max: 0.9, nograv: true });
    }
    g.drawImage(im, x - Ww / 2, y - Hh + th * 0.14 + bob, Ww, Hh);
    if (flash > 0) { g.globalCompositeOperation = 'lighter'; const a = g.globalAlpha; g.globalAlpha = a * flash; g.drawImage(im, x - Ww / 2, y - Hh + th * 0.14 + bob, Ww, Hh); g.globalAlpha = a; g.globalCompositeOperation = 'source-over'; }
  }
  function drawSpirit(u, x, y, t, flash) {
    const s = SPIRITS[u.kind];
    if (u.kind === 'gran' && PIC.gran_front && PIC.gran_front.complete) {
      const w = tw * 2.3, h = w * PIC.gran_front.height / PIC.gran_front.width;
      const yy = y - tw * 0.85 + Math.sin(t * 1.6 + u.id) * 4;
      const gr = g.createRadialGradient(x, yy, 0, x, yy, w * 0.6); gr.addColorStop(0, 'rgba(120,210,255,.5)'); gr.addColorStop(1, 'rgba(120,210,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, yy, w * 0.6, 0, 6.29); g.fill();
      g.shadowColor = 'rgba(90,190,255,1)'; g.shadowBlur = 16;
      g.drawImage(PIC.gran_front, x - w / 2, yy - h / 2, w, h);
      g.shadowBlur = 0;
      // 水の翼のしずく
      if (Math.random() < 0.25) fxp.push({ k: 'spark', x: x + (Math.random() - .5) * w * 0.8, y: yy + h * 0.2, vx: 0, vy: 0.4, r: 4, col: '170,230,255', life: 0, max: 0.8, nograv: true });
      if (flash > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= flash; g.drawImage(PIC.gran_front, x - w / 2, yy - h / 2, w, h); g.globalCompositeOperation = 'source-over'; }
      return;
    }
    const R = tw * 0.24, cy = y - tw * 0.52 + Math.sin(t * 2 + u.id) * 3;
    const gl = g.createRadialGradient(x, cy, 0, x, cy, R * 2.4); gl.addColorStop(0, `rgba(${s.rgb},.5)`); gl.addColorStop(1, `rgba(${s.rgb},0)`);
    g.fillStyle = gl; g.beginPath(); g.arc(x, cy, R * 2.4, 0, 6.29); g.fill();
    if (u.kind === 'ivy') {
      g.strokeStyle = 'rgba(70,170,90,.9)'; g.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + t * 0.4; g.beginPath(); g.moveTo(x, cy); g.bezierCurveTo(x + Math.cos(a) * R * 1.4, cy + Math.sin(a) * R * 0.6 - R, x + Math.cos(a + 0.8) * R * 1.8, cy + Math.sin(a + .8) * R, x + Math.cos(a + 1.2) * R * 1.5, cy + R * 1.4); g.stroke(); }
    } else if (u.kind === 'spinel') {
      g.save(); g.translate(x, cy); g.rotate(Math.sin(t) * 0.1);
      g.beginPath(); g.moveTo(0, -R * 1.5); g.lineTo(R * 0.9, -R * 0.2); g.lineTo(0, R * 1.3); g.lineTo(-R * 0.9, -R * 0.2); g.closePath();
      const cg = g.createLinearGradient(-R, -R, R, R); cg.addColorStop(0, '#fff6cf'); cg.addColorStop(0.5, '#ffd25e'); cg.addColorStop(1, '#b8862a');
      g.fillStyle = cg; g.shadowColor = '#ffd25e'; g.shadowBlur = 18; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-R * 0.4, -R * 0.6); g.lineTo(R * 0.1, -R * 0.1); g.lineTo(-R * 0.1, R * 0.4); g.lineTo(R * 0.3, R * 0.8); g.stroke();
      g.restore();
    } else if (u.kind === 'king') {
      g.save(); g.fillStyle = '#ffe28a'; g.shadowColor = '#ffe28a'; g.shadowBlur = 12;
      g.beginPath(); g.moveTo(x - R * 0.7, cy - R * 0.9); g.lineTo(x - R * 0.7, cy - R * 1.6); g.lineTo(x - R * 0.35, cy - R * 1.2); g.lineTo(x, cy - R * 1.8); g.lineTo(x + R * 0.35, cy - R * 1.2); g.lineTo(x + R * 0.7, cy - R * 1.6); g.lineTo(x + R * 0.7, cy - R * 0.9); g.closePath(); g.fill(); g.restore();
    }
    const core = g.createRadialGradient(x - R * 0.2, cy - R * 0.25, 0, x, cy, R);
    core.addColorStop(0, '#fff'); core.addColorStop(0.35, s.color); core.addColorStop(1, `rgba(${s.rgb},.15)`);
    if (u.kind !== 'spinel') { g.fillStyle = core; g.beginPath(); g.arc(x, cy, R, 0, 6.29); g.fill(); }
    g.strokeStyle = `rgba(${s.rgb},.7)`; g.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) { const k = ((t * 0.6 + i * 0.5) % 1); g.globalAlpha *= 1; g.beginPath(); g.ellipse(x, cy, R * (1 + k * 1.2), R * (1 + k * 1.2) * 0.5, 0, 0, 6.29); g.stroke(); }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.beginPath(); g.arc(x, cy, R * 1.2, 0, 6.29); g.fill(); }
  }
  function drawKegare(u, x, y, t, flash) {
    const inv = cfg.inverted;
    if (u.kind === 'chrome') return drawChrome(u, x, y, t, flash);
    const big = u.kind === 'boss', mem = u.kind === 'membrane';
    const R = tw * (big ? 0.34 : 0.24);
    const cy = y - R * 1.25 - Math.sin(t * 2.2 + u.id) * 2.5;
    g.beginPath();
    const n = 54, spikes = u.kind === 'thorn' ? 9 : big ? 11 : 0;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      let k = 1 + 0.12 * Math.sin(a * 3 + t * 2.4 + u.id) + 0.07 * Math.sin(a * 7 - t * 3.1);
      if (spikes && i % Math.round(n / spikes) === 0) k += big ? 0.5 : 0.42;
      const px = x + Math.cos(a) * R * k * 0.92, py = cy + Math.sin(a) * R * k * (a > 0.2 && a < 2.9 ? 1.2 : 0.95);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
    const gr = g.createRadialGradient(x - R * 0.3, cy - R * 0.4, R * 0.1, x, cy, R * 1.4);
    if (mem) { gr.addColorStop(0, 'rgba(255,255,255,.96)'); gr.addColorStop(0.6, 'rgba(226,232,246,.88)'); gr.addColorStop(1, 'rgba(190,200,222,.65)'); }
    else if (u.kind === 'lead') { gr.addColorStop(0, '#4a4a56'); gr.addColorStop(0.55, '#16141c'); gr.addColorStop(1, '#000'); }
    else if (u.kind === 'thorn') { gr.addColorStop(0, '#1f3326'); gr.addColorStop(0.55, '#0a120c'); gr.addColorStop(1, '#000'); }
    else { gr.addColorStop(0, big ? '#3e2450' : '#2c2236'); gr.addColorStop(0.55, '#0d0912'); gr.addColorStop(1, '#000'); }
    g.fillStyle = gr; g.shadowColor = mem ? 'rgba(235,242,255,.95)' : big ? 'rgba(180,80,230,.85)' : 'rgba(120,70,170,.6)'; g.shadowBlur = big ? 24 : 12; g.fill();
    g.shadowBlur = 0; g.strokeStyle = mem ? 'rgba(255,255,255,.85)' : big ? 'rgba(210,140,255,.6)' : 'rgba(170,120,220,.45)'; g.lineWidth = 1.3; g.stroke();
    if (u.armor > 0) {
      for (let i = 0; i < u.armor; i++) {
        g.strokeStyle = `rgba(${170 - i * 20},${176 - i * 20},${190 - i * 20},.95)`; g.lineWidth = Math.max(2, tw * 0.035);
        g.beginPath(); g.ellipse(x, cy + R * 0.25, R * (1.05 + i * 0.2), R * (0.5 + i * 0.12), 0, 0.15, Math.PI - 0.15); g.stroke();
      }
    }
    const blink = Math.sin(t * 1.3 + u.id * 2) > 0.97 ? 0.15 : 1;
    const eye = mem ? 'rgba(60,70,110,.85)' : big ? 'rgba(255,160,220,.98)' : u.kind === 'thorn' ? 'rgba(200,255,200,.9)' : 'rgba(235,225,255,.92)';
    g.fillStyle = eye; g.shadowColor = eye; g.shadowBlur = inv ? 2 : 8;
    const ex = R * 0.32, ey = cy - R * 0.08;
    g.beginPath(); g.ellipse(x - ex, ey, R * 0.14, R * 0.07 * blink, -0.3, 0, 6.29); g.fill();
    g.beginPath(); g.ellipse(x + ex, ey, R * 0.14, R * 0.07 * blink, 0.3, 0, 6.29); g.fill();
    g.shadowBlur = 0;
    if (flash > 0) { const fg = g.createRadialGradient(x, cy, 0, x, cy, R * 1.4); fg.addColorStop(0, `rgba(255,255,255,${flash * 0.8})`); fg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = fg; g.beginPath(); g.arc(x, cy, R * 1.4, 0, 6.29); g.fill(); g.globalCompositeOperation = 'source-over'; }
    if (Math.random() < 0.06 && !u.dead) fxp.push({ k: 'smoke', x: x + (Math.random() - .5) * R, y: cy + R * 0.6, vx: (Math.random() - .5) * .3, vy: -.4, r: 3, a: .3, col: mem ? '240,244,255' : '15,5,25', life: 0, max: 1.6 });
  }
  function drawChrome(u, x, y, t, flash) {
    const Hh = tw * 1.25, cy = y - Hh * 0.5 + Math.sin(t * 1.4) * 2;
    const calm = stage >= 1;
    // コート
    g.beginPath(); g.moveTo(x, y - Hh); g.bezierCurveTo(x + tw * 0.32, y - Hh * 0.85, x + tw * 0.34, y - Hh * 0.2, x + tw * 0.3, y); g.lineTo(x - tw * 0.3, y); g.bezierCurveTo(x - tw * 0.34, y - Hh * 0.2, x - tw * 0.32, y - Hh * 0.85, x, y - Hh); g.closePath();
    const gr = g.createLinearGradient(x, y - Hh, x, y); gr.addColorStop(0, '#15131c'); gr.addColorStop(1, '#020205');
    g.fillStyle = gr; g.shadowColor = calm ? 'rgba(150,170,255,.8)' : 'rgba(0,0,0,.9)'; g.shadowBlur = 20; g.fill(); g.shadowBlur = 0;
    if (calm) {
      g.save(); g.clip();
      for (let i = 0; i < 18; i++) { const sx = x + Math.sin(i * 12.9) * tw * 0.26, sy = y - Hh * (0.1 + 0.8 * ((i * 0.37) % 1)); const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i)); g.fillStyle = `rgba(230,236,255,${a})`; g.beginPath(); g.arc(sx, sy, 1.2, 0, 6.29); g.fill(); }
      g.restore();
    }
    g.fillStyle = '#e8e6ee'; g.beginPath(); g.ellipse(x, y - Hh * 0.86, tw * 0.07, tw * 0.09, 0, 0, 6.29); g.fill();
    g.fillStyle = '#0a0a10'; g.beginPath(); g.ellipse(x, y - Hh * 0.92, tw * 0.09, tw * 0.06, 0, Math.PI, 0); g.fill();
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.5})`; g.beginPath(); g.arc(x, cy, tw * 0.4, 0, 6.29); g.fill(); }
  }
  function drawBar(u, x, y) {
    const w = tw * 0.5, h = Math.max(3, tw * 0.045), top = y - tw * u.hgt - 4;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x - w / 2 - 1, top - 1, w + 2, h + 2);
    if (veiled(u)) { g.fillStyle = '#222'; g.fillRect(x - w / 2, top, w, h); }
    else if (u.side !== 'neutral') {
      const k = Math.max(0, u.hp / u.mhp);
      g.fillStyle = u.side === 'ally' ? (k > 0.5 ? '#8fe8ff' : k > 0.25 ? '#ffe08a' : '#ff8a8a') : (cfg.inverted ? '#e8eeff' : '#c58cff');
      g.fillRect(x - w / 2, top, w * k, h);
    }
    if (u.side !== 'neutral') {
      g.font = `600 ${Math.max(9, tw * 0.13)}px "Cormorant Garamond", serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('Lv' + u.lv, x - w / 2 - 3, top + h / 2);
      g.fillStyle = u.side === 'ally' ? '#dff3ff' : '#e6d6ff'; g.fillText('Lv' + u.lv, x - w / 2 - 3, top + h / 2);
    }
    if (u.side !== 'neutral') {
      const size = Math.max(14, tw * .19), bx = x + w / 2 + 3, by = top + h / 2 - size / 2;
      const color = u.side === 'ally' ? '#8fe8ff' : '#ffd07a';
      g.fillStyle = 'rgba(5,10,25,.95)'; g.fillRect(bx, by, size, size);
      g.strokeStyle = color; g.lineWidth = 1; g.strokeRect(bx, by, size, size);
      g.fillStyle = color; g.font = `700 ${size - 1}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(facingOf(u.dir).arrow, bx + size / 2, by + size / 2);
    }
    g.restore();
  }
  // 攻撃の正面／背後判定と同じDIRSを床の4方向へ投影する。
  // 床の後で描く。近くの別キャラクターの体は避け、HP横にも方向を出す。
  function drawFacing(u, p) {
    const dir = viewDir(u.dir), [dr, dc] = DIRS[dir], [sr, sc] = DIRS[(dir + 1) % 4];
    const f = { x: (dc - dr) * tw / 2, y: (dc + dr) * th / 2 };
    const s = { x: (sc - sr) * tw / 2, y: (sc + sr) * th / 2 };
    const point = (a, b = 0) => [p.x + f.x * a + s.x * b, p.y + f.y * a + s.y * b];
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const other of units) {
      if (other === u || other.hidden || other.dead) continue;
      const q = unitXY(other);
      if (Math.abs(q.x - p.x) > tw * 1.1 || Math.abs(q.y - p.y) > tw * 1.5) continue;
      g.beginPath(); g.rect(-W, -H, W * 3, H * 3);
      g.rect(q.x - tw * .26, q.y - tw * other.hgt * .95, tw * .52, tw * other.hgt * .95 + th * .12);
      g.clip('evenodd');
    }
    g.beginPath(); g.moveTo(...point(.88)); g.lineTo(...point(.48, .18)); g.lineTo(...point(.59)); g.lineTo(...point(.48, -.18)); g.closePath();
    g.strokeStyle = '#08101f'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#ffd07a'; g.fill();
    for (const a of [-.66, -.82]) {
      g.beginPath(); g.moveTo(...point(a, -.12)); g.lineTo(...point(a, .12));
      g.strokeStyle = '#08101f'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#81e7ff'; g.lineWidth = 2; g.stroke();
    }
    g.restore();
  }

  // ---------- 粒子 ----------
  function drawCast(p, k) {
    const fade = Math.sin(Math.PI * Math.min(1, k));
    const col = p.col || '190,220,255';
    const R = p.rad || 48;
    const hues = ['255,110,140', '255,176,70', '255,236,110', '110,220,150', '110,196,255', '176,140,255', '255,150,210'];
    g.save();
    g.translate(p.x, p.y);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const stroke = (alpha, w, c = col) => { g.strokeStyle = `rgba(${c},${alpha})`; g.lineWidth = Math.max(2, w * 1.4); };
    const ring = (rx, ry, rot = 0) => { g.beginPath(); g.ellipse(0, 0, Math.max(1, rx), Math.max(1, ry), rot, 0, 6.29); g.stroke(); };
    const ground = (scale = 1) => { g.fillStyle = `rgba(${col},${fade * 0.42})`; g.beginPath(); g.ellipse(0, 4, R * 0.72 * scale, R * 0.34 * scale, 0, 0, 6.29); g.fill(); };
    const f = p.form;
    ground(f === 'canvas' || f === 'embrace' || f === 'rush' ? 1.35 : 1);
    if (f === 'bolt' || f === 'focus') {
      g.rotate(p.ang || 0);
      const t = Math.min(1, k * (f === 'focus' ? 3 : 2.2));
      stroke(fade, f === 'focus' ? 2 : 5);
      g.beginPath(); g.moveTo(-R * 0.2, 0); g.lineTo(-R * 0.2 + t * R * 1.8, 0); g.stroke();
      if (f === 'bolt') {
        g.fillStyle = `rgba(255,255,255,${fade})`;
        const x = -R * 0.2 + t * R * 1.8;
        g.beginPath(); g.moveTo(x + 8, 0); g.lineTo(x - 12, -8); g.lineTo(x - 12, 8); g.fill();
      }
    } else if (f === 'rings' || f === 'roar' || f === 'pool' || f === 'embrace') {
      const n = f === 'roar' ? 2 : f === 'pool' ? 1 : f === 'embrace' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const t = f === 'pool' ? 0.55 + Math.sin(k * 6) * 0.08 : Math.max(0, Math.min(1, k * 1.5 - i * 0.12));
        stroke((f === 'pool' ? 0.9 : 1 - t) * fade, f === 'roar' ? 9 : 3);
        ring(R * (0.25 + t * (f === 'pool' ? 0.35 : 0.9)), R * 0.16 * (0.4 + t));
      }
      if (f === 'embrace') for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${fade})`; g.beginPath(); g.arc(Math.cos(i) * R * 0.3, -k * R * 0.8 - i * 4, 3, 0, 6.29); g.fill(); }
    } else if (f === 'mist' || f === 'spark' || f === 'motes' || f === 'song') {
      const n = f === 'song' ? 5 : f === 'spark' ? 14 : 10;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.28;
        const rise = f === 'mist' ? k * 18 : -k * (f === 'song' ? R : R * 0.7);
        const x = Math.cos(a + k) * R * (f === 'spark' ? k : 0.45);
        const y = Math.sin(a) * R * 0.2 + rise;
        g.fillStyle = `rgba(${f === 'song' ? hues[i % 7] : col},${fade})`;
        g.beginPath();
        if (f === 'song') g.ellipse(x, y, 4, 7, a, 0, 6.29);
        else g.arc(x, y, f === 'spark' ? 2 + (1 - k) * 3 : 3, 0, 6.29);
        g.fill();
      }
    } else if (f === 'vine' || f === 'grove' || f === 'breath' || f === 'waltz' || f === 'bloom' || f === 'sanctuary') {
      const n = f === 'breath' ? 3 : f === 'grove' ? 5 : 6;
      g.rotate(f === 'waltz' ? k * 4 : 0);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.28;
        stroke(fade, f === 'grove' ? 4 : 2);
        g.beginPath();
        if (f === 'grove') { g.moveTo(Math.cos(a) * 8, 6); g.lineTo(Math.cos(a) * 8, -R * k); }
        else if (f === 'vine') { g.arc(0, 0, R * (0.25 + k * 0.6), a, a + 1.1); }
        else { g.ellipse(Math.cos(a) * R * (0.2 + k * 0.45), Math.sin(a) * R * 0.2 - (f === 'breath' ? k * 20 : 0), f === 'bloom' || f === 'sanctuary' ? 8 : 5, 14, a, 0, 6.29); }
        g.stroke();
      }
      if (f === 'sanctuary') { stroke(fade, 3); ring(R * (0.4 + k * 0.4), R * 0.2); }
    } else if (f === 'line' || f === 'flash' || f === 'spectrum' || f === 'glide') {
      g.rotate(p.ang || 0);
      const L = R * (f === 'flash' || f === 'spectrum' || f === 'glide' ? 1.8 : 1.15);
      if (f === 'spectrum') hues.forEach((c, i) => { stroke(fade, 3, c); g.beginPath(); g.moveTo(-L, (i - 3) * 3); g.lineTo(L * k, (i - 3) * 3); g.stroke(); });
      else { stroke(fade, f === 'flash' ? 2 : 6); g.beginPath(); g.moveTo(-L * 0.2, 0); g.lineTo(L * k, 0); g.stroke(); }
    } else if (f === 'hex' || f === 'polish' || f === 'mantle') {
      const rad = R * (f === 'polish' ? 0.45 : f === 'mantle' ? 0.7 : 0.6) * (0.7 + (f === 'polish' ? 0 : k) * 0.3);
      stroke(0.95, f === 'mantle' ? 5 : 3);
      g.beginPath();
      if (f === 'mantle') g.ellipse(0, -R * 0.35, rad * 0.7, R * 0.85, 0, 0, 6.29);
      else for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i / 6 * 6.28; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.55); }
      g.closePath(); g.stroke();
    } else if (f === 'rays' || f === 'dawn') {
      const n = f === 'dawn' ? 8 : 12;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + i / n * 6.28;
        stroke(fade, 3);
        g.beginPath(); g.moveTo(Math.cos(a) * R * 0.15, Math.sin(a) * R * 0.08); g.lineTo(Math.cos(a) * R * k, Math.sin(a) * R * 0.45 * k); g.stroke();
      }
      if (f === 'dawn') { stroke(fade, 4); ring(R * k * 0.7, R * k * 0.32); }
    } else if (f === 'prism' || f === 'canvas' || f === 'resonance' || f === 'edge') {
      if (f === 'canvas') hues.forEach((c, i) => { stroke(fade, 3, c); ring(R * (0.35 + k * 0.7), R * 0.16, i * 0.04); });
      else if (f === 'resonance') for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * 0.8 + k); stroke(fade, 5, hues[i]); g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke(); g.restore(); }
      else {
        g.rotate(f === 'edge' ? (p.ang || 0) : k * 2);
        hues.forEach((c, i) => { stroke(fade, f === 'edge' ? 4 : 3, c); g.beginPath(); g.arc(0, 0, R * (0.2 + i * 0.08) * (0.4 + k), -0.8, 0.8); g.stroke(); });
      }
    } else if (f === 'horn' || f === 'fury' || f === 'verdict' || f === 'sweep') {
      g.rotate(p.ang || -0.6);
      const n = f === 'fury' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        stroke(fade, f === 'verdict' ? 8 : 5);
        g.beginPath(); g.ellipse(0, i * 10, R * (f === 'verdict' ? 1.15 : 0.85) * (0.3 + k), 5 + 8 * fade, 0, 0, 6.29); g.stroke();
      }
    } else if (f === 'rush') {
      stroke(fade, 6);
      ring(R * (0.2 + k), R * 0.16 * (0.2 + k));
      stroke(fade * 0.7, 2);
      g.beginPath(); g.moveTo(-R * k, 6); g.lineTo(R * k, 6); g.stroke();
    } else if (f === 'feather' || f === 'step' || f === 'breeze' || f === 'ringwind') {
      const n = f === 'breeze' ? 8 : f === 'ringwind' ? 10 : 4;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.28 + (f === 'ringwind' ? k * 5 : 0);
        const y = f === 'step' ? 0 : -k * R * 0.5;
        stroke(fade, 2);
        g.beginPath();
        g.ellipse(Math.cos(a) * R * (f === 'step' ? k : 0.4), Math.sin(a) * R * 0.15 + y, Math.max(1, f === 'step' ? R * k : 14), 3, a, 0, 6.29);
        g.stroke();
      }
    } else if (f === 'sky') {
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28;
        g.fillStyle = `rgba(240,245,255,${fade})`;
        g.fillRect(Math.cos(a) * R * k - 1.5, Math.sin(a) * R * 0.45 * k - R * 0.2, 3, 3);
      }
    } else {
      stroke(fade, 4);
      g.rotate(p.ang || 0);
      g.beginPath(); g.ellipse(0, 0, Math.max(1, R * (0.3 + k * 0.6)), 6, 0, 0, 6.29); g.stroke();
    }
    g.restore();
  }
  function drawParticles() {
    for (let i = fxp.length - 1; i >= 0; i--) {
      const p = fxp[i];
      if (p.delay > 0) { p.delay -= 1 / 60; continue; }
      p.life += 1 / 60;
      const k = p.life / p.max; if (k >= 1) { fxp.splice(i, 1); continue; }
      if (p.k === 'smoke') {
        p.x += p.vx; p.y += p.vy; p.vy *= 0.985; p.r += 0.35;
        g.fillStyle = `rgba(${p.col},${(1 - k) * p.a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill();
      } else if (p.k === 'spark') {
        p.x += p.vx; p.y += p.vy; if (!p.nograv) p.vy += 0.05;
        FX.drawSpark(g, p.x, p.y, p.r * (1 - k), p.col ? `rgba(${p.col},${1 - k})` : `hsla(${p.h},100%,88%,${1 - k})`);
      } else if (p.k === 'ring') {
        g.strokeStyle = `rgba(${p.col},${(1 - k) * 0.85})`; g.lineWidth = (p.w || 2) * (1 - k) + 0.5;
        const rr = p.r + k * p.grow;
        g.beginPath(); g.ellipse(p.x, p.y, rr, rr * 0.54, 0, 0, 6.29); g.stroke();
      } else if (p.k === 'orb') {
        const e = k * k * (3 - 2 * k);
        const x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e - Math.sin(Math.PI * k) * 120;
        g.fillStyle = 'rgba(10,8,16,.9)'; g.beginPath(); g.arc(x, y, 5 * (1 - k * 0.5), 0, 6.29); g.fill();
        g.strokeStyle = 'rgba(150,140,200,.5)'; g.stroke();
        if (k > 0.97 && !p.done) { p.done = 1; Renoir.gulp(); Audio2.sfx.absorb(); }
      } else if (p.k === 'cast') drawCast(p, k);
      else if (p.k === 'slash') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot || -0.6);
        const L = tw * (p.len || 1.3), a = 1 - k;
        const grd = g.createLinearGradient(-L, 0, L, 0);
        const c1 = p.col || '220,235,255';
        grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.4 + k * 0.2, `rgba(${c1},${a})`); grd.addColorStop(0.5 + k * 0.2, `rgba(255,240,252,${a})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.shadowColor = `rgba(${c1},1)`; g.shadowBlur = 16; g.beginPath(); g.ellipse(0, 0, L, 3 + 7 * a, 0, 0, 6.29); g.fill();
        g.restore();
      } else if (p.k === 'beam') {
        const a = Math.sin(Math.PI * k);
        const w = tw * (p.w || 0.5) * (0.6 + 0.4 * a);
        const gr = g.createLinearGradient(p.x - w, 0, p.x + w, 0);
        gr.addColorStop(0, `rgba(${p.col},0)`); gr.addColorStop(0.5, `rgba(${p.col},${0.75 * a})`); gr.addColorStop(1, `rgba(${p.col},0)`);
        g.fillStyle = gr; g.fillRect(p.x - w, p.y - H, w * 2, H);
        g.fillStyle = `rgba(255,255,255,${0.6 * a})`; g.fillRect(p.x - w * 0.15, p.y - H, w * 0.3, H);
      } else if (p.k === 'line') {
        const a = 1 - k;
        g.save(); g.strokeStyle = `rgba(${p.col},${a})`; g.lineWidth = tw * 0.16 * a + 1; g.shadowColor = `rgba(${p.col},1)`; g.shadowBlur = 24; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + (p.tx - p.x) * Math.min(1, k * 4), p.y + (p.ty - p.y) * Math.min(1, k * 4)); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = tw * 0.05 * a + 0.5; g.stroke(); g.restore();
      } else if (p.k === 'starburst') {
        FX.drawSpark(g, p.x + p.vx * k * 40, p.y + p.vy * k * 40, 3 + 4 * (1 - k), `rgba(240,245,255,${1 - k})`);
      }
    }
  }
  function burst(x, y, n, opt = {}) {
    for (let i = 0; i < n; i++) fxp.push({ k: 'spark', x, y, vx: (Math.random() - .5) * (opt.sp || 4), vy: -Math.random() * (opt.sp || 3.5), r: opt.r || 7, h: [200, 260, 320, 50, 150][i % 5], col: opt.col, life: 0, max: opt.max || 1, delay: opt.delay || 0 });
  }
  function smoke(x, y, n, col, opt = {}) {
    for (let i = 0; i < n; i++) fxp.push({ k: 'smoke', x: x + (Math.random() - .5) * tw * 0.5, y, vx: (Math.random() - .5) * (opt.sp || 0.8), vy: -.5 - Math.random() * 1.4, r: 3 + Math.random() * 3, a: opt.a || .5, col, life: 0, max: 1.8 + Math.random() });
  }

  // ---------- 文字・演出 ----------
  function floatText(x, y, text, cls, color) {
    const p = toScreen(x, y);
    const d = document.createElement('div'); d.className = 'floatWord ' + cls; d.textContent = text;
    d.style.left = Math.max(120, Math.min(W - 120, p.x)) + 'px'; d.style.top = p.y + 'px';
    if (color) { d.style.color = color; d.style.textShadow = `0 0 14px ${color}, 0 2px 10px rgba(0,0,0,.9)`; }
    floatLayer.appendChild(d); setTimeout(() => d.remove(), 4400);
  }
  function popNum(x, y, text, cls = '') {
    const p = toScreen(x, y);
    const d = document.createElement('div'); d.className = 'dmg ' + cls; d.textContent = text;
    d.style.left = p.x + (Math.random() - .5) * 10 + 'px'; d.style.top = p.y + 'px';
    floatLayer.appendChild(d); setTimeout(() => d.remove(), 1600);
  }
  function shake(px = 7) {
    shakeAnimation?.cancel(); shakeAnimation = null;
    if (reducedMotion()) return;
    const animation = screen.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-px}px,${px * 0.5}px)` }, { transform: `translate(${px}px,${-px * 0.6}px)` }, { transform: `translate(${-px * 0.5}px,${px * 0.3}px)` }, { transform: 'translate(0,0)' }], { duration: 380 });
    shakeAnimation = animation;
    animation.onfinish = () => { if (shakeAnimation === animation) shakeAnimation = null; };
  }
  let hintTimer = null;
  function say(who, text, ms = 8000) {
    hintTextEl.innerHTML = (who ? `<span class="hn">${who}</span>` : '') + text;
    hintEl.classList.add('show');
    if (hintTimer) hintTimer();
    hintTimer = ms ? later(() => hintEl.classList.remove('show'), ms) : null;
  }
  function hideSay() { if (hintTimer) hintTimer(); hintTimer = null; guardianVoicePending = false; hintEl.classList.remove('show'); }
  function dismissSay(e) {
    e.stopPropagation();
    const resume = guardianVoicePending;
    hideSay();
    if (resume) autoEnd();
  }
  hintEl.addEventListener('click', dismissSay);
  $id('hintClose').addEventListener('click', dismissSay);
  async function showBanner(kind, main, sub) {
    bannerEl.className = '';
    bannerEl.innerHTML = `<div class="pb-line"></div><div class="pb-main">${main}</div><div class="pb-sub">${sub}</div>`;
    void bannerEl.offsetWidth;
    bannerEl.className = 'show ' + kind;
    Audio2.sfx.phase(kind === 'enemy');
    await wait(1250);
    bannerEl.className = '';
  }
  async function skillBanner(name, color = '#d8e8ff') {
    skillEl.innerHTML = `<span>${name}</span>`;
    skillEl.style.setProperty('--c', color);
    skillEl.className = '';
    void skillEl.offsetWidth;
    skillEl.className = 'show';
    await wait(520);
    later(() => { skillEl.className = ''; }, 700);
  }
  function dismissCutin() {
    cutinToken++;
    cutinCancel?.(); cutinCancel = null;
    cutinEl.className = '';
  }
  async function cutIn(kind, id) {
    cutinToken++;
    const s = SPIRITS[id];
    const generated = GameArt.available(kind === 'enchant' ? 'aria' : id);
    const art = generated ? '<canvas class="ci-generated" width="384" height="480" aria-label="技の発動"></canvas>' : kind === 'enchant'
      ? `<img class="ci-sword" src="assets/img/sword.png">`
      : id === 'gran' ? `<img class="ci-gran" src="assets/img/gran.png">`
        : `<div class="ci-orb aura" style="--c:${s.color}"><div class="core"></div><div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div></div>`;
    cutinEl.innerHTML = `<div class="ci-dim"></div><div class="ci-band"></div><div class="ci-art">${art}</div>
      <div class="ci-text"><div class="ci-sub">${kind === 'summon' ? '精霊召喚' : '心剣に宿す'}</div><div class="ci-name">${s.name}</div><div class="ci-skill">「${kind === 'summon' ? s.summon.name : s.enchant.name}」</div></div>`;
    cutinEl.style.setProperty('--c', s.color);
    cutinEl.style.setProperty('--rgb', s.rgb);
    cutinEl.className = '';
    void cutinEl.offsetWidth;
    cutinEl.className = 'show ' + kind;
    cutinCancel?.();
    cutinCancel = generated ? GameArt.mount(cutinEl.querySelector('canvas'), kind === 'enchant' ? 'aria' : id, kind === 'enchant' ? 'enchant_' + id : 'summon', { rate: 1.3, once: true }) : null;
    Audio2.sfx.summon();
    FX.flash(s.rgb, 0.35);
    await wait(1650);
    cutinEl.className = 'out ' + kind;
    await wait(320);
    cutinCancel?.(); cutinCancel = null;
    cutinEl.className = '';
  }
  // 選んだ攻撃ごとのカットと、盤上に出す形。
  const SLASH_ROT = [-0.85, 0.7, 2.35, -2.45];
  const SPIRIT_FORM = { gran: 'rings', ivy: 'vine', spinel: 'line', king: 'prism', vard: 'roar', mari: 'feather' };
  const SKILL_FORM = {
    gran_wave: 'bolt', gran_mend: 'motes', gran_tide: 'rings', gran_current: 'pool', gran_spray: 'mist', gran_ocean: 'embrace',
    ivy_bind: 'vine', ivy_bloom: 'bloom', ivy_dance: 'waltz', ivy_renew: 'breath', ivy_grove: 'grove', ivy_sanctuary: 'sanctuary',
    spinel_break: 'line', spinel_guard: 'hex', spinel_sun: 'rays', spinel_polish: 'polish', spinel_verdict: 'verdict', spinel_spark: 'spark',
    king_prism: 'prism', king_canvas: 'canvas', king_resonance: 'resonance', king_edge: 'edge', king_mantle: 'mantle', king_spectrum: 'spectrum',
    vard_horn: 'horn', vard_focus: 'focus', vard_edge: 'fury', vard_roar: 'roar', vard_rush: 'rush', vard_dawn: 'dawn',
    mari_feather: 'feather', mari_step: 'step', mari_edge: 'glide', mari_breeze: 'breeze', mari_ring: 'ringwind', mari_song: 'song',
  };
  function spiritLook(id, name, sub, radius) {
    const s = SPIRITS[id];
    return { name, sub, color: s.color, rgb: s.rgb, art: GameArt.spiritEffects[id], form: SPIRIT_FORM[id] || 'sweep', action: 'attack', radius: radius || 0 };
  }
  function attackLook(u, opt = {}) {
    if (opt.cast) return opt.cast;
    if (u.side !== 'ally') return null;
    if (opt.normal && u.enchant && SPIRITS[u.enchant.id]) return spiritLook(u.enchant.id, SPIRITS[u.enchant.id].enchant.name, '心剣', 1);
    if (SPIRITS[u.kind]) return spiritLook(u.kind, u.name || SPIRITS[u.kind].name, '斬撃', 0);
    if (u.kind === 'chrome_human') return { name: u.name || '攻撃', sub: '斬撃', color: '#e8eeff', rgb: '225,232,255', art: 'crystal_slash', form: 'sweep', action: 'attack', radius: 0 };
    return { name: '心剣', sub: '斬撃', color: '#b9dcff', rgb: '150,200,255', art: 'crystal_slash', form: 'sweep', action: 'attack', radius: 0 };
  }
  function skillLook(skill) {
    const s = SPIRITS[skill.spirit];
    return { name: skill.name, sub: skill.type, color: s.color, rgb: s.rgb, art: GameArt.spiritEffects[skill.spirit], form: SKILL_FORM[skill.id] || 'sweep', action: skill.type === '技' ? 'attack' : 'cast', radius: skill.radius || 0, spread: Math.max(skill.radius || 0, skill.paint || 0) };
  }
  function stageCast(look, cell, from) {
    if (!look || !cell) return;
    const reach = look.spread || 0;
    const spots = reach > 0 ? areaCells(cell, reach) : [cell];
    const origin = from ? unitXY(from) : topOf(cell);
    artEffect(look.art, cell, 1.55 + Math.min(1.35, reach * 0.4));
    spots.forEach((c, i) => {
      const p = topOf(c);
      fxp.push({ k: 'cast', form: look.form, x: p.x, y: p.y, col: look.rgb, rad: tw * (c === cell ? 1.15 : 0.78), ang: Math.atan2(p.y - origin.y, p.x - origin.x), life: 0, max: ['hex', 'polish', 'mantle', 'sanctuary', 'pool'].includes(look.form) ? 1.2 : 0.98, delay: i * 0.035 });
    });
  }
  function attackCutIn(u, look) {
    if (!look || u.side !== 'ally') return;
    const face = u.kind === 'aria' ? 'aria' : (u.artId && GameArt.available(u.artId) ? u.artId : (GameArt.available(u.kind) ? u.kind : null));
    if (!face || !GameArt.available(face)) return;
    const dir = viewDir(u.dir);
    let motion = u.kind === 'aria' && GameArt.available('aria_d' + dir) ? 'aria_d' + dir : face;
    let action = look.action || 'attack';
    if (!GameArt.animation(motion, action)) {
      if (u.kind === 'aria' && GameArt.animation('aria', action)) motion = 'aria';
      else action = GameArt.animation(motion, 'attack') ? 'attack' : 'idle';
    }
    const token = ++cutinToken;
    cutinEl.innerHTML = `<div class="ci-dim"></div><div class="ci-band"></div><div class="ci-face" style="background-image:url('${GameStudio.picture(face) || 'assets/generated/frames/'+face+'/000.png'}')"></div><div class="ci-art"><canvas class="ci-generated" width="384" height="480" aria-label="${look.name}"></canvas></div><div class="ci-text"><div class="ci-sub">${look.sub}</div><div class="ci-name">${look.name}</div></div>`;
    cutinEl.style.setProperty('--c', look.color);
    cutinEl.style.setProperty('--rgb', look.rgb);
    cutinEl.dataset.form = look.form;
    cutinEl.className = '';
    void cutinEl.offsetWidth;
    cutinEl.className = 'show attack' + (dir === 2 || dir === 3 ? ' left' : '');
    cutinCancel?.();
    cutinCancel = GameArt.available(motion) ? GameArt.mount(cutinEl.querySelector('canvas'), motion, action, { rate: action === 'attack' ? 1.35 : 1.15, once: true }) : null;
    later(() => {
      if (cutinToken !== token || !cutinEl.classList.contains('attack')) return;
      cutinEl.className = 'out attack';
      later(() => {
        if (cutinToken !== token) return;
        cutinCancel?.(); cutinCancel = null;
        cutinEl.className = '';
      }, 240);
    }, reducedMotion() ? 420 : 780);
  }

  // ---------- 移動 ----------
  function canStep(u, a, b) {
    if (u.fly) return true;
    return b.walk && Math.abs(a.h - b.h) <= u.jump;
  }
  function reachable(u) {
    const start = idx(u.r, u.c);
    const d = new Map([[start, 0]]), prev = new Map(), q = [start];
    const mov = u.root ? 0 : effMov(u);
    while (q.length) {
      const i = q.shift(), di = d.get(i); if (di >= mov) continue;
      const c = cells[i];
      for (const n of nb4(c)) {
        const j = idx(n.r, n.c); if (d.has(j)) continue;
        if (!canStep(u, c, n)) continue;
        const o = unitAt(n); if (o && o.side !== u.side) continue;
        d.set(j, di + 1); prev.set(j, i); q.push(j);
      }
    }
    const ends = new Set();
    d.forEach((_, j) => { const c = cells[j]; if (c.walk && (j === start || !unitAt(c)) && !(u.side === 'enemy' && hiddenAt(c))) ends.add(j); });
    ends.delete(start);
    return { d, prev, ends, start };
  }
  function pathTo(info, id) {
    const out = []; let cur = id;
    while (cur !== info.start && cur !== undefined) { out.unshift(cur); cur = info.prev.get(cur); }
    return out;
  }
  function face(u, cell) {
    const dr = cell.r - u.r, dc = cell.c - u.c;
    if (!dr && !dc) return;
    u.dir = Math.abs(dr) >= Math.abs(dc) ? (dr < 0 ? 0 : 2) : (dc > 0 ? 1 : 3);
  }
  async function moveAlong(u, path, paintIt) {
    u.walkT = performance.now(); u.artMotion = null;
    const vis = FOG() && u.side === 'enemy' ? visibleSet() : null;
    for (const id of path) {
      if (!running) return;
      const to = cells[id], from = cellAt(u.r, u.c);
      face(u, to);
      // 霧の中の歩みは見せない（待たずに進める）
      if (vis && !vis.has(id) && !vis.has(idx(from.r, from.c))) { u.r = to.r; u.c = to.c; continue; }
      const a = topOf(from), b = topOf(to);
      u.dk = viewDepth(to) >= viewDepth(from) ? id : idx(from.r, from.c);
      const hop = u.fly ? th * 0.2 : to.h !== from.h ? th * 0.55 : th * 0.12;
      Audio2.sfx.step();
      await tween(u.fly ? 110 : 135, k => { u.mv = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * hop }; });
      u.r = to.r; u.c = to.c; u.mv = null; u.dk = null;
      // 伏兵に近づいたら、その場で足が止まる
      const near = u.side === 'ally' && TAC() ? ambushNear(u) : [];
      if (near.length) u.ambushed = near;
      if (paintIt) {
        const list = u.kind === 'aria' && GB.paintStep ? [to, ...nb4(to)] : [to];
        list.forEach((c, i) => { if (u.undo) u.undo.floors.push([c, c.floor]); paint(c, u.side === 'ally' ? 'rainbow' : 'dull', i * 40); });
        refreshHud();
      }
      if (u.ambushed) break;
    }
  }

  // ---------- 攻撃の計算 ----------
  const effRng = (u) => u.resonance ? [1, 2] : u.kind !== 'aria' ? u.rng : [1, (u.enchant && u.enchant.id === 'gran' ? 2 : 1) + GB.rng];
  function inRange(u, from, tc) {
    const d = dist(from, tc), rng = effRng(u);
    if (d < rng[0] || d > rng[1]) return false;
    if (rng[1] === 1 && !u.fly && Math.abs(from.h - tc.h) > 1) return false;
    return true;
  }
  function attackTargets(u, from) {
    const f = from || cellOf(u), set = new Set(), vis = FOG() && u.side === 'ally' ? visibleSet() : null;
    live().forEach(o => { if (foe(u, o) && inRange(u, f, cellOf(o)) && !(vis && lurking(o, vis))) set.add(idx(o.r, o.c)); });
    return set;
  }
  function attackSide(fromCell, d) {
    const v = DIRS[d.dir], ar = fromCell.r - d.r, ac = fromCell.c - d.c;
    const dot = ar * v[0] + ac * v[1];
    return dot > 0 ? 'front' : dot < 0 ? 'back' : 'side';
  }
  function calcDamage(a, d, opt = {}, from = null, rnd = true) {
    const ac = from || cellOf(a), dc = cellOf(d);
    const TA = TIER[a.side === 'ally' ? tierA : tierE], TD = TIER[d.side === 'ally' ? tierA : tierE];
    let atk = a.atk * TA.atk * (opt.power || 1) * furyBonus(a);
    if (ownFloor(a, ac)) atk *= 1.1;
    if (captainNear(a)) atk *= 1.15;   // 隊長の号令
    if (a.shaken) atk *= 0.8;         // 隊長を失って動揺
    if (opt.normal && (a.resonance || a.enchant && a.enchant.id === 'king')) atk *= 1.25;
    if (opt.normal && a.enchant) atk *= 1 + (bondRank(a.enchant.id) - 1) * 0.03;
    const pierce = opt.pierce || (opt.normal && (a.resonance || a.enchant && a.enchant.id === 'spinel'));
    let def = pierce ? 0 : d.def * TD.def * (d.guard ? 1.3 : 1) * (oppFloor(d, dc) && !(d.kind === 'aria' && GB.dullGuard) ? 0.9 : 1);
    const dh = ac.h - dc.h;
    let m = dh > 0 ? 1.15 : dh < 0 ? 0.9 : 1;
    const side = attackSide(ac, d);
    m *= side === 'back' ? 1.25 + (a.kind === 'aria' ? GB.back / 100 : 0) : side === 'side' ? 1.1 : 1;
    let dmg = atk * m * (rnd ? 0.92 + Math.random() * 0.16 : 1) - def * 0.5;
    if (d.armor > 0 && !pierce) dmg *= 0.35;
    // 土嚢：離れたところからの攻撃と迎撃を4割減らす（隣からの攻撃には効かない）
    if (dc.cover && (opt.intercept || dist(ac, dc) >= 2)) dmg *= 0.6;
    if (d.side === 'ally' && difficulty === 'gentle') dmg *= 0.6;
    return { dmg: Math.max(1, Math.round(dmg)), side, dh };
  }

  // ---------- 経験とLV ----------
  const MAX_LV = 99;
  // 経験は相手のLVで決まる。敵のLVは難易度で変わらないので、経験も難易度で変わらない。
  const expHit = (a, d) => Math.max(2, Math.min(25, 8 + (d.lv - a.lv) * 2));
  const expKill = (a, d) => Math.max(6, Math.min(80, 30 + (d.lv - a.lv) * 7 + (d.kind === 'boss' ? 30 : 0)));
  function gainExp(kind, amt, u) {
    const r = rec(kind);
    // セーブの育成範囲と統一。上限に届く分だけ受け取り、経験値の繰り越しを止める。
    const gain = Math.min(Number.isFinite(amt) ? Math.max(0, Math.floor(amt)) : 0, Math.max(0, (MAX_LV - r.lv) * 100 - r.exp));
    if (kind === 'aria') stats.expA += gain;
    r.exp += gain;
    while (r.lv < MAX_LV && r.exp >= 100) {
      r.exp -= 100;
      const oldLv = r.lv, before = statsOf(kind, oldLv);
      r.lv++;
      const after = statsOf(kind, r.lv);
      stats.levelUps.push({ name: KIND_NAME[kind] || SPIRITS[kind].name, from: oldLv, to: r.lv, hp: after.mhp - before.mhp, atk: after.atk - before.atk, def: after.def - before.def });
      if (u && !u.dead) {
        const af = statsFor(kind, r.lv);
        u.lv = r.lv; u.mhp = af.mhp; u.atk = af.atk; u.def = af.def; u.hp = Math.min(u.mhp, u.hp + (after.mhp - before.mhp));
        const p = unitXY(u);
        popNum(p.x, p.y - tw * u.hgt - 10, 'LEVEL UP!', 'lvup');
        fxp.push({ k: 'beam', x: p.x, y: p.y, col: '255,236,170', w: 0.45, life: 0, max: 1.1 });
        burst(p.x, p.y - tw * 0.5, 14, { col: '255,236,170', r: 6 });
        Audio2.sfx.levelup();
      } else if (u === null) {
        // 心剣に宿っている精霊
        const a = ariaU(); if (a) { const p = unitXY(a); popNum(p.x + tw * 0.3, p.y - tw * 1.1, `${SPIRITS[kind].name} LV UP`, 'lvup small'); }
      }
    }
    if (r.lv >= MAX_LV) r.exp = 0;
    saveParty();
  }

  // ---------- 攻撃 ----------
  function statsOf(kind, lv) { const s = GROW[kind]; return { mhp: Math.round(s.hp[0] + s.hp[1] * lv), atk: Math.round(s.atk[0] + s.atk[1] * lv), def: Math.round(s.def[0] + s.def[1] * lv) }; }
  // アリアは装備のぶんを足す
  function statsFor(kind, lv, gb = GB) {
    const s = statsOf(kind, lv);
    if (kind === 'aria') { s.mhp += gb.hp; s.atk += gb.atk; s.def += gb.def; }
    else if (SPIRITS[kind]) {
      const rank = bondRank(kind) - 1;
      s.mhp = Math.round(s.mhp * (1 + rank * 0.05)); s.atk = Math.round(s.atk * (1 + rank * 0.04)); s.def = Math.round(s.def * (1 + rank * 0.02));
    }
    return s;
  }
  function makeUnit(kind, side, lv, cell, extra = {}) {
    // 難易度は敵のLVを変えず、能力値だけを何LV分か上げ下げする（cfg.enemyPower、Progression.difficulties の power）。
    const plv = side === 'enemy' ? Math.max(1, lv + (cfg?.enemyPower || 0)) : lv;
    const G = GROW[kind], s = statsFor(kind, plv), ar = kind === 'aria';
    const v = side === 'enemy' && region && typeof Regions !== 'undefined' ? Regions.variant(region, kind) : null;
    if (side === 'enemy' && cfg.enemyBoost) { s.mhp = Math.round(s.mhp * cfg.enemyBoost.hp); s.atk = Math.round(s.atk * cfg.enemyBoost.atk); }
    // 序盤の戦場だけ、敵の強さを戦場ごとに下げる（LV1のアリアがひとりでもノーコンで越えられるように）。
    if (side === 'enemy' && cfg.enemyScale) { s.mhp = Math.max(1, Math.round(s.mhp * (cfg.enemyScale.hp || 1))); s.atk = Math.max(1, Math.round(s.atk * (cfg.enemyScale.atk || 1))); }
    return Object.assign({
      id: uid++, kind, side, lv, plv, r: cell.r, c: cell.c, hp: s.mhp, mhp: s.mhp, atk: s.atk, def: s.def, mov: G.mov + (ar ? GB.mov : 0), jump: G.jump + (ar ? GB.jump : 0), rng: G.rng, fly: !!G.fly, armor: G.armor || 0, hgt: G.h,
      dir: side === 'ally' ? 0 : 2, moved: false, acted: false, normalAttacks: 0, root: 0, guard: 0, enchant: null, summon: 0, name: (v && v.name) || KIND_NAME[kind] || (SPIRITS[kind] && SPIRITS[kind].name) || kind, word: '', variant: v, trait: v ? v.trait : null, artId: v && v.art ? v.art : null,
      flash: 0, lunge: null, knock: null, mv: null, dk: null, dieT: 0, bornT: performance.now(), hidden: false, dead: false,
    }, extra);
  }

  // 一撃を当てる（演出の中心）
  function strike(a, d, opt = {}) {
    const pd = unitXY(d);
    if (veiled(d)) {
      stats.phase0 = (stats.phase0 || 0) + 1;
      Audio2.sfx.miss();
      fxp.push({ k: 'slash', x: pd.x, y: pd.y - tw * 0.6, life: 0, max: 0.5, col: '230,236,255', len: 1.6 });
      floatText(pd.x, pd.y - tw * 1.4, '刃は、黒を通り抜けた', 'color', '#e8eeff');
      return { pass: true };
    }
    if (d.kind === 'boss' && cfg.bossShield && cells.some(c => c.beacon && !c.beaconOn)) {
      floatText(pd.x, pd.y - tw * 1.3, '防壁：復興の灯をすべて浄化して解除', 'sys');
      Audio2.sfx.miss(); return { pass: true };
    }
    if (d.guardian === 'coronel' && a.side === 'ally' && a.moved) opt = Object.assign({}, opt, { pierce: true });
    const res = calcDamage(a, d, opt);
    const mistFloor = cellOf(a);
    const misty = !!(mistFloor && mistFloor.gimmick && mistFloor.gimmick.id === 'mist' && mistFloor.floor !== 'rainbow');
    const miss = !opt.sure && res.side !== 'back' && Math.random() < 0.05 + (d.kind === 'aria' ? GB.evade / 100 : 0) + (d.trait === 'mist' ? 0.12 : 0) + (misty ? 0.12 : 0);
    const crit = !miss && !opt.noCrit && Math.random() < (res.side === 'back' ? 0.18 : 0.08) + (a.kind === 'aria' ? GB.crit / 100 : 0);
    if (a.side === 'ally' && !miss) { if (res.side === 'back') stats.back++; if (crit) stats.crit++; }
    const col = opt.col || '220,235,255';
    fxp.push({ k: 'slash', x: pd.x, y: pd.y - tw * d.hgt * 0.5, rot: SLASH_ROT[viewDir(a.dir)], life: 0, max: 0.42, col, len: crit ? 1.8 : 1.3 });
    if (miss) { popNum(pd.x, pd.y - tw * d.hgt * 0.6, 'MISS', 'miss'); if (misty) floatText(pd.x, pd.y - tw * d.hgt * 1.15, '霞', 'sys'); Audio2.sfx.miss(); d.knock = { t0: performance.now(), dx: tw * 0.25, dy: 0 }; return { miss: true }; }
    let dmg = res.dmg; if (crit) dmg = Math.round(dmg * 1.5);
    const film = cellOf(d);
    if (film && film.gimmick && film.gimmick.id === 'film' && !film.gimmick.cracked && d.trait !== 'plate') {
      film.gimmick.cracked = true; dmg = Math.max(1, Math.round(dmg * 0.5));
      floatText(pd.x, pd.y - tw * d.hgt * 1.2, '金膜が、割れた', 'sys');
    }
    if (d.trait === 'plate' && !d.plateUsed) { d.plateUsed = true; dmg = Math.max(1, Math.round(dmg * 0.5)); floatText(pd.x, pd.y - tw * d.hgt * 1.2, '金の被膜', 'sys'); }
    if (d.plate > 0) { d.plate--; dmg = Math.max(1, Math.round(dmg * 0.5)); floatText(pd.x, pd.y - tw * d.hgt * 1.15, '金継ぎが、傷を受け止めた', 'sys'); }
    if (d.guardian && GuardianCombat.tune) {
      const tuned = GuardianCombat.tune(GuardianCombat.profile(d.guardian), dmg, a, d, live().filter(u => u.side === 'ally' && !u.dead), cells);
      dmg = tuned.dmg;
      if (tuned.note && !opt.quiet) floatText(pd.x, pd.y - tw * d.hgt * 1.35, tuned.note, 'sys');
    }
    if (d.guardian) dmg = GuardianCombat.damage(d.hp,d.mhp,d.guardianPhase,dmg);
    if (crit) { FX.flash('255,255,255', 0.55); shake(11); Audio2.sfx.crit(); popNum(pd.x, pd.y - tw * d.hgt - 26, 'CRITICAL!', 'critw'); }
    else { Audio2.sfx.hit(); shake(4); }
    if (a.side === 'ally' && res.side !== 'front' && !opt.quiet) floatText(pd.x, pd.y - tw * d.hgt - 34, res.side === 'back' ? '背後から！' : '側面から', 'sys');
    if (res.dh > 0 && a.side === 'ally' && !opt.quiet) floatText(pd.x + tw * 0.4, pd.y - tw * d.hgt - 14, '高所', 'sys');
    d.hp = Math.max(0, d.hp - dmg);
    if (a.commander && a.commander.trait === 'root' && d.hp > 0 && !d.root) { d.root = 1; d.hazardRootUntil = turn + 1; floatText(pd.x, pd.y - tw * d.hgt * 1.3, '緑の蔓が、足を縛った', 'sys'); }
    if (d.guardian && d.hp > 0) guardianTransition(d);
    playMotion(d, 'hurt', 1.5, 260);
    d.flash = performance.now() + 220;
    const pa = unitXY(a), L = Math.hypot(pd.x - pa.x, pd.y - pa.y) || 1;
    d.knock = { t0: performance.now(), dx: (pd.x - pa.x) / L * tw * 0.18, dy: (pd.y - pa.y) / L * tw * 0.1 };
    popNum(pd.x, pd.y - tw * d.hgt * 0.55, dmg, crit ? 'crit' : d.side === 'ally' ? 'hurt' : '');
    burst(pd.x, pd.y - tw * d.hgt * 0.5, crit ? 18 : 9, { col: opt.col, r: crit ? 9 : 6 });
    if (d.side === 'ally') stats.taken += dmg;
    // 鉛
    if (d.armor > 0) {
      const brk = (opt.pierce || (opt.normal && (a.resonance || a.enchant && a.enchant.id === 'spinel'))) ? d.armor : 1;
      d.armor = Math.max(0, d.armor - brk);
      Audio2.sfx.crack();
      burst(pd.x, pd.y - tw * 0.4, 10, { col: '255,215,120', r: 5 });
      floatText(pd.x, pd.y - tw * d.hgt - 50, d.armor ? (cfg.layerLine || '外側の鉛が一枚、剥がれた') : '鉛が、砕けた', 'sys');
    }
    paint(cellOf(d), a.side === 'ally' ? 'rainbow' : 'dull');
    if (a.kind === 'aria' && GB.splash) paintArea(cellOf(d), 1, 'rainbow', 50);
    if (a.side === 'ally') {
      gainExp(a.kind, expHit(a, d), a);
      if (opt.normal && a.enchant) gainExp(a.enchant.id, 4, null);
      sp = Math.min(spCap(), sp + 1);
    }
    return { dmg, crit };
  }

  async function attack(a, d, opt = {}) {
    const my = sess;
    face(a, cellOf(d));
    const pa = unitXY(a), pd = unitXY(d);
    focus((pa.x + pd.x) / 2, (pa.y + pd.y) / 2 - tw * 0.5, 1.18);
    const en = opt.normal && a.enchant ? SPIRITS[a.enchant.id] : null;
    if (en) { opt.col = en.rgb; opt.skill = opt.skill || en.enchant.name; opt.color = en.color; }
    const look = attackLook(a, opt);
    if (opt.skill) await skillBanner(opt.skill, opt.color);
    else await wait(160);
    if (my !== sess) return;
    if (look) { attackCutIn(a, look); stageCast(look, cellOf(d), a); }
    const dx = pd.x - pa.x, dy = pd.y - pa.y, L = Math.hypot(dx, dy) || 1;
    const ranged = dist(cellOf(a), cellOf(d)) > 1;
    const reach = ranged ? tw * 0.18 : Math.min(L * 0.45, tw * 0.45);
    const slashRot = SLASH_ROT[viewDir(a.dir)];
    playMotion(a, a.kind === 'chrome' ? 'wave' : 'attack', 2.5);
    a.lunge = { dx: dx / L * reach, dy: dy / L * reach, t0: performance.now(), dur: 360 };
    Audio2.sfx.sword();
    fxp.push({ k: 'slash', x: pa.x + dx / L * reach * 0.45, y: pa.y - tw * a.hgt * 0.42, rot: slashRot, life: 0, max: 0.34, col: opt.col || (a.side === 'ally' ? '190,220,255' : '180,140,220'), len: 1.25 });
    if (ranged) fxp.push({ k: 'line', x: pa.x, y: pa.y - tw * a.hgt * 0.5, tx: pd.x, ty: pd.y - tw * d.hgt * 0.5, col: opt.col || (a.side === 'ally' ? '200,230,255' : '170,110,220'), life: 0, max: 0.5 });
    await wait(180);
    if (my !== sess) return;
    const r = strike(a, d, opt);
    if (!r.miss && !look && a.kind === 'chrome') artEffect('chrome_wave', cellOf(d), 2.3);
    if (r.pass) { await wait(700); unfocus(); return 'phase0'; }
    if (!r.miss && a.side === 'ally') {
      if (SPIRITS[a.kind]) gainBond(a.kind, 1, true, a.until ? 'summon' : null);
      else if (opt.normal && a.enchant) gainBond(a.enchant.id, 1, true, 'enchant');
    }
    if (r.crit) { focus(pd.x, pd.y - tw * 0.5, 1.32); await wait(110); }
    if (!r.miss && opt.normal && (a.enchant || a.resonance)) await enchantEffect(a, d, r.dmg);
    if (!r.miss && a.side === 'enemy' && a.trait && d.side === 'ally') await applyTrait(a, d);
    refreshHud();
    await wait(420);
    if (my !== sess) return;
    if (d.hp <= 0 && !d.dead) await defeat(d, a);
    // 遭遇戦の反撃：攻撃された側は、届く距離なら打ち返す（味方の通常攻撃と、敵の攻撃に対して）。
    if (ENC() && ENC().counter && !opt.counter && my === sess && running && !over && !d.dead && d.hp > 0 && !a.dead && a.hp > 0 && d.side !== a.side && !d.npc && (a.side === 'enemy' || opt.normal) && inRange(d, cellOf(d), cellOf(a))) {
      const q = unitXY(d); floatText(q.x, q.y - tw * d.hgt - 8, '反撃', 'sys');
      await attack(d, a, { counter: true, power: 0.8 });
      return;
    }
    unfocus();
    await wait(180);
  }

  // 国の色の敵の特性（regions.js）。ボスと守護者には付けない。
  async function applyTrait(a, d) {
    if (d.dead || d.hp <= 0) return;
    const dc = cellOf(d), p = unitXY(d);
    if (a.trait === 'push') {
      const dr = Math.sign(d.r - a.r), dcc = Math.sign(d.c - a.c), v = Math.abs(d.r - a.r) >= Math.abs(d.c - a.c) ? [dr, 0] : [0, dcc];
      const n = cellAt(d.r + v[0], d.c + v[1]);
      if (n && n.walk && !unitAt(n) && Math.abs(n.h - dc.h) <= 1) {
        const from = topOf(dc), to = topOf(n);
        d.dk = viewDepth(n) >= viewDepth(dc) ? idx(n.r, n.c) : idx(dc.r, dc.c);
        await tween(180, k => { d.mv = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; });
        d.r = n.r; d.c = n.c; d.mv = null; d.dk = null;
        floatText(to.x, to.y - tw, '押し流された', 'sys');
      }
    } else if (a.trait === 'ember') {
      nb4(dc).forEach((c, i) => paint(c, 'dull', i * 60));
      floatText(p.x, p.y - tw * 1.2, '燠火が、床をくすませた', 'sys');
    } else if (a.trait === 'root') {
      if (Math.random() < 0.5) { d.root = 1; d.hazardRootUntil = turn + 1; floatText(p.x, p.y - tw * 1.2, '蔦が、絡みついた', 'sys'); }
    } else if (a.trait === 'drain') {
      if (sp > 0 && drained < 2) { sp--; drained++; floatText(p.x, p.y - tw * 1.2, '共鳴を、吸われた', 'sys'); }
    }
  }
  async function enchantEffect(a, d, dmg) {
    const id = a.enchant?.id, all = !!a.resonance, dc = cellOf(d), p = unitXY(d);
    if (all || id === 'gran') {
      [dc, ...nb4(dc)].forEach((c, i) => paint(c, 'rainbow', i * 60));
      fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.2, grow: tw * 1.4, col: '120,210,255', life: 0, max: 1, w: 4 });
      if (d.hp > 0) {
        const dr = Math.sign(d.r - a.r), dcc = Math.sign(d.c - a.c);
        const v = Math.abs(d.r - a.r) >= Math.abs(d.c - a.c) ? [dr, 0] : [0, dcc];
        const n = cellAt(d.r + v[0], d.c + v[1]);
        if (n && n.walk && !unitAt(n) && Math.abs(n.h - dc.h) <= 1) {
          const from = topOf(dc), to = topOf(n);
          d.dk = viewDepth(n) >= viewDepth(dc) ? idx(n.r, n.c) : idx(dc.r, dc.c);
          await tween(180, k => { d.mv = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; });
          d.r = n.r; d.c = n.c; d.mv = null; d.dk = null;
          floatText(to.x, to.y - tw, '押し流した', 'sys');
        }
      }
    }
    if (all || id === 'ivy') {
      if (d.hp > 0) { d.root = 1; floatText(p.x, p.y - tw * 1.2, '蔦が、縛った', 'color', '#a8f0b0'); }
      const h = Math.max(1, Math.round(dmg * 0.3)); heal(a, h);
    }
    if (all || id === 'spinel') {
      burst(p.x, p.y - tw * 0.4, 12, { col: '255,220,130' });
    }
    if (id === 'mari') paintArea(cellOf(d),1,'rainbow',60);
    if (all || id === 'king') {
      paintArea(dc, 1, 'rainbow', 50);
      fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.3, grow: tw * 1.8, col: '210,180,255', life: 0, max: 1.1, w: 4 });
    }
    refreshHud();
  }
  function heal(u, amt) {
    const p = unitXY(u);
    const before = u.hp; u.hp = Math.min(u.mhp, u.hp + amt);
    popNum(p.x, p.y - tw * u.hgt * 0.6, '+' + (u.hp - before), 'heal');
    for (let i = 0; i < 8; i++) fxp.push({ k: 'spark', x: p.x + (Math.random() - .5) * tw * .5, y: p.y - Math.random() * tw * u.hgt, vx: 0, vy: -1, r: 5, col: '170,255,200', life: 0, max: 1, nograv: true, delay: i * 0.04 });
  }

  async function defeat(d, killer) {
    if (d.dead) return;
    if (d.side === 'enemy' && d.second && !d.second.used && !over) { d.hp = 0; await rise(d); return; }
    d.dead = true; d.dieT = performance.now();
    const p = unitXY(d), dc = cellOf(d);
    const inv = cfg.inverted;
    if (d.side === 'enemy') {
      // クロムの膜が剥がれきったら、貼りついていた白い膜も一緒にほどける
      if (d.kind === 'chrome') live().filter(m => m.kind === 'membrane').forEach(m => { m.dead = true; m.dieT = performance.now(); const q = unitXY(m); smoke(q.x, q.y - tw * 0.4, 12, '245,248,255'); });
      if (d.guardian) {
        const p = GuardianCombat.profile(d.guardian);
        const lines = [[p.name,p.freed],['アリア',p.freedReply||(d.kind==='chrome'?'白い膜だけ、切り分けられた。あなたの黒は、残ってる。':'穢れだけ、切り分けられた。あなたの色は残ってる。')]];
        guardianHistory.push({phase:3,lines}); say('戻ってきた声',lines.map(([who,text])=>`<b>${who}</b> ${text}`).join('<br>'),9000);
        d.intent = null;
      }
      stats.kills++;
      stats.gold += 8 + d.lv * 2;
      if (killer && killer.until) stats.summonKills++;
      if (killer && (killer.resonance || killer.kind === 'aria' && killer.enchant)) stats.enchantKills++;
      if (d.kind === 'boss' && live().some(u => u.side === 'enemy')) stats.bossEarly = true;
      stats.lastBoss = d.kind === 'boss';
      if (killer && killer.kind === 'aria') { if (GB.killHeal) heal(killer, Math.round(killer.mhp * GB.killHeal / 100)); if (GB.killSp) sp = Math.min(spCap(), sp + GB.killSp); }
      Audio2.sfx.cut();
      smoke(p.x, p.y - tw * 0.4, 26, inv ? '245,248,255' : '70,66,80');
      burst(p.x, p.y - tw * 0.4, 18, { delay: 0.05, max: 1.2 });
      fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.3, grow: tw * 1.6, col: '255,255,255', life: 0, max: 1.2 });
      if (inv) for (let i = 0; i < 8; i++) fxp.push({ k: 'starburst', x: p.x, y: p.y - tw * 0.4, vx: Math.cos(i * 0.785), vy: Math.sin(i * 0.785) * 0.54, life: 0, max: 1.4 });
      const left = live().filter(u => u.side === 'enemy').length;
      const word = d.commander ? `${d.name}「${d.commander.freed}」` : d.soldier ? (d.captain ? '隊長は、布告の黒から目を覚ました' : '黒い塗りが剥がれ、兵は我に返った') : left === 0 && cfg.rootWord ? cfg.rootWord : d.word;
      if (word) floatText(p.x, p.y - tw * 0.9, word, d.soldier ? 'color' : 'kegare', d.commander ? d.commander.color : d.soldier ? '#e6dcff' : undefined);
      if (d.commander) {
        // 近衛の色が戻る：周りの床に色が広がり、近くの兵が動揺する
        paintArea(dc, 2, 'rainbow', 80);
        live().filter(u => u.soldier && u.side === 'enemy' && dist(u, d) <= 3).forEach(u => { u.shaken = true; });
        if (d.commander.trait === 'fog') { const q = unitXY(d); floatText(q.x, q.y - tw * 1.3, '藍の霧が薄れた', 'sys'); }
      }
      if (d.captain) {
        const rest = live().filter(u => u.side === 'enemy');
        if (ENC() && ENC().objective === 'commander') {
          rest.forEach(u => { u.dead = true; u.dieT = performance.now(); const q = unitXY(u); smoke(q.x, q.y - tw * 0.4, 10, '40,34,60'); floatText(q.x, q.y - tw, '退いた', 'sys'); });
        } else rest.forEach(u => { if (u.soldier) u.shaken = true; });
      }
      paintArea(dc, 1, 'rainbow', 90);
      if (!inv && cfg.renoir !== false) {
        const rb = $id('renoirBox').getBoundingClientRect();
        if (rb.width) { const tgt = toWorld(rb.left + rb.width / 2, rb.top + rb.height / 2); fxp.push({ k: 'orb', x: p.x, y: p.y - tw * 0.4, tx: tgt.x, ty: tgt.y, life: 0, max: 1.3, delay: 0.5 }); }
      }
      if (killer && killer.side === 'ally') { gainExp(killer.kind, expKill(killer, d), killer); if (killer.enchant) gainExp(killer.enchant.id, 12, null); sp = Math.min(spCap(), sp + 2); }
      maybeColorWord(p);
      (cfg.beats || []).forEach(b => { if (!b.shown && stats.kills >= b.at) { b.shown = true; later(() => { if (!over) say(b.who, b.text, 4600); }, 900); } });
      updateSubject();
      tutorialStep('kill');
      refreshHud();
      await wait(450);
      if (stage >= (cfg.finale ? 2 : 1) && !live().some(u => u.side === 'enemy')) {
        // 隠れている伏兵が残っていれば、勝ちの前に姿を現す
        const lurk = units.filter(u => u.hidden && u.ambush && !u.dead);
        if (lurk.length) { await springAmbush(lurk); } else win();
      }
    } else if (d.kind === 'aria' || d.kind === 'chrome_human' || d.npc) {
      smoke(p.x, p.y - tw * 0.5, 20, '20,10,30');
      if (d.npc) floatText(p.x, p.y - tw, `${d.name}が倒れた`, 'sys');
      lose();
    } else if (d.kind === 'noir') {
      smoke(p.x, p.y - tw * 0.4, 16, '20,16,32');
      floatText(p.x, p.y - tw, 'ノアールは、布の中へ戻った', 'color', '#d8d0ea');
      fxp.push({ k: 'beam', x: p.x, y: p.y, col: '180,170,210', w: 0.35, life: 0, max: 0.9 });
      refreshHud();
      await wait(300);
    } else {
      stats.down++;
      if (d.until && SPIRITS[d.kind]) defeatedSpirits.add(d.kind);
      floatText(p.x, p.y - tw, `${d.name}は、アリアの胸の中へ還った${defeatedSpirits.has(d.kind) ? '（この戦闘中は使えない）' : ''}`, 'color', SPIRITS[d.kind] ? SPIRITS[d.kind].color : '#fff');
      fxp.push({ k: 'beam', x: p.x, y: p.y, col: SPIRITS[d.kind] ? SPIRITS[d.kind].rgb : '255,255,255', w: 0.4, life: 0, max: 1 });
      refreshHud();
      await wait(300);
    }
  }
  function maybeColorWord(p) {
    const words = cfg.colorWords || [];
    if (!words.length || stats.kills % 2 === 0 && stats.kills > 1) return;
    later(() => floatText(p.x + tw * 0.6, p.y - tw * 1.6, words[colorIdx++ % words.length], 'color', cfg.wordHue || cfg.hue), 700);
  }

  // ---------- 技 ----------
  // 選んだマスの先を、使用者から見た方向へ n マス。壁と盤外で止まる。
  function beyondCells(from, cell, n) {
    const dr = Math.sign(cell.r - from.r), dc = Math.sign(cell.c - from.c);
    if ((!dr && !dc) || !n) return [];
    const out = [];
    for (let i = 1; i <= n; i++) {
      const c = cellAt(cell.r + dr * i, cell.c + dc * i);
      if (!c || !c.walk) break;
      out.push(c);
    }
    return out;
  }
  function giveWind(o, n) {
    if (!o || !n) return;
    o.windTurns = Math.max(o.windTurns || 0, n);
    o.windFrom = turn;
  }
  async function shoveFrom(a, d) {
    if (!d || d.dead || d.hp <= 0) return;
    const dc = cellOf(d);
    const dr = Math.sign(d.r - a.r), dcc = Math.sign(d.c - a.c);
    const v = Math.abs(d.r - a.r) >= Math.abs(d.c - a.c) ? [dr, 0] : [0, dcc];
    if (!v[0] && !v[1]) return;
    const n = cellAt(d.r + v[0], d.c + v[1]);
    if (!(n && n.walk && !unitAt(n) && Math.abs(n.h - dc.h) <= 1)) return;
    const from = topOf(dc), to = topOf(n);
    d.dk = viewDepth(n) >= viewDepth(dc) ? idx(n.r, n.c) : idx(dc.r, dc.c);
    await tween(180, k => { d.mv = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; });
    d.r = n.r; d.c = n.c; d.mv = null; d.dk = null;
    floatText(to.x, to.y - tw, '押し流した', 'sys');
  }
  function doRenoir(u) { return runTask((async () => {
    const my = sess; busy = true; hideMenu(); endBtn.disabled = true;
    renoirUsed = true; sp -= 6;
    await skillBanner('ノアール · 四響エンチャント', '#dac1fa');
    if (my !== sess) return;
    u.resonance = { turns: 3, from: turn }; playMotion(u, 'purify', 1.5);
    for (const id of Object.values(GameArt.spiritEffects)) artEffect(id, cellOf(u), 1.5);
    Audio2.sfx.skill(); await wait(700);
    if (my !== sess || over) return;
    busy = false; endBtn.disabled = false; refreshHud(); select(u, true); showMenu(u);
  })()); }
  async function purify(a, cell) {
    const my = sess;
    await skillBanner(a.kind === 'chrome_human' ? 'ノアールの浄化' : '透明の浄化', '#dacfff');
    if (my !== sess) return;
    playMotion(a, 'purify', 1.5); artEffect('night_sky', cell, 1.8); Audio2.sfx.heal();
    paintArea(cell, 2, 'rainbow', 60); stats.purify++;
    if (cell.beacon && !cell.beaconOn) {
      cell.beaconOn = true; const p = topOf(cell); floatText(p.x, p.y - tw, '復興の灯が、つながった', 'color', '#bfe9d0');
      if (!cells.some(c => c.beacon && !c.beaconOn) && cfg.bossShield) say('ノアール', '灯が届いた。防壁が開く、核に届くよ。', 4500);
    }
    gainExp(a.kind, 10, a); refreshHud(); await wait(700);
    if (my === sess && !live().some(u => u.side === 'enemy')) win();
  }
  async function pray(a, target) {
    const p = unitXY(target);
    focus(p.x, p.y - tw * 0.5, 1.12);
    await skillBanner('夜の祈り', '#bfffd6');
    playMotion(a, 'pray', 2, 500); artEffect('pray_heal', cellOf(target), 1.6);
    Audio2.sfx.heal();
    fxp.push({ k: 'beam', x: p.x, y: p.y, col: '170,255,210', w: 0.5, life: 0, max: 1.1 });
    fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.2, grow: tw * 1.2, col: '190,255,220', life: 0, max: 1 });
    heal(target, Math.round(target.mhp * 0.35));
    paintArea(cellOf(target), 1, 'rainbow', 70);
    gainExp(a.kind, 10, a);
    await wait(700); unfocus(); await wait(120);
  }
  function skillTargets(a, skill) {
    const set = new Set();
    if (skill.target === 'area') cells.filter(c => c.walk && dist(c, a) <= skill.range).forEach(c => set.add(idx(c.r, c.c)));
    else live().filter(o => dist(o, a) <= skill.range && (skill.target === 'ally' ? o.side === 'ally' : foe(a, o))).forEach(o => set.add(idx(o.r, o.c)));
    return set;
  }
  async function spiritSkill(a, skill, cell) {
    const s = SPIRITS[skill.spirit], p = topOf(cell);
    face(a, cell); focus(p.x, p.y - tw * 0.5, 1.15);
    const look = skillLook(skill);
    await skillBanner(skill.name, s.color);
    attackCutIn(a, look);
    playMotion(a, look.action, 1.8, 280);
    stageCast(look, cell, a);
    gainBond(skill.spirit, 2, true); stats.spiritUses++; stats.skillUses++;
    stats.skillBySpirit[skill.spirit] = (stats.skillBySpirit[skill.spirit] || 0) + 1;
    Audio2.sfx.skill();
    const rainbowBefore = skill.rainbow ? new Set(cells.filter(c => c.floor === 'rainbow').map(c => idx(c.r, c.c))) : null;
    paintArea(cell, skill.paint, 'rainbow', 60);
    if (skill.selfWind) giveWind(a, skill.selfWind);
    if (skill.allyWind) live().filter(o => o.side === 'ally' && dist(o, cell) <= (skill.radius || 0)).forEach(o => giveWind(o, skill.allyWind));
    const hitsSide = o => skill.target === 'ally' ? o.side === 'ally' : foe(a, o);
    const targets = live().filter(o => dist(o, cell) <= (skill.radius || 0) && hitsSide(o));
    const lineCells = skill.line ? beyondCells(a, cell, skill.line) : [];
    lineCells.forEach((c, i) => paint(c, 'rainbow', i * 80));
    const struck = [];
    let damage = 0, hits = 0;
    const affect = async (o) => {
      if (skill.heal) {
        let ratio = skill.heal * (1 + (bondRank(skill.spirit) - 1) * 0.04);
        if (skill.fury) ratio *= Progression.furyPower(o.hp, o.mhp);
        heal(o, Math.round(o.mhp * Math.min(0.8, ratio)));
      }
      if (skill.wind) giveWind(o, skill.wind);
      if (skill.guard) o.guard = Math.max(o.guard, skill.guard);
      if (skill.cleanse) o.root = 0;
      if (skill.plate) o.plate = Math.max(o.plate || 0, skill.plate);
      if (skill.power) {
        let power = skill.power * (1 + (bondRank(skill.spirit) - 1) * 0.03);
        if (skill.fury) power *= Progression.furyPower(a.hp, a.mhp);
        if (rainbowBefore && rainbowBefore.has(idx(o.r, o.c))) power *= 1.25;
        const r = strike(a, o, { power, pierce: skill.pierce, sure: true, col: s.rgb, quiet: true });
        damage += r.dmg || 0;
        if (r && !r.pass && !r.miss) hits++;
        if (skill.root && o.hp > 0) o.root = Math.max(o.root, skill.root);
      }
      struck.push(o);
      await wait(100);
    };
    for (const o of targets) await affect(o);
    if (skill.line) {
      const seen = new Set(targets.map(o => o.id));
      for (const c of lineCells) {
        const o = unitAt(c);
        if (!o || !hitsSide(o) || seen.has(o.id)) continue;
        seen.add(o.id);
        await affect(o);
      }
    }
    if (skill.line && hits >= 2) stats.flashMulti++;
    if (skill.push) {
      const movers = struck.filter(o => o.side !== a.side && o.hp > 0 && !o.dead);
      for (let i = movers.length - 1; i >= 0; i--) await shoveFrom(a, movers[i]);
    }
    if (skill.drain && damage) heal(a, Math.round(damage * skill.drain));
    if (skill.heal) gainExp('aria', 10, a);
    gainExp(skill.spirit, 6, null);
    refreshHud(); await wait(450);
    for (const o of struck) if (o.hp <= 0 && !o.dead) await defeat(o, a);
    unfocus(); await wait(150);
  }
  async function useItem(a, id, cell) {
    const it = ITEMS[id], t = unitAt(cell) || a, p = topOf(cell);
    focus(p.x, p.y - tw * 0.5, 1.12);
    await skillBanner(it.name, '#ffe9b8');
    if (it.heal) { Audio2.sfx.heal(); fxp.push({ k: 'beam', x: p.x, y: p.y, col: '190,255,215', w: 0.45, life: 0, max: 1 }); heal(t, Math.max(1, Math.round(t.mhp * it.heal))); }
    if (it.sp) { sp = Math.min(spCap(), sp + it.sp); const q = unitXY(t); popNum(q.x, q.y - tw * t.hgt * 0.6, `共鳴+${it.sp}`, 'heal'); Audio2.sfx.star(4); burst(q.x, q.y - tw * 0.5, 12, { col: '220,200,255' }); }
    if (it.guard) { t.guard = it.guard; const q = unitXY(t); floatText(q.x, q.y - tw * 1.3, '守りが固まった', 'sys'); Audio2.sfx.choose(); }
    if (it.paint) { paintArea(cell, it.paint, 'rainbow', 70); Audio2.sfx.star(2); burst(p.x, p.y - tw * 0.2, 16, {}); }
    refreshHud();
    await wait(650); unfocus(); await wait(120);
  }
  async function nightSky(a, cell) {
    const p = topOf(cell);
    focus(p.x, p.y - tw * 0.4, 1.12);
    await skillBanner('小さな夜空', '#cfd8ff');
    const skyLook = { name: '小さな夜空', sub: '魔法', color: '#cfd8ff', rgb: '200,215,255', art: 'night_sky', form: 'sky', action: 'cast', radius: 2 };
    attackCutIn(a, skyLook);
    playMotion(a, 'cast', 1.8, 280);
    stageCast(skyLook, cell, a);
    Audio2.sfx.star(3); Renoir.skyCast();
    for (let i = 0; i < 16; i++) fxp.push({ k: 'starburst', x: p.x, y: p.y - tw * 0.3, vx: Math.cos(i * 0.39) * 1.6, vy: Math.sin(i * 0.39) * 0.9, life: 0, max: 1.5 });
    paintArea(cell, 2, 'rainbow', 80);
    const hit = live().filter(o => foe(a, o) && !veiled(o) && dist(cellOf(o), cell) <= 2);
    await wait(300);
    for (const o of hit) { strike(a, o, { power: 0.9, sure: true, col: '200,215,255', quiet: true }); await wait(120); }
    await wait(450);
    for (const o of hit) if (o.hp <= 0 && !o.dead) await defeat(o, a);
    unfocus(); await wait(150);
  }
  async function summon(a, id, cell) {
    const my = sess;
    await cutIn('summon', id);
    if (my !== sess) return;
    const s = SPIRITS[id], lv = rec(id).lv;
    const u = makeUnit(id, 'ally', lv, cell, { summon: 3 + GB.summonTurns, until: turn + 3 + GB.summonTurns, acted: true, moved: true, dir: a.dir });
    stats.spiritUses++;
    units.push(u);
    playMotion(u, 'summon', 1, 500); artEffect(GameArt.spiritEffects[id], cell, 2.5);
    gainBond(id, 3, true, 'summon');
    const p = topOf(cell);
    focus(p.x, p.y - tw * 0.5, 1.14);
    fxp.push({ k: 'beam', x: p.x, y: p.y, col: s.rgb, w: 0.8, life: 0, max: 1.3 });
    for (let i = 0; i < 3; i++) fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.3, grow: tw * (1.5 + i), col: s.rgb, life: 0, max: 1.2 + i * 0.2, w: 4, delay: i * 0.12 });
    burst(p.x, p.y - tw * 0.5, 22, { col: s.rgb, r: 8 });
    Audio2.sfx.skill();
    await wait(500);
    await skillBanner(s.summon.name, s.color);
    paintArea(cell, s.summon.rad === 3 && id === 'ivy' ? 1 : s.summon.rad, 'rainbow', 70);
    const foes = live().filter(o => o.side === 'enemy');
    if(id==='mari'){
      live().filter(o=>o.side==='ally').forEach(o=>{o.windTurns=Math.max(o.windTurns||0,2);o.windFrom=turn;});
      floatText(p.x,p.y-tw*1.4,'帰り道に、追い風が吹いた','color','#ffe08a');await wait(400);
    } else if (id === 'vard') {
      const hit = foes.filter(o => dist(cellOf(o), cell) <= 2);
      for (const o of hit) { strike(u, o, { power: 1.05, sure: true, noCrit: true, col: s.rgb, quiet: true }); await wait(90); }
      await wait(400); for (const o of hit) if (o.hp <= 0) await defeat(o, u);
    } else if (id === 'gran') {
      Audio2.sfx.wave();
      const hit = foes.filter(o => dist(cellOf(o), cell) <= 2);
      for (const o of hit) { strike(u, o, { power: 1.2, sure: true, col: s.rgb, quiet: true }); await wait(110); }
      await wait(400); for (const o of hit) if (o.hp <= 0) await defeat(o, u);
    } else if (id === 'ivy') {
      const hit = foes.filter(o => dist(cellOf(o), cell) <= 3);
      for (const o of hit) { strike(u, o, { power: 0.5, sure: true, col: s.rgb, quiet: true, noCrit: true }); if (o.hp > 0) o.root = 1; await wait(90); }
      if (hit.length) floatText(p.x, p.y - tw * 1.4, '茨が、穢れだけを縛った', 'color', '#a8f0b0');
      await wait(400); for (const o of hit) if (o.hp <= 0) await defeat(o, u);
    } else if (id === 'spinel') {
      Audio2.sfx.heal();
      live().filter(o => o.side === 'ally').forEach(o => { heal(o, Math.round(o.mhp * (0.35 + (bondRank(id) - 1) * 0.02))); o.guard = 2; });
      floatText(p.x, p.y - tw * 1.4, '傷のところが、いちばん強く光った', 'color', '#ffe09a');
      await wait(500);
    } else if (id === 'king') {
      FX.flash('230,210,255', 0.6);
      for (const o of foes) { strike(u, o, { power: 0.65, sure: true, col: s.rgb, quiet: true }); await wait(70); }
      await wait(450); for (const o of foes) if (o.hp <= 0) await defeat(o, u);
    }
    gainExp(id, 20, u);
    refreshHud();
    unfocus(); await wait(200);
  }
  function doEnchant(a, id) { return runTask((async () => {
    busy = true; hideMenu(); endBtn.disabled = true;
    sp -= COST_ENCHANT; enchantUsed = true;
    await cutIn('enchant', id);
    const s = SPIRITS[id];
    a.enchant = { id, turns: 3 + GB.enchantTurns, from: turn };
    playMotion(a, 'enchant_' + id, 1.8, 500); artEffect(GameArt.spiritEffects[id], cellOf(a), 1.6);
    stats.spiritUses++;
    gainBond(id, 2, true, 'enchant');
    const p = unitXY(a);
    fxp.push({ k: 'beam', x: p.x, y: p.y, col: s.rgb, w: 0.55, life: 0, max: 1 });
    burst(p.x, p.y - tw * 0.7, 16, { col: s.rgb });
    floatText(p.x, p.y - tw * 1.6, `${s.name}が、心剣に宿った`, 'color', s.color);
    busy = false; endBtn.disabled = false;
    refreshHud();
    if (sel === a) { if (!a.moved) moveInfo = reachable(a); showMenu(a); showInfo(a); }
  })()); }
  async function departSpirit(u) {
    const p = unitXY(u);
    floatText(p.x, p.y - tw * 1.2, `${u.name}は、アリアの胸の中へ還った`, 'color', SPIRITS[u.kind].color);
    fxp.push({ k: 'beam', x: p.x, y: p.y, col: SPIRITS[u.kind].rgb, w: 0.4, life: 0, max: 1 });
    u.dead = true; u.dieT = performance.now();
    await wait(500);
  }

  function summonCells(a) {
    const set = new Set();
    cells.forEach(c => { const d = dist(c, cellOf(a)); if (d >= 1 && d <= 2 && c.walk && !unitAt(c)) set.add(idx(c.r, c.c)); });
    // 陣取り：自軍の拠点のそばにも、精霊を呼べる
    if (CAMP()) campCells('ally').forEach(k => nb4(k).concat([k]).forEach(c => { if (c.walk && !unitAt(c)) set.add(idx(c.r, c.c)); }));
    return set;
  }
  function areaOf(cmd, cell) {
    if (!cmd || !cell || !targets || !targets.has(idx(cell.r, cell.c))) return null;
    const s = new Set();
    const add = (c) => { if (c) s.add(idx(c.r, c.c)); };
    if (cmd === 'sky' || cmd === 'purify') areaCells(cell, 2).forEach(add);
    else if (cmd === 'pray') areaCells(cell, 1).forEach(add);
    else if (cmd.startsWith('item:')) { const it = ITEMS[cmd.slice(5)]; if (it && it.paint) areaCells(cell, it.paint).forEach(add); else add(cell); }
    else if (cmd.startsWith('summon:')) { const id = cmd.slice(7); areaCells(cell, SPIRITS[id].summon.rad).forEach(add); }
    else if (cmd.startsWith('skill:')) {
      const skill = learnedForBattle().find(s => s.id === cmd.slice(6));
      areaCells(cell, Math.max(skill?.radius || 0, skill?.paint || 0)).forEach(add);
      if (skill?.line && sel) beyondCells(sel, cell, skill.line).forEach(add);
    }
    else add(cell);
    return s;
  }

  // ---------- 手番 ----------
  async function playerPhase() {
    const my = sess;
    turn++; phase = 'player'; enchantUsed = false; summonsThisTurn = 0;
    units = units.filter(u => !u.dead || performance.now() - u.dieT < 1000);
    if (checkObjective()) return;
    if (turn > 1) {
      for (const u of live().filter(u => u.until)) { u.summon = u.until - turn; if (u.summon < 0) await departSpirit(u); }
      const a = ariaU();
      const ch = live().find(u => u.kind === 'chrome_human');
      if (ch?.resonance && turn > ch.resonance.from) { ch.resonance.turns--; if (ch.resonance.turns <= 0) { ch.resonance = null; say('ノアール', '四つの光が、静かな剣へ戻った。四響はこの戦闘では使用済み。', 4000); } }
      if (a && a.enchant && turn > a.enchant.from) {
        a.enchant.turns--;
        if (a.enchant.turns <= 0) { const p = unitXY(a); floatText(p.x, p.y - tw * 1.5, `${SPIRITS[a.enchant.id].name}が、心剣から離れた`, 'sys'); a.enchant = null; }
      }
      live().filter(u => u.side === 'ally').forEach(u => { if (u.guard) u.guard--;if(u.windTurns&&turn>u.windFrom)u.windTurns--; });
      const T = TIER[tierA];
      sp = Math.min(spCap(), sp + 1 + T.sp + GB.spTurn);
      const ar = ariaU(); if (ar && GB.regen && ar.hp < ar.mhp) heal(ar, Math.round(ar.mhp * GB.regen / 100));
      if (T.regen) live().filter(u => u.side === 'ally' && u.hp < u.mhp).forEach(u => heal(u, Math.round(u.mhp * T.regen)));
    }
    if (CAMP()) refillCP();
    live().filter(u => u.side === 'ally').forEach(u => { if (CAMP()) { u.actions = 0; if (u.baseMov != null) u.mov = u.baseMov; } u.moved = !!u.npc; u.acted = !!u.npc; u.normalAttacks = 0; u.undo = null; u.summonChain = false; if (u.hazardRootUntil != null && turn > u.hazardRootUntil) { u.root = 0; u.hazardRootUntil = null; } });
    if (cfg.finale && stage === 1 && turn > rescueTurn + 1 && awakened < (cfg.spirits || []).length) awaken();
    live().filter(u=>u.guardian).forEach(e=>guardianIntent(e));
    refreshHud();
    await showBanner('player', 'PLAYER PHASE', `TURN ${turn}　—　${floorNames()[0]}の手番`);
    if (my !== sess || over) return;
    if (CAMP()) { hqAlarm(); commanderSightings(); }
    if (TAC()) { await warnWaves(); if (my !== sess || over) return; }
    busy = false; mode = 'idle';
    refreshHud();
    phaseLabel.textContent = '味方を選んでください';
    endBtn.disabled = false;
    const a = ariaU();
    if (a && (live().filter(u => u.side === 'ally').length === 1 || turn === 1)) select(a, true);
    tutorialStep('turn');
  }
  function endPlayerPhase() { return runTask((async () => {
    if (phase !== 'player' || busy || over || paused || mode === 'facing') return;
    hideSay();
    const my = sess;
    busy = true; deselect(); threat = null; endBtn.disabled = true;
    phaseLabel.textContent = '';
    await enemyPhase();
    if (my !== sess || over) return;
    if (cfg.finale && stage === 0 && rescueDue()) { await rescue(); if (my !== sess || over) return; }
    else if (cfg.finale && stage === 1 && turn >= rescueTurn + 4) { await realize(); return; }
    await playerPhase();
  })()); }
  async function floorTurn(side) {
    for(const u of live().filter(unit=>unit.side===side)){
      const c=cellOf(u),g=c.gimmick;
      if(!g || g.id!=='vine' || gimmickQuiet(c)) u.vineCell=null;
      if(!g || gimmickQuiet(c)) continue;
      if(g.id==='current'){
        const [dr,dc]=DIRS[g.dir];
        await pushFrom({r:u.r-dr,c:u.c-dc},u);
      }else if(g.id==='vine' && u.vineCell!==c){
        u.vineCell=c;u.root=Math.max(1,u.root||0);
        if(side==='ally')u.hazardRootUntil=turn+1;
        const p=unitXY(u);floatText(p.x,p.y-tw,'蔦が足に絡んだ','sys');
      }else if(g.id==='siphon' && side==='ally'){
        const gain=c.floor==='rainbow'?1:-1;
        sp=Math.min(spCap(),Math.max(0,sp+gain));
        const p=unitXY(u);floatText(p.x,p.y-tw,gain>0?'共鳴 +1':'共鳴 −1','sys');
      }
    }
    if(side==='ally' && region==='hill') for(const c of cells){
      if(c.gimmick?.id==='ember' && !gimmickQuiet(c)){
        const target=nb4(c).find(n=>n.walk && n.floor==='neutral');if(target)paint(target,'dull');
      }
    }
    refreshHud();
  }
  async function enemyPhase() {
    const my = sess;
    phase = 'enemy';
    await showBanner('enemy', 'ENEMY PHASE', ENC() ? '遣い兵の手番' : cfg.inverted ? '白い膜の手番' : '穢れの手番');
    if (my !== sess || over) return;
    await floorTurn('ally');
    await reinforce();
    await campReinforce();
    if (TAC()) {
      await spawnWaves(); await revealAmbushes();
      if (TAC().charge && turn >= TAC().charge.turn && !chargeAnnounced) {
        chargeAnnounced = true;
        const a = ariaU(), p = a ? unitXY(a) : { x: W / 2, y: H / 2 };
        floatText(p.x, p.y - tw * 1.6, '敵が、一斉に動き出した', 'sys'); Audio2.sfx.expose(); await wait(500);
      }
    }
    if (my !== sess || over) return;
    drained = 0;
    const T = TIER[tierE];
    if (T.regen) live().filter(u => u.side === 'enemy' && u.hp < u.mhp).forEach(u => heal(u, Math.round(u.mhp * T.regen)));
    const nearest = (e) => Math.min(99, ...live().filter(u => u.side === 'ally').map(u => dist(u, e)));
    const es = live().filter(u => u.side === 'enemy').sort((a, b) => nearest(a) - nearest(b));
    for (const e of es) {
      if (my !== sess || over || !running) return;
      if (e.dead) continue;
      if (e.fresh) { e.fresh = false; continue; }   // 現れたばかりの増援（ハード以外）
      await enemyAct(e);
      await wait(140);
    }
    unfocus();
    if(my===sess && !over) await floorTurn('enemy');
  }
  function distField(e, allies) {
    const f = new Map(), q = [];
    allies.forEach(a => { const i = idx(a.r, a.c); f.set(i, 0); q.push(i); });
    while (q.length) {
      const i = q.shift(), c = cells[i], d = f.get(i);
      for (const n of nb4(c)) { const j = idx(n.r, n.c); if (f.has(j)) continue; if (!canStep(e, n, c)) continue; f.set(j, d + 1); q.push(j); }
    }
    return f;
  }
  async function enemyAct(e) {
    const my = sess;
    if (veiled(e)) { if (e.guardian) await guardianResolve(e); return; }
    const ec = cellOf(e);
    if (e.guardian) { await guardianResolve(e); if (my !== sess || over || !running) return; }
    // 侵食：まわりの床をくすませる
    if (e.kind !== 'chrome' && !e.soldier) {
      const n = e.kind === 'boss' ? 2 : 1;
      const cand = shuffle(nb8(ec).filter(c => c.walk && c.floor !== 'dull'));
      cand.slice(0, n).forEach((c, i) => { paint(c, 'dull', i * 120); const p = topOf(c); smoke(p.x, p.y, 5, cfg.inverted ? '240,244,255' : '25,12,30', { a: 0.4 }); });
      if (cand.length) refreshHud();
    }
    // 核は言葉を産む
    if (e.kind === 'boss' && !e.guardian && turn % 3 === 0 && live().filter(u => u.side === 'enemy').length < (cfg.spawnCap || 5)) {
      const free = shuffle(nb4(ec).filter(c => c.walk && !unitAt(c)));
      if (free.length) {
        const words = cfg.kegWords || [];
        const u = makeUnit(cfg.spawnKind || 'shade', 'enemy', Math.max(1, e.lv - 2), free[0], { word: words[kegIdx++ % Math.max(1, words.length)] || '' });
        units.push(u); totalFoes++;
        const p = topOf(free[0]);
        focus(p.x, p.y - tw * 0.4, 1.08);
        smoke(p.x, p.y - tw * 0.3, 18, '15,5,25');
        Audio2.sfx.expose();
        floatText(p.x, p.y - tw * 1.1, '穢れが、言葉を産んだ', 'sys');
        paint(free[0], 'dull');
        await wait(700);
        if (my !== sess) return;
      }
    }
    const allies = live().filter(u => u.side === 'ally');
    if (!allies.length) return;
    // 守備兵：近づかれるまで持ち場を動かない。一度動き出したら、ふつうの兵と同じ。
    // 近衛（anchor）は旗から決して離れない。届く相手だけを打つ。
    if (e.holdUntil && turn >= e.holdUntil) { e.hold = false; e.holdUntil = null; }
    if (e.hold || e.anchor) {
      const reach = e.mov + e.rng[1];
      if (!e.anchor && allies.some(a => dist(a, e) <= reach)) { e.hold = false; const p = unitXY(e); floatText(p.x, p.y - tw, '持ち場を離れた', 'sys'); }
      else {
        const t = allies.find(a => inRange(e, cellOf(e), cellOf(a)));
        if (t) await attack(e, t, { col: '170,110,220' });
        return;
      }
    }
    const rch = reachable(e);
    const options = [rch.start, ...rch.ends];
    let best = null;
    for (const id of options) {
      const cell = cells[id];
      for (const a of allies) {
        if (!inRange(e, cell, cellOf(a))) continue;
        const est = calcDamage(e, a, {}, cell, false).dmg;
        const score = est + (est >= a.hp ? 60 : 0) + (a.kind === 'aria' ? 6 : 0) + (a.kind === 'noir' ? -8 : 0) + (a.npc ? 4 : 0) + (cell.floor === 'dull' ? 4 : 0) + (cell.h - cellOf(a).h) * 2 - (rch.d.get(id) || 0) * 0.3 + Math.random();
        if (!best || score > best.score) best = { score, id, a };
      }
    }
    if (best) {
      const p = unitXY(e);
      if (!lurking(e)) focus(p.x, p.y - tw * 0.4, 1.06);
      if (best.id !== rch.start) await moveAlong(e, pathTo(rch, best.id), false);
      if (my !== sess || !running) return;
      if (CAMP() && best.id !== rch.start) { await tryCapture(e); await intercept(e); if (e.dead || over || my !== sess || !running) return; }
      await attack(e, best.a, { col: cfg.inverted ? '235,240,255' : '170,110,220', skill: e.guardian ? GuardianCombat.profile(e.guardian).skills[e.guardianPhase] : e.kind === 'boss' && Math.random() < 0.5 ? (cfg.bossSkill || '黒い言葉') : e.kind === 'chrome' ? '漆黒の波' : null, color: '#c9a8ff' });
    } else if (!e.root) {
      // 陣取りでは、味方だけでなく、まだ自分たちのものでない拠点にも向かう
      const f = distField(e, CAMP() ? [...allies, ...campCells().filter(c => c.camp.owner !== 'enemy' && (!c.camp.hq || raids(e)))] : allies);
      let pickId = null, bestV = f.has(rch.start) ? f.get(rch.start) : 999;
      for (const id of rch.ends) {
        const v = (f.has(id) ? f.get(id) : 999) - (cells[id].floor !== 'dull' ? 0.3 : 0);
        if (v < bestV) { bestV = v; pickId = id; }
      }
      if (pickId != null) {
        const p = unitXY(e); if (!lurking(e)) focus(p.x, p.y - tw * 0.4, 1.04);
        await moveAlong(e, pathTo(rch, pickId), false);
        if (CAMP()) { await tryCapture(e); await intercept(e); }
      }
    }
    if (e.dead) return;
    e.root = Math.max(0, e.root - 1);
    if (e.kind !== 'chrome' && !e.soldier && paint(cellOf(e), 'dull')) refreshHud();
  }

  // 終章のクロムは、救援が入るまで（stage 0）だけ「絶望」の予告を使う
  const gProfile = e => GuardianCombat.profile(e.kind === 'chrome' && stage === 0 ? 'chrome_despair' : e.guardian);
  function guardianIntent(e) {
    if (e.dead) return;
    const p = gProfile(e);
    const forecast = GuardianCombat.plan(p,e.guardianPhase,e,live().filter(u=>u.side==='ally'),cells,turn);
    e.intent = {turn,phase:e.guardianPhase,ids:new Set(forecast.map(c=>idx(c.r,c.c)))};
  }
  function guardianTransition(e, initial=false) {
    const next = Math.max(e.guardianPhase || 0,GuardianCombat.phase(e.hp,e.mhp));
    if (!initial && next === e.guardianPhase) return;
    e.guardianPhase = next;
    const p = GuardianCombat.profile(e.guardian), m = GuardianCombat.mode(p,next);
    e.atk = Math.round(e.guardianAtk*m.power); e.mov=m.mov; e.rng=m.rng; e.armor=m.armor;
    if (!(initial && e.kind === 'chrome')) guardianHistory.push({phase:next,lines:p.lines[next]});
    if (stats) stats.guardianVoices=next+1;
    if (!initial) {
      areaCells(cellOf(e),next+2).filter(c=>c.floor!=='dull').sort((a,b)=>dist(a,e)-dist(b,e)).slice(0,8+next*6).forEach((c,i)=>paint(c,'dull',i*25));
      const q=unitXY(e); fxp.push({k:'ring',x:q.x,y:q.y,r:tw*.3,grow:tw*3,col:next===1?'170,140,205':'145,230,210',life:0,max:1.1}); Audio2.sfx.expose();
      if (e.kind === 'chrome') spawnMembranes(3);
      guardianIntent(e);
      guardianVoicePending = true;
      say('戦場の声',p.lines[next].map(([who,text])=>`<b>${who}</b> ${text}`).join('<br>')+(e.kind==='chrome'?'<small>白い膜が貼り直された。予告の床を夜空にして防ごう。</small>':'<small>穢れが外へ流れ出した。予告の床を虹にして防ごう。</small>'),0);
    }
  }
  async function guardianResolve(e) {
    const p=gProfile(e), intent=e.intent;
    if (!intent || intent.turn !== turn) return;
    e.guard=0;
    const danger = [...intent.ids].map(id=>cells[id]).filter(c=>c.floor!=='rainbow');
    const ids = new Set(danger.map(c=>idx(c.r,c.c)));
    const hit = live().filter(u=>u.side==='ally'&&ids.has(idx(u.r,u.c)));
    await skillBanner(p.skills[intent.phase],p.colour);
    danger.forEach((c,i)=>paint(c,'dull',i*12));
    if(p.id==='chrome')playMotion(e,'wave',2.5);
    else playMotion(e, GameArt.animation(resolvedArt(e), 'cast') ? 'cast' : 'attack');
    const q=unitXY(e); artEffect(p.id==='chrome'||p.id==='kaoru'?'chrome_wave':GameArt.spiritEffects[p.id==='vard'?'vard':p.material==='m_teal'?'gran':p.material==='m_green'?'ivy':p.material==='m_gold'?'spinel':'king'],cellOf(e),2.4);
    fxp.push({k:'ring',x:q.x,y:q.y,r:tw*.3,grow:tw*2,col:p.id==='vard'?'245,121,101':p.id==='chrome'?'225,232,255':'210,155,200',life:0,max:1});
    for (const u of hit) {
      let damage=Math.max(1,Math.round(Math.min(u.mhp*(.08+intent.phase*.02),e.atk*.7)*(difficulty==='gentle'?.6:1)*(u.guard?.65:1)));
      // 絶望の黒は倒しきらない。HPは1で止まり、共鳴だけが吸われる
      if(p.effect==='drain')damage=Math.min(Math.round(u.mhp*(difficulty==='gentle'?.2:.3)*(u.guard?.65:1)),Math.max(0,u.hp-1));
      u.hp=Math.max(0,u.hp-damage);stats.taken+=damage; const t=unitXY(u);popNum(t.x,t.y-tw*u.hgt,damage,'hurt');playMotion(u,'hurt');
      if (p.effect==='root') {u.root=1;u.hazardRootUntil=turn+1;}
      if (p.effect==='unguard') u.guard=0;
      if (p.effect==='push') {
        const dr=Math.sign(u.r-e.r),dc=Math.sign(u.c-e.c),n=cellAt(u.r+(Math.abs(u.r-e.r)>=Math.abs(u.c-e.c)?dr:0),u.c+(Math.abs(u.r-e.r)<Math.abs(u.c-e.c)?dc:0));
        if(n?.walk&&!unitAt(n)&&Math.abs(n.h-cellOf(u).h)<=1){u.r=n.r;u.c=n.c;}
      }
    }
    if (p.effect==='sp'&&hit.length) sp=Math.max(0,sp-1);
    if (p.effect==='drain'&&hit.length) sp=0;
    if (p.effect==='guard'&&danger.length) {
      let allow = true;
      if (p.id === 'lucerna') {
        const floors = new Set(live().filter(u => u.side === 'ally' && !u.dead).map(u => cellOf(u).floor));
        allow = floors.size < 2;
      }
      if (allow) e.guard = 1;
    }
    if (p.effect==='ember') {
      if (p.id === 'fiamma' && (stats.purify || 0) > 0) floatText(q.x, q.y - tw, '浄化が、火床を止めた', 'sys');
      else danger.forEach(c=>nb4(c).forEach(n=>{if(n.floor!=='rainbow')paint(n,'dull');}));
    }
    if (p.id === 'nephra') {
      const maxR = Math.max(...cells.map(c => c.r)), maxC = Math.max(...cells.map(c => c.c));
      for (const u of hit) {
        const edge = u.r === 0 || u.c === 0 || u.r === maxR || u.c === maxC;
        if (!edge) continue;
        const extra = Math.max(1, Math.round(u.mhp * 0.04));
        u.hp = Math.max(0, u.hp - extra); stats.taken += extra;
        const t = unitXY(u); popNum(t.x, t.y - tw * u.hgt, extra, 'hurt');
        floatText(t.x, t.y - tw, '縁の夜が、厚い', 'sys');
      }
    }
    e.intent=null;refreshHud();await wait(420);
    for (const u of hit) if(u.hp<=0&&!u.dead){await defeat(u);if(over)return;}
  }

  // ---------- 選択と命令 ----------
  // 終章の前半は、精霊が一人ずつ夜空へ還ってくる
  const spiritPool = () => stage === 0 ? [] : cfg.finale && stage === 1 ? (cfg.spirits || []).slice(0, awakened) : (cfg.spirits || []);
  const normalAttackLimit = u => stage && (u.resonance || u.kind === 'aria' && u.enchant) ? 2 : 1;
  const followUpPending = u => u && !u.acted && u.normalAttacks > 0 && u.normalAttacks < normalAttackLimit(u);
  const selectionPrompt = u => followUpPending(u) ? 'あと1回攻撃できます／待機で向きを選んで終了' : u.moved ? '行動を選んでください' : '光る床へ移動／本人に触れて、その場で行動';
  function select(u, quiet) {
    if (u !== sel) viewManual = false;
    sel = u; mode = 'selected'; threat = null; menuSub = null;
    moveInfo = u.moved ? null : reachable(u);
    // 移動先を選ぶ間はメニューを閉じておく（床を隠さないように）
    if (u.moved || !moveInfo.ends.size) showMenu(u); else hideMenu();
    showInfo(u);
    if (!quiet) Audio2.sfx.choose();
    phaseLabel.textContent = selectionPrompt(u);
    tutorialStep('select');
  }
  function deselect() {
    sel = null; mode = 'idle'; moveInfo = null; targets = null; targetCmd = null; menuSub = null;
    hideMenu();
    if (phase === 'player' && !busy) phaseLabel.textContent = '味方を選んでください';
  }
  function cancel() {
    if (busy || over) return;
    hideSay();
    if (mode === 'facing') { closeFacing(); return; }
    if (mode === 'target') { targets = null; targetCmd = null; mode = 'selected'; if (sel) { moveInfo = sel.moved ? null : reachable(sel); showMenu(sel, menuSub); phaseLabel.textContent = selectionPrompt(sel); } return; }
    if (mode === 'selected' && sel) {
      if (menuSub) { showMenu(sel); return; }
      if (!sel.moved && !cmdMenu.classList.contains('hidden')) { hideMenu(); return; }
      if (sel.moved && !sel.acted && sel.undo && !sel.normalAttacks) { undoMove(sel); return; }
      deselect();
    }
    threat = null;
  }
  function undoMove(u) {
    if (!u.undo || u.acted || u.normalAttacks) return;
    for (let i = u.undo.floors.length - 1; i >= 0; i--) { const [c, f] = u.undo.floors[i]; c.floor = c.prev = f; c.flipT = 0; }
    u.r = u.undo.r; u.c = u.undo.c; u.dir = u.undo.dir; u.moved = false; u.undo = null;
    Audio2.sfx.page();
    refreshHud();
    select(u, true);
  }
  function enterTarget(cmd, set) {
    if (!set || !set.size) { Audio2.sfx.wrong(); return; }
    mode = 'target'; targetCmd = cmd; targets = set; moveInfo = null;
    hideMenu();
    phaseLabel.textContent = touchUI() ? '光る場所に触れて対象を選ぶ（下の「戻る」で戻る）' : '対象を選んでください（右クリック／Escで戻る）';
  }
  function act(u, fn, normal = false) {
    if (!running || phase !== 'player' || busy || over || paused || u.acted || (u.normalAttacks && !normal) || (normal && u.normalAttacks >= normalAttackLimit(u))) return;
    return runTask((async () => {
    const my = sess;
    busy = true; hideMenu(); targets = null; targetCmd = null; mode = 'acting'; threat = null;
    endBtn.disabled = true; phaseLabel.textContent = '';
    const r = await fn();
    if (my !== sess || !running) return;
    // 空振りも1回に数える。1撃目を確定したら、移動や別の行動には戻せない。
    if (normal) u.normalAttacks++;
    u.acted = !(normal && u.normalAttacks < normalAttackLimit(u));
    u.summonChain = r === 'chainSummon';
    if (u.summonChain) u.acted = false;
    u.moved = true; u.undo = null;
    // 陣取り：指揮点が残っていれば spendCP が手番を開き直す（移動も戻る）。その後で moved を立て直さないこと。
    if (CAMP() && !over && !u.dead) { await tryCapture(u); if (over) return; if (u.acted && !u.npc) spendCP(u); }
    if (over) return;
    busy = false; endBtn.disabled = false;
    deselect();
    refreshHud();
    tutorialStep('attack');
    if (cfg.finale && stage === 1 && r === 'phase0' && !paused) {
      paused = true; busy = true; endBtn.disabled = true;
      later(() => { if (my === sess && running) runTask(realize()); }, 1400);
      return;
    }
    void r;
    if (u.kind === 'aria' && checkObjective()) return;
    if (followUpPending(u)) { select(u, true); return; }
    if (u.summonChain && !u.acted) { select(u, true); phaseLabel.textContent = '双彩の王笏：もう1体召喚できる（または待機）'; return; }
    autoEnd();
  })()); }
  // 行けない床に触れたとき、その理由を短く知らせる
  function blockedReason(u, cell) {
    if (cell.house) return '家は通れない';
    if (cell.wall) return '城壁は通れない';
    if (!cell.walk) return OBST.has(cell.t) ? '岩や山は越えられない' : '深い水は渡れない';
    if (u.root) return '縛られていて、動けない';
    const mi = moveInfo || reachable(u), id = idx(cell.r, cell.c);
    if (mi.d.has(id)) return '人がいて、止まれない';
    if (dist(cell, u) > effMov(u)) return `移動力が足りない（あと${effMov(u)}マスまで）`;
    return '段差や敵にさえぎられて、届かない';
  }
  function autoEnd() {
    if (paused || over) return;
    if (!live().filter(u => u.side === 'ally').every(u => u.acted)) return;
    if (guardianVoicePending) {
      phaseLabel.textContent = '声をタップして次の手番へ／ターン終了でも進めます';
      return;
    }
    later(() => { if (phase === 'player' && !busy && !over && !paused && !guardianVoicePending) endPlayerPhase(); }, 500);
  }
  function openFacing(u) {
    // 向きを確定するまで行動も移動取り消しの記録も消費しない。
    mode = 'facing'; targets = null; targetCmd = null; moveInfo = null;
    endBtn.disabled = true;
    phaseLabel.textContent = touchUI() ? '正面を向ける方向を選んで待機' : '正面を向ける方向を選んで待機（Escで戻る）';
    showMenu(u, 'facing'); updateBar();
    cmdMenu.querySelector(`[data-k="facewait"][data-a="${u.dir}"]`)?.focus({ preventScroll: true });
  }
  function closeFacing() {
    mode = 'selected'; endBtn.disabled = false;
    if (!sel) { deselect(); return; }
    moveInfo = sel.moved ? null : reachable(sel);
    showMenu(sel); updateBar(); showInfo(sel);
    phaseLabel.textContent = selectionPrompt(sel);
    cmdMenu.querySelector('[data-k="wait"]')?.focus({ preventScroll: true });
  }
  function finishWait(u, dir) {
    if (mode !== 'facing' || !Number.isInteger(dir) || dir < 0 || dir >= DIRS.length) return;
    const movedNow = u.moved;
    u.dir = dir; u.acted = true; u.moved = true; u.undo = null;
    if (CAMP() && movedNow) spendCP(u);   // 動いてから待機すると、指揮点を1使う（持ち点があれば、また動ける）
    endBtn.disabled = false;
    deselect(); showInfo(u); refreshHud(); autoEnd();
  }
  // ---------- 王の遣い兵（遭遇戦） ----------
  // 通常戦との違い：反撃、兵種、隊長の号令、守備兵、増援、戦場ごとの勝利条件、危険範囲の表示。兵は穢れではないので、床をくすませず、ノアールも飲まない。
  const ENC = () => cfg && cfg.encounter;
  function markSoldier(u, spec = {}) {
    u.soldier = true;
    u.artId = GameArt.available(u.kind) ? u.kind : SOLDIER_ART[u.kind];
    u.variant = u.artId === u.kind ? null : { tint: { key: 'envoy', hue: 0, sat: 0.12, glow: 0.4, rgb: [70, 40, 110] } };
    if (u.kind === 's_heavy') u.hgt = 1.1;
    if (u.kind === 's_captain') { u.captain = true; u.hgt = 1.35; }
    if (spec.hold) u.hold = true;
  }
  function placeEncounter(plan) {
    const e = ENC(), a = ariaU();
    // 守る村人：アリアの近くに置く。動かず、攻撃もしない。倒されると負け。
    for (let n = 0; n < (e.villagers || 0); n++) {
      const free = cells.filter(c => c.walk && !unitAt(c) && Math.abs(c.h - cellOf(a).h) <= 1).sort((x, y) => dist(x, a) - dist(y, a));
      const c = free[Math.min(free.length - 1, 2 + n)]; if (!c) break;
      units.push(makeUnit('villager', 'ally', Math.max(1, party.aria.lv), c, { npc: true, acted: true, moved: true, artId: SOLDIER_ART.villager, name: e.villagerName || '村の人' }));
    }
    if (e.camps) placeCamps();
    // 布告の掲示板：アリアがたどり着けば勝ち。敵の側の奥に置く。
    if (e.objective === 'seize') {
      const far = cells.filter(c => c.walk && !unitAt(c)).sort((x, y) => dist(y, a) - dist(x, a))[0];
      if (far) far.decree = true;
    }
  }
  // ---------- 陣取り（拠点戦） ----------
  // 戦場のヴァルキュリアの陣取りを、このゲームのマス目と床の色に合わせた形。
  // 指揮点：毎ターンの持ち点。行動1回で1点、同じ仲間も何度でも動ける（再行動のたびに移動が1減る）。持っている拠点の数だけ増える。
  // 占領：アリア・ノアール・クロムが、隣に敵のいない拠点に立つと奪える。周りの床が自軍の色に染まる（アリアは浄化で広く）。
  // 迎撃：敵の攻撃範囲で移動を終えると、敵が迎撃する（敵の移動にも、味方が迎撃する）。スピネルの隣なら迎撃を和らげる。
  // 本陣を奪えば勝ち、奪われるか、アリアが倒れると負け。
  const CAMP = () => cfg && cfg.encounter && cfg.encounter.camps;
  // ---------- 潜伏（陣取り戦の霧） ----------
  // 見えるのは、味方の周り（ノアールは斥候で5マス、グランとマリーは空から4マス、ほかは3マス）と、虹の床とその隣、味方の旗の周り（本陣は3マス、ほかは2マス）だけ。
  // 霧の中の敵は描かず、選べず、狙えず、危険範囲にも出ない。旗の位置は霧の中でも見える。
  // 「危」に出ない敵の射程へ踏みこむと、着いたところで姿を現して迎撃してくる（待ち伏せ）。
  const FOG = () => !!(cfg && cfg.encounter && cfg.encounter.fog);
  const SIGHT = { noir: 5, gran: 4, mari: 4 };
  let fogVis = null;
  function visibleSet() {
    const s = new Set(), allies = live().filter(u => u.side === 'ally'), camps = cells.filter(c => c.camp && c.camp.owner === 'ally');
    // 藍の近衛が立っているあいだは、霧が濃い（見える距離が1減る）
    const thick = live().some(u => u.side === 'enemy' && u.commander && u.commander.trait === 'fog') ? 1 : 0;
    for (const c of cells) {
      if (c.floor === 'rainbow' || nb4(c).some(n => n.floor === 'rainbow') || allies.some(u => dist(u, c) <= Math.max(2, (SIGHT[u.kind] || 3) - thick)) || camps.some(k => dist(k, c) <= (k.camp.hq ? 3 : 2))) s.add(idx(c.r, c.c));
    }
    return s;
  }
  const lurking = (u, vis) => FOG() && u.side === 'enemy' && !(vis || visibleSet()).has(idx(u.r, u.c));
  // 霧の中の敵は、そこにいないものとして扱う（盤の操作と表示だけ。敵の動きには関係しない）
  const seenAt = c => { const u = c && unitAt(c); return u && !lurking(u) ? u : null; };
  const campCells = owner => cells.filter(c => c.camp && (!owner || c.camp.owner === owner));
  function placeCamps() {
    const C = CAMP(), a = ariaU(); if (!C || !a) return;
    const start = cellOf(a); start.camp = { owner: 'ally', hq: true };
    const walk = cells.filter(c => c.walk && c !== start);
    const hq = layoutCamps ? layoutCamps.E : walk.slice().sort((x, y) => dist(y, start) - dist(x, start))[0]; if (!hq) return;
    hq.camp = { owner: 'enemy', hq: true };
    const cap = live().find(u => u.captain);
    if (cap) { const o = unitAt(hq); if (o && o !== cap) { o.r = cap.r; o.c = cap.c; } cap.r = hq.r; cap.c = hq.c; cap.hold = true; }
    const D = dist(hq, start), chosen = [start, hq];
    const pick = (lo, hi, owner, n) => {
      const pool = shuffle(walk.filter(c => !c.camp && dist(c, start) >= D * lo && dist(c, start) <= D * hi));
      for (const c of pool) { if (n <= 0) break; if (chosen.some(o => dist(o, c) < 3)) continue; c.camp = { owner }; chosen.push(c); n--; }
    };
    if (layoutCamps) {
      // 手で描いた盤：旗は描いた場所に立つ。敵の旗と本陣の周りは、はじめからくすんでいる。
      layoutCamps.n.forEach(c => { c.camp = { owner: 'neutral' }; });
      layoutCamps.e.forEach(c => { c.camp = { owner: 'enemy' }; });
      [hq, ...layoutCamps.e].forEach(c => areaCells(c, c === hq ? 2 : 1).forEach(x => { if (x.walk) x.floor = x.prev = 'dull'; }));
    } else { pick(0.3, 0.65, 'neutral', C.neutral ?? 2); pick(0.6, 0.9, 'enemy', C.enemyCamps ?? 1); }
    // 指揮官：本陣には隊長が、敵の旗には一人ずつ、パレット王の眷属「虹の近衛」が立つ。並びは本陣、敵の旗の順。
    const spots = [hq, ...campCells('enemy').filter(c => !c.camp.hq)];
    (C.commanders || []).forEach((m, i) => {
      const c = spots[i]; if (!c) return;
      let u = unitAt(c);
      if (!u || u.side !== 'enemy') {
        const lvl = Math.max(1, (m.lv || 1) + (Progression.difficulties[difficulty]?.enemyLevel || 0));
        u = makeUnit(m.kind, 'enemy', lvl, c, {}); markSoldier(u); units.push(u); totalFoes++;
      }
      makeCommander(u, m);
      c.camp.guard = u;
    });
    units.filter(u => u.kind === 'noir').forEach(u => { u.mov += 2; u.baseMov = u.mov; });   // 小さく身軽な斥候
  }
  function makeCommander(u, m) {
    m = { ...m, seen: false };
    u.commander = m; u.name = m.name; u.hold = true; u.anchor = true; u.word = '';
    u.mhp = u.hp = Math.round(u.mhp * (m.hp || 1.8)); u.atk = Math.round(u.atk * (m.atk || 1.25)); u.def = Math.round(u.def * (m.def || 1.15));
    if (m.mov) u.mov += m.mov;
    if (m.rng) u.rng = m.rng.slice();
    u.hgt = Math.max(u.hgt || 1, 1.3);
    // 絵：assets/generated に cmd_<id> があればそれを使う。なければ兵の絵を近衛の色で塗る。
    const art = 'cmd_' + m.id;
    if (typeof GameArt !== 'undefined' && GameArt.available(art)) { u.artId = art; u.variant = null; }
    else { u.artId = SOLDIER_ART[m.kind] || 'boss'; u.variant = { tint: { key: art, hue: 0, sat: 0.35, glow: 0.7, rgb: m.rgb } }; }
  }
  // 近衛が初めて霧から姿を見せたとき、ひとこと
  function commanderSightings() {
    if (!CAMP()) return;
    const vis = visibleSet();
    for (const u of live().filter(x => x.commander && !x.commander.seen && !lurking(x, vis))) {
      u.commander.seen = true;
      const p = unitXY(u); floatText(p.x, p.y - tw * 1.6, `${u.name}「${u.commander.sight}」`, 'color', u.commander.color);
    }
  }
  // 自軍の本陣を狙うのは、騎兵と赤の近衛だけ。ほかの兵は、人と中立・味方の旗へ向かう。
  const raids = e => e.kind === 's_cavalry' || !!(e.commander && e.commander.trait === 'raid');
  const canCapture = u => u.side === 'ally' ? ['aria', 'noir', 'chrome_human'].includes(u.kind) : !!u.soldier;
  async function tryCapture(u) {
    if (!CAMP() || !u || u.dead || over) return false;
    const c = cellOf(u);
    if (!c.camp || c.camp.owner === u.side || !canCapture(u)) return false;
    if (live().some(o => o.side !== u.side && !o.npc && dist(o, u) === 1)) { const p = topOf(c); floatText(p.x, p.y - tw, '隣に敵がいて、奪えない', 'sys'); return false; }
    c.camp.owner = u.side;
    const p = topOf(c), ally = u.side === 'ally';
    paintArea(c, ally ? (u.kind === 'aria' ? 3 : 2) : 2, ally ? 'rainbow' : 'dull', 60);
    floatText(p.x, p.y - tw * 1.2, ally ? (c.camp.hq ? '敵の本陣を奪った' : '拠点を奪った') : (c.camp.hq ? '本陣を奪われた' : '拠点を奪われた'), ally ? 'color' : 'sys', ally ? '#bff0ff' : undefined);
    Audio2.sfx[ally ? 'star' : 'expose'](3);
    u.undo = null;
    refreshHud();
    await wait(420);
    if (c.camp.hq) { if (ally) win(); else lose(); return true; }
    return true;
  }
  async function intercept(mover) {
    if (!CAMP() || !mover || mover.dead || mover.npc || over) return;
    const shooters = live().filter(o => o.side !== mover.side && !o.npc && o.hp > 0 && inRange(o, cellOf(o), cellOf(mover)))
      .sort((x, y) => (y.rng[1] > 1) - (x.rng[1] > 1) || dist(x, mover) - dist(y, mover)).slice(0, 2);
    for (const o of shooters) {
      if (over || mover.dead || mover.hp <= 0 || !running) return;
      const cover = mover.side === 'ally' && live().some(x => x.kind === 'spinel' && x.side === 'ally' && x !== mover && dist(x, mover) <= 1);
      const q = unitXY(o); floatText(q.x, q.y - tw * o.hgt - 8, cover ? '迎撃（スピネルの盾）' : '迎撃', 'sys');
      await attack(o, mover, { intercept: true, power: cover ? 0.25 : 0.5, col: '255,190,150' });
    }
  }
  // 自軍の本陣の3マス以内に敵がいれば知らせる（霧の中でも、本陣の周りは見えている）
  function hqAlarm() {
    const hq = campCells('ally').find(c => c.camp.hq); if (!hq) return;
    const near = live().filter(u => u.side === 'enemy' && dist(u, hq) <= 3).sort((x, y) => dist(x, hq) - dist(y, hq))[0];
    if (!near) return;
    const p = topOf(hq); focus(p.x, p.y - tw * 0.4, 1.05);
    floatText(p.x, p.y - tw * 1.4, '本陣に兵が迫っている', 'sys'); Audio2.sfx.expose();
    say('アリア', '本陣のそばに、黒い兵がいる。旗を取られたら負け。誰かを戻そう。', 5000);
  }
  function refillCP() { const C = CAMP(); cp = cpMax = Math.min(C.cpMax || 8, (C.cp || 3) + campCells('ally').length); }
  function spendCP(u) {
    cp = Math.max(0, cp - 1);
    if (u.baseMov == null) u.baseMov = u.mov;
    u.actions = (u.actions || 0) + 1;
    if (cp > 0) { u.acted = false; u.moved = false; u.normalAttacks = 0; u.undo = null; u.mov = Math.max(1, u.baseMov - u.actions); }
    else live().filter(x => x.side === 'ally').forEach(x => { x.acted = true; });
    refreshHud();
  }
  async function campReinforce() {
    const C = CAMP(); if (!C || !C.spawn || turn < 2 || turn % (C.spawnEvery || 3) !== 0) return;
    if (live().filter(u => u.side === 'enemy').length >= (C.spawnCap || 9)) return;
    // 近衛の立つ旗は、その近衛が倒れると兵を出さなくなる
    for (const c of campCells('enemy').filter(c => !c.camp.hq && !(c.camp.guard && c.camp.guard.dead))) {
      const free = nb4(c).filter(n => n.walk && !unitAt(n)); if (!free.length) continue;
      const lvl = Math.max(1, (C.spawn.lv || 1) + (Progression.difficulties[difficulty]?.enemyLevel || 0));
      const u = makeUnit(C.spawn.kind || 's_lance', 'enemy', lvl, free[0], {}); markSoldier(u); units.push(u); totalFoes++;
      const p = topOf(free[0]); smoke(p.x, p.y - tw * 0.3, 12, '25,20,40'); floatText(p.x, p.y - tw, '拠点から兵が出た', 'sys');
      await wait(300);
    }
  }
  function drawCamp(c, t) {
    const p = topOf(c), own = c.camp.owner, col = own === 'ally' ? '#9fe6ff' : own === 'enemy' ? '#7a5aa8' : '#c9c4b8';
    g.save(); g.strokeStyle = '#e9e2cf'; g.lineWidth = 2;
    const h = th * (c.camp.hq ? 1.5 : 1.15);
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - h); g.stroke();
    const wave = reducedMotion() ? 0 : Math.sin(t * 3 + c.r) * tw * .02;
    g.fillStyle = col; g.beginPath(); g.moveTo(p.x, p.y - h); g.lineTo(p.x + tw * .3 + wave, p.y - h + th * .2); g.lineTo(p.x, p.y - h + th * .42); g.closePath(); g.fill();
    if (c.camp.hq) { g.fillStyle = own === 'enemy' ? '#f3e3ff' : '#0e2a38'; g.font = `bold ${Math.max(9, tw * .15)}px sans-serif`; g.textAlign = 'center'; g.fillText('本', p.x + tw * .1, p.y - h + th * .29); }
    g.globalAlpha = .55; g.strokeStyle = col; g.beginPath(); g.ellipse(p.x, p.y, tw * .3, th * .27, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  // ---------- 敵の作戦（js/tactics.js） ----------
  // 増援・伏兵・第二形態・進軍。中身は Tactics.of(戦場id) が決め、ここでは盤の上で動かす。
  const TAC = () => cfg && cfg.tactics;
  let waves = [], chargeAnnounced = false;
  const fewer = n => difficulty === 'gentle' ? n - 1 : n;
  // 増援・伏兵の強さ：lv を書いていなければ、その戦場のふつうの敵の平均（難易度の分は prepare で入っている）
  function tacticLevel(spec) {
    if (spec.lv) return Math.max(1, spec.lv + (Progression.difficulties[difficulty]?.enemyLevel || 0));
    const ls = (cfg.enemies || []).filter(e => !['boss', 'chrome', 's_captain'].includes(e.kind)).map(e => e.lv || 1);
    return ls.length ? Math.round(ls.reduce((a, b) => a + b, 0) / ls.length) : Math.max(1, cfg.lv || 1);
  }
  function spawnEnemy(kind, cell, extra = {}) {
    const u = makeUnit(kind, 'enemy', extra.lv || 1, cell, extra);
    if (GROW[kind] && kind.startsWith('s_')) markSoldier(u);
    units.push(u);
    return u;
  }
  const hiddenAt = c => units.find(u => u.hidden && u.ambush && !u.dead && u.r === c.r && u.c === c.c);
  function setupTactics(start) {
    waves = []; chargeAnnounced = false;
    const T = TAC(); if (!T) return;
    const reach = flood(start), taken = new Set();
    const free = c => c.walk && reach.has(c) && !unitAt(c) && !hiddenAt(c) && !c.camp && !taken.has(c);
    const maxD = Math.max(1, ...cells.filter(c => reach.has(c)).map(c => dist(c, start)));
    const edge = c => c.r === 0 || c.c === 0 || c.r === rows - 1 || c.c === cols - 1;
    const boss = units.find(u => u.side === 'enemy' && u.kind === 'boss');
    // 増援の現れる床は、戦いの始めに決めておく（知らせる床と実際に現れる床を同じにする）
    for (const w of T.waves || []) {
      const list = w.units.flatMap(u => Array.from({ length: Math.max(0, fewer(u.n || 1)) }, () => u));
      if (!list.length) continue;
      const score = c => w.from === 'rear' ? (dist(c, start) < 4 ? 99 : dist(c, start)) - (edge(c) ? 3 : 0)
        : w.from === 'flank' ? Math.abs(dist(c, start) - maxD * 0.55) - (edge(c) ? 3 : 0)
        : w.from === 'boss' && boss ? dist(c, boss)
        : -dist(c, start) - (edge(c) ? 3 : 0);
      const pool = cells.filter(free).sort((a, b) => score(a) - score(b));
      const at = [];
      for (const c of pool) { if (at.length >= list.length) break; if (at.some(o => dist(o, c) < 2) && pool.length > list.length * 3) continue; at.push(c); taken.add(c); }
      waves.push({ turn: w.turn, list, cells: at, done: false });
    }
    // 伏兵：アリアから離れた、物陰（通れないマスの隣）を好んで隠れる
    for (const a of T.ambush || []) {
      for (let k = 0; k < Math.max(0, fewer(a.n || 1)); k++) {
        const pool = cells.filter(c => free(c) && dist(c, start) >= Math.max(5, maxD * 0.35) && dist(c, start) <= maxD * 0.85)
          .sort((x, y) => nb4(y).filter(n => !n.walk).length - nb4(x).filter(n => !n.walk).length || dist(x, start) - dist(y, start));
        const c = pool[Math.floor(pool.length * 0.2 * Math.random())]; if (!c) break;
        taken.add(c);
        const u = spawnEnemy(a.kind, c, { lv: tacticLevel(a), hidden: true });
        u.ambush = { near: Math.max(1, a.near || 2) };
      }
    }
    // 第二形態
    if (T.second) {
      const who = T.second.who === 'captain' ? units.find(u => u.side === 'enemy' && u.captain) : units.find(u => u.side === 'enemy' && u.kind === 'boss' && !u.guardian);
      if (who) who.second = { ...T.second, used: false };
    }
    // 進軍：決まったターンまで、敵は持ち場で待つ（近づかれれば動く）
    if (T.charge) units.filter(u => u.side === 'enemy' && !u.hidden && u.kind !== 'boss' && !u.commander && !u.captain && !u.hold).forEach(u => { u.hold = true; u.holdUntil = T.charge.turn; });
  }
  // 見えている作戦（ミッション欄）。伏兵と第二形態は、起きるまで書かない。
  function tacticsIntel() {
    const T = TAC(); if (!T) return '';
    const out = [];
    // ハードでは、増援のターンも場所も知らせない
    const left = difficulty === 'hard' ? [] : waves.filter(w => !w.done).map(w => w.turn);
    if (left.length) out.push(`増援 ${left.join('・')}ターン目`);
    if (T.charge && turn < T.charge.turn) out.push(`${T.charge.turn}ターン目から進軍`);
    else if (T.charge && turn === T.charge.turn && !chargeAnnounced) out.push('この手番の終わりから進軍');
    return out.join('／');
  }
  // ターンの初め：この敵の手番に来る増援の床を知らせる
  async function warnWaves() {
    if (difficulty === 'hard') return;   // ハードは予告なしで現れる
    const due = waves.filter(w => !w.done && w.turn === turn && w.cells.length);
    if (!due.length) return;
    due.forEach(w => w.cells.forEach(c => { c.waveWarn = true; }));
    const c = due[0].cells[0], p = topOf(c);
    focus(p.x, p.y, 1.05); floatText(p.x, p.y - tw * 1.2, `この手番の終わりに、増援が来る（${due.reduce((n, w) => n + w.list.length, 0)}体）`, 'sys');
    Audio2.sfx.expose();
    await lesson('reinforce');
    unfocus();
  }
  // 敵の手番の初め：増援が現れる。ハード以外は、現れた手番には動かない。
  async function spawnWaves() {
    for (const w of waves.filter(w => !w.done && w.turn === turn)) {
      w.done = true;
      w.list.forEach((spec, i) => {
        let c = w.cells[i];
        if (!c || unitAt(c) || hiddenAt(c)) c = cells.filter(x => x.walk && !unitAt(x) && !hiddenAt(x)).sort((a, b) => dist(a, w.cells[i] || a) - dist(b, w.cells[i] || b))[0];
        if (!c) return;
        const u = spawnEnemy(spec.kind, c, { lv: tacticLevel(spec) }); totalFoes++;
        u.fresh = difficulty !== 'hard';
        const p = topOf(c); smoke(p.x, p.y - tw * 0.3, 14, '25,20,40');
      });
      w.cells.forEach(c => { c.waveWarn = false; });
      const p = topOf(w.cells[0] || cellOf(ariaU())); focus(p.x, p.y, 1.06); floatText(p.x, p.y - tw * 1.1, difficulty === 'hard' ? '予告なしの増援だ！' : '増援が現れた', 'sys'); Audio2.sfx.expose();
      refreshHud(); await wait(600);
      // ハードは予告が無いので、初めての増援の説明は現れたときに開く
      if (difficulty === 'hard') await lesson('reinforce');
    }
  }
  // 伏兵：味方が近づくと姿を現す
  const ambushNear = u => units.filter(a => a.hidden && a.ambush && !a.dead && dist(a, u) <= a.ambush.near);
  async function springAmbush(list) {
    for (const a of list) {
      if (!a.hidden) continue;
      a.hidden = false; a.bornT = performance.now(); totalFoes++;
      const p = unitXY(a); smoke(p.x, p.y - tw * 0.4, 18, '20,12,30'); floatText(p.x, p.y - tw * 1.3, '伏兵だ！', 'sys');
    }
    const p = unitXY(list[0]); focus(p.x, p.y, 1.08); shake(6); Audio2.sfx.expose();
    refreshHud(); await wait(650); unfocus();
    await lesson('ambush');
  }
  async function revealAmbushes() {
    const hit = units.filter(a => a.hidden && a.ambush && !a.dead && live().some(u => u.side === 'ally' && dist(u, a) <= a.ambush.near));
    if (hit.length) await springAmbush(hit);
  }
  // 第二形態：一度だけ、倒れずに立ち上がる
  async function rise(d) {
    const s = d.second; s.used = true;
    d.hp = Math.max(1, Math.round(d.mhp * (s.hp || 0.55)));
    d.atk = Math.round(d.atk * (s.atk || 1.15)); d.def = Math.round(d.def * 1.1);
    d.name = `${d.name}・${s.name || '第二形態'}`; d.hgt = (d.hgt || 1) * 1.12; d.shaken = false;
    if (d.variant && d.variant.tint) d.variant = { ...d.variant, tint: { ...d.variant.tint, key: d.variant.tint.key + '_2', glow: Math.min(1, (d.variant.tint.glow || 0.4) + 0.3) } };
    const p = unitXY(d); FX.flash('40,10,60', 0.6); shake(12); Audio2.sfx.expose();
    fxp.push({ k: 'ring', x: p.x, y: p.y, r: tw * 0.3, grow: tw * 2.6, col: '150,110,200', life: 0, max: 1.2 });
    floatText(p.x, p.y - tw * 1.6, s.line || '黒をまとい直して、立ち上がった', 'kegare');
    areaCells(cellOf(d), 2).forEach((c, i) => { if (c.walk) paint(c, cfg.inverted ? 'rainbow' : 'dull', i * 30); });
    if (s.summon) {
      const spots = cells.filter(c => c.walk && !unitAt(c) && !hiddenAt(c) && dist(c, d) <= 2).sort((a, b) => dist(a, d) - dist(b, d));
      for (let i = 0; i < Math.max(0, fewer(s.summon.n || 1)) && spots[i]; i++) { spawnEnemy(s.summon.kind, spots[i], { lv: tacticLevel(s.summon) }); totalFoes++; }
    }
    refreshHud(); await wait(700);
    await lesson('second');
  }
  // その場で初めて起きた作戦を、説明する（一度だけ）
  function lesson(id) { return typeof Tutorials !== 'undefined' && Tutorials.once ? Tutorials.once(id) : Promise.resolve(); }
  function captainNear(u) { return !!(u.soldier && !u.captain && !u.commander && live().some(c => (c.captain || c.commander) && dist(c, u) <= 2)); }
  async function reinforce() {
    const e = ENC(); if (!e || !e.waves) return;
    const a = ariaU(); if (!a) return;
    for (const w of e.waves) {
      if (w.done || (w.turn !== turn && !(w.every && turn >= w.turn && (turn - w.turn) % w.every === 0))) continue;
      if (!w.every) w.done = true;
      const edge = cells.filter(c => c.walk && !unitAt(c) && (c.r === 0 || c.c === 0 || c.r === rows - 1 || c.c === cols - 1)).sort((x, y) => dist(y, a) - dist(x, a));
      let placed = 0;
      for (const spec of w.units) for (let n = 0; n < (spec.n || 1); n++) {
        const c = edge[placed++]; if (!c) break;
        const lvl = Math.max(1, (spec.lv || 1) + (Progression.difficulties[difficulty]?.enemyLevel || 0));
        const u = makeUnit(spec.kind, 'enemy', lvl, c, {}); markSoldier(u, spec); units.push(u); totalFoes++;
        const p = topOf(c); smoke(p.x, p.y - tw * 0.3, 12, '25,20,40');
      }
      if (placed) { const p = topOf(edge[0]); focus(p.x, p.y, 1.06); floatText(p.x, p.y - tw * 1.1, '遣い兵の増援が来た', 'sys'); Audio2.sfx.expose(); await wait(650); }
    }
  }
  function objectiveText() {
    const e = ENC(); if (!e) return '';
    return { commander: '隊長を解放する', protect: `村の人を守り、${e.turns}ターン耐える`, survive: `${e.turns}ターン耐える`, seize: '布告の掲示板にアリアがたどり着く', rout: '遣い兵をすべて解放する', camps: '敵の本陣を奪う（自軍の本陣を奪われると負け）' }[e.objective] || '';
  }
  function checkObjective() {
    const e = ENC(); if (!e || over) return false;
    const a = ariaU();
    if (e.objective === 'seize' && a && cellOf(a).decree) { say('アリア', '布告を、はがした。黒く塗る命令は、ここで終わり。', 4000); win(); return true; }
    if ((e.objective === 'protect' || e.objective === 'survive') && turn > e.turns) { win(); return true; }
    return false;
  }
  // 敵全員の攻撃が届く床（危険範囲）
  let dangerOn = false, dangerSet = null;
  function dangerCells() {
    const set = new Set(), vis = visibleSet();
    for (const e of live().filter(u => u.side === 'enemy' && !lurking(u, vis))) {
      if (e.hold || e.anchor) { cells.forEach(c => { if (inRange(e, cellOf(e), c)) set.add(idx(c.r, c.c)); }); continue; }
      const rch = reachable(e);
      for (const id of [rch.start, ...rch.ends]) cells.forEach(c => { if (inRange(e, cells[id], c)) set.add(idx(c.r, c.c)); });
    }
    return set;
  }
  function absorbBlocked(o) {
    if (o.soldier) return '人は飲まない。黒い塗りだけを剥がそう';
    if (veiled(o)) return '夜の奥で、形がまだ見えない';
    if (o.kind === 'boss' && cfg.bossShield && cells.some(c => c.beacon && !c.beaconOn)) return '防壁が、澱を渡さない';
    return '';
  }
  function absorbTargets(u) {
    const set = new Set();
    if (typeof NoirAbsorb === 'undefined') return set;
    live().forEach(o => {
      if (!foe(u, o) || dist(u, o) > NoirAbsorb.RANGE || !NoirAbsorb.nearDeath(o) || absorbBlocked(o)) return;
      set.add(idx(o.r, o.c));
    });
    return set;
  }
  function absorbHint(u) {
    if (typeof NoirAbsorb === 'undefined') return '吸収は、まだ使えない';
    const near = live().filter(o => foe(u, o) && NoirAbsorb.nearDeath(o));
    if (!near.length) return 'HPが30%以下の穢れがいない';
    const inRange = near.filter(o => dist(u, o) <= NoirAbsorb.RANGE);
    if (!inRange.length) return '2マス以内に、瀕死の穢れがいない';
    const blocked = inRange.map(absorbBlocked).find(Boolean);
    return blocked || 'HP30%以下・2マス以内の穢れを飲み、消す';
  }
  function noirSkillTargets(u, skill) {
    const set = new Set();
    if (!skill) return set;
    const [a, b] = skill.range;
    live().forEach(o => {
      const d = dist(u, o);
      if (d < a || d > b) return;
      if (skill.target === 'ally' ? o.side === 'ally' : foe(u, o)) set.add(idx(o.r, o.c));
    });
    return set;
  }
  async function pushFrom(a, d) {
    if (!d || d.dead || d.hp <= 0) return;
    const dc = cellOf(d);
    const dr = Math.sign(d.r - a.r), dcc = Math.sign(d.c - a.c);
    const v = Math.abs(d.r - a.r) >= Math.abs(d.c - a.c) ? [dr || 1, 0] : [0, dcc || 1];
    const n = cellAt(d.r + v[0], d.c + v[1]);
    if (!(n && n.walk && !unitAt(n) && Math.abs(n.h - dc.h) <= 1)) return;
    const from = topOf(dc), to = topOf(n);
    d.dk = viewDepth(n) >= viewDepth(dc) ? idx(n.r, n.c) : idx(dc.r, dc.c);
    await tween(180, k => { d.mv = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; });
    d.r = n.r; d.c = n.c; d.mv = null; d.dk = null;
    floatText(to.x, to.y - tw, '押し流した', 'sys');
  }
  async function absorbEnemy(u, d) {
    if (typeof NoirAbsorb === 'undefined' || !party.noir || !NoirAbsorb.nearDeath(d) || absorbBlocked(d) || dist(u, d) > NoirAbsorb.RANGE) return;
    face(u, cellOf(d));
    const pd = unitXY(d);
    focus(pd.x, pd.y - tw * 0.4, 1.16);
    await skillBanner('吸収', '#1a1028');
    playMotion(u, 'absorb', 1.4);
    if (typeof Renoir !== 'undefined') Renoir.gulp();
    Audio2.sfx.absorb();
    const result = NoirAbsorb.absorb(party.noir, d, cfg && cfg.id);
    saveParty();
    // 守り手・ボス・クロムを飲んだときは、ふつうの穢れより多くを受け取る：大技、HP30%回復、共鳴+2、経験の上乗せ。
    if (NoirAbsorb.isMajor(d)) {
      heal(u, Math.max(1, Math.round(u.mhp * 0.3)));
      sp = Math.min(spCap(), sp + 2);
      const q = unitXY(u); floatText(q.x, q.y - tw * 1.4, '大きな澱を飲んだ · 共鳴+2', 'color', '#e6d4ff');
      gainExp('noir', 60, u);
    }
    const line = result.learned ? `「${result.skill.name}」を預かった` : result.duplicate ? 'その力は、もう預かっている' : '同じ形は、もう知っている';
    floatText(pd.x, pd.y - tw * 1.15, line, 'color', '#d2beff');
    if (typeof Engine !== 'undefined') Engine.toast(result.learned ? `ノアールが「${result.skill.name}」を預かった` : result.duplicate ? 'その形の力は、もうノアールが預かっている' : 'その種類は、もう知っている');
    d.hp = 0;
    await defeat(d, u);
  }
  async function useNoirSkill(u, skill, cell) {
    const o = unitAt(cell);
    if (skill.target === 'ally') {
      const first = o && o.side === 'ally' && !o.dead ? o : u;
      const allies = skill.radius ? live().filter(x => x.side === 'ally' && dist(x, first) <= skill.radius) : [first];
      await skillBanner(skill.name, '#c8b6ff');
      Audio2.sfx.skill();
      for (const ally of allies) {
        if (skill.heal) heal(ally, Math.max(1, Math.round(ally.mhp * skill.heal)));
        if (skill.plate) { ally.plate = (ally.plate || 0) + skill.plate; const p = unitXY(ally); floatText(p.x, p.y - tw, '金の膜', 'sys'); }
      }
      refreshHud();
      return;
    }
    if (!o || !foe(u, o)) return;
    const others = skill.radius ? live().filter(x => x !== o && foe(u, x) && dist(x, o) <= skill.radius) : [];
    await attack(u, o, { power: skill.power || 1, sure: !!skill.sure, pierce: !!skill.pierce, skill: skill.name, color: '#c8b6ff', col: '190,170,230' });
    for (const x of others) {
      if (!running) return;
      if (x.dead || x.hp <= 0) continue;
      await attack(u, x, { power: skill.power || 1, sure: true, pierce: !!skill.pierce, color: '#c8b6ff', col: '190,170,230' });
      if (skill.root && x.hp > 0 && !x.dead && Math.random() < skill.root) { x.root = 1; floatText(unitXY(x).x, unitXY(x).y - tw, '絡みついた', 'sys'); }
      if (skill.push && x.hp > 0 && !x.dead) await pushFrom(o, x);
    }
    if (!running) return;
    if (skill.sp) { sp = Math.min(spCap(), sp + skill.sp); floatText(unitXY(u).x, unitXY(u).y - tw, `共鳴+${skill.sp}`, 'sys'); }
    if (skill.selfHeal) heal(u, Math.max(1, Math.round(u.mhp * skill.selfHeal)));
    if (skill.paint) paintArea(cell, skill.paint, 'rainbow', 50);
    if (skill.root && o.hp > 0 && !o.dead && Math.random() < skill.root) { o.root = 1; floatText(unitXY(o).x, unitXY(o).y - tw, '絡みついた', 'sys'); }
    if (skill.push) await pushFrom(u, o);
    refreshHud();
  }
  function command(k, arg) {
    if (!running || phase !== 'player' || busy || !sel || over || paused || Panel.isOpen()) return;
    hideSay();
    const u = sel;
    if (u.acted || (followUpPending(u) && !['attack', 'wait', 'facewait', 'back'].includes(k))) return;
    if (u.summonChain && !['spirit', 'summon', 'wait', 'facewait', 'back'].includes(k)) return;
    if (mode === 'facing' && k !== 'facewait' && k !== 'back') return;
    Audio2.sfx.choose();
    if (k === 'attack') enterTarget('attack', attackTargets(u));
    else if (k === 'absorb' && u.kind === 'noir') { const set = absorbTargets(u); if (set.size) enterTarget('absorb', set); }
    else if (k === 'noirskills' && u.kind === 'noir') showMenu(u, 'noirskills');
    else if (k === 'noirskill' && u.kind === 'noir') {
      const skill = typeof NoirAbsorb !== 'undefined' && NoirAbsorb.get(arg);
      if (!skill || sp < NoirAbsorb.costOf(skill) || !noirSkillTargets(u, skill).size) return;
      enterTarget('noirskill:' + arg, noirSkillTargets(u, skill));
    }
    else if (k === 'renoir') {
      if (!cfg.postgame || u.kind !== 'chrome_human' || renoirUsed || sp < 6) return;
      doRenoir(u);
    }
    else if (k === 'purify') {
      if (!cfg.postgame || !['aria', 'chrome_human'].includes(u.kind) || sp < 2) return;
      const set = new Set(cells.filter(c => c.walk && dist(c, u) <= 2).map(c => idx(c.r, c.c)));
      enterTarget('purify', set);
    }
    else if (k === 'pray' && u.kind === 'chrome_human') { const s = new Set(); live().filter(o => o.side === 'ally' && dist(o, u) <= 1).forEach(o => s.add(idx(o.r, o.c))); enterTarget('pray', s); }
    else if (k === 'spirit') showMenu(u, 'spirit');
    else if (k === 'learned' && u.kind === 'aria' && stage) { if (!learnedForBattle(null, learnedRoute).length && learnedForBattle().length) learnedRoute = learnedForBattle()[0].route; showMenu(u, 'learned'); }
    else if (k === 'learnedroute' && u.kind === 'aria' && stage && Object.hasOwn(Progression.routes, arg)) { learnedRoute = arg; showMenu(u, 'learned'); }
    else if (k === 'skill') {
      const skill = learnedForBattle().find(s => s.id === arg);
      if (u.kind !== 'aria' || !stage || !skill || sp < skillPay(skill)) return;
      enterTarget('skill:' + arg, skillTargets(u, skill));
    }
    else if (k === 'item') showMenu(u, 'item');
    else if (k === 'useitem') {
      const it = ITEMS[arg], s = new Set();
      if (it.target === 'self') s.add(idx(u.r, u.c));
      else if (it.target === 'ally') live().filter(o => o.side === 'ally' && dist(o, u) <= 1).forEach(o => s.add(idx(o.r, o.c)));
      else cells.forEach(c => { if (c.walk && dist(c, u) <= 2) s.add(idx(c.r, c.c)); });
      enterTarget('item:' + arg, s);
    }
    else if (k === 'back') { if (mode === 'facing') closeFacing(); else showMenu(u); }
    else if (k === 'summon') { if (u.kind !== 'aria' || !stage || !spiritPool().includes(arg) || defeatedSpirits.has(arg) || sp < COST_SUMMON || u.enchant?.id === arg || live().some(x => x.until && x.kind === arg)) return; enterTarget('summon:' + arg, summonCells(u)); }
    else if (k === 'enchant') { if (u.kind !== 'aria' || !stage || !spiritPool().includes(arg) || defeatedSpirits.has(arg) || enchantUsed || sp < COST_ENCHANT || u.enchant?.id === arg || live().some(x => x.until && x.kind === arg)) return; doEnchant(u, arg); }
    else if (k === 'sky') { const s = new Set(); cells.forEach(c => { if (c.walk && dist(c, u) <= 4) s.add(idx(c.r, c.c)); }); enterTarget('sky', s); }
    else if (k === 'wait') openFacing(u);
    else if (k === 'facewait') finishWait(u, Number(arg));
    else if (k === 'undo') undoMove(u);
  }
  function execTarget(cell) {
    const u = sel, cmd = targetCmd, o = unitAt(cell);
    if (!u || u.acted || !cmd || (followUpPending(u) && cmd !== 'attack') || (u.summonChain && !cmd.startsWith('summon:'))) return;
    if (cmd === 'attack' && o && foe(u, o) && attackTargets(u).has(idx(cell.r, cell.c))) act(u, () => attack(u, o, { normal: true }), true);
    else if (cmd === 'absorb' && o && u.kind === 'noir' && foe(u, o) && absorbTargets(u).has(idx(cell.r, cell.c))) act(u, () => absorbEnemy(u, o));
    else if (cmd.startsWith('noirskill:')) {
      const skill = typeof NoirAbsorb !== 'undefined' && NoirAbsorb.get(cmd.slice(10));
      if (!skill || u.kind !== 'noir' || sp < NoirAbsorb.costOf(skill) || !noirSkillTargets(u, skill).has(idx(cell.r, cell.c))) return;
      sp -= NoirAbsorb.costOf(skill); act(u, () => useNoirSkill(u, skill, cell));
    }
    else if (cmd === 'purify') {
      if (!cfg.postgame || !['aria', 'chrome_human'].includes(u.kind) || sp < 2 || !cell.walk || dist(cell, u) > 2) return;
      sp -= 2; act(u, () => purify(u, cell));
    }
    else if (cmd === 'pray' && o && u.kind === 'chrome_human') { sp -= COST_PRAY; act(u, () => pray(u, o)); }
    else if (cmd.startsWith('skill:')) {
      const skill = learnedForBattle().find(s => s.id === cmd.slice(6));
      if (!skill || sp < skillPay(skill) || !skillTargets(u, skill).has(idx(cell.r, cell.c))) return;
      sp -= skillPay(skill); act(u, () => spiritSkill(u, skill, cell));
    }
    else if (cmd.startsWith('summon:')) { const id = cmd.slice(7); if (defeatedSpirits.has(id) || sp < COST_SUMMON || live().some(x => x.until && x.kind === id)) return; sp -= COST_SUMMON; act(u, async () => { await summon(u, id, cell); summonsThisTurn++; if (summonsThisTurn === 2) { stats.doubleSummons = (stats.doubleSummons || 0) + 1; renderMissions(); } return u.kind === 'aria' && hasRelic() && summonsThisTurn === 1 && !u.summonChain ? 'chainSummon' : undefined; }); }
    else if (cmd === 'sky') { skyCharges--; act(u, () => nightSky(u, cell)); }
    else if (cmd.startsWith('item:')) {
      const id = cmd.slice(5);
      if (!(party.items[id] > 0)) return;
      party.items[id]--; if (!party.items[id]) delete party.items[id];
      stats.items++; saveParty();
      act(u, () => useItem(u, id, cell));
    }
  }
  function onClick(cell) {
    if (!running || busy || over || phase !== 'player' || paused || Panel.isOpen()) return;
    hideSay();
    if (mode === 'facing') return;
    if (!cell) { if (mode !== 'selected') cancel(); return; }
    const id = idx(cell.r, cell.c), u = seenAt(cell);
    if (mode === 'target') {
      if (targets && targets.has(id)) execTarget(cell);
      else { Audio2.sfx.wrong(); const p = topOf(cell); floatText(p.x, p.y - tw * 0.5, touchUI() ? '光っている場所を選んで' : '光っている場所を選んで（右クリックで戻る）', 'sys'); }
      return;
    }
    if (mode === 'selected' && sel) {
      if (!sel.moved && moveInfo && moveInfo.ends.has(id) && !u) { doMove(sel, cell); return; }
      if (u && foe(sel, u) && attackTargets(sel).has(id)) { const a = sel; act(a, () => attack(a, u, { normal: true }), true); return; }
      if (u === sel) { if (cmdMenu.classList.contains('hidden')) showMenu(sel); else if (!sel.moved) hideMenu(); return; }
      if (u && u.side === 'ally') {
        if (sel.moved) { const p = unitXY(sel); floatText(p.x, p.y - tw * 1.5, '行動か待機を選んで', 'sys'); return; }
        if (!u.acted) { select(u); return; }
      }
      // 選んだままにしておく：敵は情報だけ、届かない床は知らせるだけ
      if (u) { showInfo(u); Audio2.sfx.hover(); return; }
      if (!sel.moved) { Audio2.sfx.wrong(); const p = topOf(cell); floatText(p.x, p.y - tw * 0.5, blockedReason(sel, cell), 'sys'); }
      return;
    }
    threat = null;
    if (u && u.side === 'ally' && !u.acted) select(u);
    else if (u) inspect(u);
  }
  function inspect(u) {
    showInfo(u);
    threat = u.side === 'enemy' ? reachable(u) : null;
    Audio2.sfx.hover();
  }
  function doMove(u, cell) { return runTask((async () => {
    busy = true; hideMenu();
    const path = pathTo(moveInfo, idx(cell.r, cell.c));
    u.undo = { r: u.r, c: u.c, dir: u.dir, floors: [] };
    moveInfo = null;
    await moveAlong(u, path, true);
    if (!running) return;
    u.moved = true;
    if (u.ambushed) { const list = u.ambushed; u.ambushed = null; u.undo = null; await springAmbush(list); if (over || !running) return; }
    if (CAMP()) { const hp0 = u.hp, took = await tryCapture(u); if (over) return; commanderSightings(); await intercept(u); if (took || u.hp !== hp0) u.undo = null; if (over || u.dead) { busy = false; return; } }
    busy = false;
    if (u.kind === 'aria' && checkObjective()) return;
    tutorialStep('move');
    if (sel === u) { showMenu(u); showInfo(u); phaseLabel.textContent = '行動を選んでください'; }
  })()); }

  // ---------- 画面の部品 ----------
  const actHereBtn = $id('actHere'), cancelBtn = $id('cancelSel');
  let barState = '';
  function updateBar() {
    const canRotate = running && !busy && !over && !paused && !Panel.isOpen();
    $id('rotateLeft').disabled = $id('rotateRight').disabled = !canRotate;
    const st = phase === 'player' && !busy && !over && !paused && sel ? (mode === 'facing' ? 'f' : mode === 'target' ? 't' : followUpPending(sel) ? 'a' : sel.moved ? 'm' : 's') : '';
    if (st === barState) return;
    barState = st;
    actHereBtn.classList.toggle('hidden', st !== 's');
    cancelBtn.classList.toggle('hidden', !st);
    cancelBtn.textContent = st === 't' || st === 'f' ? '戻る' : st === 'm' ? '移動を戻す' : '選び直す';
  }
  actHereBtn.addEventListener('click', e => { e.stopPropagation(); if (sel && !busy) { hideSay(); Audio2.sfx.choose(); showMenu(sel); } });
  cancelBtn.addEventListener('click', e => { e.stopPropagation(); if (!sel || busy) return; hideSay(); if (mode === 'selected' && !sel.moved && !menuSub) { deselect(); return; } cancel(); });
  function hideMenu() { cmdMenu.classList.add('hidden'); }
  let learnedRoute = 'enchant';
  function showMenu(u, sub) {
    if (!u || u.acted) { hideMenu(); return; }
    const followUp = followUpPending(u);
    if (followUp && sub !== 'facing') sub = null;
    const changed = cmdMenu.dataset.sub !== (sub || '');
    cmdMenu.dataset.sub = sub || '';
    cmdMenu.classList.toggle('learned', sub === 'learned');
    cmdMenu.classList.toggle('facing', sub === 'facing');
    cmdMenu.classList.toggle('followup', followUp && sub !== 'facing');
    cmdMenu.classList.toggle('renoir', u.kind === 'chrome_human');
    menuSub = sub || null;
    const it = [];
    const btn = (k, label, opt = {}) => `<button class="cm-b${opt.art ? ' cm-item' : ''}" data-k="${k}" ${opt.a ? `data-a="${opt.a}"` : ''} ${opt.dis ? 'disabled' : ''} data-d="${opt.d || ''}">${opt.art ? `<span>${InventoryArt.icon(opt.art)}<span>${label}</span>${opt.cost != null ? `<em>${opt.cost}</em>` : ''}</span>` : `${label}${opt.cost != null ? `<em>${opt.cost}</em>` : ''}`}${opt.key ? `<kbd>${opt.key}</kbd>` : ''}</button>`;
    if (sub === 'facing') {
      it.push(`<div class="cm-head">向きを選んで待機<small>${u.name}</small></div>`);
      it.push('<p class="cm-facing-help">選んだ方向が正面になります。背後からの攻撃に気をつけて。</p>');
      it.push(`<div class="cm-facing-grid" role="group" aria-label="待機する向き">${[3, 0, 2, 1].map(screenDir => { const dir = worldDir(screenDir); return `<button class="cm-face${u.dir === dir ? ' current' : ''}" data-k="facewait" data-a="${dir}" aria-label="${FACING[screenDir].name}を向いて待機" ${u.dir === dir ? 'aria-current="true"' : ''}><b aria-hidden="true">${FACING[screenDir].arrow}</b><span>${FACING[screenDir].name}</span><small>${u.dir === dir ? '現在の向き' : 'この向きで待機'}</small></button>`; }).join('')}</div>`);
      it.push(btn('back', '戻る', { d: '向きと行動を確定せず戻る', key: 'Esc' }));
      it.push('<p class="cm-facing-keys">方向キー＋Enter · 1↗ 2↘ 3↙ 4↖</p>');
    } else if (sub === 'spirit') {
      it.push(`<div class="cm-head">精霊<small>共鳴 ${sp}</small></div>`);
      it.push('<div class="cm-note cm-spirit-choice"><b>召喚 6</b>：登場の大技＋精霊が別行動<br><b>宿す 3</b>：アリアの通常攻撃が毎ターン2回</div>');
      if (hasRelic() && u.kind === 'aria') it.push(`<div class="cm-note cm-relic">${u.summonChain ? '双彩の王笏：2体目の召喚を選んでください' : '双彩の王笏：このターンは2体まで召喚できる（1体目のあとも手番が残る）'}</div>`);
      const summoned = live().find(x => x.until);
      const enchanted = u.enchant;
      if (summoned || enchanted) it.push(`<div class="cm-note">${[enchanted ? `${SPIRITS[enchanted.id].name}が心剣に宿っている` : '', summoned ? `${live().filter(x => x.until).map(x => x.name).join('・')}を召喚している` : ''].filter(Boolean).join('。')}。宿しも召喚も、ほかの精霊なら続けて使える（同じ精霊は同時に1つまで）</div>`);
      spiritPool().forEach(id => {
        const s = SPIRITS[id];
        const fallen = defeatedSpirits.has(id);
        const out = live().some(x => x.until && x.kind === id), inSword = enchanted && enchanted.id === id, canSum = !fallen && !out && !inSword && sp >= COST_SUMMON && summonCells(u).size > 0;
        const canEn = !fallen && !out && !enchantUsed && sp >= COST_ENCHANT && !inSword && !u.summonChain;
        const why = (k) => fallen ? '（戦闘不能：この戦闘中は使えない）' : k === 'summon' ? (out ? '（すでに召喚中）' : inSword ? '（心剣に宿っている間は召喚できない）' : sp < COST_SUMMON ? '（共鳴が足りない）' : '')
          : (out ? '（召喚している間は宿せない）' : inSword ? '（すでに宿っている）' : u.summonChain ? '（王笏の2体目を選んでいる間は宿せない）' : enchantUsed ? '（このターンはもう宿した）' : sp < COST_ENCHANT ? '（共鳴が足りない）' : '');
        it.push(`<div class="cm-sp${fallen ? ' fallen' : ''}" style="--sc:${s.color}"><div class="cm-spn">${s.name}<small>${fallen ? '戦闘不能 · この戦闘中は使用不可' : `Lv${rec(id).lv}・絆${bondRank(id)}`}</small></div>
          <button class="cm-s" data-k="summon" data-a="${id}" ${canSum ? '' : 'disabled'} data-d="【召喚】${s.summon.name}：${s.summon.desc}。${3 + GB.summonTurns}ターン共に戦う（行動を使う）${why('summon')}">召喚<em>${COST_SUMMON}</em></button>
          <button class="cm-s" data-k="enchant" data-a="${id}" ${canEn ? '' : 'disabled'} data-d="【心剣に宿す】${s.enchant.name}：${s.enchant.desc}。${3 + GB.enchantTurns}ターン、通常攻撃が毎ターン2回（移動は1回・技や道具は1回）。宿す行動は消費なし・1ターンに1度${why('enchant')}">宿す<em>${COST_ENCHANT}</em></button></div>`);
      });
      it.push(btn('back', 'もどる', { d: '' }));
    } else if (sub === 'learned') {
      it.push(`<div class="cm-head">精霊から覚えた技<small>共鳴 ${sp}</small></div>`);
      it.push(`<div class="cm-route-tabs" role="group" aria-label="習得した系統">${Object.entries(Progression.routes).map(([id, route]) => `<button data-k="learnedroute" data-a="${id}" aria-pressed="${learnedRoute === id}">${route.name}<small>${learnedForBattle(null, id).length}種</small></button>`).join('')}</div>`);
      const list = learnedForBattle(null, learnedRoute);
      if (!list.length) it.push(`<div class="cm-note">${Progression.routes[learnedRoute].name}の熟練度8・20・40で技を覚えます。「仲間・絆」で進みぐあいを確認できます。</div>`);
      list.forEach(s => {
        it.push(`<div class="cm-skill-label" style="color:${SPIRITS[s.spirit].color}">${SPIRITS[s.spirit].name}・${Progression.routes[s.route].name}で習得・${s.type}</div>`);
        it.push(`<button class="cm-b cm-learned" data-k="skill" data-a="${s.id}" data-d="" ${sp < skillPay(s) || !skillTargets(u, s).size ? 'disabled' : ''}><span>${s.name}<em>${skillPay(s)}</em></span><small>${s.desc}</small></button>`);
      });
      it.push(btn('back', 'もどる'));
    } else if (sub === 'noirskills') {
      const learned = typeof NoirAbsorb !== 'undefined' ? NoirAbsorb.list(party.noir) : [];
      it.push(`<div class="cm-head">預かった技<small>${learned.length}種・共鳴 ${sp}</small></div>`);
      if (!learned.length) it.push('<div class="cm-note">まだ形を預かっていない。HPが30%以下の穢れを吸収すると、その種類の初回だけ技が残る。</div>');
      learned.forEach(s => {
        const cost = NoirAbsorb.costOf(s), ok = sp >= cost && noirSkillTargets(u, s).size > 0;
        if (s.tier === 'boss') it.push(`<div class="cm-skill-label" style="color:#d9c4ff">守り手から預かった大技</div>`);
        it.push(`<button class="cm-b cm-learned" data-k="noirskill" data-a="${s.id}" data-d="${s.desc}" ${ok ? '' : 'disabled'}><span>${s.name}<em>${cost}</em></span><small>${s.desc}${sp < cost ? '（共鳴が足りない）' : ''}</small></button>`);
      });
      it.push(btn('back', 'もどる'));
    } else if (sub === 'item') {
      it.push(`<div class="cm-head">道具<small>いくつ持っているか</small></div>`);
      Object.keys(party.items).filter(k => party.items[k] > 0 && ITEMS[k]).forEach(k => it.push(btn('useitem', ITEMS[k].name, { a: k, art: k, cost: '×' + party.items[k], d: ITEMS[k].desc })));
      it.push(btn('back', 'もどる', { d: '' }));
    } else {
      const atk = attackTargets(u).size > 0;
      it.push(`<div class="cm-head">${u.name}<small>Lv${u.lv}</small></div>`);
      if (u.summonChain) {
        it.push('<div class="cm-note cm-relic">双彩の王笏：もう1体、別の精霊を召喚できます（ほかの行動はできません）</div>');
        if (spiritPool().length) it.push(btn('spirit', '精霊 ▸ 2体目の召喚', { d: '別の精霊をもう1体召喚する（共鳴6）' }));
        it.push(btn('wait', '待機 · 向きを選ぶ', { key: 'W', d: '2体目を呼ばずに、向きを選んで行動を終える' }));
      } else {
      if (normalAttackLimit(u) === 2) it.push(`<div class="cm-combo" role="status" aria-live="polite"><span>通常攻撃</span><b>残り${2 - u.normalAttacks}回</b><small>${followUp ? (atk ? '同じ敵にも、別の敵にも追撃できます。' : '届く敵がいません。待機で向きを選べます。') : '1ターンに2回。技・道具を選ぶと行動終了。'}</small></div>`);
      it.push(btn('attack', (followUp ? '追撃 · ' : '') + (u.kind === 'aria' ? (u.enchant ? SPIRITS[u.enchant.id].enchant.name : '心剣') : '攻撃'), { dis: !atk, key: 'A', d: atk ? '届く敵を選んで攻撃する。敵に直接触れても攻撃できる' : '届く場所に敵がいない' }));
      if (u.kind === 'noir' && !followUp && party.noir) {
        const canAbsorb = absorbTargets(u).size > 0;
        it.push(btn('absorb', '吸収', { dis: !canAbsorb, d: canAbsorb ? 'HP30%以下・2マス以内の穢れを飲み、消す。初めての形は技になる。守り手やボスなら大技になり、HP30%回復・共鳴+2（行動を使う・共鳴0）' : absorbHint(u) }));
        const held = typeof NoirAbsorb !== 'undefined' ? NoirAbsorb.list(party.noir).length : 0;
        it.push(btn('noirskills', '預かった技 ▸', { d: `吸収して残った技 ${held}種。技ごとに共鳴を使う（ふつうの技2〜3、守り手の大技4〜6）` }));
      }
      if (cfg.postgame && ['aria', 'chrome_human'].includes(u.kind) && !followUp) it.push(btn('purify', '浄化 · 灯を繋ぐ', { cost: 2, dis: sp < 2, d: '2マス以内の床を選び、周り2マスを虹に。選んだ復興の灯を点ける（行動を使う）' }));
      if (u.kind === 'chrome_human' && !followUp) {
        const why = renoirUsed ? '使用済み · 1戦闘に1回' : '1戦闘に1回 · 3ターン';
        it.push(btn('renoir', '四響エンチャント', { cost: 6, dis: renoirUsed || sp < 6, d: `${why}。アリアの隣でノアールが身につけた浄化と精霊の力が、クロムの剣に宿っている。ノアール自身は剣ではない。精霊の戦闘不能に影響されない。射程2・攻撃+25%・守りと鉛を貫通・押し流し・拘束・30%吸収・虹床拡張。通常攻撃は毎ターン2回。宿す時は行動を使わない` }));
        it.push(`<div class="cm-note">ノアール · ${why}</div>`);
        it.push(btn('pray', '夜の祈り', { cost: COST_PRAY, dis: sp < COST_PRAY, d: '自分か隣の味方を35%癒す。ノアールが夜に灯を残す' }));
        it.push(btn('item', '道具 ▸', { d: '共有の道具を使う（行動を使う）' }));
      }
      if (u.kind === 'aria' && !followUp) {
        if (stage && spiritPool().length) it.push(btn('spirit', '精霊 ▸', { d: '召喚6：大技＋精霊の別行動／宿す3：通常攻撃が毎ターン2回（宿しながら、ほかの精霊を召喚できる）' }));
        if (stage && learnedForBattle().length) it.push(btn('learned', '覚えた技 ▸', { d: 'エンチャントと召喚、それぞれの熟練で覚えた技。習得後は宿しや召喚なしでも使える' }));
        const nItems = Object.keys(party.items).filter(k => party.items[k] > 0 && typeof ITEMS !== 'undefined' && ITEMS[k]).length;
        it.push(btn('item', '道具 ▸', { dis: !nItems, d: nItems ? '道具を使う（行動を使う）' : '道具を持っていない' }));
        if (stage && skyCharges > 0) it.push(btn('sky', '小さな夜空', { cost: '×' + skyCharges, d: 'ノアールの夜空。周り2マスを夜空に変え、白い膜を打つ' }));
      }
      it.push(btn('wait', '待機 · 向きを選ぶ', { key: 'W', d: '4方向から正面を向ける方向を選んで、行動を終える' }));
      if (u.moved && u.undo && !u.normalAttacks) it.push(btn('undo', '移動を戻す', { d: '歩く前の場所に戻る' }));
      }
    }
    it.push('<div class="cm-desc"></div>');
    cmdMenu.innerHTML = it.join('');
    cmdMenu.classList.remove('hidden');
    if (changed) cmdMenu.scrollTop = 0;
    const desc = cmdMenu.querySelector('.cm-desc');
    cmdMenu.querySelectorAll('button').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); command(b.dataset.k, b.dataset.a); };
      // タッチの疑似ホバーで説明が増えると、下端固定メニューが指の下から動いてしまう。
      b.onmouseenter = () => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) desc.textContent = b.dataset.d || ''; };
    });
    // 位置（狭い画面では下に敷く）
    const narrow = screen.classList.contains('compact');
    cmdMenu.classList.toggle('sheet', narrow);
    if (narrow) { cmdMenu.style.left = cmdMenu.style.top = ''; return; }
    const p = toScreen(unitXY(u).x, unitXY(u).y);
    const mw = cmdMenu.offsetWidth || 200, mh = cmdMenu.offsetHeight || 200;
    let top = p.y - tw * 1.35;
    // 左右のうち、ほかの者を隠さないほうへ
    const others = live().filter(o => o !== u).map(o => { const q = unitXY(o); return toScreen(q.x, q.y - tw * o.hgt * 0.5); });
    const cover = (l) => others.filter(q => q.x > l - 10 && q.x < l + mw + 10 && q.y > top - 10 && q.y < top + mh + 30).length;
    const L = p.x - tw * 0.5 - mw, R = p.x + tw * 0.5;
    const okL = L >= 10, okR = R + mw <= W - 10;
    let left = !okL ? R : !okR ? L : (cover(L) < cover(R) ? L : cover(R) < cover(L) ? R : (p.x < W / 2 ? L : R));
    if (cover(left) && W >= 820) { const alt = p.y - tw * 1.35 - mh - 10 > 70 ? p.y - tw * 1.35 - mh : p.y + th; const c0 = cover(left); top = alt; if (cover(left) >= c0) top = p.y - tw * 1.35; }
    // 情報窓・精霊の札と重ならないように
    const boxes = [unitInfo, spiritBox, guardianHud, hintEl.classList.contains('show') ? hintEl : null].filter(b => b && !b.classList.contains('hidden') && b.offsetParent).map(b => b.getBoundingClientRect());
    const hit = (l, t) => boxes.find(b => l < b.right && l + mw > b.left && t < b.bottom && t + mh > b.top);
    top = Math.max(70, Math.min(H - mh - 70, top));
    let b = hit(left, top);
    if (b) {
      const up = b.top - mh - 8, down = b.bottom + 8;
      if (up >= 70 && !hit(left, up)) top = up;
      else if (down + mh <= H - 60 && !hit(left, down)) top = down;
      else { const other = left < p.x ? p.x + tw * 0.5 : p.x - tw * 0.5 - mw; if (other >= 8 && other + mw <= W - 8 && !hit(other, top)) left = other; }
    }
    cmdMenu.style.left = Math.max(8, Math.min(W - mw - 8, left)) + 'px';
    cmdMenu.style.top = Math.max(8, Math.min(H - mh - 8, top)) + 'px';
  }
  function showInfo(u) {
    if (!u) { unitInfo.classList.add('hidden'); infoU = null; return; }
    infoU = u;
    const ally = u.side === 'ally', s = SPIRITS[u.kind];
    const port = GameArt.available(u.artId||u.kind) ? `<div class="ui-port generated"${u.variant && !u.guardian ? ` style="filter:hue-rotate(${u.variant.tint.hue}deg) saturate(${u.variant.tint.sat})"` : ''}>${GameArt.portrait(u.artId||u.kind)}</div>` : u.kind === 'aria' ? `<div class="ui-port"><img src="assets/img/aria.png"></div>`
      : s ? `<div class="ui-port orb" style="--c:${s.color}"></div>`
        : `<div class="ui-port foe ${u.kind}"></div>`;
    const r = ally ? rec(u.kind) : null;
    const st = [];
    if (u.enchant) { const es = SPIRITS[u.enchant.id]; st.push(`<span style="--c:${es.color}">宿：${es.enchant.name}・${u.enchant.turns}</span>`); if (normalAttackLimit(u) === 2) st.push(`<span style="--c:${es.color}">通常攻撃${phase === 'player' ? ` 残り${u.acted ? 0 : 2 - u.normalAttacks}回` : '2回'}</span>`); }
    if (u.resonance) st.push(`<span style="--c:#d2beff">四響エンチャント · あと${u.resonance.turns}ターン / 通常攻撃 残り${u.acted ? 0 : 2 - u.normalAttacks}回</span>`);
    if (u.until) st.push(`<span style="--c:${s.color}">${u.summon > 0 ? `召喚 あと${u.summon}ターン` : '召喚 このターンまで'}</span>`);
    if (u.root) st.push('<span style="--c:#7fd67a">縛られている</span>');
    if (u.guard) st.push('<span style="--c:#ffd25e">守り</span>');
    if (u.armor) st.push(`<span style="--c:#b8bcc8">鉛×${u.armor}</span>`);
    if (u.plate) st.push(`<span style="--c:#ffd25e">金継ぎ×${u.plate}</span>`);
    if (cellOf(u).cover) st.push('<span style="--c:#d8c08a">土嚢・離れた攻撃と迎撃−40%</span>');
    const f = cellOf(u).floor, fn = floorNames();
    const ft = f === 'rainbow' ? `<span class="ft rainbow">${fn[0]}の床</span>` : f === 'dull' ? `<span class="ft dull">${fn[1]}の床</span>` : '<span class="ft">素の床</span>';
    const rng = effRng(u);
    const unknown = veiled(u);
    const neutral = u.side === 'neutral';
    const facing = neutral ? null : facingOf(u.dir);
    const side = u.side === 'enemy' && sel && !sel.dead && sel.side === 'ally' ? attackSide(cellOf(sel), u) : null;
    unitInfo.className = 'side-' + u.side;
    unitInfo.innerHTML = `${port}<div class="ui-main">
      <div class="ui-top"><span class="ui-name">${u.name}</span>${neutral ? '' : `<span class="ui-lv">LV<b>${u.lv}</b></span>`}</div>
      ${facing ? `<div class="ui-facing" data-dir="${u.dir}" data-view-dir="${viewDir(u.dir)}"><b>${facing.arrow}</b><span>正面：${facing.name}</span></div>${side ? `<div class="ui-approach ${side}" data-side="${side}">${APPROACH[side]}</div>` : ''}` : ''}
      ${u.word ? `<div class="ui-word">「${u.word}」</div>` : ''}
      ${neutral ? '<div class="ui-word">——その人の色は、切らない</div>' : `<div class="ui-bar hp"><i style="width:${unknown ? 100 : Math.round(u.hp / u.mhp * 100)}%"></i><span>${u.kind==='chrome'?'白い膜HP':u.guardian?'穢れHP':'HP'} ${unknown ? '？？？' : `${u.hp} / ${u.mhp}`}</span></div>`}
      ${r ? `<div class="ui-bar exp"><i style="width:${r.lv >= MAX_LV ? 100 : r.exp}%"></i><span>${r.lv >= MAX_LV ? 'EXP MAX · 成長上限' : `EXP ${r.exp} / 100`}</span></div>` : ''}
      ${neutral ? '' : `<div class="ui-st"><span>攻<b>${u.atk}</b></span><span>防<b>${unknown ? '?' : u.def}</b></span><span>移<b>${effMov(u)}</b></span><span>射<b>${rng[0] === rng[1] ? rng[0] : rng[0] + '-' + rng[1]}</b></span></div>`}
      ${u.kind === 'noir' && party.noir ? `<div class="ui-word">預かった技 ${(party.noir.skills || []).length}種 · 吸収はHP30%以下・2マス</div>` : ''}
      ${u.trait && typeof Regions !== 'undefined' ? `<div class="ui-trait" style="--c:${Regions.REGIONS[region].color}">特性・${Regions.TRAITS[u.trait].name}<small>${Regions.TRAITS[u.trait].desc}</small></div>` : ''}
      ${u.windTurns>0?`<div class="ui-word">追い風 · 移動+1 · 残り${u.windTurns}ターン</div>`:''}
      ${furyBonus(u)>1?`<div class="ui-fury">憤怒 · 攻撃+${Math.round((furyBonus(u)-1)*100)}%<small>失ったHPを攻撃力へ変える</small></div>`:''}
      <div class="ui-tags">${ft}${st.join('')}</div></div>`;
  }
  // 精霊が増えても、右側のミッション欄と重ならないようにする。
  // 余白が足りなければ、ノアールを小さく → 精霊の札を一行に → それでも足りなければ札の中だけ縦にスクロール。
  let fitQueued = false, fitTimers = [];
  function fitSide() {
    // 文字や画像の読み込みで高さが変わることがあるので、少し遅れてもう一度測る。
    fitTimers.forEach(clearTimeout); fitTimers = [350, 1200].map(ms => setTimeout(fitNow, ms));
    fitNow();
  }
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (running) fitNow(); });
  function fitNow() {
    if (fitQueued) return; fitQueued = true;
    // requestAnimationFrame は、隠れたタブや同時に動くブラウザ（WebKit）で止まるので使わない。
    setTimeout(() => {
      fitQueued = false;
      if (!running || !cfg) return;
      const box = spiritBox, side = $id('boardSide');
      // 札の高さが動きながら変わる途中を測らないよう、測っている間だけ動きを止める。
      screen.classList.add('fitting');
      try { fitMeasure(box, side); } finally { screen.classList.remove('fitting'); }
    }, 0);
  }
  function fitMeasure(box, side) {
    box.classList.remove('dense'); screen.classList.remove('crowded'); box.style.maxHeight = '';
    if (screen.classList.contains('compact') || box.style.display === 'none' || !box.children.length) return;
    // 札の実測は、直前の状態によって数pxぶれる（WebKit）。決めるのは札の数から出した高さで、実測は「足りないとき」だけ使う。
    const n = box.children.length, armed = box.querySelectorAll('.armed, .fallen').length;
    const boxBottom = box.getBoundingClientRect().bottom;
    const free = () => boxBottom - side.getBoundingClientRect().bottom - 4;     // 札に使える高さ
    const full = n * 80 + (n - 1) * 8, dense = n * 40 + (n - 1) * 4 + armed * 18;
    if (full <= free() && box.scrollHeight <= free()) return;
    screen.classList.add('crowded');
    if (full <= free() && box.scrollHeight <= free()) return;
    box.classList.add('dense');
    if (dense <= free() && box.scrollHeight <= free()) return;
    box.style.maxHeight = Math.max(80, free()) + 'px';
  }
  addEventListener('resize', () => { if (running) fitSide(); });
  // 文字の折り返しやフォントの読み込みで、あとからミッション欄が高くなっても測り直す
  if (typeof ResizeObserver === 'function') {
    const sizeWatch = new ResizeObserver(() => { if (running && cfg) fitNow(); });
    for (const id of ['missionBox', 'renoirBox', 'resonance']) { const el = $id(id); if (el) sizeWatch.observe(el); }
  }
  function renderSpirits() {
    const list = spiritPool();
    const noirU = units.find(u => u.kind === 'noir' && !u.hidden);
    const chromeU = cfg && cfg.companion && live().find(u => u.kind === 'chrome_human');
    spiritBox.innerHTML = '';
    if (!list.length && !noirU && !chromeU) { spiritBox.style.display = 'none'; return; }
    spiritBox.style.display = '';
    fitSide();
    const a = ariaU();
    if (noirU) {
      const held = party.noir && party.noir.skills ? party.noir.skills.length : 0;
      const b = document.createElement('button'); b.className = 'skill battle-companion' + (noirU.dead ? ' fallen' : '');
      b.innerHTML = `${GameArt.portrait('renoir', 'skill-face')}<span>ノアール<small>${noirU.dead ? '布の中' : `HP ${noirU.hp}/${noirU.mhp}`} · 技${held}</small></span>`;
      b.disabled = noirU.dead || noirU.acted || busy || phase !== 'player' || over;
      b.onclick = e => { e.stopPropagation(); if (!busy && !paused && !noirU.dead && !noirU.acted && phase === 'player' && !over && mode !== 'facing' && !Panel.isOpen()) { hideSay(); select(noirU); } };
      spiritBox.appendChild(b);
    }
    if (cfg.companion) {
      const ch = live().find(u => u.kind === 'chrome_human');
      if (ch) {
        const b = document.createElement('button'); b.className = 'skill battle-companion';
        b.innerHTML = `${GameArt.portrait('chrome_human', 'skill-face')}<span>クロム<small>HP ${ch.hp}/${ch.mhp} · ${ch.acted ? '行動済み' : '操作する'}</small></span>`;
        b.disabled = ch.acted || busy || phase !== 'player' || over;
        b.onclick = e => { e.stopPropagation(); if (!busy && !paused && !ch.acted && phase === 'player' && !over && mode !== 'facing' && !Panel.isOpen()) { hideSay(); select(ch); } };
        spiritBox.appendChild(b);
      }
    }
    list.forEach(id => {
      const s = SPIRITS[id], r = rec(id), su = live().find(u => u.kind === id);
      const anySum = live().some(u => u.until), en = a && a.enchant;
      const fallen = defeatedSpirits.has(id);
      const state = fallen ? '戦闘不能 · この戦闘中は使用不可' : su ? (su.summon > 0 ? `召喚中・あと${su.summon}ターン` : '召喚中・このターンまで') : (en && en.id === id) ? `通常攻撃2回・あと${en.turns}ターン`
        : followUpPending(a) ? '追撃か待機を選択' : (en && enchantUsed) ? 'このターンは宿し済み' : sp >= COST_SUMMON ? '召喚・宿しができる' : sp >= COST_ENCHANT ? (en ? '宿し替えできる' : '宿せる') : '共鳴を待つ';
      const b = document.createElement('button');
      b.className = 'skill spirit' + (fallen ? ' fallen' : '') + (su || (a && a.enchant && a.enchant.id === id) ? ' armed' : '');
      b.disabled = fallen;
      b.setAttribute('aria-label', `${s.name} · ${state}`); b.title = `${s.name} · ${state}`;
      b.style.setProperty('--sc', s.color);
      b.innerHTML = `${GameArt.available(id) ? GameArt.portrait(id, 'sk-art') : ''}<span class="sk-n">${s.name}</span><span class="sk-d">${state}</span><span class="sk-c">Lv${r.lv}・絆${bondRank(id)}</span>`;
      b.onclick = () => {
        if (busy || phase !== 'player' || over || paused || mode === 'facing' || Panel.isOpen()) return;
        const a2 = ariaU(); if (!a2 || a2.acted || followUpPending(a2)) return;
        hideSay();
        if (sel !== a2) { if (sel && sel.moved) return; select(a2, true); }
        if (mode === 'target') { mode = 'selected'; targets = null; targetCmd = null; moveInfo = a2.moved ? null : reachable(a2); }
        showMenu(a2, 'spirit');
      };
      spiritBox.appendChild(b);
    });
  }
  function refreshHud() {
    if (!cfg) return;
    const { R, D } = ratios();
    ratioA = R; ratioE = D;
    if (stats && !over) stats.dullMax = Math.max(stats.dullMax || 0, D);
    const nA = tierOf(R), nE = tierOf(D), fn = floorNames();
    if (hudReady && nA !== tierA) { if (nA > tierA) { floatText(W / 2, 150, `${fn[0]}の加護 ${ROMAN[nA]}`, 'color', '#e9f4ff'); Audio2.sfx.star(nA + 3); } }
    if (hudReady && nE !== tierE && nE > tierE) floatText(W / 2, 176, `${fn[1]}が強まる ${ROMAN[nE]}`, 'color', cfg.inverted ? '#ffffff' : '#c9a8d8');
    tierA = nA; tierE = nE;
    const fb = $id('floorBar');
    fb.querySelector('.fb-rain').style.width = (R * 100) + '%';
    fb.querySelector('.fb-dull').style.width = (D * 100) + '%';
    fb.querySelector('.fb-lr').innerHTML = `${fn[0]}<b>${Math.round(R * 100)}</b>%`;
    fb.querySelector('.fb-ld').innerHTML = `<b>${Math.round(D * 100)}</b>%${fn[1]}`;
    fb.classList.toggle('inv', !!cfg.inverted);
    const desc = (T) => [`攻+${Math.round((T.atk - 1) * 100)}%`, T.def > 1 ? `防+${Math.round((T.def - 1) * 100)}%` : '', T.sp ? `共鳴+${T.sp}` : '', T.regen ? '再生' : ''].filter(Boolean).join(' ');
    fb.querySelector('.fb-ba').innerHTML = nA ? `<i>${fn[0]}の加護${ROMAN[nA]}</i>${desc(TIER[nA])}` : `<i class="off">${fn[0]}${TIER_AT[0] * 100}%で加護</i>`;
    fb.querySelector('.fb-be').innerHTML = nE ? `<i>${fn[1]}${ROMAN[nE]}</i>敵 ${desc(TIER[nE])}` : '';
    const n = live().filter(u => u.side === 'enemy').length;
    $id('kegareCount').innerHTML = `TURN<b>${turn}</b>　${cfg.inverted ? '白い膜' : '穢れ'}<b>${stage < 2 && cfg.finale ? '?' : n}</b>`;
    if (cfg.restoreBeacons) $id('kegareCount').insertAdjacentHTML('beforeend', `　灯<b>${cells.filter(c => c.beaconOn).length}/${cfg.restoreBeacons}</b>`);
    if (ENC()) { $id('kegareCount').innerHTML = CAMP() ? `<span class="enc-turn">TURN<b>${turn}</b>　</span>指揮<b>${cp}/${cpMax}</b>　拠点<b>${campCells('ally').length}/${campCells().length}</b>　<span class="enc-goal">目標：敵の本陣を奪う</span>` : `TURN<b>${turn}</b>　遣い兵<b>${n}</b>　<span class="enc-goal">目標：${objectiveText()}</span>`; if (dangerOn) dangerSet = dangerCells(); }
    document.querySelector('#resonance .rs-val').textContent = sp;
    vignette.style.opacity = 0.15 + D * 0.7;
    if (cfg.rainLink) FX.intensity('rain', 0.2 + D * 1.2);
    renderSpirits();
    renderMissions();
    renderGuardianHud();
    if (infoU && !infoU.dead) showInfo(infoU);
    if (sel && !cmdMenu.classList.contains('hidden') && !busy) showMenu(sel, menuSub);
  }
  function renderGuardianHud() {
    const e=live().find(u=>u.guardian);
    guardianHud.classList.toggle('hidden',!e);
    if (!e) return;
    const p=gProfile(e), real=GuardianCombat.profile(e.guardian), chrome=e.kind==='chrome', unknown=chrome&&stage<2;
    const names=real.phaseNames||GuardianCombat.phaseNames, label=real.hpLabel||(chrome?'白い膜HP':'穢れHP');
    const phaseText=unknown?(stage===0?'絶望 · 刃が届かない':'夜が戻る · 黒の奥の声を探す'):`${['Ⅰ','Ⅱ','Ⅲ'][e.guardianPhase]} ${names[e.guardianPhase]}`;
    const hint=chrome&&stage===0?'予告の床の外へ逃げる':`${chrome?'夜空':'虹'}で防ぐ`;
    guardianHud.dataset.phase=String(e.guardianPhase+1);
    guardianHud.innerHTML=`${GameArt.portrait(real.art)}<div class="gh-copy"><b>${real.name}<small>${phaseText}</small></b><div class="gh-hp" role="meter" aria-label="${chrome?'クロムに貼りついた白い膜のHP':'精霊に貼りついた穢れHP'}" aria-valuemin="0" aria-valuemax="${e.mhp}" aria-valuenow="${unknown?e.mhp:e.hp}"><i style="width:${unknown?100:e.hp/e.mhp*100}%"></i><em></em><em></em><span>${label} ${unknown?'？？？':`${e.hp}/${e.mhp}`}</span></div><small class="gh-intent">予告：${p.skills[e.intent?.phase??e.guardianPhase]} · ${hint}</small></div><button type="button" aria-label="ボスの行動と戦場の会話を読む" ${busy?'disabled':''}>声</button>`;
  }

  // ---------- 盤の主（グランなど） ----------
  function updateSubject() {
    const p = totalFoes ? Math.min(1, stats.kills / totalFoes) : 0;
    const img = subjEl.querySelector('.subjImg');
    if (img) { img.style.filter = `brightness(${0.42 + p * 0.7}) saturate(${0.2 + p * 0.9}) contrast(${1.15 - p * 0.15}) drop-shadow(0 0 ${10 + p * 40}px rgba(${p > 0.5 ? '120,200,255' : '0,0,0'},${0.5 + p * 0.3}))`; img.style.opacity = 0.5 + p * 0.3; }
    const au = subjEl.querySelector('.subjAura'); if (au) au.style.filter = `grayscale(${1 - p}) brightness(${0.5 + p * 0.7})`;
    const thn = subjEl.querySelector('.thorns'); if (thn) thn.style.opacity = 1 - p;
    const dome = subjEl.querySelector('.subjDome'); if (dome) dome.style.opacity = Math.max(0, 0.95 - p * 1.1);
  }
  function buildSubject() {
    subjEl.innerHTML = '';
    const s = cfg.subject;
    if (s === 'gran') subjEl.innerHTML = '<img class="subjImg" src="assets/img/gran.png">';
    else if (s && s.aura) subjEl.innerHTML = `<div class="aura subjAura" style="--c:${s.aura}"><div class="core"></div><div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div></div>` + (s.dome ? '<div class="subjDome"></div>' : '') + (s.thorns ? thornsSvg() : '');
    updateSubject();
  }
  function thornsSvg() {
    let p = '';
    for (let i = 0; i < 26; i++) {
      const side = i % 4, k = Math.random();
      let x0, y0; if (side === 0) { x0 = k * 100; y0 = -2; } else if (side === 1) { x0 = 102; y0 = k * 100; } else if (side === 2) { x0 = k * 100; y0 = 102; } else { x0 = -2; y0 = k * 100; }
      const reach = 0.12 + Math.random() * 0.16;
      const x1 = x0 + (50 - x0) * reach, y1 = y0 + (50 - y0) * reach;
      const cx = (x0 + x1) / 2 + (Math.random() - .5) * 12, cy = (y0 + y1) / 2 + (Math.random() - .5) * 12;
      p += `<path d="M${x0},${y0} Q${cx},${cy} ${x1},${y1}" stroke="url(#thg)" stroke-width="${3 + Math.random() * 5}" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    }
    return `<svg class="thorns" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 0 8px rgba(30,70,40,.7))"><defs><linearGradient id="thg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b140e"/><stop offset="1" stop-color="#1d3324"/></linearGradient></defs>${p}</svg>`;
  }

  // ---------- チュートリアル ----------
  let tut = null;
  function tutorialStep(ev) {
    if (!tut) return;
    const s = tut.steps[tut.i];
    if (!s || s.wait !== ev) return;
    tut.i++;
    const n = tut.steps[tut.i];
    if (n) say(n.who, n.text); else { tut = null; hideSay(); }
  }

  // ---------- 勝敗 ----------
  // ---------- ミッション ----------
  function missionText(m) {
    const f = floorNames();
    switch (m.type) {
      case 'purify': return `浄化を${m.n}回使う`;
      case 'guardianVoice': return '守り手の理性を3段階取り戻す';
      case 'teamHP': return `二人のHPをそれぞれ${m.n}%以上残す`;
      case 'turns': return `${m.n}ターン以内にクリア`;
      case 'hp': return `アリアのHPを${m.n}%以上残す`;
      case 'back': return `背後から${m.n}回攻撃する`;
      case 'crit': return `会心の一撃を${m.n}回出す`;
      case 'summonKill': return `召喚した精霊で${m.n}体倒す`;
      case 'doubleSummon': return `双彩の王笏で、1ターンに2体を${m.n}回召喚する`;
      case 'enchantKill': return cfg.postgame ? `宿した心剣・四響の剣で${m.n}体倒す` : `精霊を宿した心剣で${m.n}体倒す`;
      case 'flashMulti': return '覚えた貫く技で、2体を同時に斬る';
      case 'noSpirit': return '精霊の力を借りずにクリア';
      case 'noItem': return '道具を使わずにクリア';
      case 'noDown': return '召喚した精霊を倒させない';
      case 'rainbow': return `クリア時に${f[0]}の床${m.n}%以上`;
      case 'dullMax': return `${f[1]}を${m.n}%未満に保つ`;
      case 'bossLast': return '核を最後に倒す';
      case 'spiritUse': return `${SPIRITS[m.spirit].name}の力を${m.n}回使う`;
      case 'skillUse': return `${m.spirit ? SPIRITS[m.spirit].name + 'から' : ''}覚えた技を${m.n}回使う`;
    }
    return '';
  }
  // ok: true 達成 / false 失敗 / null まだ
  function missionState(m, fin) {
    const a = units.find(u => u.kind === 'aria'), n = m.n;
    const count = (v) => ({ ok: v >= n ? true : fin ? false : null, prog: `${Math.min(v, n)}/${n}` });
    const never = (v) => ({ ok: v ? false : fin ? true : null, prog: '' });
    switch (m.type) {
      case 'purify': return count(stats.purify || 0);
      case 'guardianVoice': return count(stats.guardianVoices || 0);
      case 'teamHP': { const heroes = units.filter(u => ['aria', 'chrome_human'].includes(u.kind)); const v = Math.min(...heroes.map(u => u.dead ? 0 : Math.round(u.hp / u.mhp * 100))); return { ok: fin ? heroes.length === 2 && v >= n : null, prog: v + '%' }; }
      case 'turns': return { ok: turn > n ? false : fin ? true : null, prog: `${turn}/${n}` };
      case 'hp': { const k = a && !a.dead ? Math.round(a.hp / a.mhp * 100) : 0; return { ok: fin ? k >= n : null, prog: k + '%' }; }
      case 'back': return count(stats.back);
      case 'crit': return count(stats.crit);
      case 'summonKill': return count(stats.summonKills);
      case 'doubleSummon': return count(stats.doubleSummons || 0);
      case 'enchantKill': return count(stats.enchantKills);
      case 'flashMulti': return { ok: stats.flashMulti ? true : fin ? false : null, prog: '' };
      case 'noSpirit': return never(stats.spiritUses);
      case 'noItem': return never(stats.items);
      case 'noDown': return never(stats.down);
      case 'rainbow': { const v = Math.round((fin ? stats.rainbowEnd : ratioA) * 100); return { ok: fin ? v >= n : null, prog: v + '%' }; }
      case 'dullMax': { const v = Math.round(stats.dullMax * 100); return { ok: v >= n ? false : fin ? true : null, prog: `最大${v}%` }; }
      case 'bossLast': return { ok: stats.bossEarly ? false : fin ? stats.lastBoss : null, prog: '' };
      case 'spiritUse': return count(stats.bondUses[m.spirit] || 0);
      case 'skillUse': return count(m.spirit ? stats.skillBySpirit[m.spirit] || 0 : stats.skillUses);
    }
    return { ok: null, prog: '' };
  }
  let missionOpen = true;
  function renderMissions() {
    const box = $id('missionBox'), ms = cfg.missions || [];
    // ミッションの無い戦場でも、敵の作戦があれば欄を出す
    if (!ms.length && !tacticsIntel()) { box.style.display = 'none'; return; }
    box.style.display = '';
    const st = ms.map(m => missionState(m, false));
    const done = st.filter(x => x.ok === true).length;
    box.classList.toggle('closed', !missionOpen);
    fitSide();
    box.innerHTML = (ms.length ? `<div class="mb-h">ミッション<span>${done}/${ms.length}</span></div>` : '<div class="mb-h">敵の作戦<span></span></div>') + (ENC() ? `<div class="mb-i mb-goal"><i></i><span>勝利条件：${objectiveText()}</span><em></em></div>` : '') + (tacticsIntel() ? `<div class="mb-i mb-intel"><i></i><span>敵の作戦：${tacticsIntel()}</span><em></em></div>` : '') + ms.map((m, i) => `<div class="mb-i ${st[i].ok === true ? 'ok' : st[i].ok === false ? 'ng' : ''}"><i></i><span>${missionText(m)}</span><em>${st[i].prog}</em></div>`).join('');
  }
  $id('missionBox').addEventListener('click', e => { e.stopPropagation(); missionOpen = !missionOpen; renderMissions(); });

  // ---------- 勝敗 ----------
  function win() {
    if (over) return;
    if (cells.some(c => c.beacon && !c.beaconOn)) { say('ノアール', '穢れは消えた。残った復興の灯に「浄化」を届けよう。', 5000); return; }
    over = true;
    hideMenu(); deselect();
    stats.rainbowEnd = ratioA;
    Audio2.sfx.win();
    FX.flash('255,255,255', 0.6);
    const a = ariaU(), c0 = a ? cellOf(a) : cells[0];
    cells.forEach(c => paint(c, 'rainbow', 200 + dist(c, c0) * 60));
    refreshHud();
    stats.kills = Math.max(stats.kills, totalFoes); updateSubject();
    stats.time = (performance.now() - stats.start) / 1000;
    settle();
    saveParty();
    later(() => { hideSay(); showResult(); }, 2200);
  }
  const RANK_NAME = { S: '澄みきった共鳴', A: '迷いのない刃', B: '揺れながら、届いた', C: 'それでも、隣にいた' };
  // ミッションの達成数でランクが決まる
  function settle() {
    const ms = cfg.missions || [];
    const res = ms.map(m => missionState(m, true).ok === true);
    const n = res.filter(Boolean).length;
    let r;
    if (ms.length) r = n >= ms.length ? 'S' : n === ms.length - 1 ? 'A' : n >= 1 ? 'B' : 'C';
    else { const par = cfg.par || totalFoes + 3; r = turn <= par ? 'S' : turn <= par + 2 ? 'A' : turn <= par + 5 ? 'B' : 'C'; }
    // しずく（お金）
    const lvs = units.filter(u => u.side !== 'ally').map(u => u.lv);
    const avg = lvs.length ? lvs.reduce((a, b) => a + b, 0) / lvs.length : 1;
    const clear = cfg.reward || Math.round(30 + avg * 10);
    const mult = { S: 1.5, A: 1.25, B: 1.1, C: 1 }[r];
    // しずくは難易度で変えない
    const gold = Math.round((stats.gold + clear) * mult);
    party.gold += gold;
    // ステージの記録
    let unique = null, equipment = null, equipmentGold = 0;
    if (cfg.id) {
      const rc = party.stages[cfg.id] || (party.stages[cfg.id] = { cleared: false, best: null, missions: [], difficulties: {} });
      const dr = rc.difficulties[difficulty] || (rc.difficulties[difficulty] = { cleared: false, best: null, missions: [], clears: 0 });
      const first = !dr.cleared;
      for (const record of [rc, dr]) {
        record.cleared = true;
        if (!record.best || 'SABC'.indexOf(r) < 'SABC'.indexOf(record.best)) record.best = r;
        record.missions = res.map((v, i) => v || !!record.missions[i]);
        record.clears = (record.clears || 0) + 1;
      }
      const reward = Progression.rewards(cfg, difficulty);
      stats.materialRewards = Progression.collectBattleMaterials(party, cfg, difficulty, res, r, dr);
      stats.questItems = []; stats.rankItems = [];
      const awardItems = (items, result) => { for (const [id, count] of Object.entries(items)) {
        if (!ITEMS[id]) continue;
        const before = party.items[id] || 0;
        party.items[id] = Math.min(9, before + count);
        if (party.items[id] > before) result.push({ id, count: party.items[id] - before });
      } };
      if (first) awardItems(reward.firstItems, stats.questItems);
      if (r === 'S' && !dr.sRewardClaimed) {
        dr.sRewardClaimed = true;
        awardItems(reward.sItems, stats.rankItems);
        const id = reward.sEquipment, gear = typeof EQUIP !== 'undefined' && EQUIP[id];
        if (gear && (reward.unique ? gear.unique : !gear.unique)) {
          if (!party.owned.includes(id)) { party.owned.push(id); if (gear.unique) unique = id; else equipment = id; }
          else if (!gear.unique) { equipment = id; equipmentGold = Math.round(gear.price / 2); party.gold += equipmentGold; }
        }
      }
      stats.first = first;
    }
    stats.result = { r, res, gold, clear, mult, unique, equipment, equipmentGold };
  }
  function showResult() {
    const { r, res, gold, unique, equipment, equipmentGold } = stats.result;
    const ms = cfg.missions || [];
    const lv = stats.levelUps.map(l => `<div class="r-lv"><span>${l.name}</span>LV ${l.from} → <b>${l.to}</b><small>HP+${l.hp}　攻+${l.atk}　防+${l.def}</small></div>`).join('');
    const ar = party.aria;
    const mlist = ms.length ? `<div class="r-ms">${ms.map((m, i) => `<div class="${res[i] ? 'ok' : 'ng'}"><i></i>${missionText(m)}</div>`).join('')}</div>` : '';
    const u = unique && typeof EQUIP !== 'undefined' ? EQUIP[unique] : null;
    Panel.open(cfg.inverted ? '夜空' : '共鳴', `<div class="result">
      <div class="r-rank">${r}</div><div class="r-name">${RANK_NAME[r]}</div>
      <p class="r-difficulty">${Progression.difficulties[difficulty].name}・適正LV ${cfg.recommendedLv}</p>
      ${mlist}
      ${Object.entries(stats.materialRewards || {}).filter(([, bag]) => Object.keys(bag).length).map(([kind, bag]) => `<div class="r-materials"><small>${{ clear: '戦闘クリア素材 · 毎回', mission: 'ミッション初達成の素材', mastery: '初S評価の素材' }[kind]}</small>${InventoryArt.chips(bag)}</div>`).join('')}
      ${(stats.questItems || []).length ? `<p class="r-bond">この難易度の初回報酬：${InventoryArt.chips(Object.fromEntries(stats.questItems.map(x => [x.id, x.count])))}</p>` : ''}
      ${u ? `<div class="r-unique"><small>Sランク達成　ユニーク装備</small>${InventoryArt.icon(unique)}<b>${u.name}</b><span>${u.desc}</span></div>` : ''}
      ${equipment ? `<div class="r-unique r-equipment"><small>${Progression.difficulties[difficulty].name}のS評価　通常装備</small>${InventoryArt.icon(equipment)}<b>${EQUIP[equipment].name}</b><span>${equipmentGold ? `所持済みのため ${equipmentGold}しずくに交換` : EQUIP[equipment].desc}</span></div>` : ''}
      ${(stats.rankItems || []).length ? `<p class="r-bond">${Progression.difficulties[difficulty].name}のS評価報酬：${InventoryArt.chips(Object.fromEntries(stats.rankItems.map(x => [x.id, x.count])))}</p>` : ''}
      <div class="r-stats"><div>${cfg.inverted ? '切り離した膜' : '切り分けた穢れ'}<b>${stats.kills}</b></div><div>ターン<b>${turn}</b></div><div>${floorNames()[0]}の床<b>${Math.round(stats.rainbowEnd * 100)}%</b></div><div>しずく<b>+${gold}</b></div></div>
      <div class="r-exp">アリア　LV <b>${ar.lv}</b>　<span class="r-expbar"><i style="width:${ar.lv >= MAX_LV ? 100 : ar.exp}%"></i></span>　${ar.lv >= MAX_LV ? '成長上限' : `EXP +${stats.expA}`}</div>
      ${lv ? `<div class="r-lvs">${lv}</div>` : ''}
      ${Object.entries(stats.bondGains).map(([id, n]) => `<p class="r-bond" style="color:${SPIRITS[id].color}">${SPIRITS[id].name}との絆 +${n}（絆${bondRank(id)}）</p>`).join('')}
      ${Object.entries(stats.trainingGains).map(([id, gains]) => Object.entries(gains).filter(([, n]) => n).map(([route, n]) => `<p class="r-bond" style="color:${SPIRITS[id].color}">${SPIRITS[id].name}・${Progression.routes[route].name}熟練 +${n}（${Progression.training(party, id, route)}）</p>`).join('')).join('')}
      ${stats.learned.map(id => { const s = Progression.skills.find(s => s.id === id); return `<div class="r-unique"><small>${Progression.routes[s.route].name}の熟練で覚えた${s.type}</small><b>${s.name}</b><span>${s.desc}</span></div>`; }).join('')}
      </div>`, { noClose: true, footer: `<button class="btn-main" id="resNext">${cfg.resultLabel || (onDone ? 'つづける' : 'マップへ戻る')}</button>` });
    if (u) Audio2.sfx.levelup();
    document.getElementById('resNext').onclick = () => { if (!running) return; Panel.close(); end(true); };
  }
  function lose() {
    if (over) return;
    over = true; hideMenu(); Audio2.sfx.lose(); FX.flash('10,0,20', 0.9); shake(10);
    saveParty();
    later(() => {
      Panel.open('', `<div class="result"><div class="r-name" style="margin-top:8px">${cfg.loseText || '黒が、すべてを覆った。'}</div>
        <p style="margin:10px 0 4px">リラの声がした気がした。<br>「急がなくていい。凪いだ水面を選びなさい」</p>
        <p style="font-size:12px;color:var(--ink-faint)">得た経験・精霊との絆・覚えた技は、残っています。<br>難易度：${Progression.difficulties[difficulty].name}</p>
        </div>`, { noClose: true, footer: '<button class="btn-main" id="resRetry">もう一度、立ち上がる</button>' });
      document.getElementById('resRetry').onclick = () => { Panel.close(); restart(); };
    }, 1500);
  }

  // ---------- 入力 ----------
  cv.addEventListener('mousemove', e => {
    if (!running) return;
    const c = pick(e.clientX, e.clientY);
    if (c !== hover) {
      hover = c;
      const u = seenAt(c);
      if (u) showInfo(u); else if (sel) showInfo(sel);
    }
  });
  cv.addEventListener('mouseleave', () => { hover = null; });
  // トラックパッドのピンチ（ctrl＋ホイール）でも拡大縮小する。
  cv.addEventListener('wheel', e => { if (!running || !e.ctrlKey) return; e.preventDefault(); viewManual = true; zoomView(view.z * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // 盤を横へはらうと、視点が90度ずつ回る（FFタクティクスのL/Rと同じ。1回のはらいで1段）。
  // 動かさずに離す短いタップは、今までどおり床や人を選ぶ。
  let spin = null;
  function trackSpin(x, y) {
    if (!spin || spin.dragged) return;
    const dx = x - spin.x, dy = y - spin.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    spin.dragged = true;
    cv.classList.add('turning');
    rotateView(dx < 0 ? -1 : 1);   // 手前の角が、指と反対へ動く
  }
  function endSpin(x, y, click) {
    if (!spin) return;
    const moved = spin.dragged || Math.hypot(x - spin.x, y - spin.y) > 16;
    spin = null;
    cv.classList.remove('turning');
    if (!moved && click) onClick(pick(x, y));
  }
  cv.addEventListener('mousedown', e => {
    if (!running) return;
    if (e.button === 2) { cancel(); return; }
    if (e.button !== 0) return;
    spin = { id: 'mouse', x: e.clientX, y: e.clientY, dragged: false };
  });
  addEventListener('mousemove', e => { if (spin?.id === 'mouse') trackSpin(e.clientX, e.clientY); });
  addEventListener('mouseup', e => { if (spin?.id === 'mouse' && e.button === 0) endSpin(e.clientX, e.clientY, true); });
  let touchCell = null, pinch = null, pinched = false;
  const touchMid = ts => ({ x: (ts[0].clientX + ts[1].clientX) / 2, y: (ts[0].clientY + ts[1].clientY) / 2, d: Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY) });
  cv.addEventListener('touchstart', e => {
    // 2本指：つまんで拡大縮小、そのまま動かして盤を動かす。床の選択や回転はしない。
    if (e.touches.length >= 2) {
      const m = touchMid(e.touches);
      pinch = { d0: Math.max(10, m.d), z0: view.z, qx: (m.x - view.ox) / view.z, qy: (m.y - view.oy) / view.z };
      pinched = true; viewManual = true; spin = null; touchCell = null; cv.classList.remove('turning');
      e.preventDefault(); return;
    }
    if (pinched) { e.preventDefault(); return; }
    const t = e.touches[0];
    touchCell = pick(t.clientX, t.clientY, true); hover = touchCell;
    const u = seenAt(touchCell); if (u) showInfo(u);
    spin = { id: 'touch', x: t.clientX, y: t.clientY, dragged: false };
    e.preventDefault();
  }, { passive: false });
  addEventListener('touchmove', e => {
    if (pinch && e.touches.length >= 2) {
      const m = touchMid(e.touches);
      view.z = Math.max(VIEW_MIN, Math.min(VIEW_MAX, pinch.z0 * m.d / pinch.d0));
      view.ox = m.x - pinch.qx * view.z; view.oy = m.y - pinch.qy * view.z;
      clampView(); e.preventDefault(); return;
    }
    if (spin?.id !== 'touch') return;
    const t = e.touches[0]; if (!t) return;
    trackSpin(t.clientX, t.clientY);
    if (spin?.dragged) e.preventDefault();
  }, { passive: false });
  cv.addEventListener('touchend', e => {
    // つまむ操作のあとは、すべての指が離れるまで、タップとして扱わない。
    if (pinched) { if (e.touches.length < 2) pinch = null; if (!e.touches.length) pinched = false; spin = null; touchCell = null; e.preventDefault(); return; }
    const dragged = spin?.id === 'touch' && spin.dragged;
    if (spin?.id === 'touch') endSpin(0, 0, false);
    e.preventDefault();
    if (!dragged) onClick(touchCell);
    touchCell = null;
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!running || Panel.isOpen() || paused || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    if (e.key.toLowerCase() === 'd' && ENC()) { e.preventDefault(); toggleDanger(); return; }
    if (['q', 'r', '0'].includes(e.key.toLowerCase())) { e.preventDefault(); if (!e.repeat) rotateView(e.key === '0' ? -viewRotation : e.key.toLowerCase() === 'q' ? -1 : 1); return; }
    if (mode === 'facing') {
      if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
      const buttons = [...cmdMenu.querySelectorAll('[data-k="facewait"]')];
      const i = buttons.indexOf(document.activeElement);
      const next = e.key === 'ArrowLeft' ? (i < 0 ? 0 : i % 2 ? i - 1 : i + 1)
        : e.key === 'ArrowRight' ? (i < 0 ? 1 : i % 2 ? i - 1 : i + 1)
          : e.key === 'ArrowUp' || e.key === 'ArrowDown' ? (i < 0 ? 0 : (i + 2) % 4) : -1;
      if (next >= 0) { e.preventDefault(); buttons[next]?.focus({ preventScroll: true }); return; }
      if (/^[1-4]$/.test(e.key) && !e.repeat) { e.preventDefault(); command('facewait', String(worldDir(Number(e.key) - 1))); }
      return;
    }
    if (e.key === 'Escape') cancel();
    else if ((e.key === 'a' || e.key === 'A') && sel && mode === 'selected' && !busy) command('attack');
    else if ((e.key === 'w' || e.key === 'W') && sel && mode === 'selected' && !busy) command('wait');
    else if (e.key === 'e' || e.key === 'E') endPlayerPhase();
  });
  addEventListener('resize', () => { if (running) { layout(); clampView(); settleView(); if (sel && !cmdMenu.classList.contains('hidden')) showMenu(sel, menuSub); } });
  endBtn.addEventListener('click', e => { e.stopPropagation(); Audio2.sfx.choose(); endPlayerPhase(); });
  $id('boardHelp').onclick = () => help();
  $id('boardMenu').onclick = () => Main.gameMenu();
  function toggleDanger(force) {
    if (!ENC()) return;
    dangerOn = force === undefined ? !dangerOn : !!force;
    dangerSet = dangerOn ? dangerCells() : null;
    $id('dangerZone').setAttribute('aria-pressed', String(dangerOn));
  }
  $id('dangerZone').addEventListener('click', e => { e.stopPropagation(); Audio2.sfx.choose(); toggleDanger(); });
  $id('rotateLeft').onclick = () => rotateView(-1);
  $id('rotateRight').onclick = () => rotateView(1);
  // FFタクティクスの羅針盤のように、いまの向きを小さな菱形で見せる
  function showCompass() {
    const el = $id('viewCompass'); if (!el) return;
    el.style.transform = `rotate(${45 + viewQ * 90}deg)`;
  }
  function rotateView(step) {
    if (!running || busy || over || paused || viewAnim || Panel.isOpen()) return;
    step = ((step % 4) + 4) % 4; if (step === 3) step = -1;
    const next = (viewRotation + step + 4) % 4;
    if (next === viewRotation) return;
    const active = document.activeElement;
    const focused = active.closest?.('#cmdMenu') ? { k: active.dataset.k, a: active.dataset.a } : null;
    const from = viewQ;
    viewRotation = next;
    // 確定は一度に。見た目だけ、いまの角度から90度分を滑らかに回す（動きを減らす設定のときは、すぐに切り替える）
    if (reducedMotion()) { viewQ = viewRotation; viewAnim = null; } else { viewAnim = { from, to: from + step, t0: performance.now(), dur: 320 }; }
    orderCells(); layout(); showCompass();
    cam.z = cam.tz = 1; cam.x = cam.tx = cam.y = cam.ty = 0;
    if (view.z !== 1) { view.ox = W * (1 - view.z) / 2; view.oy = H * (1 - view.z) / 2; clampView(); }
    hover = null; touchCell = null; fxp.length = 0; floatLayer.innerHTML = '';
    units.forEach(u => { u.lunge = u.knock = null; });
    $id('boardView').setAttribute('aria-label', `戦闘マップの視点 · 表示角度${viewRotation * 90}度`);
    refreshHud();
    if (focused) [...cmdMenu.querySelectorAll('button')].find(b => b.dataset.k === focused.k && b.dataset.a === focused.a)?.focus({ preventScroll: true });
    Audio2.sfx.choose();
  }

  function help() {
    hideSay();
    // まだ仲間になっていない人の名前は出さない（クロムは復興編で加わるまで、仲間としては書かない）
    const chromeOk = cfg.postgame || cfg.companion || (typeof Restoration !== 'undefined' && Restoration.joined && Restoration.joined());
    const takers = ['アリア', 'ノアール', ...(chromeOk ? ['クロム'] : [])].join('・');
    Panel.open('戦い方', `
      ${region&&cfg.regionalField?`<h4>${Regions.REGIONS[region].name} · ${cols}列 × ${rows}行</h4><p>${cfg.layout?'旗と本陣を結ぶ陣地戦。':cfg.tutorial?'岸辺で心剣の使い方を覚える。':Regions.FIELDS[region].desc} ${gimmickCaption()}</p>`:''}
      <h4>目的</h4>盤のどこかにいる<b>穢れの影</b>を、すべて心剣で切り分けてください。アリアが倒れると、やり直しになります。${chromeOk ? '復興編はクロムも毎ターン操作でき、二人のどちらかが倒れると再挑戦です。' : ''}
      <h4>動かし方</h4>味方に触れると、<b>光る床</b>が歩ける場所。床に触れると移動し、そのあとメニューが開きます。<br>動かずに行動したいときは、本人にもう一度触れるか「その場で行動」。届く敵に直接触れても攻撃できます。<br><b>待機は4方向から向きを選んで確定</b>。Esc／戻るで取り消しても行動は消費せず、移動も戻せます。方向キーで選び、Enterで確定できます。<br>右クリック／Esc／「選び直す」：戻る　E：ターン終了　A：攻撃　W：待機の向き選び
      <h4>マップの回転</h4>ファイナルファンタジータクティクスと同じく、視点は<b>90度ずつ、4方向</b>に回ります。<b>↶／↷</b>ボタン（キーボードは<b>Q：左、R：右、0：初期の視点</b>）か、盤を<b>横へはらう</b>と、盤が滑らかに回ります。ボタンの間の菱形は、いまの向きです（黄色い印が、元の「奥」の角）。短いタップは、今までどおり床や人を選びます。回転は移動や行動を使わず、位置・射程・正面／背後の判定はそのままです。移動や攻撃の演出中は回転できません。
      <div class="tip-tiles"><div><span class="tip-rainbow-floor${cfg.inverted ? ' night' : ''}"><img src="assets/tiles/dark_land_flat.png" alt=""></span>${floorNames()[0]}の床（味方）</div><div><img src="assets/tiles/dark_land_flat.png" alt="">${floorNames()[1]}の床（穢れ）</div></div>
      <h4>床の割合と加護</h4>味方が歩いた床・攻撃した床は<b>虹色</b>に、穢れが立つ床は<b>くすみ</b>ます。盤全体の割合が<b>25%・45%・65%</b>を超えるたびに、その側の攻撃・守り・共鳴が強くなります（65%で毎ターン回復）。<br>自分の色の床に立つと攻撃+10%、相手の色の床では守り-10%。
      <h4>位置どり</h4>敵の足元の<b style="color:#ffd07a">橙の矢印が正面</b>、<b style="color:#81e7ff">青の二本線が背後</b>です。HPの横にも正面を向く矢印が表示されます。敵の情報欄では、選んだ味方の現在位置が正面・側面・背後のどれかを確認できます。<br>高い場所から打つと+15%。敵の<b>背後</b>から+25%（会心も出やすい）、側面から+10%。
      <h4>精霊</h4>仲間になった精霊は、<b>共鳴</b>を使って力を貸してくれます。<br>・<b>召喚</b>（共鳴6）：盤に降り立ち、登場の大技のあと3ターン共に戦う。<br>・<b>心剣に宿す</b>（共鳴3）：3ターンのあいだ、精霊の力をまとった<b>通常攻撃が毎ターン2回</b>に。同じ敵にも別の敵にも追撃でき、空振りも1回に数えます。移動は最初の1回だけで、技・魔法・道具を選ぶと行動は終了します。宿すときは行動を使わず、1ターンに1度。<br>宿しと召喚は重ねられます。宿しながら、ほかの精霊を召喚できます。ただし、同じ精霊を同時に宿して召喚することはできません。
      <p><b>召喚した精霊が倒されたら、その戦闘中は再召喚も心剣に宿すこともできません。</b>他の精霊は使えます。召喚の期限で帰還した精霊は再び使え、再挑戦・次の戦闘では戦闘不能の制限を解除します。</p>
      <h4>道具とミッション</h4>町で買った道具は、メニューの「道具」から使えます（行動を使う）。<br>右上のミッションをすべて達成するとSランク。S評価の報酬は難易度別。<b>ハードのボス戦はユニーク装備、通常戦は通常装備。ふつう・やさしいはアイテム</b>です。各難易度で1回ずつ受け取れ、所持済みの通常装備は価格の半分のしずくになります。
      <h4>LV</h4>攻撃と撃破で経験値が入り、100たまるとLVが上がります。精霊は、召喚や宿しで育ちます。
      <h4>精霊との絆・覚えた技</h4>召喚で絆+3、心剣に宿すと+2。召喚した精霊の攻撃や、宿した心剣が命中すると+1、覚えた技を使うと+2。絆は精霊と技の強さを育てます。<b>習得はエンチャントと召喚の熟練を別々に判定</b>し、それぞれ8・20・40で3種ずつ、6精霊で36種。貫く一閃と近い癒やしは、精霊ごとに覚えて使います。宿すとエンチャント熟練+2、宿した通常攻撃の命中で+1。召喚すると召喚熟練+3、精霊の命中で+1。覚えた技の使用は熟練に入りません。<br>習得後は「覚えた技」から、召喚や宿しをせずに使えます。絆が深まるほど精霊のHP・攻撃・守りと、宿した心剣・覚えた技の効果が育ちます。負けても絆と習得は残ります。
      ${chromeOk ? `<h4>ノアールの四響エンチャント</h4>クロムだけが使う切り札です。共鳴6・1戦闘に1回。3ターン、4精霊のエンチャント効果をまとめて宿し、通常攻撃が毎ターン2回になります。宿す行動は消費しません。アリアの隣でノアールが身につけた浄化と精霊の力が剣に宿っているので、他の精霊の召喚中・戦闘不能でも使えます。ノアール自身は剣ではありません。クロム自身に精霊の召喚能力はありません。再挑戦・次の戦闘で使用回数は戻ります。` : ''}
      <h4>ノアール</h4>序章で名前を聞いたあと、布の中から一緒に戦う。終章の絶望では出ない。<b>吸収</b>（2マス・HP30%以下）で瀕死の穢れを消し、その形を一度だけ技として残す。二度目は残らない。守り手やボスを飲むと、その相手だけの大技を覚え、ノアールのHPが30%戻り、共鳴が2増える。覚えた技は「預かった技」から、共鳴を使って出す（ふつうの技は2〜3、大技は4〜6）。倒されると、その戦闘だけ布へ戻る。${chromeOk ? `<h4>復興の灯</h4>復興編は敵の全滅と、番号のついた灯をすべて点けることが目的です。アリアとクロムの<b>「浄化」（共鳴2）</b>で2マス以内の灯そのものを選んでください。周り2マスも虹に戻ります。防壁を持つ核は、灯が全部点くまで攻撃が届きません。` : ''}<h4>難易度・依頼</h4>マップの戦場や依頼でやさしい・ふつう・ハードの3段階の難易度を選べます。適正LV・報酬・ミッション実績は難易度ごとに表示されます。戦闘開始後は再挑戦も同じ難易度です。町の「依頼」でサブクエストを探せます。
      <h4>国の色の敵</h4>敵は、戦う土地の色に染まっています。名前と色がちがい、<b>特性</b>を一つ持つ種類がいます（押し流し・燠火・絡め取り・金の被膜・色吸い・霞）。敵を選ぶと、特性の内容が見られます。
      <h4>陣取り戦</h4>第一幕・第四幕・第五幕の物語の途中で起こる戦いです。<b>敵の本陣の旗を奪えば勝ち</b>、自分の本陣を奪われると負け。毎ターンの<b>指揮点</b>で同じ仲間も何度でも動けます（再行動のたびに移動−1）。${takers}が隣に敵のいない旗に立つと奪えます。敵の射程で止まると<b>迎撃</b>され、<b>土嚢</b>の上なら離れた攻撃と迎撃を4割減らせます。<b>霧</b>のせいで、見えるのは仲間の周りと虹の床のそばだけ。敵の本陣と旗には<b>虹の近衛</b>が立ち、倒すと色が戻ってその旗の増援が止まります。
      <h4>敵の作戦</h4>戦場によって、敵は作戦を持っています。<b>増援</b>：決まったターンの敵の手番に現れる。ふつう・やさしいでは、そのターンの初めに現れる床が橙の「増」で光り、ミッション欄にターンが出る。<b>ハードでは予告も場所の表示もなく</b>、現れたその手番から動く。<b>伏兵</b>：物陰に隠れていて、近づくと姿を現し、近づいた仲間の移動はそこで止まる。<b>第二形態</b>：強い核や隊長が、一度倒れても黒をまとい直して立ち上がる。<b>進軍</b>：決まったターンまで持ち場で待ち、そこから一斉に動く。増援と進軍のターンは、ミッション欄の「敵の作戦」に出ます。
      ${typeof Tutorials !== 'undefined' ? `<h4>しくみの説明を読み直す</h4><div class="tut-topics">${Tutorials.topics().map(t => `<button class="ghost" data-tut-topic="${t.id}">${t.title}</button>`).join('')}</div>` : ''}
      <p style="margin-top:12px;color:#ffd98a">「切るのは穢れだけ。その人の色は、一滴も切らない」</p>`);
    Panel.body().querySelectorAll('[data-tut-topic]').forEach(b => b.onclick = () => Tutorials.show([b.dataset.tutTopic], { mark: false, title: 'しくみの説明', doneLabel: '閉じる' }));
  }

  // ---------- 開始・終了 ----------
  function start(conf, done) {
    if (conf.chapterGate && !GuardianJourney.available(conf)) { Engine.toast('物語でこの土地の道を開いてください'); World.open(); return Promise.resolve(false); }
    if (conf.postgame && !Restoration.joined()) { Engine.toast('復興編の物語から旅を始めてください'); World.open(); return Promise.resolve(false); }
    stop();
    if (World.isOpen) World.close();
    party = loadParty();
    const joined = Progression.companions(Engine.unlocked(),Engine.load()?.colors), extra=['vard','mari'].filter(id=>joined.includes(id));
    const baseSpirits = conf.chapterGate==='fury' ? joined : conf.spirits||[];
    // パレット王は精霊として仲間にならない。どの戦場の精霊一覧からも外す。
    conf = { ...conf, spirits:[...new Set([...baseSpirits.filter(id=>id!=='king'&&(!['vard','mari'].includes(id)||joined.includes(id))),...extra])] };
    const key = conf.hardOnly ? 'hard' : Progression.normalize(conf.difficulty || Progression.selected(party, conf.id));
    const tuning = GameStudio.stage(conf.id);
    if (tuning.sp != null) conf.spStart = tuning.sp;
    if (!conf.layout) { conf.rows=tuning.rows??conf.rows;conf.cols=tuning.cols??conf.cols; }
    baseCfg = { ...conf, difficulty: key }; onDone = done;
    const my = sess;
    const learnedSpirits = Progression.skills.filter(s => party.aria.skills.includes(s.id)).map(s => s.spirit);
    return Promise.all([ready, GameArt.loadBattle(conf, learnedSpirits)]).then(() => { if (my === sess) restart(); });
  }
  function restart() {
    sess++;
    shakeAnimation?.cancel(); shakeAnimation = null;
    artEffects.length = 0; dismissCutin();
    cancelPending();
    cfg = Progression.prepare(baseCfg, baseCfg.difficulty);
    cfg.onEvent = baseCfg.onEvent;
    if (!cfg.tactics && !cfg.tutorial && !cfg.finale && typeof Tactics !== 'undefined') cfg.tactics = Tactics.of(cfg.id);
    region = typeof Regions !== 'undefined' ? Regions.of(cfg) : null; drained = 0;
    guardianHistory = [];
    screen.classList.toggle('guardian-battle',!!(cfg.guardian || cfg.finale));
    const hpPercent = GameStudio.stage(cfg.id).hp;
    if (hpPercent != null) cfg.enemyBoost.hp *= hpPercent / 100;
    cols = cfg.cols; rows = cfg.rows;
    viewRotation = 0; viewQ = 0; viewAnim = null; showCompass(); defeatedSpirits.clear(); renoirUsed = false;
    $id('boardView').setAttribute('aria-label', '戦闘マップの視点 · 表示角度0度');
    difficulty = cfg.difficulty;
    party = loadParty();
    GB = gearBonus(party.equip);
    if (cfg.recLv) party.aria.lv = Math.max(party.aria.lv, cfg.recLv);
    (cfg.spirits || []).forEach(id => { const r = rec(id); r.lv = Math.max(r.lv, (cfg.recLv || 1) - 1); });
    saveParty();
    stage = cfg.finale ? 0 : 1; rescueTurn = 0; awakened = 0;
    uid = 1;
    const plan = GameStudio.mapPlan(genMap,cfg.id);
    initFloors(plan);
    units = [makeUnit('aria', 'ally', party.aria.lv, plan.aria)];
    // 加入フラグだけで出す。終章の絶望は、ノアールが夜空になる場面なので出さない。
    if (party.noir && party.noir.joined === true && !cfg.finale && cfg.renoir !== false) {
      const free = cells.filter(c => c.walk && !unitAt(c) && Math.abs(c.h - plan.aria.h) <= 1).sort((a, b) => dist(a, plan.aria) - dist(b, plan.aria));
      if (free[0]) units.push(makeUnit('noir', 'ally', Math.max(1, party.noir.lv || party.aria.lv), free[0], { artId: 'renoir' }));
    }
    if (cfg.companion && Restoration.joined()) {
      party.chrome.lv = Math.max(party.chrome.lv, cfg.recLv || 1);
      const free = cells.filter(c => c.walk && !unitAt(c) && Math.abs(c.h - plan.aria.h) <= 1).sort((a, b) => dist(a, plan.aria) - dist(b, plan.aria));
      if (free[0]) units.push(makeUnit('chrome_human', 'ally', party.chrome.lv, free[0]));
    }
    initBeacons(plan.aria);
    saveParty();
    const words = cfg.kegWords || [];
    kegIdx = 0; colorIdx = 0; totalFoes = 0;
    plan.enemies.forEach(({ spec, cell }) => {
      const u = makeUnit(spec.kind, 'enemy', spec.lv || 1, cell, { hidden: spec.phase === 1 });
      if (spec.armor) u.armor = spec.armor;
      if (spec.kind === 'boss' && cfg.bossArt) { u.artId = cfg.bossArt; if(cfg.guardian)u.hgt=cfg.bossArt==='gran'?1.35:1.5; }
      if (spec.kind === 'boss' && cfg.bossHP) { u.hp = u.mhp = Math.round(u.mhp * cfg.bossHP); }
      if (spec.kind === 'boss' && cfg.guardian) { u.guardian=cfg.guardian;u.guardianPhase=0;u.guardianAtk=u.atk; }
      if (spec.kind === 'chrome') { u.guardian='chrome';u.guardianPhase=0;u.guardianAtk=u.atk; }
      u.word = spec.kind === 'boss' ? (cfg.rootWord || '') : spec.kind === 'chrome' ? '' : (words[kegIdx++ % Math.max(1, words.length)] || '');
      if (spec.kind === 'boss' && cfg.bossName) u.name = cfg.bossName;
      if (GROW[spec.kind] && spec.kind.startsWith('s_')) markSoldier(u, spec);
      units.push(u);
      if (!u.hidden) totalFoes++;
    });
    if (cfg.encounter) placeEncounter(plan);
    setupTactics(plan.aria);
    if(cfg.regionalField) placeGimmicks(plan);
    makeDecor();
    orderCells();
    turn = 0; phase = 'player'; busy = true; over = false; paused = false;
    sel = null; mode = 'idle'; moveInfo = null; targets = null; targetCmd = null; hover = null; threat = null; menuSub = null; infoU = null;
    sp = Math.min(spCap(), (cfg.spStart != null ? cfg.spStart : 3) + GB.spStart); skyCharges = 0; enchantUsed = false; summonsThisTurn = 0;
    stats = { purify: 0, kills: 0, taken: 0, down: 0, start: performance.now(), levelUps: [], expA: 0, phase0: 0, back: 0, crit: 0, items: 0, spiritUses: 0, summonKills: 0, doubleSummons: 0, enchantKills: 0, flashMulti: 0, dullMax: 0, lastBoss: false, bossEarly: false, gold: 0, bondUses: {}, bondGains: {}, trainingGains: {}, learned: [], skillUses: 0, skillBySpirit: {} };
    units.filter(u=>u.guardian).forEach(u=>guardianTransition(u,true));
    learnedRoute = 'enchant';
    fxp.length = 0; floatLayer.innerHTML = '';
    cam.z = cam.tz = 1; resetView();
    dangerOn = false; dangerSet = null; $id('dangerZone').classList.toggle('hidden', !ENC()); $id('dangerZone').setAttribute('aria-pressed', 'false');
    hideMenu();
    document.querySelector('.bt-act').textContent = `${cfg.act || '戦場'}・${Progression.difficulties[difficulty].name}・適正LV ${cfg.recommendedLv}`;
    document.querySelector('.bt-name').textContent = cfg.title || '';
    screen.classList.remove('hidden');
    document.getElementById('pouch').style.visibility = 'hidden';
    $id('renoirBox').style.display = cfg.hideSide ? 'none' : '';
    endBtn.disabled = true;
    bannerEl.className = ''; dismissCutin(); skillEl.className = '';
    buildSubject();
    layout();
    missionOpen = !screen.classList.contains('compact');
    hudReady = false; refreshHud(); hudReady = true;
    showInfo(units[0]);
    // 新しい仕組みが初めて出る戦いでは、始める前に説明を開く。読み終えるまで手番は始まらない。
    const lessons = typeof Tutorials !== 'undefined' && !cfg.tutorial && !cfg.finale ? Tutorials.pending(tutorialContext()) : [];
    if (cfg.tutorial) { tut = { steps: cfg.tutorial, i: 0 }; const s = tut.steps[0]; say(s.who, s.text); }
    else { tut = null; if (cfg.intro && !lessons.length) say(cfg.intro.who, cfg.intro.text, 7000); else hideSay(); }
    if (!running) { running = true; t0 = performance.now(); renderFrame = requestAnimationFrame(render); }
    const my = sess;
    runTask((async () => {
      if (lessons.length) {
        await Tutorials.show(lessons);
        if (my !== sess) return;
        if (cfg.intro) say(cfg.intro.who, cfg.intro.text, 7000);
      }
      await playerPhase();
    })());
  }
  // その戦いにある仕組み（Tutorials.LIST の when が読む）
  function tutorialContext() {
    const sp = cfg.spirits || [];
    return { camps: !!CAMP(), fog: FOG(), guards: units.some(u => u.commander), spirits: sp.length, noir: units.some(u => u.kind === 'noir'),
      allies: sp, charge: !!(TAC() && TAC().charge), guardian: !!cfg.guardian, companion: units.some(u => u.kind === 'chrome_human'), beacons: !!cfg.restoreBeacons, relic: hasRelic() && sp.length >= 2, fury: sp.includes('vard') };
  }
  // ---------- 終章：クロム戦の流れ ----------
  // 0 絶望（刃は届かない・盤は白い膜）→ ノアールの救援 → 1 夜が戻る（精霊が一人ずつ還る）
  //   → 刃が黒を通り抜ける → 2 クロムに貼りついた白い膜を切り分ける本戦（3フェーズ）
  const rescueDue = () => { const a = ariaU(); return turn >= 2 || !!a && a.hp / a.mhp <= 0.45; };
  // 物語の場面（Engine）が無いとき（ワールドマップからの再戦）は、短い一言で代える
  async function playEvent(name, fallback) {
    if (cfg.onEvent && await cfg.onEvent(name)) return;
    if (fallback) { say(fallback.who, fallback.text, 5000); await wait(2400); }
  }
  async function rescue() {
    const my = sess;
    paused = true; busy = true; endBtn.disabled = true; hideMenu(); deselect(); hideSay();
    const a = ariaU();
    if (a) { const q = topOf(cellOf(a)); focus(q.x, q.y - tw * 0.4, 1.25); }
    await wait(500);
    if (my !== sess || over) return;
    await playEvent('rescue1', { who: '', text: '膝をついたアリアの前に、小さな黒いものが転がり出た。' });
    if (my !== sess || over) return;
    // ノアールの夜空
    if (a) {
      const q = topOf(cellOf(a));
      artEffect('night_sky', cellOf(a), 3.4);
      for (let i = 0; i < 24; i++) fxp.push({ k: 'starburst', x: q.x, y: q.y - tw * 0.3, vx: Math.cos(i * 0.26) * 1.8, vy: Math.sin(i * 0.26) * 1.0, life: 0, max: 1.6 });
    }
    Renoir.skyCast(); Audio2.sfx.star(3); FX.flash('220,230,255', 0.6);
    await wait(900);
    if (my !== sess || over) return;
    stage = 1; rescueTurn = turn;
    const c0 = a ? cellOf(a) : cells[0];
    // 近くは夜空、遠くは白い膜がほどけて素の床へ
    cells.forEach(c => { if (c.walk && c.floor === 'dull') paint(c, dist(c, c0) <= 3 ? 'rainbow' : 'neutral', dist(c, c0) * 70); });
    live().filter(u => u.side === 'ally').forEach(u => heal(u, Math.round(u.mhp * 0.4)));
    sp = Math.min(spCap(), sp + 4);
    skyCharges = Renoir.state.colors.length || 4;
    awaken();
    refreshHud();
    await playEvent('rescue2', { who: 'クロム', text: '……なんで。なんで、おまえの中に、星が' });
    if (my !== sess || over) return;
    paused = false;
    say('アリア', 'ノアールの夜空が、床を取り戻していく。<br><small>夜空にした床の上なら、クロムの波は止まる。精霊の色が、ターンごとに一つずつ還ってくる</small>', 9000);
    unfocus();
    await wait(500);
  }
  // 夜空に精霊の色がひとつ灯り、その精霊が戦えるようになる
  function awaken() {
    const ids = cfg.spirits || [];
    if (awakened >= ids.length) return;
    const id = ids[awakened++], s = SPIRITS[id], a = ariaU();
    if (a) {
      paintArea(cellOf(a), awakened > 2 ? 3 : 2, 'rainbow', 70);
      const q = topOf(cellOf(a));
      floatText(q.x, q.y - tw * 1.9, `${s.name}の色が、夜空に灯った`, 'color', s.color);
      fxp.push({ k: 'beam', x: q.x, y: q.y, col: s.rgb, w: 0.5, life: 0, max: 1.1 });
    }
    sp = Math.min(spCap(), sp + 1);
    Audio2.sfx.star(awakened);
    refreshHud();
  }
  // 刃が黒を通り抜けて、膜と黒がちがうものだと気づく
  async function realize() {
    const my = sess;
    paused = true; busy = true; endBtn.disabled = true; hideMenu(); deselect(); hideSay();
    await playEvent('realize', { who: 'アリア', text: 'あなたの黒は、穢れじゃない。<br>白い膜だけを、切り分ける。' });
    if (my !== sess || over) return;
    await revealBoss();
  }
  // クロムの膜が貼り直される。本戦のあいだは3回まで、膜の影が戻ってくる
  function spawnMembranes(n) {
    const ch = units.find(u => u.kind === 'chrome' && !u.dead);
    if (!ch) return;
    const free = shuffle(cells.filter(c => c.walk && !unitAt(c) && dist(c, ch) >= 2 && dist(c, ch) <= 5));
    const words = cfg.kegWords || [];
    const room = Math.max(0, 6 - live().filter(u => u.kind === 'membrane').length);
    for (let i = 0; i < Math.min(n, room, free.length); i++) {
      const u = makeUnit('membrane', 'enemy', Math.max(1, ch.lv - 2), free[i], { word: words[kegIdx++ % Math.max(1, words.length)] || '' });
      units.push(u); totalFoes++; paintArea(free[i], 1, 'dull', 60);
      const q = topOf(free[i]); smoke(q.x, q.y - tw * 0.3, 10, '245,248,255');
    }
    const q = unitXY(ch); floatText(q.x, q.y - tw * 1.6, '白い膜が、貼り直された', 'sys');
  }
  async function revealBoss(opt = {}) {
    const my = sess;
    stage = 2; paused = false;
    const ch = units.find(u => u.kind === 'chrome');
    if (ch) ch.word = '';
    if (opt.skyCharges != null) skyCharges = opt.skyCharges;
    // ノアールの夜空が、波で貼り直された白い膜をほどく。膜の影は、そのあとで自分の足元だけを塗る
    cells.forEach(c => { if (c.walk && c.floor === 'dull') paint(c, 'neutral', Math.random() * 300); });
    units.filter(u => u.hidden).forEach(u => {
      // 第一段のあいだに誰かが立っていたら、近くの空いた床へ
      if (unitAt(cellOf(u))) { const free = cells.filter(c => c.walk && !unitAt(c)).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (free) { u.r = free.r; u.c = free.c; } }
      u.hidden = false; u.bornT = performance.now(); paintArea(cellOf(u), 1, 'dull', 80);
    });
    FX.flash('235,240,255', 0.5);
    Audio2.sfx.expose();
    if (ch) {
      const lines = GuardianCombat.profile('chrome').lines[0];
      guardianHistory.push({ phase: 0, lines });
      if (!opt.say) say('戦場の声', lines.map(([who, text]) => `<b>${who}</b> ${text}`).join('<br>') + '<small>HPは、クロムではなく貼りついた白い膜の厚さ。膜を切り分けよう</small>', 9000);
    }
    refreshHud();
    if (opt.say) say(opt.say.who, opt.say.text, 8000);
    await wait(1000);
    if (my !== sess) return;
    await playerPhase();
  }
  // テストと旧い呼び出しのために残す：本戦へ直接入る
  const enterPhase1 = (opt = {}) => runTask(revealBoss(opt));
  function stop() {
    sess++; running = false; over = true;
    shakeAnimation?.cancel(); shakeAnimation = null;
    artEffects.length = 0; dismissCutin();
    cancelAnimationFrame(renderFrame); renderFrame = null;
    cancelPending();
    screen.classList.add('hidden'); hideSay(); floatLayer.innerHTML = ''; hideMenu();
    guardianHud.classList.add('hidden');guardianHistory=[];
    cutinEl.className = ''; bannerEl.className = ''; skillEl.className = '';
  }
  function end(won) {
    sess++;
    shakeAnimation?.cancel(); shakeAnimation = null;
    artEffects.length = 0; dismissCutin();
    cancelAnimationFrame(renderFrame); renderFrame = null;
    cancelPending();
    running = false; screen.classList.add('hidden'); hideSay(); floatLayer.innerHTML = ''; hideMenu();
    guardianHud.classList.add('hidden');guardianHistory=[];
    document.getElementById('pouch').style.visibility = '';
    const cb = onDone; onDone = null;
    if (cb) cb(won); else World.open();
  }
  return {
    start, enterPhase1, help, stop,
    setDifficulty(d) { try { localStorage.setItem('cr_diff', Progression.normalize(d)); } catch (e) {} },
    resetParty() { party = fillParty({ aria: { lv: 1, exp: 0 }, spirits: {} }); saveParty(); },
    reloadParty() { party = loadParty(); saveParty(); return party; },
    reconcileRewards() { const changes = reconcilePartyRewards(party); if (changes.length) saveParty(); return changes; },
    saveParty() { saveParty(); },
    gearBonus, statsFor,
    get party() { return party; },
    get running() { return running; },
  };
})();
