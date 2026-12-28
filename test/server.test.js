'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const http = require('node:http'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const { spawn } = require('node:child_process');
const D = require('../public/data.js'); const SIM = require('../public/sim.js'); const { seeded } = require('./util.js');
const PORT = 19000 + (process.pid % 2000); const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ctt-')); const base = `http://127.0.0.1:${PORT}`; let proc;
async function boot() { proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), String(PORT)], { env: { ...process.env, SAVE_DIR: DIR, FAST: '40' }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((ok, no) => { proc.stdout.once('data', ok); proc.once('exit', () => no(new Error('server tắt sớm'))); }); }
const stop = () => new Promise((ok) => { proc.removeAllListeners('exit'); proc.once('exit', ok); proc.kill(); });
async function post(name, body, headers = { 'content-type': 'application/json' }) { const r = await fetch(`${base}/api/${name}`, { method: 'POST', headers, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; }
function listen(room, tok) { // trình duyệt giả
  const c = { m: null, G: null, raw: '', no: 0, exp: null, same: 0, diff: 0 }; c.req = http.get(`${base}/api/events?room=${room}&tok=${tok}`, (res) => { let buf = ''; res.setEncoding('utf8'); res.on('data', (d) => { buf += d; let k; while ((k = buf.indexOf('\n\n')) >= 0) { const l = buf.slice(0, k); buf = buf.slice(k + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); c.raw = l; if (m.k === 'all') { c.m = m; c.G = m.game; const g = m.game;
      // Dựng lại trận như trình duyệt rồi so với kết quả server báo ở pha sau
      if (g && g.phase === 'fight' && c.no !== g.no) { c.no = g.no; c.exp = g.fights.flatMap((f) => { const S = SIM.run(SIM.create([f.A, f.B], { seed: f.seed, stage: f.stage, aug: f.aug })); const r = [[f.a, S.win === 0 ? 1 : S.win < 0 ? 0 : -1]]; if (f.b >= 0 && !f.ghost) r.push([f.b, S.win === 1 ? 1 : S.win < 0 ? 0 : -1]); return r; }); } else if (g && g.phase !== 'fight' && c.exp) { for (const [i, w] of c.exp) (g.players[i].last.res === w ? c.same++ : c.diff++); c.exp = null; } } else if (m.k === 'pub') for (const p of m.list) c.G.players[p.i] = p; } }); res.on('error', () => {}); }); c.req.on('error', () => {}); return c; }
async function until(f, what, ms = 6000) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error(`chờ quá lâu: ${what}`); await new Promise((r) => setTimeout(r, 4)); } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('2 người và 2 bot chơi trọn ván qua mạng: rớt mạng, dừng, tắt server giữa chừng', { timeout: 55000 }, async () => {
  await boot();
  try {
    const a = (await post('create', { name: ' Hiệp ' })).body; const b = (await post('join', { room: a.room, name: '<i>Bình' })).body; const T = [a.tok, b.tok]; const R = a.room;
    assert.equal((await post('join', { room: R, name: 'hiệp' })).status, 400); assert.equal((await post('option', { room: R, tok: b.tok, key: 'total', val: 4 })).status, 400); assert.equal((await post('option', { room: R, tok: a.tok, key: 'total', val: 99 })).status, 400); assert.equal((await post('option', { room: R, tok: a.tok, key: 'seats', val: 1 })).status, 400);
    let c = T.map((t) => listen(R, t)); await until(() => c.every((x) => x.m && x.m.seats.every((s) => s.online)), 'online');
    assert.equal((await post('option', { room: R, tok: a.tok, key: 'total', val: 4 })).status, 200); assert.equal((await post('start', { room: R, tok: b.tok })).status, 400); assert.equal((await post('start', { room: R, tok: a.tok })).status, 200); await until(() => c.every((x) => x.G), 'vào ván');
    assert.deepEqual(c[0].G.players.map((p) => p.bot), [false, false, true, true]); assert.equal((await post('act', { room: R, tok: 'gia', action: { t: 'roll' } })).status, 403); assert.equal((await post('act', { room: R, tok: a.tok }, { 'content-type': 'text/plain' })).status, 415);
    for (const x of c) assert.ok(!/"pool"|"gold":[^}]*"gold"/.test(x.raw) && !T.some((t) => x.raw.includes(t)), 'không lộ thông tin kín');
    // tạm dừng: đồng hồ đứng, không nhận lệnh
    assert.equal((await post('pause', { room: R, tok: a.tok })).status, 200); await until(() => c[1].m.hold, 'dừng'); const at = c[0].G.no + c[0].G.phase; await wait(900); assert.equal(c[0].G.no + c[0].G.phase, at, 'đang dừng thì ván không chạy'); assert.equal((await post('act', { room: R, tok: a.tok, action: { t: 'ready' } })).status, 400); await post('pause', { room: R, tok: a.tok }); await until(() => !c[1].m.hold, 'chạy tiếp');
    const rng = seeded(5); let off = false; let dead = false; let sawAuto = false; let sawAug = false; let picked = 0; const t0 = Date.now();
    while (c[0].G.phase !== 'end') {
      assert.ok(Date.now() - t0 < 45000, `ván quá lâu, đang ở ${c[0].G.stage}-${c[0].G.round}`);
      if (c[0].G.no >= 5 && !dead) { dead = true; await wait(350); await stop(); const no = c[0].G.no; await boot(); c = T.map((t) => listen(R, t)); await until(() => c.every((x) => x.G), 'nối lại'); assert.ok(c[0].G.no >= no - 1 && c[0].G.no <= no + 2, 'chơi tiếp đúng vòng'); }
      if (c[0].G.no >= 9 && !off) { off = true; c[1].req.destroy(); await until(() => c[0].G.players[1].auto, 'bot đánh hộ'); sawAuto = true; await wait(900); c[1] = listen(R, T[1]); await until(() => c[1].G && !c[0].G.players[1].auto, 'quay lại'); }
      for (let i = 0; i < 2; i++) { const g = c[i].G; if (g && g.phase === 'fair' && g.fair.done[i] === undefined && g.fair.waves.slice(0, g.fair.wave + 1).some((w) => w.includes(i))) { assert.ok(!c[i].raw.includes('"go"')); const s = g.fair.slots.findIndex((x) => x.by === null); const r = await post('act', { room: R, tok: T[i], action: { t: 'pick', i: s } }); if (r.status === 200) picked++; } if (!g || g.phase !== 'plan' || !g.players[i].alive || !g.mine) continue; const s = g.mine.shop.findIndex((id) => id && D.BY[id].cost <= g.mine.gold); const list = [{ t: 'roll' }, { t: 'xp' }, { t: 'lock' }]; if (s >= 0) list.push({ t: 'buy', i: s }, { t: 'buy', i: s }, { t: 'buy', i: s }); if (g.mine.choice) { sawAug = true; list.push({ t: 'aug', i: 0 }, { t: 'reaug', i: 1 }, { t: 'aug', i: 2 }); } const r = await post('act', { room: R, tok: T[i], action: list[rng.int(list.length)] }); assert.ok([200, 409].includes(r.status), JSON.stringify(r)); if (r.status === 200) { assert.ok(r.body.mine.gold >= 0); if (c[i].G.no === r.body.no) { c[i].G.players[i] = r.body.p; c[i].G.mine = r.body.mine; } } }
      await wait(6);
    }
    assert.ok(sawAuto && dead && sawAug); assert.equal(c[0].diff, 0, 'trận dựng lại phải khớp server'); assert.ok(c[0].same > 20); assert.ok(picked >= 2, `chọn ở phiên chợ ${picked} lần`); assert.deepEqual(c[0].G.players.map((p) => p.place).sort(), [1, 2, 3, 4]);
    assert.equal((await post('again', { room: R, tok: a.tok })).status, 200); await until(() => c[1].m.game === null, 'về phòng chờ'); assert.equal((await fetch(`${base}/api/rooms`)).status, 404); assert.equal((await fetch(`${base}/game.js`)).status, 404); c.forEach((x) => x.req.destroy());
  } finally { await stop(); fs.rmSync(DIR, { recursive: true, force: true }); }
});

test('linh thú, ping, cảm xúc, tệp 3D qua mạng', { timeout: 20000 }, async () => {
  await boot();
  try {
    const a = (await post('create', { name: 'An', pet: 'rong' })).body; const b = (await post('join', { room: a.room, name: 'Bê', pet: 'constructor' })).body; const R = a.room; const say = (tok, body) => post('sig', { room: R, tok, ...body });
    const c = [a.tok, b.tok].map((t) => listen(R, t)); await until(() => c.every((x) => x.m), 'vào phòng'); assert.equal(c[0].m.seats[0].pet, 'rong'); assert.equal(c[0].m.seats[1].pet, null);
    assert.equal((await post('pet', { room: R, tok: b.tok, pet: 'rua' })).status, 200); assert.equal((await post('pet', { room: R, tok: b.tok, pet: '__proto__' })).status, 400); await until(() => c[0].m.seats && c[0].m.seats[1].pet === 'rua', 'đổi linh thú');
    await post('start', { room: R, tok: a.tok }); await until(() => c.every((x) => x.G), 'bắt đầu'); assert.deepEqual(c[1].G.players.slice(0, 2).map((p) => p.pet), ['rong', 'rua']);
    assert.equal((await say(a.tok, { t: 'ping', v: 'nguy', on: 1, x: 1.23456, z: -2 })).status, 200); await until(() => c[1].raw.includes('"k":"sig"'), 'ping tới người kia'); assert.match(c[1].raw, /"t":"ping","p":0,"v":"nguy","on":1,"x":1\.23,"z":-2/);
    for (const x of [{ t: 'ping', v: 'toString', on: 0, x: 0, z: 0 }, { t: 'ping', v: 'nhin', on: 99, x: 0, z: 0 }, { t: 'ping', v: 'nhin', on: 0, x: 1e9, z: 0 }, { t: 'di', on: 0, x: 'a', z: 0 }, { t: 'emo', v: '<b>' }, { t: 'x' }]) assert.equal((await say(b.tok, x)).status, 400, JSON.stringify(x));
    assert.equal((await say('gia', { t: 'emo', v: 'vui' })).status, 403); let stop = 0; for (let i = 0; i < 16; i++) if ((await say(a.tok, { t: 'emo', v: 'vui' })).status === 429) stop++; assert.ok(stop > 0, 'bấm liên tục phải bị chặn');
    const m = await fetch(`${base}/models/quan.glb`); const buf = Buffer.from(await m.arrayBuffer()); assert.equal(buf.toString('latin1', 0, 4), 'glTF'); assert.equal(m.headers.get('content-encoding'), 'gzip'); assert.equal((await fetch(`${base}/models/quan.glb`, { headers: { 'if-none-match': m.headers.get('etag') } })).status, 304);
    for (const f of [...D.CHAMPS.map((x) => x.id), ...D.MOBS.map((x) => x.id), ...Object.keys(D.PETS).map((x) => `pet_${x}`), ...Object.keys(D.ITEM).map((x) => `do_${x}`), 'do_kim', 'do_bua2']) assert.equal((await fetch(`${base}/img/${f}.webp`, { method: 'GET' })).status, 200, f);
    for (const f of ['/img/../server.js', '/models/', '/img/x.webp']) assert.equal((await fetch(base + f)).status, 404); for (const x of c) x.req.destroy();
  } finally { await stop(); }
});
