/* LAN server test: rooms, seat redaction, turn ownership, long-poll wake.
 * Run: node tests/lan.js
 */
'use strict';

var path = require('path');
var srv = require(path.join(__dirname, '..', 'server.js'));
var NC = require(path.join(__dirname, '..', 'js', 'cards.js'));

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) pass++;
  else { fail++; console.error('  FAIL: ' + msg); }
}
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + a + ', expected ' + b + ')'); }

var server = srv.createServer();
var base = '';

function api(method, p, body) {
  var opts = { method: method, headers: {} };
  if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  return fetch(base + p, opts).then(function (r) {
    return r.text().then(function (t) {
      var d = {};
      try { d = JSON.parse(t); } catch (e) { d = { raw: t }; }
      d.__status = r.status;
      return d;
    });
  });
}
function post(p, body) { return api('POST', p, body); }
function sync(room, token, since, nowait) {
  return api('GET', '/api/sync?room=' + encodeURIComponent(room) + '&token=' + encodeURIComponent(token) +
    '&since=' + (since || 0) + (nowait ? '&nowait=1' : ''));
}

async function run() {
  /* ---- room lifecycle ---- */
  var host = await post('/api/create', {});
  ok(!!host.room && host.room.length === 4, 'create returns a 4-char room code');
  ok(!!host.token && host.side === 'player', 'create returns the player seat token');

  var lobby = await sync(host.room, host.token, 0, true);
  eq(lobby.started, false, 'room waits for a second player');
  ok(lobby.state === null, 'no state before the duel starts');

  var badJoin = await post('/api/join', { room: 'ZZZZ' });
  eq(badJoin.__status, 404, 'joining an unknown room is rejected');

  var guest = await post('/api/join', { room: host.room.toLowerCase() });
  ok(guest.__status === 200 && guest.side === 'ai', 'the second device joins the other seat');
  eq(guest.started, true, 'joining starts the duel');

  var third = await post('/api/join', { room: host.room });
  eq(third.__status, 409, 'a third device cannot join');

  var badToken = await sync(host.room, 'deadbeef', 0, true);
  eq(badToken.__status, 403, 'an unknown token cannot read the room');

  /* ---- redaction ---- */
  var hostView = (await sync(host.room, host.token, 0, true));
  var guestView = (await sync(host.room, guest.token, 0, true));
  ok(hostView.state && hostView.seq === guestView.seq, 'both seats agree on the sequence');

  var hostHand = hostView.state.players.player.hand;
  var guestHand = guestView.state.players.player.hand;
  eq(hostHand.length, 5, 'opening hand is five cards');
  ok(hostHand.every(function (c) { return !!NC.CARDS[c.id]; }), 'a player sees their own real hand');
  ok(guestHand.every(function (c) { return c.id === '__hidden'; }), 'the other seat gets placeholder cards');
  eq(guestHand.length, 5, 'hidden cards keep the hand size');
  ok(guestView.state.players.ai.hand.every(function (c) { return !!NC.CARDS[c.id]; }),
    'each seat sees its own hand only');
  ok(hostView.state.players.ai.hand.every(function (c) { return c.id === '__hidden'; }),
    'the host cannot see the guest hand');
  ok(guestView.state.players.player.deck.every(function (id) { return id === '__hidden'; }),
    'the opponent deck order is hidden');


  /* ---- turn ownership ---- */
  var outOfTurn = await post('/api/action', {
    room: host.room, token: guest.token,
    action: { type: 'endTurn' }
  });
  ok(outOfTurn.ok === false, 'the guest cannot end the host turn');

  var malformed = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'summon', zone: 99, handIndex: 0 }
  });
  ok(malformed.ok === false, 'malformed indices are rejected');

  var tooFar = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'summon', handIndex: 0, zone: 5, set: false }
  });
  ok(tooFar.ok === false, 'a zone beyond the fifth is rejected by the server');

  /* extra deck and response windows */
  var badExtra = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'extra', index: 9 }
  });
  ok(badExtra.ok === false, 'an out-of-range Extra Deck call is refused');
  var earlyExtra = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'extra', index: 0 }
  });
  ok(earlyExtra.ok === false, 'a call whose condition is not met is refused');
  var strayWindow = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'window', slot: 0 }
  });
  ok(strayWindow.ok === false, 'activating a Response with no window is refused');
  var strayPass = await post('/api/action', {
    room: host.room, token: guest.token, action: { type: 'pass' }
  });
  ok(strayPass.ok === false, 'holding with no window is refused');

  /* Load Stack / Caravan Line actions are bounds-checked by the server too */
  var badStack = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'stack', top: 9, cargo: 0 }
  });
  ok(badStack.ok === false, 'a stack with an out-of-range zone is refused');
  var emptyStack = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'stack', top: 0, cargo: 1 }
  });
  ok(emptyStack.ok === false, 'a stack needs two monsters on the field');
  var emptyCargo = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'cargo', zone: 0 }
  });
  ok(emptyCargo.ok === false, 'spending cargo with no stack is refused');
  var emptyUnstack = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'unstack', zone: 0 }
  });
  ok(emptyUnstack.ok === false, 'splitting a monster with no cargo is refused');
  var earlyCaravan = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'caravan', handIndex: 0, zone: 3 }
  });
  ok(earlyCaravan.ok === false, 'a caravan call with no matching pair is refused');
  var badCaravan = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'caravan', handIndex: 0, zone: 9 }
  });
  ok(badCaravan.ok === false, 'a caravan call into an out-of-range zone is refused');
  var earlyBeacon = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'beacon', handIndex: 0, zone: 2 }
  });
  ok(earlyBeacon.ok === false, 'a Beacon call without three marks is refused');
  var badBeacon = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'beacon', handIndex: 0, zone: 9 }
  });
  ok(badBeacon.ok === false, 'a Beacon call into an out-of-range zone is refused');
  var badUpgrade = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'upgrade', zone: 9, handIndex: 0 }
  });
  ok(badUpgrade.ok === false, 'an upgrade in an out-of-range zone is refused');
  var emptyUpgrade = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'upgrade', zone: 0, handIndex: 0 }
  });
  ok(emptyUpgrade.ok === false, 'upgrading an empty zone is refused');
  var badBalance = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'balance', handIndex: 0, zone: 0, a: 0, b: 0 }
  });
  ok(badBalance.ok === false, 'a Balance call naming one monster twice is refused');
  var earlyBalance = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'balance', handIndex: 0, zone: 0, a: 0, b: 1 }
  });
  ok(earlyBalance.ok === false, 'a Balance call with no partners on the field is refused');
  var earlyRoute = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'route', handIndex: 0, zone: 0 }
  });
  ok(earlyRoute.ok === false, 'a lane call with no route in the lane is refused');
  var badRoute = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'route', handIndex: 0, zone: 9 }
  });
  ok(badRoute.ok === false, 'a lane call into an out-of-range lane is refused');
  var badExchange = await post('/api/action', {
    room: host.room, token: host.token, action: { type: 'exchange', handIndex: 0, zone: 0, a: 0, b: 0 }
  });
  ok(badExchange.ok === false, 'an exchange trading one card twice is refused');


  var before = hostView.seq;
  /* a plain monster: some monsters draw a card on deploy, which would hide the hand change */
  var monIdx = hostView.state.players.player.hand.findIndex(function (c) {
    return NC.CARDS[c.id].type === 'monster' && !NC.CARDS[c.id].effect;
  });
  /* if no plain monster is in the opening hand, any monster still proves the
     server accepts a legal summon; monsters that draw on deploy are handled
     by the looser hand check below */
  if (monIdx < 0) {
    monIdx = hostView.state.players.player.hand.findIndex(function (c) {
      return NC.CARDS[c.id].type === 'monster';
    });
  }
  ok(monIdx >= 0, 'opening hand contains a monster');
  var summon = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'summon', handIndex: monIdx, zone: 1, set: false, releases: [] }
  });
  ok(summon.ok, 'a legal summon is accepted (' + (summon.error || '') + ')');

  var after = await sync(host.room, guest.token, before, true);
  ok(after.seq > before, 'the sequence advanced');
  ok(after.events.some(function (e) { return e.type === 'summon' && e.zone === 1; }),
    'the other device receives the summon event');
  ok(after.state.players.player.monsters[1] !== null, 'the monster appears on the opponent board');
  ok(!!after.state.players.player.monsters[1] &&
    !!NC.CARDS[after.state.players.player.monsters[1].id], 'field monsters are public information');
  ok(after.state.players.player.hand.length <= 4, 'the summoned card left the hand');

  var undertaken = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'attack', az: 1, tz: null }
  });
  ok(undertaken.ok === false, 'no attack outside the Battle Phase');

  /* ---- phases ---- */
  var battle = await post('/api/action', { room: host.room, token: host.token, action: { type: 'phase' } });
  ok(battle.ok, 'the host can walk to the Battle Phase');
  var battleView = await sync(host.room, guest.token, after.seq, true);
  eq(battleView.state.phase, 'battle', 'both seats see the Battle Phase');
  ok(battleView.events.some(function (e) { return e.type === 'phase'; }),
    'the phase change is broadcast as an event');

  var lateSummon = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'summon', handIndex: 0, zone: 0, set: false }
  });
  ok(lateSummon.ok === false, 'no summoning during the Battle Phase');

  var justDeployed = await post('/api/action', {
    room: host.room, token: host.token,
    action: { type: 'attack', az: 1, tz: null }
  });
  ok(justDeployed.ok === false, 'a monster cannot attack the turn it is deployed');

  var main2 = await post('/api/action', { room: host.room, token: host.token, action: { type: 'phase' } });
  ok(main2.ok, 'the host can move to Main Phase 2');
  var main2View = await sync(host.room, host.token, main2.seq, true);
  eq(main2View.state.phase, 'main2', 'Main Phase 2 is the last phase');

  /* ---- hand-off ---- */
  var end = await post('/api/action', { room: host.room, token: host.token, action: { type: 'endTurn' } });
  ok(end.ok, 'the active player can end the turn');

  var guestTurn = await sync(host.room, guest.token, end.seq, true);
  eq(guestTurn.state.active, 'ai', 'the turn moves to the second device');
  eq(guestTurn.state.turn, 2, 'the turn counter advances');
  eq(guestTurn.state.phase, 'main', 'a new turn starts in Main Phase 1');

  var guestEnd = await post('/api/action', { room: host.room, token: guest.token, action: { type: 'endTurn' } });
  ok(guestEnd.ok, 'the second device can end its own turn');
  var hostTurn = await sync(host.room, host.token, guestEnd.seq, true);
  eq(hostTurn.state.active, 'player', 'the turn comes back');

  /* ---- long poll wakes on an action ---- */
  var startedAt = Date.now();
  var waiter = sync(host.room, guest.token, hostTurn.seq, false);
  await new Promise(function (r) { setTimeout(r, 80); });
  await post('/api/action', { room: host.room, token: host.token, action: { type: 'endTurn' } });
  var woke = await waiter;
  var took = Date.now() - startedAt;
  ok(took < 3000, 'a pending long poll resolves quickly (' + took + 'ms)');
  eq(woke.state.active, 'ai', 'the long poll carries the new state');

  console.log('\n  LAN: ' + pass + ' passed, ' + fail + ' failed.');
  server.close();
  process.exit(fail ? 1 : 0);
}

server.listen(0, '127.0.0.1', function () {
  base = 'http://127.0.0.1:' + server.address().port;
  run().catch(function (e) {
    console.error('  ERROR: ' + (e && e.stack || e));
    server.close();
    process.exit(1);
  });
});
