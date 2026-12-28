'use strict';
/* Giao diện: nhận trạng thái từ server, gửi lệnh, nối kéo thả với canvas. Luật nằm ở game.js, trận đánh ở sim.js. */
(function () {
  const { TRAITS, CHAMPS, PARTS, ITEM, ITEMS, BY, ECO, PVE, ROUNDS, FAIR, AUG_TIER, TOOLS, PETS, PINGS, EMOTES } = DATA;
  const $ = (q, el = document) => el.querySelector(q); const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const app = $('#app'); const dlg = $('#dlg'); const tip = $('#tip');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const INTRO = 1800;
  const STAT = { adp: ['sức đánh', '%'], asp: ['tốc đánh', '%'], ap: ['sức mạnh phép', ''], mana: ['năng lượng đầu trận', ''], ar: ['giáp', ''], mr: ['kháng phép', ''], hp: ['máu', ''], ls: ['hút máu', '%'], amp: ['sát thương', '%'] };

  let code = null; let tok = ''; let es = null;
  let S = null; let G = null; let view = 0; let skew = 0;
  let log = []; let chat = []; let feed = []; let gameId = -1; let fightKey = ''; let shownEnd = -1; let hoverUnit = null; let hideAug = false; let waveKey = ''; let tool = null; let net = null; let dealt = ''; let goldWas = 0;

  /* ---------- Tiện ích ---------- */
  const store = { get(k, b = localStorage) { try { return b.getItem(k); } catch (e) { return null; } }, set(k, v, b = localStorage) { try { v === null ? b.removeItem(k) : b.setItem(k, v); } catch (e) { /* trình duyệt chặn lưu */ } } };
  let sound = store.get('ctt:sound') !== 'off'; let audio;
  const TUNE = { buy: [[660, 0, .07]], sell: [[440, 0, .07], [330, .06, .09]], roll: [[300, 0, .04], [380, .04, .04], [470, .08, .05]], up: [[523, 0, .1], [659, .09, .1], [784, .18, .18]], fight: [[196, 0, .16], [196, .2, .16], [294, .4, .3]], win: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .3]], lose: [[330, 0, .2], [262, .2, .3]], plan: [[587, 0, .1], [784, .1, .16]], item: [[880, 0, .06], [1175, .06, .1]], ping: [[1320, 0, .07], [990, .08, .12]], smash: [[180, 0, .06], [130, .05, .12], [700, .1, .05]], pop: [[740, 0, .05]] };
  function play(name) {
    if (!sound) return;
    try {
      audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume();
      for (const [f, at, len] of TUNE[name]) { const o = audio.createOscillator(); const g = audio.createGain(); const t = audio.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.1); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + 0.12); }
    } catch (e) { /* không có âm thanh cũng chơi được */ }
  }
  let toastT; function toast(m, soft) { const t = $('#toast'); t.textContent = m; t.classList.toggle('soft', !!soft); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  let bannerT; function banner(html, cls, ms) { const b = $('.banner'); if (!b) return; b.innerHTML = html; b.className = `banner on ${cls || ''}`; clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), ms || 2000); }
  async function post(name, body) {
    let r; let d;
    try { r = await fetch(`/api/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch (e) { throw new Error('Không gửi được tới máy chủ.'); }
    if (!r.ok) throw new Error(d.error || 'Có lỗi xảy ra.');
    return d;
  }
  const send = async (name, body) => { try { await post(name, { room: code, tok, ...body }); return true; } catch (e) { toast(e.message); return false; } };
  let seq = 0;
  /** Gửi lệnh trong ván. guess: sửa tạm trên màn hình cho đỡ trễ, server trả lời xong sẽ ghi đè. */
  async function act(action, snd, guess) {
    if (!G || S.me < 0) return;
    const n = ++seq; const keep = guess ? JSON.stringify(G.players[S.me]) : null; const before = stars(); const was = new Map(myUnits().map((u) => [u[3], [u[1], u[2].length]]));
    if (guess) { guess(G.players[S.me]); render(); }
    try {
      const r = await post('act', { room: code, tok, action });
      if (!G || r.no !== G.no) return;
      if (n === seq || !guess) { G.players[S.me] = r.p; G.mine = r.mine; }
      sparkle(was);
      if (stars() > before) play('up'); else if (snd) play(snd);
      render();
    } catch (e) { if (keep && G) G.players[S.me] = JSON.parse(keep); toast(e.message); render(); }
  }
  const myUnits = () => (G && S.me >= 0 ? [...G.players[S.me].board, ...G.players[S.me].bench].filter(Boolean) : []);
  const stars = () => myUnits().reduce((t, u) => t + (u[1] > 1 ? u[1] * 10 : 0), 0);
  /** Tia sáng ở quân vừa lên sao hoặc vừa đeo đồ. */
  function sparkle(was) { if (view !== S.me || G.phase === 'fair') return; const q = G.players[S.me]; for (const [z, l] of [['f', q.board], ['b', q.bench]]) l.forEach((u, i) => { const o = u && was.get(u[3]); if (!o) return; const w = VIEW.where(z, i); if (u[1] > o[0]) VIEW.burst(w.X, w.Z, u[1] === 3 ? '#ffc93a' : '#fff0b0', 30); else if (u[2].length > o[1]) VIEW.burst(w.X, w.Z, '#8fd8ff', 14); }); }
  function put(el, html) {
    if (!el || el._h === html) return;
    const a = document.activeElement; const key = a && el.contains(a) && a.dataset.act ? a.dataset.act + (a.dataset.v || '') : null;
    el._h = html; el.innerHTML = html;
    if (key) { const b = [...el.querySelectorAll('[data-act]')].find((x) => x.dataset.act + (x.dataset.v || '') === key); if (b && !b.disabled) b.focus(); }
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* http qua VPN không có Clipboard API */ }
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* báo ở nút */ } t.remove(); return ok;
  }
  const srv = () => Date.now() + skew;
  const live = () => G && S.me >= 0 && G.players[S.me].alive && G.phase !== 'end';
  const augIcon = (id) => { const [k, v] = DATA.aug(id).ic.split(':'); return k === 'item' ? ART.item(v) : ART.trait(v); };
  const counts = (p) => SIM.traitCount(p.board.filter(Boolean).map((u) => ({ c: u[0] })), p.augs);

  /* ---------- Chú thích ---------- */
  const nums = (d, v, l) => esc(d).replace(/\{(\w)\}/g, (_, k) => v[k].map((x, i) => (i === l ? `<em>${x}</em>` : x)).join('/').replace(/^(<em>)?([\d.]+)(<\/em>)?(\/\2)+$/, '$2').replace(/\./g, ','));
  const statLine = (st) => Object.entries(st).map(([k, v]) => `+${v}${STAT[k][1]} ${STAT[k][0]}`).join(', ');
  const chips = (c) => c.t.map((t) => TRAITS[t].n).join(' · ');
  const TIP = {
    trait(id) {
      const t = TRAITS[id]; const p = G && G.players[view]; const on = new Set(p ? p.board.filter(Boolean).map((u) => u[0]) : []); const wait = new Set(p ? p.bench.filter(Boolean).map((u) => u[0]) : []); const inShop = new Set((G && G.mine && G.mine.shop) || []); const mem = CHAMPS.filter((c) => c.t.includes(id)); const n = (p && counts(p)[id]) || 0; const l = SIM.traitLevel(id, n);
      return `<b class="nm">${t.n}</b><span class="muted">${t.kind}, mốc ${t.at.join(' / ')} tướng khác nhau</span><span>${nums(t.d, t.v, l - 1)}</span><div class="who names">${mem.map((c) => `<span class="k${c.cost} ${on.has(c.id) ? 'on' : wait.has(c.id) ? 'wait' : ''}">${ART.champ(c.id)}<small>${on.has(c.id) ? 'trên bàn' : wait.has(c.id) ? 'hàng chờ' : inShop.has(c.id) ? 'có ở shop' : `${c.cost} vàng`}</small></span>`).join('')}</div>`;
    },
    item(id) {
      const i = ITEM[id]; const from = i.from ? `<div class="rec">${ART.item(i.from[0])} + ${ART.item(i.from[1])} <span class="muted">${PARTS[i.from[0]].n} + ${PARTS[i.from[1]].n}</span></div>` : '<span class="muted">Mảnh đồ. Thả 2 mảnh lên cùng một quân để ghép.</span>';
      return `<b class="nm">${i.n}</b><span>${statLine(i.st)}</span>${i.d ? `<span>${esc(i.d)}</span>` : ''}${from}${tool === 'bua' ? smashNote(id) : ''}${i.part ? recipes(id) : ''}${fits(id)}`;
    },
    champ(id) { const c = BY[id]; return `<b class="nm">${c.n}</b><span class="muted">${chips(c)}</span>${skill(c, 0)}<div class="tl"><span>${c.hp} máu</span><span>${c.ad} sức đánh</span><span>tầm ${c.rg}</span></div>${c.cost ? suggest(id) : ''}`; },
    tool(id) { const t = TOOLS[id]; return `<b class="nm">${t.n}</b><span>${t.d}</span><span class="muted">Từ chặng 3, mỗi chặng thêm 1 cái, giữ tối đa ${DATA.TOOL_MAX}. Phím ${id === 'kim' ? 'Q' : 'W'}.</span>`; },
    pet(id) { return `<b class="nm">${PETS[id].n}</b><span>${PETS[id].d}</span>`; },
  };
  /* ---------- Đồ đề xuất, công thức, quân hợp đồ ---------- */
  const mineBag = () => (G && S.me >= 0 && G.players[S.me].items) || [];
  /** Túi đang có sẵn món này (2), đủ mảnh để ghép (1), hay chưa (0). */
  const canMake = (id) => { const b = mineBag(); if (b.includes(id)) return 2; const f = ITEM[id].from; if (!f) return 0; return f[0] === f[1] ? (b.filter((x) => x === f[0]).length > 1 ? 1 : 0) : b.includes(f[0]) && b.includes(f[1]) ? 1 : 0; };
  const suggest = (id) => `<div class="sug"><span class="muted">Đồ đề xuất</span>${DATA.suggest(id, 4).map((x) => { const k = canMake(x); return `<span class="${k ? 'can' : ''}">${ART.item(x)}<small>${ITEM[x].n}${k === 2 ? ', có sẵn' : k ? ', ghép được ngay' : ''}</small></span>`; }).join('')}</div>`;
  /** Mảnh này ghép với các mảnh đang có thì ra gì. */
  function recipes(id) {
    const b = mineBag().filter((x) => ITEM[x].part); const at = b.indexOf(id); if (at >= 0) b.splice(at, 1); const own = [...new Set(b)]; const rest = Object.keys(PARTS).filter((x) => !own.includes(x));
    const row = (x, on) => { const r = DATA.combine(id, x); return `<span class="${on ? 'can' : ''}">${ART.item(x)}<i>→</i>${ART.item(r)}<small>${ITEM[r].n}</small></span>`; };
    return `<div class="sug">${own.length ? `<span class="muted">Ghép được ngay với mảnh trong túi</span>${own.map((x) => row(x, 1)).join('')}` : ''}<span class="muted">${own.length ? 'Còn thiếu mảnh' : 'Có thể ghép thành'}</span>${rest.map((x) => row(x, 0)).join('')}</div>`;
  }
  const fitOf = (item, id) => { const f = DATA.FIT[BY[id].role] || {}; return ITEM[item].part ? Math.max(0, ...Object.keys(f).filter((x) => ITEM[x].from.includes(item)).map((x) => f[x])) : f[item] || 0; };
  /** Quân của mình hợp món này nhất. */
  const fitUnits = (item) => myUnits().filter((u) => u[2].length < ECO.itemMax || (ITEM[item].part && u[2].some((x) => ITEM[x].part))).map((u) => ({ u, v: fitOf(item, u[0]) * 10 + BY[u[0]].cost + u[1] * 2 })).filter((x) => fitOf(item, x.u[0]) >= 7).sort((a, b) => b.v - a.v).slice(0, 4).map((x) => x.u);
  const fits = (id) => { const l = fitUnits(id); return l.length ? `<div class="who"><span class="muted">Hợp với quân của bạn</span>${l.map((u) => `<span class="k${BY[u[0]].cost} on">${ART.champ(u[0])}</span>`).join('')}</div>` : ''; };
  const smashNote = (id) => `<div class="sug"><span class="muted">${ITEM[id].from ? 'Đập ra 2 mảnh' : 'Rèn thành 1 mảnh ngẫu nhiên khác'}</span>${ITEM[id].from ? ITEM[id].from.map((x) => `<span class="can">${ART.item(x)}<small>${PARTS[x].n}</small></span>`).join('') : ''}</div>`;

  TIP.aug = (id) => { const a = DATA.aug(id); return `<b class="nm">${a.n}</b><span class="muted">Lõi ${AUG_TIER[a.k]}</span><span>${esc(a.d)}</span>`; };
  const skill = (c, s) => (c.sk ? `<span><b>${c.sk.n}</b> <span class="muted">(${c.m[1]} năng lượng)</span>. ${nums(c.sk.d, c.sk.v, s)}</span>` : '');
  function showTip(el) {
    const at = el.dataset.tip.indexOf(':'); tip.innerHTML = TIP[el.dataset.tip.slice(0, at)](el.dataset.tip.slice(at + 1)); tip.hidden = false;
    const r = el.getBoundingClientRect(); const t = tip.getBoundingClientRect(); let x = r.right + 8; if (x + t.width > innerWidth - 6) x = r.left - t.width - 8; if (x < 6) x = Math.max(6, Math.min(innerWidth - t.width - 6, r.left));
    let y = r.top; if (y + t.height > innerHeight - 6) y = innerHeight - t.height - 6; if (el.closest('.shop')) y = r.top - t.height - 8;
    if (el.closest('.shop')) x = Math.max(6, Math.min(innerWidth - t.width - 6, r.left));
    tip.style.left = `${x}px`; tip.style.top = `${Math.max(6, y)}px`;
  }
  document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (drag) return; clearTimeout(unitTipT); if (el) showTip(el); else tip.hidden = true;
    const row = e.target.closest && e.target.closest('[data-uid]'); if (e.target.id === 'cv') return; const [t, v] = el ? el.dataset.tip.split(':') : [];
    setHot(row ? { t: 'unit', uid: Number(row.dataset.uid), id: row.dataset.id } : ['trait', 'champ', 'item'].includes(t) ? { t, v, shop: t === 'champ' && !!el.closest('.shop') } : null);
  });

  /* ---------- Liên kết 2 chiều: hệ <-> quân trên bàn <-> cửa hàng <-> đồ ---------- */
  let hot = null; let hotKey = ''; let unitTipT; // hot: thứ đang được trỏ, { t: 'trait' | 'champ' | 'item' | 'unit', ... }
  function setHot(h) { const k = h ? `${h.t}:${h.v || ''}:${h.uid || ''}:${h.shop || ''}` : ''; if (k === hotKey) return; const pre = hot && hot.shop; hotKey = k; hot = h; if (G && $('.traits') && (pre || (h && h.shop))) traits(); paintHot(); }
  /** Bật sáng những thứ liên quan. Gọi lại sau mỗi lần vẽ giao diện vì phần tử có thể vừa được thay. */
  function paintHot() {
    if (!G || !$('.game')) return; for (const el of $$('.hot, .cold, .fit')) el.classList.remove('hot', 'cold', 'fit'); VIEW.hl = null; const h = hot; if (!h) return;
    const cards = (f) => $$('.ch[data-c]').forEach((el) => el.classList.add(f(BY[el.dataset.c]) ? 'hot' : 'cold')); const rows = (c) => $$('.tr').forEach((el) => { if (c.t.includes(el.dataset.t)) el.classList.add('hot'); }); const items = (id) => $$('.bag .item').forEach((el) => { if (fitOf(el.dataset.id, id) >= 7) el.classList.add('fit'); });
    if (h.t === 'trait') { VIEW.hl = { ids: new Set([...CHAMPS, ...DATA.MOBS].filter((c) => (c.t || []).includes(h.v)).map((c) => c.id)), dim: true }; cards((c) => c.t.includes(h.v)); $$('.tr').forEach((el) => { if (el.dataset.t === h.v) el.classList.add('hot'); }); }
    if (h.t === 'champ' && BY[h.v].cost) { VIEW.hl = { ids: new Set([h.v]) }; rows(BY[h.v]); if (!h.shop) $$('.ch[data-c]').forEach((el) => { if (el.dataset.c === h.v) el.classList.add('hot'); }); }
    if (h.t === 'unit' && BY[h.id] && BY[h.id].cost) { rows(BY[h.id]); $$('.ch[data-c]').forEach((el) => { if (el.dataset.c === h.id) el.classList.add('hot'); }); if (view === S.me) items(h.id); if (h.row) VIEW.hl = { uids: new Set([h.uid]) }; }
    if (h.t === 'item' && view === S.me) VIEW.hl = { uids: new Set(fitUnits(h.v).map((u) => u[3])), col: '#8fd8ff' };
  }
  /** Tầm đánh của quân đang kéo, đang trỏ hoặc đang chọn. */
  function rangeNow(now) {
    let r = null; const F = VIEW.fight;
    if (drag && drag.kind === 'unit' && drag.on) { if (VIEW.hover && VIEW.hover.z === 'f') r = { cell: 28 + VIEW.hover.i, rg: BY[drag.u[0]].rg, flip: false }; } else {
      const uid = hot && hot.t === 'unit' ? hot.uid : VIEW.pick; const s = uid ? VIEW.spotOf(uid) : null;
      if (s && s.sim) r = { cell: s.sim.cell, rg: s.sim.c.rg, flip: F.flip }; else if (s && s.z === 'f' && !VIEW.fair) r = { cell: 28 + s.i, rg: BY[s.u[0]].rg, flip: false };
    }
    const o = VIEW.range; if (r) r.t = o && o.cell === r.cell && o.rg === r.rg ? o.t : now; VIEW.range = r;
  }
  /** Chú thích nép vào mép bàn phía đối diện con trỏ để không che quân và tầm đánh. */
  function dock(x, html) { tip.innerHTML = html; tip.hidden = false; const r = $('.arena').getBoundingClientRect(); const t = tip.getBoundingClientRect(); tip.style.left = `${x < r.left + r.width / 2 ? r.right - t.width - 4 : r.left + 4}px`; tip.style.top = `${Math.max(6, Math.min(innerHeight - t.height - 6, r.top + 4))}px`; }
  function tipAt(x, y, html) { tip.innerHTML = html; tip.hidden = false; const t = tip.getBoundingClientRect(); let l = x + 26; if (l + t.width > innerWidth - 6) l = x - t.width - 26; tip.style.left = `${Math.max(6, l)}px`; tip.style.top = `${Math.max(6, Math.min(innerHeight - t.height - 6, y - t.height / 2))}px`; }
  document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); if (el && el.matches(':focus-visible')) showTip(el); });

  /* ---------- Trang vào ---------- */
  const parade = (ids) => `<div class="parade" aria-hidden="true">${ids.map((i) => ART.champ(i)).join('')}</div>`;
  function home(info, err) {
    S = G = null; const last = esc(store.get('ctt:name') || '');
    const nameField = `<label class="fieldset">Tên của bạn<input id="name" maxlength="14" autocomplete="nickname" value="${last}" required></label>`; let body;
    if (info) {
      const free = info.seats.map((s, i) => ({ ...s, i })).filter((s) => !s.online); const list = info.seats.length ? `<p class="muted">Trong phòng: ${info.seats.map((s) => esc(s.name)).join(', ')}.</p>` : '';
      const back = free.length ? `<div class="panel"><h2>Bạn vừa rớt mạng hoặc đổi máy?</h2><p class="muted">Bấm vào tên mình để ngồi lại và chơi tiếp.</p><div class="row">${free.map((s) => `<button class="btn" data-act="reseat" data-v="${s.i}">${esc(s.name)}</button>`).join('')}</div></div>` : '';
      body = `${!info.started && !info.full ? `<form class="panel" data-form="join"><h2>Vào phòng ${esc(info.room)}</h2>${list}${nameField}<button class="btn go">Vào chơi</button></form>` : `<div class="panel"><h2>Phòng ${esc(info.room)}</h2>${list}<p>${info.started ? 'Ván đang diễn ra.' : 'Phòng đã đủ 8 người.'}</p><button class="btn go" data-act="watch">Vào xem</button></div>`}${back}<button class="btn lite" data-act="tohome">Về trang đầu</button>`;
    } else body = `<form class="panel" data-form="create"><h2>Mở phòng mới</h2>${nameField}<button class="btn go">Tạo phòng</button></form><form class="panel" data-form="find"><h2>Vào phòng của bạn bè</h2><div class="row"><input class="btn lite" id="code" maxlength="4" placeholder="Mã 4 chữ" aria-label="Mã phòng" autocapitalize="characters" autocomplete="off" required><button class="btn">Tìm phòng</button></div></form>`;
    app.innerHTML = `<main class="gate">${parade(['thuytinh', 'giong', 'auco', 'sontinh', 'laclongquan'])}<h1>Cờ Thần Thoại</h1>${body}</main>`;
    if (err) toast(err); const f = $('#name'); if (f) f.focus();
  }
  const petGrid = (cur) => `<div class="pets">${Object.keys(PETS).map((k) => `<button data-act="pet" data-v="${k}" data-tip="pet:${k}" aria-pressed="${k === cur}" aria-label="${PETS[k].n}">${ART.pet(k)}<small>${PETS[k].n}</small></button>`).join('')}</div>`;
  function lobby() {
    G = null; const host = S.me >= 0 && S.me === S.host; if (!$('.lobby')) app.innerHTML = '<main class="gate lobby"></main>';
    const links = S.links && S.links.length ? S.links : [{ label: 'Địa chỉ bạn đang dùng', url: `${location.origin}/?room=${S.code}` }]; const total = Math.max(2, S.opt.total);
    const seg = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button data-act="option" data-v="${key}:${v}" aria-pressed="${S.opt[key] === v}" ${host ? '' : 'disabled'}>${t}</button>`).join('')}</div>`;
    const li = Array.from({ length: total }, (_, i) => { const s = S.seats[i]; if (!s) return '<li class="bot">Bot vào chỗ này</li>'; return `<li>${ART.pet(s.pet || 'nghe', 'ava')}<b>${esc(s.name)}</b>${i === S.me ? '<span class="tag">bạn</span>' : ''}${i === S.host ? '<span class="tag first">chủ phòng</span>' : ''}${s.online ? '' : '<span class="tag off">mất mạng</span>'}${host && i !== S.me ? `<button class="btn sm" data-act="kick" data-v="${i}">Mời ra</button>` : ''}</li>`; }).join('');
    put($('.lobby'), `<div class="panel"><div class="row"><h2>Phòng chờ</h2><span class="code">${S.code}</span></div><ul class="seats">${li}</ul>
      <div class="opts"><span>Tổng số người</span>${seg('total', [2, 3, 4, 5, 6, 7, 8].map((n) => [n, n]))}<span>Độ khó bot</span>${seg('skill', [[0, 'Dễ'], [1, 'Vừa'], [2, 'Khó']])}<span>Tốc độ trận</span>${seg('speed', [[1, '×1'], [1.5, '×1,5'], [2, '×2']])}<span>Giờ chuẩn bị</span>${seg('plan', [[0.7, 'Ngắn'], [1, 'Vừa'], [1.5, 'Dài']])}</div>
      ${S.me >= 0 ? `<div class="petpick"><h3>Linh thú của bạn</h3>${petGrid(S.seats[S.me].pet)}</div>` : ''}
      ${host ? '<button class="btn go" data-act="start">Bắt đầu</button>' : `<p class="muted">Chờ ${S.host >= 0 ? esc(S.seats[S.host].name) : 'chủ phòng'} bắt đầu.</p>`}</div>
      <div class="panel"><h2>Gửi bạn bè link này</h2><ul class="links">${links.map((l) => `<li><code>${esc(l.url)}</code><small>${esc(l.label)}${l.vpn ? ', bạn bè cùng VPN dùng link này' : ''}</small><button class="btn sm" data-act="copy" data-v="${esc(l.url)}">Chép</button></li>`).join('')}</ul></div>
      <div class="row"><button class="btn lite" data-act="rules">Cách chơi</button>${S.me >= 0 ? '<button class="btn lite" data-act="leave">Rời phòng</button>' : '<button class="btn lite" data-act="tohome">Về trang đầu</button>'}</div>`);
  }

  /* ---------- Bàn chơi ---------- */
  function skeleton() {
    app.innerHTML = `<div class="game"><canvas id="cv"></canvas><header class="top"><div class="stage"></div><div class="clock"><span class="ph"></span><div class="bar"><i></i></div><b class="num"></b></div><div class="end"></div></header>
      <aside class="left"><div class="box augs" aria-label="Lõi" hidden></div><div class="box traits" aria-label="Hệ tộc"></div><div class="box"><h3>Đồ của bạn</h3><div class="tools"></div><div class="bag"></div></div></aside>
      <section class="arena" aria-label="Bàn cờ"><div class="over"></div><div class="banner" role="status"></div><div class="quick"></div><div class="wait3d">Đang tải mô hình 3D…</div></section>
      <aside class="right"><div class="folk"></div><div class="foe"></div><div class="box stats"><h3>Sát thương</h3><div class="dmg"></div></div><div class="box talk"><ol class="log" tabindex="0" aria-label="Tin nhắn"></ol>${S.me >= 0 ? '<form data-form="chat"><input id="chat" maxlength="200" placeholder="Nhắn tin, Enter để gửi" aria-label="Tin nhắn" autocomplete="off"></form>' : ''}</div></aside>
      <section class="shop" aria-label="Cửa hàng"></section></div>`;
    app._me = S.me; VIEW.init($('#cv'), $('.arena')); bindCanvas($('#cv')); feed = [...log, ...chat]; $('.dmg')._h = null;
  }
  const rival = (i) => { const f = G.fights.find((x) => x.a === i || (x.b === i && !x.ghost)); return f ? { f, side: f.a === i ? 0 : 1, foe: f.a === i ? f.b : f.a } : null; };

  /** Đang tới lượt mình chọn ở phiên chợ? */
  const myWave = () => !!(G.fair && live() && G.fair.done[S.me] === undefined && G.fair.waves.slice(0, G.fair.wave + 1).some((w) => w.includes(S.me)));
  function sync() {
    const p = G.players[view]; VIEW.own = view === S.me;
    VIEW.fair = G.phase === 'fair' ? { slots: G.fair.slots, t0: performance.now() + (G.at - srv()), open: myWave(), hover: VIEW.fair ? VIEW.fair.hover : -1, names: G.players.map((q) => q.name), me: S.me, wish: G.mine ? G.mine.wish : null, pets: G.players.map((q) => q.pet), have: myUnits().reduce((o, u) => { if (u[1] === 1) o[u[0]] = (o[u[0]] || 0) + 1; return o; }, {}),
      wait: G.fair.waves.flatMap((l, i) => l.filter((q) => G.fair.done[q] === undefined).map((q) => ({ p: q, go: i <= G.fair.wave }))) } : null;
    if (G.phase === 'fight') {
      const r = rival(view); const key = r ? `${gameId}:${G.no}:${r.f.seed}:${r.side}` : '';
      if (r && key !== fightKey) { fightKey = key; VIEW.startFight(r.f, r.side, performance.now() + (G.at + INTRO - srv()), G.speed); VIEW.fight.said = srv() - G.at > INTRO + 1500; $('.dmg')._h = null; }
      if (!r) { VIEW.fight = null; fightKey = ''; }
    } else { VIEW.fight = null; fightKey = ''; }
    VIEW.units = { board: p.board, bench: p.bench };
  }

  function render() {
    if (!S) return;
    if (!S.game) return lobby();
    if (!$('.game') || app._me !== S.me) skeleton();
    if (!G.players[view]) view = 0;
    sync();
    const pips = Array.from({ length: ROUNDS(G.stage) }, (_, i) => { const r = i + 1; return `<li class="${PVE[`${G.stage}-${r}`] ? 'pve' : ''} ${r === FAIR.round && G.stage > 1 ? 'gift' : ''} ${r < G.round ? 'done' : r === G.round ? 'on' : ''}"></li>`; }).join('');
    put($('.stage'), `<b class="num">${G.stage}-${G.round}</b><ol class="pips" aria-hidden="true">${pips}</ol>`);
    const p = S.me >= 0 ? G.players[S.me] : null; const many = S.seats.filter((s, i) => s.online && G.players[i].alive).length > 1;
    put($('.top .end'), `${S.me < 0 ? '<span class="tag">đang xem</span>' : ''}<span class="tag net" title="Độ trễ tới máy chủ"></span><span class="tag">Phòng ${S.code}</span>${S.me === S.host && G.phase !== 'end' ? `<button class="btn sm lite" data-act="pause">${S.hold ? 'Chơi tiếp' : 'Tạm dừng'}</button>` : ''}<button class="btn sm lite" data-act="sound">Âm thanh: ${sound ? 'bật' : 'tắt'}</button><button class="btn sm lite" data-act="rules">Cách chơi</button>${S.me === S.host && !many && G.phase !== 'end' ? '<button class="btn sm lite" data-act="quit">Bỏ ván</button>' : ''}`);
    showNet(); traits(); bag(p); folk(); foe(); shop(p); over(p); quick(); logs(); info(); paintHot();
    document.body.dataset.tool = tool || '';
  }
  /** Đối thủ vòng này của người i, biết ngay từ lúc chuẩn bị. */
  const nextFoe = (i) => { const f = (G.next || []).find((x) => x.a === i || (x.b === i && !x.ghost)); return f ? { i: f.a === i ? f.b : f.a, ghost: f.ghost && f.a === i } : null; };
  function foe() {
    const el = $('.foe'); const show = (G.phase === 'plan' || G.phase === 'fair') && live(); el.hidden = !show; if (!show) return;
    if (G.pve) { const w = PVE[`${G.stage}-${G.round}`]; return put(el, `<div class="card pve"><h3>Sắp gặp: quái rừng</h3><div class="line">${w.mobs.map(([c, n]) => `<span class="mob">${ART.champ(c)}<b>×${n}</b></span>`).join('')}</div><small class="muted">Thưởng ${w.parts} mảnh đồ, ${w.gold} vàng</small></div>`); }
    const n = nextFoe(S.me); if (!n) { el.hidden = true; return; } const q = G.players[n.i]; const c = counts(q); const top = q.board.filter(Boolean).sort((a, b) => b[1] - a[1] || BY[b[0]].cost - BY[a[0]].cost || b[2].length - a[2].length).slice(0, 4);
    const tr = Object.keys(c).map((t) => ({ t, l: SIM.traitLevel(t, c[t]), n: c[t] })).filter((x) => x.l).sort((a, b) => b.l - a.l).slice(0, 4);
    put(el, `<button class="card" data-act="see" data-v="${n.i}" aria-label="Soi bàn của ${esc(q.name)}"><h3>Sắp gặp${n.ghost ? ' (bản sao)' : ''}</h3><span class="line">${ART.pet(q.pet, 'ava')}<b>${esc(q.name)}</b><span class="hp num">${q.hp} máu</span></span><span class="line trs">${tr.map((x) => `<i class="l${Math.min(3, x.l)}" data-tip="trait:${x.t}">${ART.trait(x.t)}<b class="num">${x.n}</b></i>`).join('') || '<small class="muted">Chưa đủ mốc hệ nào</small>'}</span><span class="line tops">${top.map((u) => `<i class="k${BY[u[0]].cost}">${ART.champ(u[0])}${u[1] > 1 ? `<em>${'★'.repeat(u[1])}</em>` : ''}</i>`).join('')}</span></button>`);
  }
  function quick() {
    if (S.me < 0) return put($('.quick'), ''); put($('.quick'), `<div class="bar">${Object.keys(EMOTES).map((k, i) => `<button data-act="emo" data-v="${k}" title="${EMOTES[k]} (phím ${i + 1})" aria-label="${EMOTES[k]}">${ART.emoji(k)}</button>`).join('')}<button class="gg" data-act="pingmode" title="Ping: bấm G hoặc Alt + bấm chuột lên bàn" aria-label="Ping lên bàn" aria-pressed="${tool === 'ping'}">${ART.pinger('nhin')}</button><button class="gg" data-act="petdlg" title="Đổi linh thú" aria-label="Đổi linh thú">${ART.pet(G.players[S.me].pet)}</button></div>`);
  }

  function traits() {
    const n = counts(G.players[view]); const own = G.players[view].augs; const box = $('.augs'); box.hidden = !own.length; put(box, own.map((id) => `<button class="aug a${DATA.aug(id).k}" data-tip="aug:${id}" data-act="none" aria-label="${DATA.aug(id).n}">${augIcon(id)}</button>`).join(''));
    const q = G.players[view]; const add = hot && hot.shop && view === S.me && !q.board.some((u) => u && u[0] === hot.v) ? SIM.traitCount([...q.board.filter(Boolean).map((u) => ({ c: u[0] })), { c: hot.v }], q.augs) : n; // trỏ vào tướng trong shop: xem trước hệ sẽ lên bao nhiêu
    const list = Object.keys(add).map((t) => ({ t, n: n[t] || 0, m: add[t], l: SIM.traitLevel(t, n[t] || 0), up: SIM.traitLevel(t, add[t]) > SIM.traitLevel(t, n[t] || 0) })).sort((a, b) => b.l - a.l || b.n - a.n);
    put($('.traits'), list.map((x) => { const at = TRAITS[x.t].at; const next = at.find((a) => a > x.n); const cls = !x.l ? '' : x.l === at.length ? 'l3' : x.l === 1 ? 'l1' : 'l2'; return `<button class="tr ${cls} ${x.m > x.n ? 'pre' : ''} ${x.up ? 'upup' : ''}" data-t="${x.t}" data-tip="trait:${x.t}" data-act="none">${ART.trait(x.t)}<span>${TRAITS[x.t].n}</span><small class="num">${x.m > x.n ? `${x.n}→<b>${x.m}</b>` : x.n}/${next || at[at.length - 1]}</small></button>`; }).join('') || '<p class="muted" style="padding:4px">Đặt quân lên bàn để thấy hệ tộc. Đủ mốc là có thưởng.</p>');
  }
  function bag(p) {
    put($('.tools'), p && G.mine ? Object.keys(TOOLS).map((k) => `<button class="tool" data-act="tool" data-v="${k}" data-tip="tool:${k}" aria-pressed="${tool === k}" ${G.mine[k] > 0 && live() ? '' : 'disabled'}>${ART.item(k === 'bua' ? 'bua2' : k)}<span>${k === 'kim' ? 'Gỡ' : 'Đập'}</span><b class="num">${G.mine[k]}</b></button>`).join('') : '');
    put($('.bag'), p && p.items.length ? p.items.map((id, i) => `<button class="item ${ITEM[id].part ? '' : 'full'}" data-item="${i}" data-id="${id}" data-tip="item:${id}" aria-label="${ITEM[id].n}">${ART.item(id)}</button>`).join('') : '<span class="muted" style="grid-column:1/-1;padding:4px">Chưa có đồ.</span>');
  }
  function folk() {
    const list = G.players.slice().sort((a, b) => (b.alive - a.alive) || (a.alive ? b.hp - a.hp : a.place - b.place) || a.i - b.i);
    const nx = live() && G.phase !== 'fight' ? nextFoe(S.me) : null; const rv = G.phase === 'fight' && S.me >= 0 ? rival(S.me) : null; const vs = nx ? nx.i : rv ? rv.foe : -1;
    put($('.folk'), list.map((p) => {
      const st = Math.abs(p.streak) > 1 ? `${p.streak > 0 ? 'thắng' : 'thua'} ${Math.abs(p.streak)}` : ''; const note = !p.alive ? `hạng ${p.place}` : [`cấp ${p.lvl}`, st, p.auto && !p.bot ? 'bot đánh hộ' : '', G.phase === 'plan' && p.ready ? 'sẵn sàng' : ''].filter(Boolean).join(', ');
      return `<button class="pl ${p.i === S.me ? 'me' : ''} ${p.i === view ? 'see' : ''} ${p.alive ? '' : 'dead'} ${p.i === vs ? 'vs' : ''}" data-act="see" data-v="${p.i}" aria-label="Xem bàn của ${esc(p.name)}, ${p.hp} máu">${ART.pet(p.pet, 'ava')}<span class="tx"><span class="nm">${esc(p.name)}</span><small>${note}</small></span><span class="hp num">${p.hp}</span><span class="life ${p.hp <= 30 ? 'low' : p.hp <= 60 ? 'mid' : ''}" style="width:${p.hp}%"></span></button>`;
    }).join(''));
  }
  function shop(p) {
    const el = $('.shop'); if (el.classList.contains('sell')) return;
    if (!p || !G.mine) return put(el, '<p class="muted" style="grid-column:1/-1;padding:16px">Bạn đang xem. Bấm vào tên người chơi để đổi bàn.</p>');
    const m = G.mine; const need = ECO.xp[p.lvl]; const max = p.lvl >= ECO.maxLevel; const can = live(); const count = {}; myUnits().forEach((u) => { count[u[0]] = count[u[0]] || [0, 0, 0, 0]; count[u[0]][u[1]]++; });
    const inc = Math.min(ECO.interest, Math.floor(m.gold / 10)); const odds = ECO.odds[p.lvl];
    const cards = m.shop.map((id, i) => {
      if (!id) return '<div class="ch empty"></div>'; const c = BY[id]; const have = count[id];
      return `<button class="ch k${c.cost} ${have ? (have[1] === 2 ? 'up' : 'have') : ''}" data-act="buy" data-v="${i}" data-c="${id}" data-tip="champ:${id}" style="--i:${i}" ${can && m.gold >= c.cost ? '' : 'disabled'}><span class="tl">${c.t.map((t) => `<span data-tip="trait:${t}">${ART.trait(t)}${TRAITS[t].n}</span>`).join('')}</span><span class="pic">${ART.champ(id)}</span><span class="ft"><span>${c.n}</span><span class="coin num">${c.cost}</span></span></button>`;
    }).join('');
    const sig = m.shop.filter(Boolean).join(); const fresh = sig && !m.shop.includes(null) && sig !== dealt; if (sig) dealt = m.shop.includes(null) ? dealt : sig; const bump = m.gold !== goldWas; goldWas = m.gold;
    put(el, `<div class="act"><div class="lv"><b class="num">Cấp ${p.lvl}</b><div class="bar"><i style="width:${max ? 100 : m.xp / need * 100}%"></i></div><small class="num">${max ? `Cấp cao nhất, đặt được ${p.cap} quân` : `${m.xp}/${need} kinh nghiệm, đặt được ${p.cap} quân`}</small></div>
      <button class="btn" data-act="xp" ${can && !max && m.gold >= ECO.xpCost ? '' : 'disabled'}><span>Mua cấp <kbd>F</kbd></span><span class="coin">${ECO.xpCost}</span></button><button class="btn" data-act="roll" ${can && (m.free > 0 || m.gold >= ECO.rollCost) ? '' : 'disabled'}><span>Đổi tướng <kbd>D</kbd></span>${m.free > 0 ? `<b class="num">miễn phí ${m.free}</b>` : `<span class="coin">${ECO.rollCost}</span>`}</button></div>
      <div class="cards ${fresh ? 'deal' : ''}">${cards}</div>
      <div class="act"><div class="purse" title="Mỗi vòng: 5 vàng, cộng 1 vàng lãi cho mỗi 10 vàng đang giữ (tối đa 5), cộng thưởng chuỗi thắng hoặc thua"><span class="coin num ${bump ? 'bump' : ''}">${m.gold}</span><small class="num">lãi +${inc}, chuỗi +${ECO.streak[Math.min(5, Math.abs(p.streak))]}</small></div>
      <button class="btn sm" data-act="lock" aria-pressed="${m.lock}" ${can ? '' : 'disabled'} title="Tỉ lệ ra tướng 1 đến 5 vàng ở cấp ${p.lvl}: ${odds.join('%, ')}%">${m.lock ? 'Đang khóa shop' : 'Khóa shop'}</button><button class="btn sm ${p.ready ? '' : 'go'}" data-act="ready" ${can && G.phase === 'plan' && !m.choice ? '' : 'disabled'}>${G.phase === 'fight' ? 'Đang đánh' : G.phase === 'fair' ? 'Phiên chợ' : m.choice ? 'Chọn lõi trước' : p.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'}</button></div><div class="sellhint" hidden></div>`);
  }
  function over(p) {
    let h = '';
    if (view !== S.me) h += `<div class="scout">Bàn của ${esc(G.players[view].name)}${S.me >= 0 ? '<button class="btn sm" data-act="see" data-v="' + S.me + '">Về bàn mình</button>' : ''}</div>`;
    const c = p && G.mine && live() ? G.mine.choice : null;
    if (c && hideAug) h += '<button class="btn go showaug" data-act="hideaug">Chọn lõi</button>';
    else if (c) h += `<div class="pickaug"><div class="hd"><b>Chọn 1 lõi ${AUG_TIER[c.tier]}</b><button class="btn sm lite" data-act="hideaug">Xem bàn cờ</button></div><div class="three">${c.opts.map((id, i) => { const a = DATA.aug(id); return `<div class="one a${a.k}"><button class="take" data-act="aug" data-v="${i}">${augIcon(id)}<b>${a.n}</b><span>${esc(a.d)}</span></button><button class="btn sm" data-act="reaug" data-v="${i}" ${c.used[i] ? 'disabled' : ''}>${c.used[i] ? 'Đã đổi' : 'Đổi lõi khác'}</button></div>`; }).join('')}</div></div>`;
    if (G.fair) h += `<div class="fair"><b>${myWave() ? 'Tới lượt bạn, bấm vào 1 tướng!' : G.fair.done[S.me] !== undefined ? 'Bạn đã chọn xong' : 'Phiên chợ: ít máu chọn trước'}</b>${p && live() && G.fair.done[S.me] === undefined && !myWave() ? `<small>${G.mine && G.mine.wish !== null ? `Đã đặt trước ${BY[G.fair.slots[G.mine.wish].c].n}. Bấm lại để bỏ.` : 'Bấm vào tướng để đặt trước, tới lượt là lấy ngay nếu còn.'}</small>` : ''}<ol>${G.fair.waves.map((w, i) => `<li class="${i <= G.fair.wave ? (w.every((q) => G.fair.done[q] !== undefined) ? 'done' : 'on') : ''}">${w.map((q) => (q === S.me ? '<em>Bạn</em>' : esc(G.players[q].name))).join(', ')}</li>`).join('')}</ol></div>`;
    if (S.hold) h += `<div class="hold">Đang tạm dừng${S.me === S.host ? '<button class="btn go" data-act="pause">Chơi tiếp</button>' : ''}</div>`;
    put($('.over'), h + '<div class="info" hidden></div>'); info();
  }
  /** Bảng thông tin quân đang chọn; lúc đánh thì số liệu nhảy theo trận. */
  function info() {
    const el = $('.info'); if (!el) return; let d = null;
    if (VIEW.pick !== null) {
      const f = VIEW.fight && VIEW.fight.S.units.find((u) => u.u === VIEW.pick); const p = G.players[view];
      const u = f ? [f.id, f.s, f.it] : [...p.board, ...p.bench].find((x) => x && x[3] === VIEW.pick); if (u) d = { c: BY[u[0]], s: u[1], it: u[2], f };
    }
    if (!d) { el.hidden = true; return; }
    const { c, s, f } = d; const st = { adp: 0, asp: 0, ap: 0, ar: 0, mr: 0, hp: 0 }; d.it.forEach((id) => { const q = ITEM[id].st; for (const k in q) if (k in st) st[k] += q[k]; });
    const v = f ? { hp: `${Math.ceil(f.hp)}/${f.max}`, ad: f.AD, as: f.AS, ar: f.AR, mr: f.MR, ap: f.AP } : { hp: Math.round(c.hp * DATA.STAR.hp[s - 1] + st.hp), ad: c.ad * DATA.STAR.ad[s - 1] * (1 + st.adp / 100), as: c.as * (1 + st.asp / 100), ar: c.ar + st.ar, mr: c.mr + st.mr, ap: 100 + st.ap };
    el.hidden = false; el.className = `info k${c.cost || 1}`;
    put(el, `<div class="hd">${ART.champ(c.id)}<div><b class="nm">${c.n}</b> <span class="stars" aria-label="${s} sao">${'★'.repeat(s)}</span><br><span class="chips">${(c.t || []).map((t) => `<i data-tip="trait:${t}">${ART.trait(t)}${TRAITS[t].n}</i>`).join('') || 'Quái'}</span></div><button class="x" data-act="unpick" aria-label="Đóng">×</button></div>${skill(c, s - 1)}
      <div class="st num"><span>Máu <b>${v.hp}</b></span><span>Sức đánh <b>${Math.round(v.ad)}</b></span><span>Tốc đánh <b>${v.as.toFixed(2).replace('.', ',')}</b></span><span>Phép <b>${Math.round(v.ap)}</b></span><span>Giáp <b>${Math.round(v.ar)}</b></span><span>Kháng phép <b>${Math.round(v.mr)}</b></span><span>Tầm đánh <b>${c.rg} ô</b></span></div>
      ${d.it.length ? `<div class="its">${d.it.map((id) => `<button data-tip="item:${id}" data-act="none">${ART.item(id)}</button>`).join('')}</div>` : ''}${c.cost ? `<div class="rec2"><span class="muted">Đồ đề xuất</span>${DATA.suggest(c.id, 4).map((x) => { const k = view === S.me && !f && d.it.length < ECO.itemMax && !d.it.some((y) => ITEM[y].part) ? canMake(x) : 0; return `<button data-tip="item:${x}" data-act="${k ? 'wear' : 'none'}" data-v="${x}" class="${k ? 'can' : ''} ${d.it.includes(x) ? 'has' : ''}" aria-label="${ITEM[x].n}">${ART.item(x)}</button>`; }).join('')}</div>` : ''}${c.cost && view === S.me && d.it.length && !f && G.mine ? `<button class="btn sm" data-act="strip" ${G.mine.kim > 0 ? '' : 'disabled'}>Gỡ hết đồ (còn ${G.mine.kim} kìm)</button>` : ''}${c.cost && view === S.me ? `<span class="muted">Bán được ${DATA.sellPrice(c.id, s)} vàng: kéo xuống cửa hàng hoặc bấm E.</span>` : ''}`);
  }
  function logs() {
    const el = $('.log'); if (!el || !feed.length) return; const nm = (l) => (l.p === undefined ? `<b>${esc(l.name)}:</b> ` : `<b>${esc(G.players[l.p].name)}</b> `);
    el.insertAdjacentHTML('beforeend', feed.splice(0).map((l) => `<li class="${l.k || ''}">${nm(l)}${esc(l.txt)}</li>`).join('')); el.scrollTop = el.scrollHeight;
  }

  /* ---------- Vòng lặp vẽ ---------- */
  let slow = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!G || !$('#cv')) return;
    rangeNow(now); petList(now); VIEW.draw(now); if (R3.ready || R3.ok === null) { const q = $('.wait3d'); if (q) q.remove(); }
    if (now - slow < 200) return; slow = now;
    const c = $('.clock'); const total = Math.max(1, G.until - G.at); const left = S.hold ? total : Math.max(0, G.until - srv()); const plan = G.phase === 'plan';
    c.className = `clock ${plan ? (left < 6000 ? 'hurry' : '') : 'fight'}`; $('.ph').textContent = plan ? 'Chuẩn bị' : G.phase === 'fight' ? 'Giao chiến' : G.phase === 'fair' ? 'Phiên chợ' : 'Hết ván'; $('.clock .bar i').style.transform = `scaleX(${G.phase === 'end' ? 0 : left / total})`; $('.clock .num').textContent = G.phase === 'end' ? '' : Math.ceil(left / 1000);
    const F = VIEW.fight; $('.stats').hidden = !F;
    if (F) {
      const mine = F.S.units.filter((u) => u.team === F.side && !u.summon).sort((a, b) => b.dealt - a.dealt).slice(0, Math.max(1, Math.floor(($('.stats').clientHeight - 32) / 29))); const top = Math.max(1, mine[0] ? mine[0].dealt : 1);
      put($('.dmg'), mine.map((u) => `<div data-uid="${u.u}" data-id="${u.id}">${ART.champ(u.id)}<i style="width:${u.dealt / top * 100}%"></i><span class="num">${Math.round(u.dealt)}</span></div>`).join(''));
      if (VIEW.pick !== null) info();
      if (F.over && !F.said) { F.said = true; const w = F.S.win === F.side ? 1 : F.S.win < 0 ? 0 : -1; const me = view === S.me; banner(w > 0 ? 'Thắng!' : w < 0 ? 'Thua' : 'Hòa, cả hai mất máu', w > 0 ? 'win' : 'lose', 2200); if (me) play(w > 0 ? 'win' : 'lose'); }
    }
  }
  requestAnimationFrame(frame);

  /* ---------- Linh thú, cảm xúc, ping ---------- */
  const pets = {}; // pets[i] = { on, x, z, emo, et }: linh thú của người i đang ở bàn nào
  const petOf = (i) => (pets[i] = pets[i] || { on: i, x: VIEW.HOME.x, z: VIEW.HOME.z });
  function petList(now) {
    const out = []; const r = G.phase === 'fight' ? rival(view) : null; const F = VIEW.fight;
    G.players.forEach((q) => {
      const o = petOf(q.i); const guest = r && r.foe === q.i && o.on === q.i; if (o.on !== view && !guest) return; if (!q.alive && q.i !== view && o.on === q.i) return;
      const home = o.x === VIEW.HOME.x && o.z === VIEW.HOME.z; const e = { p: q.i, id: q.pet, x: guest ? (home ? VIEW.AWAY.x : -o.x) : o.x, z: guest ? (home ? VIEW.AWAY.z : -o.z) : o.z, me: q.i === S.me, name: q.i === S.me ? '' : q.name, emo: o.emo, et: o.et, yaw: guest ? -0.5 : 0.5 };
      if (F && F.over && (q.i === view || guest)) { const win = F.S.win < 0 ? 0 : (F.S.win === F.side) === (q.i === view) ? 1 : -1; if (win > 0) e.hop = true; else if (win < 0 && !(o.emo && now - o.et < 2400)) { o.emo = 'khoc'; o.et = now; } }
      out.push(e);
    });
    VIEW.pets = out;
  }
  /** Của mình thì hiện ngay, không chờ máy chủ vọng lại. */
  const sig = (b) => { if (G && S.me >= 0) onSig({ ...b, p: S.me }); return post('sig', { room: code, tok, ...b }).catch((e) => toast(e.message)); };
  function petGo(on, x, z) { if (!G || S.me < 0) return; const o = petOf(S.me); Object.assign(o, { on, x, z }); sig({ t: 'di', on, x, z }); }
  function onSig(m) {
    const now = performance.now(); const o = petOf(m.p); const nm = G.players[m.p].name;
    if (m.t === 'di') { if (m.p !== S.me) Object.assign(o, { on: m.on, x: m.x, z: m.z }); } else if (m.t === 'emo') { o.emo = m.v; o.et = now; if (o.on === view) play('pop'); } else if (m.t === 'ping') {
      play('ping'); if (m.on === view) VIEW.pings.push({ x: m.x, z: m.z, v: m.v, name: nm, t: now }); const row = $(`.pl[data-v="${m.on}"]`); if (row) { row.classList.remove('pinged'); void row.offsetWidth; row.classList.add('pinged'); }
      feed.push({ name: nm, txt: `ping bàn ${m.on === m.p ? 'mình' : esc(G.players[m.on].name)}: ${PINGS[m.v]}`, k: 'ping' }); logs();
    }
  }
  function closeWheel() { const w = $('.wheel'); if (w) w.remove(); }
  /** Vòng chọn 4 kiểu ping, mở ngay tại con trỏ. */
  function openWheel(cx, cy) {
    closeWheel(); if (!G || S.me < 0) return; const r = $('#cv').getBoundingClientRect(); const q = VIEW.ground(cx - r.left, cy - r.top); const cl = (v, m) => Math.max(-m, Math.min(m, Math.round(v * 100) / 100)); const x = cl(q.x, 6); const z = cl(q.z, 5);
    const w = document.createElement('div'); w.className = 'wheel'; w.style.left = `${Math.max(90, Math.min(innerWidth - 90, cx))}px`; w.style.top = `${Math.max(90, Math.min(innerHeight - 90, cy))}px`;
    w.innerHTML = Object.keys(PINGS).map((k, i) => `<button class="w${i} g-${k}" data-ping="${k}">${ART.pinger(k)}<small>${PINGS[k]}</small></button>`).join(''); $('.game').append(w);
    w.addEventListener('click', (e) => { const b = e.target.closest('[data-ping]'); if (b) sig({ t: 'ping', v: b.dataset.ping, on: view, x, z }); closeWheel(); }); if (tool === 'ping') { tool = null; quick(); document.body.dataset.tool = ''; }
  }
  let mouse = { x: 0, y: 0 }; document.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; }); let wheelAt = 0; document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.wheel') && e.timeStamp !== wheelAt) closeWheel(); }); // cú bấm vừa mở vòng thì không tự đóng
  async function latency() { if (!es || document.hidden) return; const t = performance.now(); try { await fetch('/api/ping', { cache: 'no-store' }); net = Math.round(performance.now() - t); } catch (e) { net = -1; } showNet(); }
  function showNet() { const el = $('.net'); if (el) { el.hidden = net === null; el.textContent = net < 0 ? 'mất mạng' : `${net} ms`; el.className = `tag net ${net < 0 || net > 180 ? 'bad' : net > 80 ? 'mid' : 'good'}`; } }
  setInterval(latency, 4000);

  /* ---------- Kéo thả ---------- */
  let drag = null; // { kind: 'unit' | 'item', ... }
  const local = (e) => { const r = $('#cv').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const inShop = (e) => { const r = $('.shop').getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top; };
  const canGrab = (z) => live() && view === S.me && !(G.phase === 'fight' && z === 'f');
  function bindCanvas(cv) {
    cv.addEventListener('pointerdown', (e) => {
      if (!G) return; const q = local(e); tip.hidden = true; clearTimeout(unitTipT);
      if (e.button === 1) { e.preventDefault(); wheelAt = e.timeStamp; openWheel(e.clientX, e.clientY); return; } if (e.button > 0) return;
      if (e.altKey || tool === 'ping') { wheelAt = e.timeStamp; openWheel(e.clientX, e.clientY); return; }
      if (tool === 'kim') { const u = VIEW.unitAt(q.x, q.y); if (u && u.z && canGrab(u.z)) strip(u.z, u.i); else setTool(null); return; }
      if (!VIEW.fair) { const pt = VIEW.petAt(q.x, q.y); if (pt && !VIEW.unitAt(q.x, q.y)) { if (pt.me) sig({ t: 'emo', v: 'vui' }); else toast(`${PETS[pt.id].n} của ${pt.name}`); return; } }
      if (VIEW.fair) { const i = VIEW.fairAt(q.x, q.y); if (i >= 0) { if (myWave()) act({ t: 'pick', i }, 'item'); else if (live()) { if (G.fair.done[S.me] !== undefined) toast('Bạn đã chọn rồi.'); else act({ t: 'wish', i }, 'pop'); } return; } }
      const s = VIEW.unitAt(q.x, q.y);
      if (!s) { if (VIEW.pick !== null) { VIEW.pick = null; info(); } return; }
      cv.setPointerCapture(e.pointerId); drag = { kind: 'unit', z: s.z, i: s.i, uid: s.u[3], x: e.clientX, y: e.clientY, on: false, ok: !!s.z && canGrab(s.z), u: s.u };
    });
    cv.addEventListener('pointermove', (e) => {
      const q = local(e); if (!drag && VIEW.fair && e.pointerType === 'mouse') { const i = VIEW.fairAt(q.x, q.y); if (i !== VIEW.fair.hover) { VIEW.fair.hover = i; if (i < 0) { tip.hidden = true; setHot(null); } else { const f = G.fair.slots[i]; tip.innerHTML = `${f.rare ? `<span class="rare">Hàng quý${f.gold ? `, kèm ${f.gold} vàng` : ''}</span>` : ''}${TIP.champ(f.c)}<hr>${TIP.item(f.it)}`; tip.hidden = false; setHot({ t: 'champ', v: f.c, shop: true }); const r = $('.arena').getBoundingClientRect(); const t = tip.getBoundingClientRect(); tip.style.left = `${q.x < r.width / 2 ? r.right - t.width - 8 : r.left + 8}px`; tip.style.top = `${r.top + 8}px`; } } cv.style.cursor = i >= 0 ? 'pointer' : ''; if (i >= 0) return; }
      if (!drag || drag.kind !== 'unit') { if (e.pointerType === 'mouse' && G) { const s = VIEW.unitAt(q.x, q.y); hoverUnit = s && s.z ? { z: s.z, i: s.i } : null; cv.style.cursor = tool ? '' : s ? (s.z && canGrab(s.z) ? 'grab' : 'pointer') : ''; overUnit(s, e); } return; }
      if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6 && drag.ok) { drag.on = true; sellMode(drag.u); }
      if (drag.on) { VIEW.drag = { z: drag.z, i: drag.i, x: q.x, y: q.y }; const s = inShop(e) ? null : VIEW.slot(q.x, q.y); VIEW.hover = s && canGrab(s.z) ? s : null; $('.sellhint').style.background = inShop(e) ? '#c4312a' : ''; }
    });
    const end = (e, ok) => {
      if (!drag || drag.kind !== 'unit') return; const d = drag; drag = null; const to = VIEW.hover; VIEW.drag = null; VIEW.hover = null; const wasSell = d.on && ok && inShop(e); sellMode(null);
      if (!d.on) { if (ok) { VIEW.pick = VIEW.pick === d.uid ? null : d.uid; info(); } return; }
      if (wasSell) return act({ t: 'sell', z: d.z, i: d.i }, 'sell');
      if (to && (to.z !== d.z || to.i !== d.i)) move({ z: d.z, i: d.i }, to);
    };
    cv.addEventListener('pointerup', (e) => end(e, true)); cv.addEventListener('pointercancel', (e) => end(e, false));
    cv.addEventListener('pointerleave', () => { if (!drag) { hoverUnit = null; clearTimeout(unitTipT); setHot(null); } });
    cv.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!G || S.me < 0 || VIEW.fair) return; if (tool) return setTool(null); const q = local(e); const w = VIEW.ground(q.x, q.y); const cl = (v, m) => Math.max(-m, Math.min(m, Math.round(v * 100) / 100)); petGo(view, cl(w.x, 5), cl(w.z, 4)); });
    cv.addEventListener('auxclick', (e) => e.preventDefault());
  }
  /** Trỏ vào quân: sáng hệ, tầm đánh, đồ hợp; dừng lâu một chút thì hiện chú thích. */
  function overUnit(s, e) {
    if (!s) { clearTimeout(unitTipT); if (hot && hot.t === 'unit') { setHot(null); tip.hidden = true; } return; }
    const uid = s.u[3]; if (hot && hot.t === 'unit' && hot.uid === uid) return; const foe = s.sim && s.sim.team !== VIEW.fight.side; setHot({ t: 'unit', uid, id: s.u[0], foe }); clearTimeout(unitTipT); tip.hidden = true; const [x, y] = [e.clientX, e.clientY];
    unitTipT = setTimeout(() => { if (drag || !hot || hot.uid !== uid || VIEW.pick === uid) return; const c = BY[s.u[0]]; dock(x, `${tool === 'kim' ? `<span class="rare">${s.u[2].length ? `Bấm để gỡ ${s.u[2].length} món` : 'Quân này chưa đeo đồ'}</span>` : ''}${TIP.champ(c.id)}${s.u[2].length ? `<div class="who"><span class="muted">Đang đeo</span>${s.u[2].map((id) => `<span class="on">${ART.item(id)}</span>`).join('')}</div>` : ''}`); }, tool === 'kim' ? 60 : 420);
  }
  function setTool(k) { tool = tool === k ? null : k; if (G) render(); if (tool === 'kim') toast('Bấm vào quân muốn gỡ đồ. Esc để thôi.', 1); if (tool === 'bua') toast('Bấm vào món trong túi muốn đập. Esc để thôi.', 1); if (tool === 'ping') toast('Bấm vào chỗ muốn ping trên bàn.', 1); }
  function strip(z, i) { if (!(z === 'b' ? G.players[S.me].bench : G.players[S.me].board)[i][2].length) return toast('Quân này chưa đeo đồ.'); tool = null; act({ t: 'strip', z, i }, 'item'); }
  function move(from, to) {
    const z = (p, k) => (k === 'b' ? p.bench : p.board); const p = G.players[S.me];
    if (from.z === 'b' && to.z === 'f' && !p.board[to.i] && p.board.filter(Boolean).length >= p.cap) return toast(`Bạn chỉ được đặt ${p.cap} quân. Mua cấp hoặc đổi chỗ với quân khác.`);
    act({ t: 'move', from, to }, null, (q) => { const a = z(q, from.z); const b = z(q, to.z); const x = a[from.i]; a[from.i] = b[to.i]; b[to.i] = x; });
  }
  function sellMode(u) {
    const el = $('.shop'); const h = $('.sellhint'); if (!el || !h) return;
    el.classList.toggle('sell', !!u); h.hidden = !u; if (u) h.textContent = `Thả vào đây để bán, được ${DATA.sellPrice(u[0], u[1])} vàng`; else { h.style.background = ''; if (G) shop(S.me >= 0 ? G.players[S.me] : null); }
  }
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.item'); if (!b || e.button > 0 || !live()) return;
    if (tool === 'bua') { tool = null; tip.hidden = true; act({ t: 'smash', i: Number(b.dataset.item) }, 'smash'); return; }
    drag = { kind: 'item', i: Number(b.dataset.item), x: e.clientX, y: e.clientY, on: false, html: b.innerHTML };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || drag.kind !== 'item') return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.on = true; tip.hidden = true; const g = document.createElement('div'); g.id = 'ghost'; g.innerHTML = drag.html; document.body.append(g); if (view !== S.me) { view = S.me; render(); } }
    if (drag.on) { const g = $('#ghost'); g.style.left = `${e.clientX}px`; g.style.top = `${e.clientY}px`; const q = local(e); const s = VIEW.unitAt(q.x, q.y); VIEW.hover = s && s.z && canGrab(s.z) ? { z: s.z, i: s.i } : null; preview(e, s); }
  });
  /** Đang kéo đồ lên quân hoặc lên mảnh khác: cho xem trước món sắp thành. */
  function preview(e, s) {
    const id = mineBag()[drag.i]; const over = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest && x.closest('.bag .item')).find(Boolean); drag.bag = null; for (const el of $$('.bag .mix')) el.classList.remove('mix'); if (!id) return;
    const made = (r, note) => tipAt(e.clientX, e.clientY, `<span class="rare">${note}</span><div class="rec big">${ART.item(ITEM[r].from[0])}<i>+</i>${ART.item(ITEM[r].from[1])}<i>→</i>${ART.item(r)}</div><b class="nm">${ITEM[r].n}</b><span>${statLine(ITEM[r].st)}</span>${ITEM[r].d ? `<span>${esc(ITEM[r].d)}</span>` : ''}`);
    if (over && Number(over.dataset.item) !== drag.i) { const o = over.dataset.id; if (ITEM[id].part && ITEM[o].part) { drag.bag = Number(over.dataset.item); over.classList.add('mix'); return made(DATA.combine(id, o), 'Thả ra để ghép trong túi'); } }
    if (VIEW.hover && s) { const w = s.u[2]; const k = ITEM[id].part ? w.find((x) => ITEM[x].part) : null; const nm = BY[s.u[0]].n; if (k) return made(DATA.combine(k, id), `${nm} sẽ có`); return tipAt(e.clientX, e.clientY, w.length >= ECO.itemMax ? `<span class="rare no">${nm} đã đeo đủ 3 món</span>` : `<span class="rare">Đeo cho ${nm}${fitOf(id, s.u[0]) >= 7 ? ', rất hợp' : ''}</span><b class="nm">${ITEM[id].n}</b><span>${statLine(ITEM[id].st)}</span>`); }
    tip.hidden = true;
  }
  const dropItem = (e, ok) => {
    if (!drag || drag.kind !== 'item') return; const d = drag; drag = null; const g = $('#ghost'); if (g) g.remove(); const to = VIEW.hover; VIEW.hover = null; if (!d.on) return; tip.hidden = true; for (const el of $$('.bag .mix')) el.classList.remove('mix');
    if (ok && d.bag !== null && d.bag !== undefined) return act({ t: 'fuse', i: d.i, j: d.bag }, 'item'); if (ok && e.target && $('.left').contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    if (ok && to) act({ t: 'item', i: d.i, to }, 'item'); else if (ok) toast(G.phase === 'fight' ? 'Lúc đánh chỉ đeo đồ được cho quân ở hàng chờ.' : 'Thả đồ lên một quân của bạn.');
  };
  document.addEventListener('pointerup', (e) => dropItem(e, true)); document.addEventListener('pointercancel', (e) => dropItem(e, false));

  /* ---------- Hộp thoại ---------- */
  function openDlg(title, body) { dlg.innerHTML = `<div class="dlg"><header><h2>${title}</h2><button class="btn sm" data-act="close">Đóng</button></header>${body}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; dlg.append(tip); }
  dlg.addEventListener('close', () => document.body.append(tip));
  function ending() {
    const list = G.players.slice().sort((a, b) => a.place - b.place); const me = S.me >= 0 ? G.players[S.me] : null;
    openDlg(me ? (me.place === 1 ? 'Bạn vô địch!' : `Bạn đứng hạng ${me.place}`) : `${esc(list[0].name)} vô địch!`, `<ol class="rank">${list.map((p) => `<li class="${p.i === S.me ? 'me' : ''}"><span class="no num">${p.place}</span><span class="nm">${esc(p.name)}<br><small class="muted">cấp ${p.lvl}</small> <span class="mini">${p.augs.map((id) => `<i class="aug a${DATA.aug(id).k}" data-tip="aug:${id}">${augIcon(id)}</i>`).join('')}</span></span><span class="tm">${p.board.filter(Boolean).sort((a, b) => b[1] - a[1] || BY[b[0]].cost - BY[a[0]].cost).map((u) => `<span class="k${BY[u[0]].cost}" data-tip="champ:${u[0]}">${ART.champ(u[0])}${'★'.repeat(u[1])}</span>`).join('')}</span></li>`).join('')}</ol>${S.me === S.host ? '<div class="row"><button class="btn go" data-act="again">Về phòng chờ, chơi ván mới</button></div>' : ''}`);
  }
  function rules() {
    const ks = Object.keys(PARTS);
    openDlg('Cách chơi', `<section><h3>Tóm tắt</h3><p>Mua tướng, xếp đội hình, tướng tự đánh. Thua thì mất máu, hết máu thì bị loại. Ai trụ tới cuối là thắng.</p></section>
      <section><h3>Mỗi vòng</h3><ul><li>Chuẩn bị: mua tướng, kéo quân từ hàng chờ lên bàn. Số quân trên bàn bằng cấp của bạn.</li><li>Giao chiến: đội của bạn đấu với đội một người khác, bạn chỉ xem. Thua mất máu theo chặng cộng 1 cho mỗi địch còn sống.</li><li>Bấm <b>Sẵn sàng</b> nếu không muốn chờ. Mọi người đều sẵn sàng thì đánh luôn.</li><li>Vòng cuối chặng đánh quái để lấy đồ. </li></ul></section>
      <section><h3>Lõi</h3><p>Ở vòng 2-1, 3-2 và 4-2 bạn chọn 1 trong 3 lõi, có tác dụng tới hết ván. Có 3 bậc Bạc, Vàng, Ngũ Sắc, cả bàn cùng bậc. Mỗi ô được đổi 1 lần. Lõi của ai thì hiện ở góc trái khi xem bàn người đó.</p></section>
      <section><h3>Phiên chợ</h3><p>Vòng 4 mỗi chặng từ chặng 2, các tướng cầm đồ đi vòng quanh trống đồng. Ai ít máu được chọn trước, mỗi lượt 2 người, bấm nhanh thì được. Lấy tướng nào được luôn món đồ nó cầm. Chưa tới lượt thì bấm để <b>đặt trước</b>, tới lượt là lấy ngay nếu còn. Từ chặng 3 có 1 suất <b>hàng quý</b> viền tím: đồ ghép sẵn, về sau kèm vàng. Từ chặng 5, suất nào cũng có đồ ghép sẵn.</p></section>
      <section><h3>Vàng</h3><ul><li>Mỗi vòng 5 vàng, cộng 1 vàng lãi cho mỗi 10 vàng đang giữ (tối đa 5), cộng thưởng khi thắng hoặc thua liền nhiều vòng.</li><li>Đổi tướng trong cửa hàng: ${ECO.rollCost} vàng (phím D). Mua ${ECO.xpGain} kinh nghiệm: ${ECO.xpCost} vàng (phím F). Cấp cao dễ ra tướng đắt.</li><li>Bán quân: kéo xuống cửa hàng, hoặc trỏ vào quân rồi bấm E.</li></ul></section>
      <section><h3>Lên sao và hệ tộc</h3><ul><li>3 quân giống nhau cùng sao tự gộp thành 1 quân cao hơn 1 sao, tối đa 3 sao.</li><li>Đủ số tướng khác nhau cùng hệ thì cả nhóm có thưởng. Rê vào hệ ở cột trái để xem.</li></ul></section>
      <section><h3>Ghép đồ</h3><p>Kéo đồ thả lên quân. 2 mảnh trên cùng một quân tự ghép thành món xịn. Mỗi quân đeo tối đa 3 món, bán quân thì lấy lại đồ. Kéo mảnh này thả lên mảnh kia để ghép ngay trong túi, đang kéo là thấy trước món sắp thành.</p><p><b>Kìm</b> (Q) gỡ hết đồ của 1 quân. <b>Búa</b> (W) đập món đã ghép ra 2 mảnh, hoặc rèn 1 mảnh thành mảnh khác. Có sẵn 1 cái mỗi loại, từ chặng 3 mỗi chặng thêm 1.</p><div class="scroll"><table class="mixer"><tr><td></td>${ks.map((k) => `<th data-tip="item:${k}">${ART.item(k)}</th>`).join('')}</tr>${ks.map((a) => `<tr><th data-tip="item:${a}">${ART.item(a)}</th>${ks.map((b) => { const id = DATA.combine(a, b); return `<td><button data-act="none" data-tip="item:${id}" aria-label="${ITEM[id].n}">${ART.item(id)}</button></td>`; }).join('')}</tr>`).join('')}</table></div></section>
      <section><h3>Xem nhanh</h3><ul><li>Trỏ vào hệ: quân hệ đó trên bàn và trong shop sáng lên. Trỏ vào quân: sáng hệ của nó, hiện tầm đánh và đồ hợp. Trỏ vào tướng trong shop: xem trước hệ sẽ lên bao nhiêu.</li><li>Thẻ <b>Sắp gặp</b> bên phải cho biết đối thủ vòng này, bấm vào để soi bàn.</li></ul></section>
      <section><h3>Ping, cảm xúc, linh thú</h3><ul><li>Bấm G, Alt + bấm chuột, hoặc bấm nút giữa lên bàn để ping. Ai đang xem bàn đó đều thấy.</li><li>Phím 1 đến 4 để linh thú tỏ cảm xúc. Bấm chuột phải lên bàn để bảo nó chạy tới.</li></ul></section>
      <section><h3>Danh sách tướng</h3><div class="list">${CHAMPS.map((c) => `<button class="k${c.cost}" data-act="none" data-tip="champ:${c.id}">${ART.champ(c.id)}<br>${c.n}</button>`).join('')}</div></section>`);
  }

  /* ---------- Sự kiện ---------- */
  const DO = {
    none(v, el) { showTip(el); },
    buy(v) { act({ t: 'buy', i: Number(v) }, 'buy'); }, roll() { act({ t: 'roll' }, 'roll'); }, xp() { act({ t: 'xp' }, 'buy'); }, lock() { act({ t: 'lock' }); }, ready() { act({ t: 'ready' }); }, aug(v) { hideAug = false; act({ t: 'aug', i: Number(v) }, 'up'); }, reaug(v) { act({ t: 'reaug', i: Number(v) }, 'roll'); }, hideaug() { hideAug = !hideAug; render(); },
    see(v) { const n = Number(v); if (n !== view && S.me >= 0 && G.phase !== 'fair') { if (n === S.me) petGo(n, VIEW.HOME.x, VIEW.HOME.z); else petGo(n, VIEW.HOME.x + 0.75, VIEW.HOME.z + 0.35); } view = n; VIEW.pick = null; VIEW.pings = []; setHot(null); render(); }, unpick() { VIEW.pick = null; info(); },
    pause() { send('pause'); }, sound() { sound = !sound; store.set('ctt:sound', sound ? 'on' : 'off'); render(); if (sound) play('plan'); }, rules, close() { dlg.close(); },
    option(v) { const [key, val] = v.split(':'); send('option', { key, val: Number(val) }); }, start() { send('start'); }, async again() { if (await send('again')) dlg.close(); },
    quit() { openDlg('Bỏ ván này?', '<p>Ván hiện tại sẽ mất, cả phòng quay về phòng chờ.</p><div class="row"><button class="btn go" data-act="again">Bỏ ván</button><button class="btn" data-act="close">Chơi tiếp</button></div>'); },
    tool(v) { setTool(v); }, pingmode() { setTool('ping'); }, emo(v) { sig({ t: 'emo', v }); }, petdlg() { openDlg('Chọn linh thú', `<p class="muted">Linh thú đi theo bạn trên bàn. Bấm chuột phải lên bàn để bảo nó chạy tới, soi bàn ai thì nó sang nhà người đó chơi.</p>${petGrid(G.players[S.me].pet)}`); },
    async pet(v) { store.set('ctt:pet', v); if (await send('pet', { pet: v })) { if (dlg.open) dlg.close(); play('pop'); } },
    strip() { const q = G.players[S.me]; for (const z of ['b', 'f']) (z === 'b' ? q.bench : q.board).forEach((u, i) => { if (u && u[3] === VIEW.pick) strip(z, i); }); },
    /** Đeo ngay món đề xuất: có sẵn thì đeo, đủ mảnh thì thả 2 mảnh cho tự ghép. */
    async wear(v) { const q = G.players[S.me]; let to = null; for (const z of ['b', 'f']) (z === 'b' ? q.bench : q.board).forEach((u, i) => { if (u && u[3] === VIEW.pick) to = { z, i }; }); if (!to) return; if (G.phase === 'fight' && to.z === 'f') return toast('Đang đánh, chưa đeo đồ cho quân trên bàn được.'); for (const id of q.items.includes(v) ? [v] : ITEM[v].from) { const i = mineBag().indexOf(id); if (i < 0) return; await act({ t: 'item', i, to }, 'item'); } },
    kick(v) { send('kick', { seat: Number(v) }); }, async leave() { if (await send('leave')) go(null); }, async copy(v, el) { const ok = await copy(v); el.textContent = ok ? 'Đã chép' : 'Bôi đen để chép'; setTimeout(() => { if (el.isConnected) el.textContent = 'Chép'; }, 1800); },
    tohome() { go(null); }, watch() { connect(''); }, async reseat(v) { try { enter(await post('reseat', { room: code, seat: Number(v) })); } catch (e) { toast(e.message); go(code); } },
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { if (!b.disabled) DO[b.dataset.act](b.dataset.v, b); return; } if (e.target === dlg) dlg.close(); });
  document.addEventListener('keydown', (e) => {
    if (dlg.open || /INPUT|TEXTAREA/.test(e.target.tagName) || !live() || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'escape') { closeWheel(); if (tool) setTool(null); else DO.unpick(); return; } if (k === 'g') return openWheel(mouse.x, mouse.y); if (k >= '1' && k <= '4') return DO.emo(Object.keys(EMOTES)[k - 1]); if (k === 'q' && G.mine.kim > 0) return setTool('kim'); if (k === 'w' && G.mine.bua > 0) return setTool('bua');
    if (k === 'd') DO.roll(); else if (k === 'f') DO.xp();
    else if (k === 'e' && view === S.me) {
      const p = G.players[S.me]; let at = hoverUnit; if (!at && VIEW.pick !== null) for (const z of ['b', 'f']) (z === 'b' ? p.bench : p.board).forEach((u, i) => { if (u && u[3] === VIEW.pick) at = { z, i }; });
      if (at) { act({ t: 'sell', ...at }, 'sell'); hoverUnit = null; }
    }
  });
  document.addEventListener('submit', async (e) => {
    e.preventDefault(); const kind = e.target.dataset.form;
    if (kind === 'chat') { const i = $('#chat'); const txt = i.value.trim(); if (txt && await send('chat', { txt })) i.value = ''; return; }
    if (kind === 'find') return go($('#code').value.trim().toUpperCase());
    const name = $('#name').value.trim(); store.set('ctt:name', name); try { enter(await post(kind, { name, room: code, pet: store.get('ctt:pet') || undefined })); } catch (err) { toast(err.message); }
  });

  /* ---------- Kết nối ---------- */
  function enter(r) { code = r.room; const seat = JSON.stringify({ tok: r.tok }); store.set(`ctt:${code}`, seat); store.set(`ctt:${code}`, seat, sessionStorage); history.replaceState(null, '', `/?room=${code}`); connect(r.tok); }
  function words(m) {
    if (m.log) { const at = log.length ? log[log.length - 1].i : -1; const f = m.log.filter((l) => l.i > at); log.push(...f); feed.push(...f); }
    const at = chat.length ? chat[chat.length - 1].i : -1; const f = m.chat.filter((c) => c.i > at).map(({ i, name, txt }) => ({ i, name, txt })); chat.push(...f); feed.push(...f);
  }
  function news(old) {
    const p = S.me >= 0 ? G.players[S.me] : null;
    if (G.phase === 'plan') hideAug = false;
    if (G.phase === 'fair') { if (srv() - G.at < 2500) banner('Phiên chợ<small>Lấy tướng nào được luôn món đồ nó cầm</small>', '', 2200); play('plan'); } else if (G.phase === 'fight') { const r = rival(view); const who = !r ? '' : r.foe < 0 ? 'Đánh quái lấy đồ' : `Đấu với ${esc(G.players[r.foe].name)}${r.f.ghost ? ' (bản sao)' : ''}`; if (srv() - G.at < 2500) { banner(who, '', 1700); play('fight'); } } else if (G.phase === 'plan' && old) {
      play('plan'); const l = p && old.phase !== 'fair' && p.last; const inc = G.mine && G.mine.got;
      if (p && p.alive) banner(`Vòng ${G.stage}-${G.round}${G.pve ? ': đánh quái' : ''}<small>${[l && l.dmg ? `mất ${l.dmg} máu` : '', l && l.got ? `nhặt được ${l.got.length} mảnh đồ` : '', inc ? `thu nhập +${inc.base + inc.int + inc.streak} vàng` : ''].filter(Boolean).join(', ')}</small>`, '', 2400);
    }
    if (p && !p.alive && old && old.players[S.me].alive && G.phase !== 'end') { banner(`Bạn bị loại, hạng ${p.place}<small>Bấm tên người khác để xem tiếp</small>`, 'lose', 4000); const o = G.players.filter((q) => q.alive).sort((a, b) => b.hp - a.hp)[0]; if (o) view = o.i; }
  }
  function connect(t) {
    if (es) es.close(); tok = t; log = []; chat = []; feed = []; gameId = -1; shownEnd = -1; fightKey = ''; let tried = false;
    es = new EventSource(`/api/events?room=${code}&tok=${encodeURIComponent(t)}`);
    es.onopen = () => { $('#offline').hidden = true; setTimeout(latency, 2500); };
    es.onmessage = (e) => {
      $('#offline').hidden = true; const m = JSON.parse(e.data);
      if (m.k === 'pub') { if (!G) return; for (const p of m.list) if (p.i !== S.me) G.players[p.i] = p; words(m); return render(); }
      if (m.k === 'sig') { if (G && m.p !== S.me) onSig(m); return; }
      if (m.k === 'talk') { words(m); if (G) logs(); return; }
      if (t && m.me < 0) { store.set(`ctt:${code}`, null); store.set(`ctt:${code}`, null, sessionStorage); es.close(); return go(code, 'Bạn không còn ngồi ghế này nữa.'); }
      skew = m.now - Date.now(); const old = G && m.gameId === gameId ? G : null; const turn = !old || (m.game && (m.game.no !== old.no || m.game.phase !== old.phase));
      if (m.game && m.gameId !== gameId) { gameId = m.gameId; log = []; feed = []; view = m.me >= 0 ? m.me : 0; VIEW.pick = null; VIEW.pings = []; for (const k in pets) delete pets[k]; if ($('.log')) $('.log').innerHTML = ''; }
      const wished = old && old.mine ? old.mine.wish : null;
      words(m); S = m; G = m.game; if (G && G.fair && wished !== null && wished !== undefined && G.mine && G.mine.wish === null && G.fair.done[S.me] === undefined) toast('Món bạn đặt trước đã có người lấy, chọn món khác nhé.'); if (!G) { feed = []; if (dlg.open) dlg.close(); return lobby(); }
      if (turn && tool) tool = null;
      if (drag && turn) { drag = null; tip.hidden = true; VIEW.drag = null; VIEW.hover = null; const g = $('#ghost'); if (g) g.remove(); sellMode(null); }
      if ($('.game') && turn) news(old); render(); if (!old) news(null);
      const wk = myWave() ? `${gameId}:${G.no}` : ''; if (wk && wk !== waveKey) { waveKey = wk; banner('Tới lượt bạn!', 'win', 1500); play('up'); }
      if (G.phase === 'end' && shownEnd !== gameId) { shownEnd = gameId; play(S.me >= 0 && G.players[S.me].place === 1 ? 'win' : 'lose'); ending(); }
    };
    es.onerror = () => { $('#offline').hidden = false; if (es.readyState === EventSource.CLOSED && !tried) { tried = true; setTimeout(() => go(code), 1500); } };
  }
  async function go(room, err) {
    if (es) { es.close(); es = null; } code = room; S = G = null; $('#offline').hidden = true;
    if (!room) { history.replaceState(null, '', '/'); return home(null, err); }
    history.replaceState(null, '', `/?room=${encodeURIComponent(room)}`); let data;
    try { const r = await fetch(`/api/room?room=${encodeURIComponent(room)}`); data = await r.json(); if (r.status === 404) { code = null; history.replaceState(null, '', '/'); return home(null, data.error); } } catch (e) { $('#offline').hidden = false; return setTimeout(() => go(room), 2000); }
    if (err) return home(data, err);
    const read = (b) => { try { return JSON.parse(store.get(`ctt:${room}`, b)).tok; } catch (e) { return ''; } };
    const here = read(sessionStorage); if (here) return connect(here);
    const kept = read(localStorage); // tab mới: chỉ về ghế cũ nếu ghế đang trống
    if (kept && data.seats.some((s) => !s.online)) { const r = await post('mine', { room, tok: kept }).catch(() => ({})); if (r.free) { store.set(`ctt:${room}`, JSON.stringify({ tok: kept }), sessionStorage); return connect(kept); } }
    return home(data);
  }

  for (const c of [...CHAMPS, ...DATA.MOBS]) { ART.sprite(c.id); ART.face(c.id); } for (const i of Object.keys(ITEM)) ART.icon(i); for (const k in EMOTES) ART.emo(k); for (const k in PINGS) ART.ping(k); // nạp sẵn hình
  R3.init();
  go((new URLSearchParams(location.search).get('room') || '').toUpperCase() || null);
})();
