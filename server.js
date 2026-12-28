'use strict';
/*
 * Server Cờ Thần Thoại, chơi qua LAN/VPN. Không cần npm install.
 *   node server.js [cổng]        (mặc định 7788)
 * Server giữ vàng, cửa hàng, kho tướng và kết quả trận. Trình duyệt chỉ gửi lệnh và dựng lại trận để xem.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const G0 = require('./game.js'); const D = require('./public/data.js');

const PORT = Number(process.argv[2] || process.env.PORT || 7788);
const SAVE_DIR = process.env.SAVE_DIR || path.join(__dirname, 'saves');
const FAST = Number(process.env.FAST) || 0; // chỉ dùng khi kiểm thử: nhân tốc độ đồng hồ
const KEEP_DAYS = 14; const MAX_ROOMS = 50; const MAX_BODY = 8 * 1024; const MAX_SEATS = 8;
const BOT_NAMES = ['Tí', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

const rng = { int: (n) => crypto.randomInt(n) };
const T0 = Date.now(); const now = () => (FAST ? T0 + (Date.now() - T0) * FAST : Date.now());
const rooms = new Map(); const SIGS = new Map(); // SIGS: chống bấm ping liên tục
const newToken = () => crypto.randomBytes(16).toString('hex');

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const bad = (msg, code = 400) => { throw new HttpError(code, msg); };

/* ---------- Phòng ---------- */

function newCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  for (;;) { const c = Array.from({ length: 4 }, () => abc[rng.int(abc.length)]).join(''); if (!rooms.has(c)) return c; }
}
const makeRoom = (code) => ({ code, seats: [], opt: { total: 8, skill: 1, speed: 1, plan: 1 }, game: null, gameId: 0, chat: [], chatSeq: 0, touched: Date.now(), hold: false, stop: 0, conns: new Set(), dirty: new Set() });

function cleanName(raw) {
  const name = String(raw == null ? '' : raw).normalize('NFC').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim();
  if (!name) bad('Hãy nhập tên.');
  if ([...name].length > 14) bad('Tên tối đa 14 ký tự.');
  return name;
}
function getRoom(code) {
  const r = rooms.get(String(code || '').trim().toUpperCase());
  if (!r) bad('Không tìm thấy phòng này. Kiểm tra lại mã phòng.', 404);
  return r;
}
const seatOf = (room, tok) => (typeof tok === 'string' && tok ? room.seats.findIndex((s) => s.tok === tok) : -1);
function needSeat(room, tok) { const i = seatOf(room, tok); if (i < 0) bad('Bạn không còn ngồi ghế này. Tải lại trang để vào lại.', 403); return i; }
const isOnline = (room, i) => [...room.conns].some((c) => c.tok === room.seats[i].tok);
/** Chủ phòng là ghế đầu; nếu mất mạng thì ghế đang online đầu tiên được bấm thay. */
function hostSeat(room) { if (!room.seats.length) return -1; const i = room.seats.findIndex((_, k) => isOnline(room, k)); return i < 0 ? 0 : i; }
const cleanPet = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(D.PETS, id) ? id : null);
const needHost = (room, tok) => { if (needSeat(room, tok) !== hostSeat(room)) bad('Chỉ chủ phòng mới làm được việc này.'); };

/* ---------- Gửi trạng thái ---------- */

const write = (conn, msg) => conn.res.write(`data: ${JSON.stringify(msg)}\n\n`);
function talk(room, conn) {
  const o = { chat: room.chat.filter((c) => c.i >= conn.chatAt) }; conn.chatAt = room.chatSeq;
  if (room.game) { if (conn.gameId !== room.gameId) { conn.gameId = room.gameId; conn.logAt = 0; } o.log = room.game.log.filter((l) => l.i >= conn.logAt); conn.logAt = room.game.logAt; }
  return o;
}
/** Gửi toàn bộ: khi vào phòng, đổi pha, đổi người. */
function push(room, conn) {
  const me = seatOf(room, conn.tok); const g = room.game;
  write(conn, {
    k: 'all', code: room.code, me, host: hostSeat(room), gameId: room.gameId, opt: room.opt, hold: room.hold, now: now(),
    seats: room.seats.map((s, i) => ({ name: s.name, pet: s.pet || null, online: isOnline(room, i) })), ...talk(room, conn),
    links: conn.local ? addresses().map((a) => ({ label: a.label, vpn: a.vpn, url: `http://${a.ip}:${PORT}/?room=${room.code}` })) : null,
    game: g && {
      phase: g.phase, stage: g.stage, round: g.round, no: g.no, at: g.at, until: g.until, speed: g.speed, pve: G0.isPve(g),
      players: g.players.map(G0.pub), mine: me >= 0 ? G0.priv(g.players[me], g) : null, next: g.next,
      fights: g.fights.map((f) => ({ a: f.a, b: f.b, ghost: f.ghost, seed: f.seed, A: f.A, B: f.B, aug: f.aug, stage: f.stage })),
      fair: g.fair && { slots: g.fair.slots, waves: g.fair.waves, wave: g.fair.wave, done: g.fair.done },
    },
  });
}
function changed(room, save = true) {
  room.touched = Date.now(); room.dirty.clear();
  for (const c of room.conns) push(room, c);
  if (save) saveSoon(room);
}

/* ---------- Nhịp ván đấu ---------- */

function setAuto(room) { if (room.game) room.game.players.forEach((p, i) => { if (!p.bot) p.auto = !isOnline(room, i); }); }
/** Không còn ai online, hoặc chủ phòng bấm dừng, thì đồng hồ đứng lại. */
function freeze(room) {
  const g = room.game; if (!g || g.phase === 'end') return false;
  const stop = room.hold || !room.seats.some((_, i) => isOnline(room, i));
  if (stop && !room.stop) room.stop = now();
  if (!stop && room.stop) { const d = now() - room.stop; g.at += d; g.until += d; room.stop = 0; changed(room, false); }
  return stop;
}
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.game || freeze(room)) continue;
    let moved = false;
    try { moved = G0.tick(room.game, rng, now()); } catch (e) { console.error(`Phòng ${room.code}:`, e); room.hold = true; changed(room); continue; }
    if (moved) changed(room, room.game.phase === 'plan' || room.game.phase === 'end');
    else if (room.dirty.size) { // thay đổi lặt vặt của người khác: gom lại gửi
      const list = [...room.dirty].map((i) => G0.pub(room.game.players[i])); room.dirty.clear();
      for (const c of room.conns) write(c, { k: 'pub', list, ...talk(room, c) });
    }
  }
}, FAST ? 10 : 120);

/* ---------- Lưu ván xuống đĩa ---------- */

const saveTimers = new Map();
function saveNow(room) {
  const file = path.join(SAVE_DIR, `${room.code}.json`);
  const { conns, dirty, ...data } = room;
  if (!data.stop) data.stop = now(); // mở lại thì tính như đồng hồ đã đứng từ lúc lưu
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(data)); fs.renameSync(`${file}.tmp`, file);
}
function saveSoon(room) {
  if (saveTimers.has(room.code)) return;
  saveTimers.set(room.code, setTimeout(() => { saveTimers.delete(room.code); try { saveNow(room); } catch (e) { console.error('Không lưu được ván:', e.message); } }, 300));
}
function loadRooms() {
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  for (const f of fs.readdirSync(SAVE_DIR)) {
    if (!/^[A-Z]{4}\.json$/.test(f)) continue;
    const file = path.join(SAVE_DIR, f);
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Date.now() - data.touched > KEEP_DAYS * 864e5) { fs.unlinkSync(file); continue; }
      if (data.game) G0.upgrade(data.game, rng);
      rooms.set(data.code, Object.assign(makeRoom(data.code), data));
    } catch (e) { console.error(`Bỏ qua file lưu hỏng ${f}:`, e.message); }
  }
}

/* ---------- API ---------- */

const api = {
  create(b) {
    const name = cleanName(b.name);
    if (rooms.size >= MAX_ROOMS) {
      const old = [...rooms.values()].filter((r) => !r.conns.size).sort((x, y) => x.touched - y.touched)[0];
      if (!old) bad('Server đang có quá nhiều phòng.');
      rooms.delete(old.code);
    }
    const room = makeRoom(newCode()); const tok = newToken();
    room.seats.push({ name, tok, pet: cleanPet(b.pet) }); rooms.set(room.code, room); saveSoon(room);
    return { room: room.code, tok };
  },
  join(b) {
    const room = getRoom(b.room); const name = cleanName(b.name);
    if (room.game) bad('Ván đã bắt đầu. Bạn có thể ngồi lại ghế đang trống hoặc vào xem.');
    if (room.seats.length >= MAX_SEATS) bad('Phòng đã đủ 8 người.');
    if (room.seats.some((s) => s.name.toLowerCase() === name.toLowerCase())) bad('Tên này đã có người dùng trong phòng.');
    const tok = newToken(); room.seats.push({ name, tok, pet: cleanPet(b.pet) });
    room.opt.total = Math.max(room.opt.total, room.seats.length);
    changed(room);
    return { room: room.code, tok };
  },
  reseat(b) {
    const room = getRoom(b.room); const s = Number.isInteger(b.seat) ? room.seats[b.seat] : null;
    if (!s) bad('Ghế không tồn tại.');
    if (isOnline(room, b.seat)) bad('Ghế này đang có người ngồi.');
    s.tok = newToken(); changed(room);
    return { room: room.code, tok: s.tok };
  },
  mine(b) { const room = getRoom(b.room); const i = seatOf(room, b.tok); return { free: i >= 0 && !isOnline(room, i) }; },
  leave(b) {
    const room = getRoom(b.room); const i = needSeat(room, b.tok);
    if (!room.game) { room.seats.splice(i, 1); changed(room); }
    return {};
  },
  kick(b) {
    const room = getRoom(b.room); needHost(room, b.tok);
    if (room.game) bad('Ván đã bắt đầu.');
    if (!Number.isInteger(b.seat) || !room.seats[b.seat]) bad('Ghế không tồn tại.');
    if (room.seats[b.seat].tok === b.tok) bad('Không tự mời mình ra được.');
    room.seats.splice(b.seat, 1); changed(room);
    return {};
  },
  option(b) {
    const room = getRoom(b.room); needHost(room, b.tok);
    if (room.game) bad('Ván đã bắt đầu.');
    const ok = { total: [2, 3, 4, 5, 6, 7, 8], skill: [0, 1, 2], speed: [1, 1.5, 2], plan: [0.7, 1, 1.5] };
    if (typeof b.key !== 'string' || !Object.prototype.hasOwnProperty.call(ok, b.key) || !ok[b.key].includes(b.val)) bad('Lựa chọn không hợp lệ.');
    if (b.key === 'total' && b.val < room.seats.length) bad('Trong phòng đang có nhiều người hơn số này.');
    room.opt[b.key] = b.val; changed(room);
    return {};
  },
  start(b) {
    const room = getRoom(b.room); needHost(room, b.tok);
    if (room.game) bad('Ván đã bắt đầu rồi.');
    const seats = room.seats.map((s) => ({ name: s.name, pet: s.pet })); const names = BOT_NAMES.slice();
    while (seats.length < Math.max(2, room.opt.total)) seats.push({ name: `Bot ${names.splice(rng.int(names.length), 1)[0]}`, bot: true, skill: room.opt.skill });
    room.game = G0.create(seats, room.opt, rng, now()); room.gameId++; room.hold = false; room.stop = 0;
    setAuto(room); changed(room);
    return {};
  },
  again(b) {
    const room = getRoom(b.room); needHost(room, b.tok);
    if (!room.game) bad('Chưa có ván nào.');
    // Còn người thật khác đang chơi thì không được dẹp ván ngang
    if (room.game.phase !== 'end' && room.seats.some((s, i) => s.tok !== b.tok && isOnline(room, i) && room.game.players[i].alive)) bad('Ván chưa kết thúc.');
    room.game = null; changed(room);
    return {};
  },
  pause(b) {
    const room = getRoom(b.room); needHost(room, b.tok);
    if (!room.game || room.game.phase === 'end') bad('Không có ván nào đang chơi.');
    room.hold = !room.hold; freeze(room); changed(room, false);
    return {};
  },
  act(b) {
    const room = getRoom(b.room); const me = needSeat(room, b.tok);
    if (!room.game) bad('Ván chưa bắt đầu.');
    if (room.stop) bad('Đang tạm dừng.');
    G0.act(room.game, me, b.action, rng);
    const p = room.game.players[me]; room.touched = Date.now();
    if (b.action.t === 'pick') changed(room, false); else room.dirty.add(me); // phiên chợ: ai cũng phải thấy ngay con nào vừa bị lấy
    return { p: G0.pub(p), mine: G0.priv(p, room.game), no: room.game.no };
  },
  pet(b) {
    const room = getRoom(b.room); const me = needSeat(room, b.tok); const pet = cleanPet(b.pet); if (!pet) bad('Không có linh thú này.');
    room.seats[me].pet = pet; if (room.game) room.game.players[me].pet = pet;
    changed(room); return {};
  },
  /** Tín hiệu thoáng qua: ping lên bàn, cảm xúc, linh thú chạy. Không lưu, chỉ chuyển cho cả phòng. */
  sig(b) {
    const room = getRoom(b.room); const me = needSeat(room, b.tok); const g = room.game; if (!g) return {};
    const seat = room.seats[me]; const t = Date.now(); const box = SIGS.get(seat.tok) || { n: 10, at: t }; SIGS.set(seat.tok, box);
    box.n = Math.min(10, box.n + (t - box.at) / 350); box.at = t; if (box.n < 1) bad('Từ từ thôi, bạn gửi nhanh quá.', 429); box.n--;
    const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); const num = (v, m) => (Number.isFinite(v) && Math.abs(v) <= m ? Math.round(v * 100) / 100 : bad('Vị trí không hợp lệ.'));
    const o = { k: 'sig', t: b.t, p: me };
    if (b.t === 'ping') { if (!has(D.PINGS, b.v) || !g.players[b.on]) bad('Tín hiệu không hợp lệ.'); Object.assign(o, { v: b.v, on: b.on, x: num(b.x, 7), z: num(b.z, 7) }); } else if (b.t === 'emo') { if (!has(D.EMOTES, b.v)) bad('Tín hiệu không hợp lệ.'); o.v = b.v; } else if (b.t === 'di') { if (!Number.isInteger(b.on) || !g.players[b.on]) bad('Tín hiệu không hợp lệ.'); Object.assign(o, { on: b.on, x: num(b.x, 7), z: num(b.z, 7) }); } else bad('Tín hiệu không hợp lệ.');
    for (const c of room.conns) write(c, o);
    return {};
  },
  chat(b) {
    const room = getRoom(b.room); const me = needSeat(room, b.tok);
    const txt = String(b.txt == null ? '' : b.txt).replace(/[\p{Cc}]/gu, ' ').trim().slice(0, 200);
    if (!txt) return {};
    room.chat.push({ i: room.chatSeq++, name: room.seats[me].name, seat: me, txt }); if (room.chat.length > 80) room.chat.shift();
    for (const c of room.conns) write(c, { k: 'talk', ...talk(room, c) });
    return {};
  },
};

function roomInfo(code) {
  const room = getRoom(code);
  return { room: room.code, started: !!room.game, full: room.seats.length >= MAX_SEATS, seats: room.seats.map((s, i) => ({ name: s.name, online: isOnline(room, i) })) };
}
function openEvents(req, res, q) {
  const room = getRoom(q.get('room'));
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 1500\n\n');
  const conn = { res, tok: q.get('tok') || '', local: isLoopback(req), logAt: 0, chatAt: 0, gameId: -1 };
  room.conns.add(conn); setAuto(room); freeze(room); changed(room, false);
  const beat = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => { clearInterval(beat); if (room.conns.delete(conn)) { setAuto(room); freeze(room); changed(room, false); } });
}

/* ---------- HTTP ---------- */

const FILES = {
  '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'], '/art.js': ['art.js', 'text/javascript'], '/data.js': ['data.js', 'text/javascript'], '/sim.js': ['sim.js', 'text/javascript'], '/view.js': ['view.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'], '/scene.js': ['scene.js', 'text/javascript'], '/lib/three.js': ['lib/three.js', 'text/javascript'],
  '/models/quan.glb': ['models/quan.glb', 'model/gltf-binary'], '/models/ban.glb': ['models/ban.glb', 'model/gltf-binary'],
};
for (const f of fs.readdirSync(path.join(__dirname, 'public', 'img'))) if (f.endsWith('.webp')) FILES[`/img/${f}`] = [`img/${f}`, 'image/webp'];
/** Đọc 1 lần rồi giữ trong bộ nhớ, file đổi thì đọc lại. Có ETag nên tải lại trang không phải tải lại mô hình. */
const cached = new Map();
async function fileOf(name) {
  const file = path.join(__dirname, 'public', name); const st = await fs.promises.stat(file); const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`; const old = cached.get(name);
  if (old && old.tag === tag) return old;
  const raw = await fs.promises.readFile(file); const o = { tag, raw, gz: /\.webp$/.test(name) ? null : await new Promise((ok, no) => { zlib.gzip(raw, { level: 6 }, (e, z) => (e ? no(e) : ok(z))); }) };
  cached.set(name, o); return o;
}
const HEAD = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
};
const isLoopback = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

function readBody(req) {
  return new Promise((ok, no) => {
    // Bắt buộc JSON để trang web lạ không gửi lệnh hộ người chơi được
    if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return no(new HttpError(415, 'Sai kiểu dữ liệu.'));
    let size = 0; const parts = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { no(new HttpError(413, 'Dữ liệu quá lớn.')); req.destroy(); } else parts.push(c);
    });
    req.on('end', () => {
      try {
        const b = JSON.parse(Buffer.concat(parts).toString('utf8'));
        if (!b || typeof b !== 'object') throw new Error();
        ok(b);
      } catch (e) { no(new HttpError(400, 'Dữ liệu không đọc được.')); }
    });
    req.on('error', no);
  });
}

const server = http.createServer(async (req, res) => {
  const json = (code, body) => { res.writeHead(code, { ...HEAD, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  try {
    const url = new URL(req.url, 'http://x');
    const m = /^\/api\/([a-z]+)$/.exec(url.pathname);
    if (m && req.method === 'GET') {
      if (m[1] === 'events') return openEvents(req, res, url.searchParams);
      if (m[1] === 'ping') return json(200, {});
      if (m[1] === 'room') return json(200, roomInfo(url.searchParams.get('room')));
    }
    if (m && req.method === 'POST' && Object.prototype.hasOwnProperty.call(api, m[1])) return json(200, api[m[1]](await readBody(req)));
    const f = req.method === 'GET' && Object.prototype.hasOwnProperty.call(FILES, url.pathname) ? FILES[url.pathname] : null;
    if (!f) return json(404, { error: 'Không có trang này.' });
    const d = await fileOf(f[0]); const head = { ...HEAD, ETag: d.tag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === d.tag) { res.writeHead(304, head); return res.end(); }
    const gz = d.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); const body = gz ? d.gz : d.raw;
    res.writeHead(200, { ...head, 'Content-Type': /^text/.test(f[1]) ? `${f[1]}; charset=utf-8` : f[1], 'Content-Length': body.length, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
    res.end(body);
  } catch (e) {
    if (res.headersSent) return res.end();
    if (e instanceof HttpError) return json(e.code, { error: e.message });
    if (e instanceof G0.RuleError) return json(409, { error: e.message });
    console.error(e);
    json(500, { error: 'Server gặp lỗi, xem cửa sổ chạy game.' });
  }
});

/* ---------- Địa chỉ để gửi bạn bè ---------- */

function addresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      const [x, y] = a.address.split('.').map(Number);
      const vpn = /radmin/i.test(name) || x === 26 ? 'Radmin VPN'
        : /zerotier/i.test(name) ? 'ZeroTier'
          : /tailscale/i.test(name) || (x === 100 && y >= 64 && y < 128) ? 'Tailscale'
            : /hamachi/i.test(name) || x === 25 ? 'Hamachi' : null;
      out.push({ ip: a.address, label: vpn || name, vpn: !!vpn });
    }
  }
  return out.sort((a, b) => b.vpn - a.vpn);
}

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`\nCổng ${PORT} đang có chương trình khác dùng. Thử cổng khác: node server.js ${PORT + 1}\n`); else console.error(e);
  process.exit(1);
});

loadRooms();
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  CỜ THẦN THOẠI đang chạy. Giữ cửa sổ này mở trong lúc chơi.\n');
  console.log(`  Bạn (máy này) mở:   http://localhost:${PORT}`);
  const list = addresses();
  if (list.length) console.log('\n  Bạn bè mở một trong các địa chỉ sau:');
  for (const a of list) console.log(`    http://${a.ip}:${PORT}   (${a.label}${a.vpn ? ' - dùng cái này' : ''})`);
  console.log('\n  Chơi một mình với bot thì không cần VPN.');
  console.log('  Bấm Ctrl+C để tắt. Ván đang chơi được tự lưu mỗi vòng.\n');
});

function quit() {
  for (const code of saveTimers.keys()) { try { saveNow(rooms.get(code)); } catch (e) { console.error(e.message); } }
  process.exit(0);
}
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
