/* Al-Rimal Duel — zero-dependency LAN server.
 *
 *   node server.js [port]      (default 8123)
 *
 * Serves the static app and relays a two-device duel over the local network.
 * The rules engine runs here, so neither browser ever receives the other
 * player's hidden cards: each sync carries a state redacted for one side.
 *
 * Routes
 *   POST /api/create           -> { room, token, side }
 *   POST /api/join   {room}    -> { room, token, side, state }
 *   GET  /api/sync?room&token&since[&nowait]
 *   POST /api/action {room,token,action}
 */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');
var crypto = require('crypto');

var ROOT = __dirname;
require(path.join(ROOT, 'js', 'cards.js'));
var E = require(path.join(ROOT, 'js', 'engine.js'));

var APP_NAME = 'Al-Rimal Duel';
var PORT = parseInt(process.argv[2], 10) || parseInt(process.env.PORT, 10) || 8123;
var LONG_POLL_MS = 25000;
var ROOM_IDLE_MS = 6 * 60 * 60 * 1000;
var LOG_KEEP = 80;

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

var rooms = Object.create(null);

/* ---------------- small helpers ---------------- */
function send(res, status, body, type) {
  var data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(data);
}

function readJson(req, res, cb) {
  var chunks = [], size = 0, done = false;
  req.on('data', function (c) {
    size += c.length;
    if (size > 64000) {
      if (!done) { done = true; send(res, 413, { error: 'Request too large.' }); }
      req.destroy();
      return;
    }
    chunks.push(c);
  });
  req.on('end', function () {
    if (done) return;
    done = true;
    var txt = Buffer.concat(chunks).toString('utf8');
    if (!txt) return cb({});
    try { cb(JSON.parse(txt)); } catch (e) { send(res, 400, { error: 'Malformed JSON.' }); }
  });
  req.on('error', function () { done = true; });
}

function isInt(v, lo, hi) {
  return typeof v === 'number' && v % 1 === 0 && v >= lo && v <= hi;
}

function newToken() { return crypto.randomBytes(12).toString('hex'); }

function newCode() {
  var alphabet = 'ACDEFGHJKLMNPQRTUVWXY34679', s = '', i;
  for (i = 0; i < 4; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return rooms[s] ? newCode() : s;
}

function roomByCode(code) {
  return rooms[String(code || '').trim().toUpperCase()] || null;
}

function sideOf(room, token) {
  if (!room || !token) return null;
  if (room.seats.player === token) return 'player';
  if (room.seats.ai === token) return 'ai';
  return null;
}

function wake(room) {
  var waiters = room.waiters;
  room.waiters = [];
  waiters.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
}

/* ---------------- game plumbing ---------------- */
function pushEvents(room) {
  var evs = room.duel.events.splice(0);
  if (!evs.length) return false;
  room.seq++;
  room.log.push({ seq: room.seq, events: evs });
  while (room.log.length > LOG_KEEP) room.log.shift();
  wake(room);
  return true;
}

function startDuel(room) {
  room.duel = E.createDuel({ labels: { player: 'اللاعب 1', ai: 'اللاعب 2' } });
  room.duel.start();
  pushEvents(room);
}

function cloneState(state) { return JSON.parse(JSON.stringify(state)); }

/* Redacted view: the viewer's own hand is real, everything that would leak the
 * other player's hidden information is replaced with placeholders of the same
 * shape and length. */
function viewFor(room, side) {
  if (!room.duel) return null;
  var st = cloneState(room.duel.state);
  var foe = side === 'player' ? 'ai' : 'player';
  st.players[foe].hand = st.players[foe].hand.map(function () { return { id: '__hidden' }; });
  st.players[foe].deck = st.players[foe].deck.map(function () { return '__hidden'; });
  st.players[foe].supports = st.players[foe].supports.map(function (s) {
    if (!s) return null;
    return { uid: s.uid, id: '__hidden', name: 'Response', text: '', effect: 'hidden', faceDown: true };
  });
  /* the trigger is public, the card behind it is not */
  if (st.window && st.window.side !== side) {
    st.window = {
      side: st.window.side, trigger: st.window.trigger,
      options: st.window.options.map(function (o) { return { slot: o.slot, hidden: true }; })
    };
  }
  return st;
}

function applyAction(duel, side, a) {
  if (!a || typeof a !== 'object') return { ok: false, error: 'Malformed action.' };
  if (duel.state.winner) return { ok: false, error: 'The duel is over.' };
  var i;
  switch (a.type) {
    case 'summon': {
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.summon(side, a.handIndex, a.zone, { set: !!a.set });
    }
    case 'setResponse':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.setResponse(side, a.handIndex, a.zone);
    case 'technique': {
      if (!isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      var t = null;
      if (a.target != null) {
        if (typeof a.target !== 'object') return { ok: false, error: 'Malformed action.' };
        if (a.target.side !== side && a.target.side !== (side === 'player' ? 'ai' : 'player')) {
          return { ok: false, error: 'Malformed action.' };
        }
        if (!isInt(a.target.zone, 0, 5)) return { ok: false, error: 'Malformed action.' };
        t = { side: a.target.side, zone: a.target.zone };
      }
      return duel.activateTechnique(side, a.handIndex, t);
    }
    case 'attack': {
      if (!isInt(a.az, 0, 5)) return { ok: false, error: 'Malformed action.' };
      var tz = (a.tz == null) ? null : a.tz;
      if (tz !== null && !isInt(tz, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.attack(side, a.az, tz);
    }
    case 'position':
      if (!isInt(a.zone, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.changePosition(side, a.zone);
    case 'extra':
      if (!isInt(a.index, 0, 3)) return { ok: false, error: 'Malformed action.' };
      if (a.zone != null && !isInt(a.zone, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.callExtra(side, a.index, a.zone == null ? null : a.zone);
    case 'stack':
      if (!isInt(a.top, 0, 5) || !isInt(a.cargo, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.stackMonsters(side, a.top, a.cargo);
    case 'unstack':
      if (!isInt(a.zone, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.unstackMonster(side, a.zone);
    case 'cargo':
      if (!isInt(a.zone, 0, 5)) return { ok: false, error: 'Malformed action.' };
      return duel.spendCargo(side, a.zone);
    case 'caravan':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.callCaravan(side, a.handIndex, a.zone);
    case 'beacon':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.callBeacon(side, a.handIndex, a.zone);
    case 'upgrade':
      if (!isInt(a.zone, 0, 5) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.upgradeMonster(side, a.zone, a.handIndex);
    case 'exchange':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      if (!isInt(a.a, 0, 40) || !isInt(a.b, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.callExchange(side, a.handIndex, a.zone, a.a, a.b);
    case 'route':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      return duel.callRoute(side, a.handIndex, a.zone);
    case 'balance':
      if (!isInt(a.zone, 0, 4) || !isInt(a.handIndex, 0, 40)) return { ok: false, error: 'Malformed action.' };
      if (!isInt(a.a, 0, 5) || !isInt(a.b, 0, 5) || a.a === a.b) return { ok: false, error: 'Malformed action.' };
      return duel.callBalance(side, a.handIndex, a.zone, a.a, a.b);
    case 'window':
      if (!isInt(a.slot, 0, 4)) return { ok: false, error: 'Malformed action.' };
      return duel.activateWindow(side, a.slot);
    case 'pass':
      return duel.passWindow(side);
    case 'phase':
      return duel.advancePhase(side);
    case 'endTurn':
      if (duel.state.active !== side) return { ok: false, error: 'It is not your turn.' };
      duel.endTurn();
      return { ok: true };
  }
  return { ok: false, error: 'Unknown action.' };
}

function payloadFor(room, side, since) {
  var events = [];
  for (var i = 0; i < room.log.length; i++) {
    if (room.log[i].seq <= since) continue;
    events = events.concat(room.log[i].events);
  }
  return {
    room: room.code,
    side: side,
    seq: room.seq,
    events: events,
    started: !!room.duel,
    state: viewFor(room, side)
  };
}

/* ---------------- api ---------------- */
function handleApi(req, res, url) {
  var p = url.pathname;

  if (p === '/api/create' && req.method === 'POST') {
    return readJson(req, res, function () {
      var room = {
        code: newCode(),
        seq: 0,
        log: [],
        seats: { player: newToken(), ai: null },
        duel: null,
        last: Date.now(),
        waiters: []
      };
      rooms[room.code] = room;
      send(res, 200, { app: APP_NAME, room: room.code, token: room.seats.player, side: 'player', seq: 0, started: false });
    });
  }

  if (p === '/api/join' && req.method === 'POST') {
    return readJson(req, res, function (body) {
      var room = roomByCode(body.room);
      if (!room) return send(res, 404, { error: 'No room with that code.' });
      if (room.seats.ai) return send(res, 409, { error: 'That room already has two players.' });
      room.seats.ai = newToken();
      room.last = Date.now();
      startDuel(room);
      send(res, 200, {
        app: APP_NAME,
        room: room.code,
        token: room.seats.ai,
        side: 'ai',
        seq: room.seq,
        started: true,
        state: viewFor(room, 'ai')
      });
    });
  }

  if (p === '/api/sync' && req.method === 'GET') {
    var room = roomByCode(url.searchParams.get('room'));
    if (!room) return send(res, 404, { error: 'That room has closed.' });
    var side = sideOf(room, url.searchParams.get('token'));
    if (!side) return send(res, 403, { error: 'That session is no longer valid.' });
    var since = parseInt(url.searchParams.get('since'), 10);
    if (!isFinite(since) || since < 0) since = 0;
    room.last = Date.now();

    if (room.seq > since || url.searchParams.has('nowait')) {
      return send(res, 200, payloadFor(room, side, since));
    }

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      var i = room.waiters.indexOf(finish);
      if (i >= 0) room.waiters.splice(i, 1);
      if (!res.writableEnded) send(res, 200, payloadFor(room, side, since));
    }
    var timer = setTimeout(finish, LONG_POLL_MS);
    room.waiters.push(finish);
    req.on('close', function () {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      var i = room.waiters.indexOf(finish);
      if (i >= 0) room.waiters.splice(i, 1);
    });
    return;
  }

  if (p === '/api/action' && req.method === 'POST') {
    return readJson(req, res, function (body) {
      var room = roomByCode(body.room);
      if (!room) return send(res, 404, { error: 'That room has closed.' });
      var side = sideOf(room, body.token);
      if (!side) return send(res, 403, { error: 'That session is no longer valid.' });
      if (!room.duel) return send(res, 409, { error: 'The duel has not started yet.' });
      room.last = Date.now();
      var r = applyAction(room.duel, side, body.action);
      if (!r || r.ok === false) {
        return send(res, 200, { ok: false, error: (r && r.error) || 'Illegal action.' });
      }
      pushEvents(room);
      send(res, 200, { ok: true, seq: room.seq });
    });
  }

  send(res, 404, { error: 'Unknown endpoint.' });
}

/* ---------------- static files ---------------- */
function serveStatic(res, url) {
  var rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { rel = '/index.html'; }
  if (!rel || rel === '/') rel = '/index.html';
  var file = path.resolve(ROOT, '.' + rel);
  if (file !== ROOT && file.indexOf(ROOT + path.sep) !== 0) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  fs.readFile(file, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

/* ---------------- server ---------------- */
function createServer() {
  return http.createServer(function (req, res) {
    var url;
    try { url = new URL(req.url, 'http://localhost'); } catch (e) { return send(res, 400, { error: 'Bad request.' }); }
    if (url.pathname.indexOf('/api/') === 0) {
      try { handleApi(req, res, url); } catch (e) {
        if (!res.writableEnded) send(res, 500, { error: 'Server error.' });
      }
      return;
    }
    serveStatic(res, url);
  });
}

function lanAddresses() {
  var out = [], ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    (ifs[name] || []).forEach(function (a) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    });
  });
  return out;
}

function pruneRooms() {
  var cutoff = Date.now() - ROOM_IDLE_MS;
  Object.keys(rooms).forEach(function (code) {
    var r = rooms[code];
    if (r.last < cutoff) {
      wake(r);
      delete rooms[code];
    }
  });
}

if (require.main === module) {
  var server = createServer();
  server.listen(PORT, '0.0.0.0', function () {
    var lan = lanAddresses();
    console.log('\n  ' + APP_NAME + ' server\n');
    console.log('    this device : http://localhost:' + PORT + '/');
    lan.forEach(function (ip) {
      console.log('    other device: http://' + ip + ':' + PORT + '/   <- open this on the second device');
    });
    if (!lan.length) console.log('    (no LAN address found — check your network connection)');
    console.log('\n  Create a room in the browser, then join it from the other device.\n');
  });
  setInterval(pruneRooms, 10 * 60 * 1000).unref();
}

module.exports = {
  createServer: createServer,
  PORT: PORT,
  APP_NAME: APP_NAME,
  rooms: rooms
};
