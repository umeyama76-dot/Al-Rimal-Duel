/* Headless tests + AI-vs-AI simulation.
 * Run: node tests/sim.js
 */
'use strict';

var path = require('path');
var NC = require(path.join(__dirname, '..', 'js', 'cards.js'));
var E = require(path.join(__dirname, '..', 'js', 'engine.js'));
var A = require(path.join(__dirname, '..', 'js', 'ai.js'));

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error('  FAIL: ' + msg); }
}
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + a + ', expected ' + b + ')'); }

function mon(id, pos) {
  var c = NC.CARDS[id];
  return {
    uid: Math.random(), id: id, name: c.name, level: c.level,
    atk: c.atk, def: c.def, attribute: c.attribute, race: c.race,
    art: c.art, effect: c.effect || null, text: c.text,
    position: pos || 'attack', faceDown: false, summonedTurn: -1,
    hasAttacked: false, positionChanged: false, mods: [],
    cargo: [], stackedTurn: -1, cargoUsed: false, cannotAttackTurn: -1
  };
}

function fresh(phase) {
  var d = E.createDuel();
  d.state.turn = 3;
  d.state.active = 'player';
  d.state.phase = phase || 'main';
  d.state.players.player.deck = [];
  d.state.players.ai.deck = [];
  d.state.players.player.hand = [];
  d.state.players.ai.hand = [];
  return d;
}

/* Curation guard: the owner's conditions (improvements.md section 0) must hold
 * for every card name and rules text. This list is the memory of those rules —
 * add a term here the moment a new banned word or theme is discovered. */
var banned = [
  /* divinity, shirk, polytheism */
  'god', 'deity', 'divine', 'shirk', 'tawhid', 'polythe', 'prophet', 'scripture',
  'idol', 'altar', 'shrine', 'temple', 'mosque', 'church', 'offering', 'pilgrim',
  'talisman', 'amulet', 'bless', 'sacred', 'holy',
  /* the unseen, magic, occult */
  'magic', 'sorcer', 'witch', 'wizard', 'spell', 'curse', 'hex', 'occult',
  'jinn', 'genie', 'demon', 'devil', 'satan', 'shaytan', 'angel', 'ghost',
  'zombie', 'undead', 'necromanc', 'ritual', 'incantation', 'invocation',
  'recitation', 'chant', 'amulet', 'trap',
  /* fortune-telling, fate, luck */
  'astrolog', 'horoscope', 'divination', 'augur', 'omen', 'fortune', 'destiny',
  'fate', 'luck', 'charm',
  /* money, chance, gambling */
  'gambl', 'dice', 'wager', 'betting', 'casino', 'loot', 'jackpot', 'usury',
  'riba', 'interest',
  /* food, drink, impure animals */
  'wine', 'beer', 'alcohol', 'drug', 'pork', 'pig', 'dog',
  /* violence, sexual content */
  'gore', 'blood', 'torture', 'nude', 'naked', 'sexual', 'slave',
  /* religious and occult symbols */
  'cross', 'pentagram', 'trinity', 'crucifix', 'crescent',
  /* sacrifice-shaped framing */
  'sacrifice', 'release', 'tribute'
];
/* Word-start matching, so 'chant' catches "chanting" but not "merchant", and
 * 'omen' catches "omen" but not "moment". */
var bannedPatterns = banned.map(function (w) {
  return { word: w, re: new RegExp('\\b' + w) };
});

/* ---------------- card pool audit ---------------- */
(function audit() {
  eq(NC.DECK.length, 40, 'starter deck is 40 cards');
  var ids = Object.keys(NC.CARDS);
  ok(ids.length >= 45, 'card pool has at least 45 cards');
  ids.forEach(function (id) {
    ok(!!NC.CARDS[id].name && !!NC.CARDS[id].type, 'card ' + id + ' has name/type');
  });
  NC.DECK.forEach(function (id) {
    ok(!!NC.CARDS[id], 'deck card exists: ' + id);
  });

  ids.forEach(function (id) {
    var blob = (NC.CARDS[id].name + ' ' + (NC.CARDS[id].text || '')).toLowerCase();
    bannedPatterns.forEach(function (p) {
      ok(!p.re.test(blob), 'card "' + id + '" avoids banned term "' + p.word + '"');
    });
  });
})();
/* ---------------- the audit itself ---------------- */
/* If these fail, the guard has stopped guarding. */
(function auditSelfTest() {
  function hits(text) {
    var blob = String(text).toLowerCase();
    return bannedPatterns.some(function (p) { return p.re.test(blob); });
  }
  ok(hits('Idol of the Dunes'), 'audit catches \"Idol\"');
  ok(hits('Chanting Sands'), 'audit catches \"Chanting\"');
  ok(hits('Luck Charm'), 'audit catches \"Luck\"');
  ok(hits('Temple Gate'), 'audit catches \"Temple\"');
  ok(hits('Ritual of the Moon'), 'audit catches \"Ritual\"');
  ok(!hits('Merchant Caravan'), 'audit allows \"Merchant\" (trade, not chant)');
  ok(!hits('Sand Golem'), 'audit allows ordinary card text');
})();
/* ---------------- battle math ---------------- */
(function battle() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox');   // 1700/1000
  d.state.players.ai.monsters[0] = mon('copper-falcon');   // 1300/900
  var r = d.attack('player', 0, 0);
  ok(r.ok, 'attack resolves');
  var attackEvent = d.events.filter(function (ev) { return ev.type === 'attack'; })[0];
  eq(attackEvent.targetPosition, 'attack', 'attack event records the defender position');
  ok(d.state.players.ai.monsters[0] === null, 'weaker attacker-position monster is destroyed');
  eq(d.state.players.ai.lp, E.LP_START - 400, 'difference is dealt as battle damage');
})();

(function positionEvent() {
  var d = fresh('main');
  d.state.players.player.monsters[0] = mon('bronze-ox');
  var r = d.changePosition('player', 0);
  ok(r.ok, 'position change resolves');
  var positionEvent = d.events.filter(function (ev) { return ev.type === 'position'; })[0];
  eq(positionEvent.position, 'defense', 'position event records the new position');
})();

(function defense() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox'); // 1700 atk
  var t = mon('granite-tortoise', 'defense');           // 0/2000
  d.state.players.ai.monsters[0] = t;
  d.attack('player', 0, 0);
  ok(d.state.players.ai.monsters[0] !== null, 'defender survives when ATK < DEF');
  eq(d.state.players.player.lp, E.LP_START - 300, 'attacker takes DEF-ATK damage');
  eq(d.state.players.ai.lp, E.LP_START, 'defender takes no damage');
})();

(function faceDownReveal() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox');
  var t = mon('granite-tortoise', 'defense');
  t.faceDown = true;
  d.state.players.ai.monsters[0] = t;
  d.attack('player', 0, 0);
  ok(t.faceDown === false, 'face-down monster is revealed when attacked');
})();

/* ---------------- summon rules (no sacrifice costs) ---------------- */
(function summonRules() {
  var d = fresh();
  d.state.players.player.hand.push({ id: 'desert-scout' });
  ok(d.summon('player', 0, 0).ok, 'normal summon succeeds');
  d.state.players.player.hand.push({ id: 'steppe-rider' });
  var r = d.summon('player', 0, 1);
  ok(r.ok === false, 'second summon in one turn is rejected');

  var d2 = fresh();
  d2.state.players.player.hand.push({ id: 'steel-colossus' });
  ok(d2.summon('player', 0, 0).ok, 'level 5 deploys without any cost');

  var d3 = fresh();
  d3.state.players.player.hand.push({ id: 'ironclad-fortress' });
  ok(d3.summon('player', 0, 1).ok, 'level 8 deploys without any cost');
  eq(d3.state.players.player.monsters[0], null, 'no monster was consumed to call it');

  var d4 = fresh('battle');
  d4.state.players.player.hand.push({ id: 'desert-scout' });
  var r4 = d4.summon('player', 0, 0);
  ok(r4.ok === false, 'cannot deploy during the Battle Phase');
})();

/* ---------------- sound module (no music, no files) ---------------- */
(function sfxModule() {
  var S = require('../js/sfx.js');
  ok(typeof S.play === 'function', 'sfx exposes play()');
  ok(typeof S.setVolume === 'function' && typeof S.setMuted === 'function', 'sfx exposes volume and mute');
  S.setVolume(2); eq(S.volume(), 1, 'volume is clamped to 1');
  S.setVolume(-3); eq(S.volume(), 0, 'volume is clamped to 0');
  S.setMuted(true); eq(S.muted(), true, 'mute flag sticks');
  S.play('attack'); S.play('nope-not-a-sound', { pan: -1 });
  ok(true, 'play() is safe with no AudioContext and unknown names');
  var names = S.names();
  ok(names.length >= 20, 'every effect is registered (' + names.length + ')');
  ok(names.indexOf('impact') >= 0 && names.indexOf('boss') >= 0 && names.indexOf('hover') >= 0,
    'the layered mix keeps impact, boss and hover');
  ok(names.indexOf('turn') >= 0 && names.indexOf('phase') >= 0, 'turn and phase cues exist');
  ['click','deploy','set','flip','draw','technique','buff','heal','attack','impact','block',
    'destroy','damage','win','lose','error','phase','turn'].forEach(function (n) {
    ok(names.indexOf(n) >= 0, 'effect ' + n + ' is available');
  });
  /* no music, ever: nothing in the effect list is a loop or a melody */
  ok(!names.some(function (n) { return /music|theme|song|chant|loop|melody/i.test(n); }),
    'the sound module ships no music');
  ok(names.indexOf('shuffle') >= 0, 'shuffle cue exists');
  S.setQuiet(true); S.play('deploy'); S.setQuiet(false);
  ok(true, 'quiet mode is safe');
  S.setMuted(false); S.setVolume(0.6);
})();

/* ---------------- field size: five zones per side ---------------- */
(function fiveZones() {
  var d = fresh();
  d.state.players.player.hand.push({ id: 'desert-scout' });
  ok(d.summon('player', 0, 4).ok, 'the fifth monster zone (index 4) is usable');
  eq(E.NORMAL_ZONES, 5, 'each side has five normal monster zones');
  eq(d.state.players.player.monsters.length, 6, 'the board carries five lanes plus the Extra Zone');
  eq(E.EXTRA_ZONE, 5, 'the Extra Zone is the sixth lane');
  eq(d.state.players.player.supports.length, 5, 'each side has five support zones');
  var d2 = fresh();
  d2.state.players.player.hand.push({ id: 'desert-scout' });
  ok(d2.summon('player', 0, 5).ok === false, 'a hand card cannot be deployed into the Extra Zone');
  var d3 = fresh();
  d3.state.players.player.hand.push({ id: 'shield-wall' });
  ok(d3.setResponse('player', 0, 4).ok, 'the fifth support zone (index 4) is usable');
  ok(d3.setResponse('player', 0, 4).ok === false, 'a taken support zone is refused');
})();

/* ---------------- extra deck ---------------- */
(function extraDeck() {
  var d = fresh();
  eq(d.state.players.player.extraDeck.length, 4, 'each side starts with four extra deck cards');
  eq(d.state.players.player.monsters[E.EXTRA_ZONE], null, 'the Extra Zone starts empty');
  ok(d.callExtra('player', 0).ok === false, 'a call is refused while the condition is not met');

  d.state.players.player.monsters[0] = mon('desert-scout');
  d.state.players.player.monsters[1] = mon('sand-golem');
  ok(d.canCallExtra('player', 0), 'two EARTH monsters satisfy the first call');
  ok(d.callExtra('player', 0).ok, 'the extra monster is called');
  ok(d.state.players.player.monsters[E.EXTRA_ZONE], 'it is placed in the Extra Zone');
  eq(d.state.players.player.monsters[E.EXTRA_ZONE].name, NC.CARDS['sandstorm-behemoth'].name, 'the right card came out');
  eq(d.state.players.player.extraDeck.length, 3, 'the card leaves the extra deck');
  ok(d.callExtra('player', 0).ok === false, 'only one monster is deployed per turn');

  var d2 = fresh();
  d2.state.players.player.monsters[0] = mon('desert-scout');
  d2.state.players.player.monsters[1] = mon('sand-golem');
  d2.advancePhase('player');
  ok(d2.callExtra('player', 0).ok === false, 'an extra call is refused in the Battle Phase');

  /* an extra-deck monster is not tied to the sixth lane any more */
  var d4 = fresh();
  d4.state.players.player.monsters[0] = mon('desert-scout');
  d4.state.players.player.monsters[1] = mon('sand-golem');
  ok(d4.callExtra('player', 0, 3).ok, 'an extra monster can be called into a free normal lane');
  ok(!!d4.state.players.player.monsters[3], 'it lands in the lane that was chosen');
  ok(d4.state.players.player.monsters[E.EXTRA_ZONE] === null, 'the extra seat stays empty');

  var d5 = fresh();
  d5.state.players.player.monsters[0] = mon('desert-scout');
  d5.state.players.player.monsters[1] = mon('sand-golem');
  ok(typeof d5.validateExtraCall('player', 0, 0) === 'string', 'an occupied lane is refused');
  ok(d5.validateExtraCall('player', 0, 2) === null, 'a free lane is accepted');
  eq(d5.callZones('player').length, 4, 'every empty lane and the extra seat are offered');

  var d7 = fresh();
  ['desert-scout', 'sand-golem', 'canyon-ram', 'copper-falcon', 'granite-tortoise', 'lamp-keeper']
    .forEach(function (id, i) { d7.state.players.player.monsters[i] = mon(id); });
  ok(d7.canCallExtra('player', 0) === false, 'a full board refuses the call');
  ok(typeof d7.validateExtraCall('player', 0) === 'string', 'and says why');

  /* the Extra Zone monster is a normal battle object */
  var d3 = fresh('battle');
  d3.state.players.player.monsters[E.EXTRA_ZONE] = mon('steel-colossus'); // 2600
  d3.state.players.ai.monsters[0] = mon('desert-scout'); // 1200
  ok(d3.attack('player', E.EXTRA_ZONE, 0).ok, 'the extra zone monster can attack');
  eq(d3.state.players.ai.monsters[0], null, 'its target is destroyed');
})();

/* ---------------- phases ---------------- */
(function phases() {
  var d = fresh();
  eq(d.state.phase, 'main', 'a turn starts in Main Phase 1');
  eq(d.phaseName(), 'الدور الرئيسي 1', 'phase name is reported');

  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.state.players.ai.monsters[0] = mon('desert-scout');
  ok(d.attack('player', 0, 0).ok === false, 'attacking in Main Phase 1 is rejected');

  ok(d.advancePhase('player').ok, 'Main Phase 1 -> Battle Phase');
  eq(d.state.phase, 'battle', 'phase advanced to battle');
  ok(d.attack('player', 0, 0).ok, 'attacking is allowed in the Battle Phase');
  ok(d.advancePhase('player').ok, 'Battle Phase -> Main Phase 2');
  eq(d.state.phase, 'main2', 'phase advanced to main 2');
  ok(d.advancePhase('player').ok === false, 'Main Phase 2 is the last phase');

  var d2 = fresh('battle');
  ok(d2.changePosition('player', 0).ok === false, 'position changes are rejected in the Battle Phase');
  ok(d2.setResponse('player', 0, 0).ok === false, 'setting a Response is rejected in the Battle Phase');

  d2.endTurn();
  eq(d2.state.phase, 'main', 'the next turn starts in Main Phase 1 again');
})();

/* ---------------- responses ---------------- */
(function responsesAreManual() {
  var d = fresh('battle');
  d.state.players.ai.supports[0] = {
    uid: 1, id: 'shield-wall', name: 'Shield Wall', effect: 'negateAttack', text: '', faceDown: true
  };
  d.state.players.player.monsters[0] = mon('bronze-ox');
  var r = d.attack('player', 0, null);
  ok(r.ok && r.pending, 'the attack is declared and waits for a Response');
  ok(!!d.state.window, 'a Response window opens');
  eq(d.state.window.side, 'ai', 'the window belongs to the defender');
  ok(!d.state.battleEnded, 'nothing happens until the owner decides');
  eq(d.state.players.ai.lp, E.LP_START, 'no damage was dealt yet');

  ok(d.advancePhase('player').ok === false, 'phases are frozen while a Response is pending');
  ok(d.summon('player', 0, 1).ok === false, 'nothing else may be played while a Response is pending');
  ok(d.passWindow('player').ok === false, 'the attacker cannot close the defender\'s window');
  ok(d.activateWindow('player', 0).ok === false, 'the attacker cannot use the defender\'s card');

  var slot = d.state.window.options[0].slot;
  ok(d.activateWindow('ai', slot).ok, 'the owner activates it');
  ok(d.state.battleEnded, 'Shield Wall ends the Battle Phase');
  eq(d.state.phase, 'main2', 'the game moves to Main Phase 2 after the Battle Phase ends');
  ok(!d.state.window, 'the window is closed');
})();

(function holdingATrap() {
  var d = fresh('battle');
  d.state.players.ai.supports[0] = { uid: 1, id: 'shield-wall', name: 'Shield Wall', effect: 'negateAttack', text: '', faceDown: true };
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.attack('player', 0, null);
  ok(d.passWindow('ai').ok, 'the defender may hold');
  ok(!d.state.battleEnded, 'the attack goes through when the trap is held');
  eq(d.state.players.ai.lp, E.LP_START - 1700, 'direct damage lands');
  ok(d.state.players.ai.supports[0] !== null, 'the held Response stays face-down');
  eq(d.state.players.ai.archive.length, 0, 'nothing was sent to the Archive');
})();

(function warningCry() {
  var d = fresh();
  d.state.players.ai.supports[0] = { uid: 1, id: 'warning-cry', name: 'Warning Cry', effect: 'destroyBigSummon', text: '', faceDown: true };
  d.state.players.player.monsters[0] = mon('desert-scout');
  d.state.players.player.hand.push({ id: 'cedar-giant' }); // 2000 ATK
  ok(d.summon('player', 0, 1).ok, 'the summon resolves');
  ok(!!d.state.window, 'a big summon opens a window');
  d.passWindow('ai');
  ok(d.state.players.player.monsters[1] !== null, 'holding lets the monster stay');

  var d2 = fresh();
  d2.state.players.ai.supports[0] = { uid: 1, id: 'warning-cry', name: 'Warning Cry', effect: 'destroyBigSummon', text: '', faceDown: true };
  d2.state.players.player.monsters[0] = mon('desert-scout');
  d2.state.players.player.hand.push({ id: 'cedar-giant' });
  d2.summon('player', 0, 1);
  ok(d2.activateWindow('ai', d2.state.window.options[0].slot).ok, 'the owner may activate it');
  ok(d2.state.players.player.monsters[1] === null, 'Warning Cry destroys a 1800+ ATK summon');
})();

/* ---------------- tempo rules ---------------- */
(function tempoRules() {
  var d = fresh();
  d.state.players.player.hand = [{ id: 'sand-golem' }, { id: 'sand-golem' }];
  ok(d.canSummonMore('player'), 'a duelist may deploy on a fresh turn');
  ok(d.summon('player', 0, 0).ok, 'the first call works');
  ok(!d.canSummonMore('player'), 'only one deployment per turn');
  ok(d.summon('player', 0, 1).ok === false, 'a second call is refused');

  var d2 = fresh();
  d2.state.turn = 2;
  d2.state.active = 'ai';
  d2.state.players.ai.hand = [{ id: 'sand-golem' }, { id: 'sand-golem' }, { id: 'sand-golem' }];
  ok(d2.summon('ai', 0, 0).ok, 'the second duelist opens with a call');
  ok(d2.canSummonMore('ai'), 'their opening turn allows a second call');
  ok(d2.summon('ai', 0, 1).ok, 'the second opening call works');
  ok(!d2.canSummonMore('ai'), 'but not a third');
  ok(d2.summon('ai', 0, 2).ok === false, 'a third call is refused');

  var d3 = fresh('battle');
  d3.state.players.player.monsters[1] = mon('bronze-ox', 'attack');
  d3.state.players.player.monsters[1].summonedTurn = 0;
  d3.state.players.ai.monsters[0] = mon('sand-golem', 'attack');
  d3.state.players.ai.monsters[0].summonedTurn = d3.state.turn;
  var r = d3.attack('player', 1, 0);
  ok(r.ok === false, 'a monster deployed this turn cannot be attacked');
  d3.state.players.ai.monsters[0].summonedTurn = 0;
  ok(d3.attack('player', 1, 0).ok, 'it can be attacked the next turn');

  var d4 = fresh('battle');
  d4.state.players.player.monsters[0] = mon('bronze-ox', 'attack');
  d4.state.players.player.monsters[0].summonedTurn = 0;
  d4.state.players.player.monsters[1] = mon('sand-golem', 'attack');
  d4.state.players.player.monsters[1].summonedTurn = 0;
  ok(d4.attack('player', 0, null).ok, 'one direct attack is allowed');
  ok(d4.attack('player', 1, null).ok === false, 'a second direct attack is refused');
})();

(function techniqueWindow() {
  var d = fresh();
  d.state.players.player.hand.push({ id: 'field-repair' });
  d.state.players.ai.supports[0] = { uid: 1, id: 'rapid-response', name: 'Rapid Response', effect: 'negateTechnique', text: '', faceDown: true };
  var r = d.activateTechnique('player', 0, null);
  ok(r.ok && r.pending, 'a Technique waits for a Response window');
  eq(d.state.window.trigger, 'technique', 'the window is a technique window');
  eq(d.state.players.player.hand.length, 0, 'the card leaves the hand while the window is open');
  eq(d.state.players.player.lp, E.LP_START, 'nothing has resolved yet');
  d.passWindow('ai');
  ok(d.state.players.player.lp > E.LP_START, 'holding lets the Technique resolve');
  eq(d.state.players.player.archive.length, 1, 'the played card is archived');

  var d2 = fresh();
  d2.state.players.player.hand.push({ id: 'field-repair' });
  d2.state.players.ai.supports[0] = { uid: 1, id: 'rapid-response', name: 'Rapid Response', effect: 'negateTechnique', text: '', faceDown: true };
  d2.activateTechnique('player', 0, null);
  ok(d2.activateWindow('ai', d2.state.window.options[0].slot).ok, 'the opponent may negate it');
  eq(d2.state.players.player.lp, E.LP_START, 'the negated Technique does nothing');
  eq(d2.state.players.player.archive.length, 1, 'the negated card still goes to the Archive');
})();

(function mirrorShield() {
  var d = fresh('battle');
  d.state.players.ai.supports[0] = { uid: 1, id: 'mirror-shield', name: 'Mirror Shield', effect: 'reflectDamage', text: '', faceDown: true };
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.attack('player', 0, null);
  eq(d.state.window.trigger, 'battleDamage', 'battle damage opens its own window');
  ok(d.activateWindow('ai', d.state.window.options[0].slot).ok, 'the defender activates it');
  eq(d.state.players.ai.lp, E.LP_START, 'Mirror Shield prevents the damage');
  eq(d.state.players.player.lp, E.LP_START - 1700, 'Mirror Shield reflects it back');
})();

(function openRoad() {
  var d = fresh();
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.state.players.ai.monsters[0] = mon('granite-tortoise', 'defense');
  d.state.players.player.hand.push({ id: 'open-road' });
  ok(d.activateTechnique('player', 0, null).ok, 'Open Road resolves in Main Phase 1');
  ok(d.attack('player', 0, null).ok === false, 'still no attack outside the Battle Phase');
  d.advancePhase('player');
  ok(d.attack('player', 0, null).ok, 'direct attack allowed after Open Road');
  eq(d.state.players.ai.lp, E.LP_START - 1700, 'direct damage applied');
})();

(function regroupReturnsToHand() {
  var d = fresh();
  d.state.players.player.monsters[0] = mon('desert-scout');
  d.state.players.player.deck = ['bronze-ox', 'steppe-rider'];
  d.state.players.player.hand.push({ id: 'regroup' });
  ok(d.activateTechnique('player', 0, { side: 'player', zone: 0 }).ok, 'Regroup resolves');
  eq(d.state.players.player.monsters[0], null, 'the monster left the field');
  eq(d.state.players.player.hand.length, 3, 'the monster went back to hand and 2 cards were drawn');
  eq(d.state.players.player.hand[0].id, 'desert-scout', 'Regroup returns the monster, it is not destroyed');
})();

/* ---------------- deck out ---------------- */
(function deckOut() {
  var d = fresh();
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.state.players.ai.deck = [];
  d.endTurn();
  eq(d.state.winner, 'player', 'empty deck on draw loses the duel');
})();

/* ---------------- card-specific rules ---------------- */
(function indestructible() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('mountain-titan');       // 2700 ATK
  d.state.players.ai.monsters[0] = mon('ironclad-fortress');       // 2500/3000
  d.attack('player', 0, 0);
  ok(d.state.players.ai.monsters[0] !== null, 'Ironclad Fortress survives battle');
  eq(d.state.players.ai.lp, E.LP_START - 200, 'battle damage still applies to an indestructible monster');
})();

(function thornVinesDefense() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('canyon-ram');           // 1400 ATK
  d.state.players.ai.monsters[0] = mon('thorn-vines', 'defense');  // 700/1500
  d.attack('player', 0, 0);
  eq(d.state.players.player.lp, E.LP_START - 600, 'Thorn Vines weakens attackers in Defense Position too');
})();

(function salvageCrane() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.state.players.ai.monsters[0] = mon('salvage-crane');           // 1100 ATK
  d.state.players.ai.deck = ['desert-scout', 'desert-scout'];
  d.attack('player', 0, 0);
  eq(d.state.players.ai.hand.length, 1, 'Salvage Crane draws when destroyed by battle');
})();

(function supplyDropBattleOnly() {
  var d = fresh();
  d.state.players.player.supports[0] = {
    uid: 9, id: 'supply-drop', name: 'Supply Drop', effect: 'drawOnOwnDestroy', text: '', faceDown: true
  };
  d.state.players.player.deck = ['steel-colossus'];
  d.state.players.player.monsters[0] = mon('desert-scout');
  d.destroyMonster('player', 0, 'effect');
  eq(d.state.players.player.hand.length, 0, 'Supply Drop does not trigger on effect destruction');
  ok(d.state.players.player.supports[0] !== null, 'Supply Drop stays set after an effect destruction');
  d.state.players.player.monsters[0] = mon('desert-scout');
  d.destroyMonster('player', 0, 'battle');
  ok(!!d.state.window, 'a battle destruction opens its own window');
  d.passWindow('player');
  eq(d.state.players.player.hand.length, 0, 'holding draws nothing');
  var d2 = fresh();
  d2.state.players.player.deck = ['desert-scout'];
  d2.state.players.player.supports[0] = { uid: 9, id: 'supply-drop', name: 'Supply Drop', effect: 'drawOnOwnDestroy', text: '', faceDown: true };
  d2.state.players.player.monsters[0] = mon('desert-scout');
  d2.destroyMonster('player', 0, 'battle');
  d2.activateWindow('player', d2.state.window.options[0].slot);
  eq(d2.state.players.player.hand.length, 1, 'Supply Drop draws when its owner activates it');
})();


/* ---------------- Load Stack ---------------- */
(function loadStack() {
  var d = fresh();
  d.state.players.player.monsters[0] = mon('bronze-ox');          // Lv4, cargoBurn
  d.state.players.player.monsters[1] = mon('granite-tortoise');   // Lv4
  ok(!d.validateStack('player', 0, 1), 'two monsters of the same Level may form a stack');
  ok(d.stackMonsters('player', 0, 1).ok, 'the stack forms');
  eq(d.state.players.player.monsters[1], null, 'the covered monster leaves its zone');
  eq(d.state.players.player.monsters[0].cargo.length, 1, 'the covered card becomes cargo');
  eq(d.state.players.player.monsters[0].name, NC.CARDS['bronze-ox'].name, 'the chosen card stays on top');

  d.state.players.player.monsters[2] = mon('sand-golem');
  d.state.players.player.monsters[3] = mon('canyon-ram');
  ok(d.validateStack('player', 2, 3), 'only one stack may be built per turn');

  d.state.phase = 'battle';
  ok(d.validateAttack('player', 0, null), 'a stack cannot attack the turn it is formed');

  d.state.phase = 'main';
  var before = d.state.players.ai.lp;
  ok(d.spendCargo('player', 0).ok, 'the cargo can be spent');
  eq(d.state.players.ai.lp, before - 500, 'Bronze Ox cargo deals 500 damage');
  eq(d.state.players.player.archive.length, 1, 'the spent cargo goes to the Archive');
  ok(d.validateSpendCargo('player', 0), 'cargo is spent only once');

  var d2 = fresh();
  d2.state.players.player.monsters[0] = mon('bronze-ox');
  d2.state.players.player.monsters[1] = mon('granite-tortoise');
  d2.stackMonsters('player', 0, 1);
  d2.destroyMonster('player', 0, 'effect');
  eq(d2.state.players.player.archive.length, 1, 'only the top card is archived');
  var cargoBack = null;
  d2.state.players.player.monsters.forEach(function (m) { if (m && m.name === NC.CARDS['granite-tortoise'].name) cargoBack = m; });
  ok(!!cargoBack, 'the cargo is redeployed instead of destroyed');
  eq(cargoBack && cargoBack.position, 'defense', 'the redeployed cargo stands in Defense Position');

  var d3 = fresh();
  d3.state.players.player.monsters[0] = mon('bronze-ox');
  d3.state.players.player.monsters[1] = mon('granite-tortoise');
  d3.stackMonsters('player', 0, 1);
  ok(d3.unstackMonster('player', 0).ok, 'a stack can be split again');
  eq(d3.state.players.player.monsters[0].cargo.length, 0, 'the top card is alone again');
  ok(d3.state.players.player.monsters[1] && d3.state.players.player.monsters[1].name === NC.CARDS['granite-tortoise'].name,
    'the cargo returns to a zone of its own');

  var d4 = fresh();
  d4.state.players.player.monsters[0] = mon('bronze-ox');      // Lv4
  d4.state.players.player.monsters[1] = mon('desert-scout');   // Lv3
  ok(d4.validateStack('player', 0, 1), 'a stack needs two monsters of the same Level');

  var d5 = fresh('battle');
  d5.state.players.player.monsters[0] = mon('bronze-ox');
  d5.state.players.player.monsters[1] = mon('granite-tortoise');
  ok(d5.validateStack('player', 0, 1), 'a stack is built in a Main Phase only');
})();

/* ---------------- Caravan Line ---------------- */
(function caravanLine() {
  var d = fresh();
  d.state.players.player.monsters[0] = mon('bronze-ox');          // EARTH
  d.state.players.player.monsters[1] = mon('granite-tortoise');   // EARTH
  d.state.players.player.hand = [{ id: 'canyon-ram' }];           // EARTH
  ok(d.canCaravan('player', 0), 'the line opens when two monsters share an Attribute');
  ok(d.callCaravan('player', 0, 2).ok, 'the caravan call resolves');
  eq(d.state.players.player.monsters[2] && d.state.players.player.monsters[2].name, NC.CARDS['canyon-ram'].name,
    'the hand monster arrives for free');
  eq(d.state.players.player.hasSummoned, false, 'the normal deployment is still available');
  eq(d.state.players.player.monsters[0].cannotAttackTurn, d.state.turn, 'the matching pair holds position');
  d.state.phase = 'battle';
  ok(d.validateAttack('player', 0, null), 'a caravan partner cannot attack that turn');
  d.state.phase = 'main';
  d.state.players.player.hand = [{ id: 'sand-golem' }];
  ok(d.validateCaravan('player', 0, 3), 'only one caravan call per turn');

  var d2 = fresh();
  d2.state.players.player.monsters[0] = mon('steppe-rider');    // WIND
  d2.state.players.player.monsters[1] = mon('copper-falcon');   // WIND
  d2.state.players.player.hand = [{ id: 'harbor-crane' }];      // WATER
  ok(d2.validateCaravan('player', 0, 2), 'the called monster must share the Attribute');

  var d3 = fresh();
  d3.state.players.player.monsters[0] = mon('steppe-rider');    // WIND
  d3.state.players.player.monsters[1] = mon('bronze-ox');       // EARTH
  d3.state.players.player.hand = [{ id: 'copper-falcon' }];     // WIND
  ok(d3.validateCaravan('player', 0, 2), 'one matching monster is not enough');
})();

/* ---------------- Beacon marks ---------------- */
(function beaconMarks() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox');        // 1700 ATK
  d.state.players.ai.monsters[0] = mon('copper-falcon');        // 1300 ATK
  eq(d.marksOf('player'), 0, 'no marks before the battle');
  d.attack('player', 0, 0);
  eq(d.marksOf('player'), 1, 'destroying a monster in battle earns a mark');
  eq(d.marksOf('ai'), 0, 'a destroyed monster earns nothing');

  var d2 = fresh('battle');
  d2.state.players.player.monsters[0] = mon('river-turtle', 'defense');  // 1500 DEF
  d2.state.players.ai.monsters[0] = mon('desert-scout');        // 1200 ATK
  d2.state.active = 'ai';
  d2.attack('ai', 0, 0);
  eq(d2.marksOf('player'), 1, 'a defender that survives an attack earns a mark');

  var d3 = fresh();
  d3.state.players.player.hand = [{ id: 'supply-caravan' }];
  d3.state.players.player.deck = ['desert-scout', 'desert-scout'];
  d3.activateTechnique('player', 0, null);
  eq(d3.marksOf('player'), 1, 'a resolved Technique earns a mark');

  d3.addMark('player', 'test'); d3.addMark('player', 'test'); d3.addMark('player', 'test');
  eq(d3.marksOf('player'), 3, 'marks stop at three');

  var d4 = fresh();
  d4.state.marks.player = 3;
  d4.state.players.player.hand = [{ id: 'desert-scout' }];
  ok(d4.validateBeacon('player', 0, 1), 'only a Beacon monster answers the marks');
  d4.state.players.player.hand = [{ id: 'lamp-keeper' }];
  ok(!d4.validateBeacon('player', 0, 1), 'three marks call a Beacon monster');
  ok(d4.callBeacon('player', 0, 1).ok, 'the Beacon call resolves');
  eq(d4.marksOf('player'), 0, 'the call spends all three marks');
  eq(d4.state.players.player.hasSummoned, false, 'a Beacon call leaves the deployment free');
  ok(d4.state.players.player.monsters[1] && d4.state.players.player.monsters[1].name === NC.CARDS['lamp-keeper'].name,
    'the Beacon monster is on the field');

  d4.state.marks.player = 3;
  d4.state.players.player.hand = [{ id: 'road-marshal' }];
  ok(d4.validateBeacon('player', 0, 2), 'only one Beacon call per turn');

  /* a call in the Battle Phase is legal, and marks survive the turn change */
  var d5 = fresh('battle');
  d5.state.marks.player = 3;
  d5.state.players.player.hand = [{ id: 'signal-tower' }];
  ok(!d5.validateBeacon('player', 0, 1), 'a Beacon call is allowed in the Battle Phase');

  var d6 = fresh();
  d6.state.marks.ai = 2;
  d6.endTurn();
  eq(d6.marksOf('ai'), 2, 'marks do not reset when the turn passes');

  var d7 = fresh();
  d7.state.marks.player = 2;
  d7.state.players.player.hand = [{ id: 'lamp-keeper' }];
  ok(d7.validateBeacon('player', 0, 1), 'two marks are not enough for a Beacon call');
})();

/* ---------------- Exchange ---------------- */
(function exchange() {
  var d = fresh();
  d.state.turn = 5;
  var P = d.state.players.player;
  P.hand = [{ id: 'desert-scout' }, { id: 'copper-falcon' }, { id: 'sunforge-champion' }];
  eq(d.exchangeSum('player', 0, 1), 6, 'two Levels add up for a trade');
  eq(d.exchangePairs('player', 2).length, 1, 'one pair trades into the Level 6 monster');
  ok(d.canExchange('player', 2), 'the exchange is offered');
  ok(!d.validateExchange('player', 2, 0, 0, 1), 'two cards that add up can trade for it');
  var deckBefore = P.deck.length;
  ok(d.callExchange('player', 2, 0, 0, 1).ok, 'the exchange resolves');
  eq(P.monsters[0] && P.monsters[0].name, NC.CARDS['sunforge-champion'].name, 'the called monster takes the zone');
  eq(P.deck.length, deckBefore + 2, 'both traded cards go under the deck');
  eq(P.deck[P.deck.length - 1], 'copper-falcon', 'the traded cards land on the deck bottom');
  eq(P.hand.length, 0, 'all three cards leave the hand');
  ok(P.hasSummoned === true, 'an exchange uses the deployment for the turn');

  var d2 = fresh();
  d2.state.turn = 5;
  var Q = d2.state.players.player;
  Q.hand = [{ id: 'desert-scout' }, { id: 'copper-falcon' }, { id: 'mountain-titan' }];
  ok(d2.validateExchange('player', 2, 0, 0, 1), 'Levels that do not add up are refused');
  Q.hand = [{ id: 'desert-scout' }, { id: 'copper-falcon' }, { id: 'sunforge-champion' }];
  ok(d2.validateExchange('player', 2, 0, 0, 0), 'the same card cannot be traded twice');
  ok(d2.validateExchange('player', 2, 0, 0, 2), 'the called monster is not part of the trade');
  d2.state.players.player.monsters[1] = mon('bronze-ox');
  ok(d2.validateExchange('player', 2, 1, 0, 1), 'the called monster needs a free zone');
  d2.state.players.player.monsters[1] = null;
  Q.hand = [{ id: 'desert-scout' }, { id: 'supply-caravan' }, { id: 'sunforge-champion' }];
  ok(d2.validateExchange('player', 2, 0, 0, 1), 'a Technique has no Level to trade');
  Q.hand = [{ id: 'desert-scout' }, { id: 'copper-falcon' }, { id: 'sunforge-champion' }];
  d2.state.players.player.hasSummoned = true;
  ok(d2.validateExchange('player', 2, 0, 0, 1), 'the exchange needs the deployment free');
  d2.state.players.player.hasSummoned = false;
  d2.state.phase = 'battle';
  ok(d2.validateExchange('player', 2, 0, 0, 1), 'an exchange waits for a Main Phase');
})();

/* ---------------- Lane Route ---------------- */
(function laneRoute() {
  var d = fresh('battle');
  d.state.players.player.monsters[0] = mon('bronze-ox');
  d.state.players.ai.monsters[1] = mon('copper-falcon');
  d.attack('player', 0, 1);
  eq(d.routeOf('player', 0), 0, 'an attack outside its own lane earns no route');

  var d2 = fresh('battle');
  d2.state.players.player.monsters[2] = mon('bronze-ox');
  d2.state.players.ai.monsters[2] = mon('copper-falcon');
  d2.attack('player', 2, 2);
  eq(d2.routeOf('player', 2), 2, 'destroying the monster in your lane adds two route');

  var d3 = fresh('battle');
  d3.state.players.player.monsters[1] = mon('desert-scout');
  d3.state.players.ai.monsters[1] = mon('river-turtle', 'defense');
  d3.attack('player', 1, 1);
  eq(d3.routeOf('player', 1), 1, 'a lane attack that fails still adds one route');

  var d4 = fresh('battle');
  d4.state.players.player.monsters[3] = mon('bronze-ox');
  d4.state.players.ai.monsters[3] = mon('river-turtle', 'defense');
  d4.attack('player', 3, 3);
  eq(d4.routeOf('player', 3), 2, 'the lane gains two points from the attack');
  d4.destroyMonster('player', 3, 'effect');
  eq(d4.routeOf('player', 3), 2, 'the route stays when the monster in the lane is lost');

  var d5 = fresh();
  d5.state.routes.player[0] = 3;
  d5.state.players.player.hand = [{ id: 'bronze-ox' }, { id: 'desert-scout' }];
  ok(!d5.validateRoute('player', 0, 0), 'three route points in a free lane allow a call');
  ok(d5.callRoute('player', 0, 0).ok, 'the lane call resolves');
  eq(d5.routeOf('player', 0), 0, 'the lane resets after the call');
  eq(d5.state.players.player.monsters[0] && d5.state.players.player.monsters[0].name, NC.CARDS['bronze-ox'].name,
    'the called monster lands in that lane');
  eq(d5.state.players.player.hasSummoned, false, 'a lane call leaves the deployment free');
  d5.state.routes.player[1] = 3;
  ok(d5.validateRoute('player', 0, 1), 'only one lane call per turn');

  var d6 = fresh();
  d6.state.routes.player[0] = 2;
  d6.state.players.player.hand = [{ id: 'bronze-ox' }];
  ok(d6.validateRoute('player', 0, 0), 'two route points are not enough');
  d6.state.routes.player[0] = 3;
  d6.state.players.player.monsters[0] = mon('copper-falcon');
  ok(d6.validateRoute('player', 0, 0), 'an occupied lane cannot be called into');
  d6.state.players.player.monsters[0] = null;
  d6.state.phase = 'battle';
  ok(d6.validateRoute('player', 0, 0), 'a lane call waits for a Main Phase');
  d6.state.phase = 'main';
  d6.state.players.player.hand = [{ id: 'supply-caravan' }];
  ok(d6.validateRoute('player', 0, 0), 'only a monster can follow a lane');
  d6.state.players.player.hand = [{ id: 'desert-scout' }];
  ok(d6.validateRoute('player', 0, 5), 'there is no sixth lane');
})();

/* ---------------- Balance Call ---------------- */
(function balance() {
  var d = fresh();
  d.state.turn = 5;
  var p = d.state.players.player;
  p.monsters[0] = mon('desert-scout');
  p.monsters[1] = mon('copper-falcon');
  p.monsters[0].summonedTurn = 1;
  p.monsters[1].summonedTurn = 1;
  p.hand = [{ id: 'sunforge-champion' }];
  eq(d.balancePairs('player', 0).length, 1, 'one pair of Levels adds up to Level 6');
  ok(d.canBalance('player', 0), 'the Balance call is offered');
  ok(!d.validateBalance('player', 0, 2, 0, 1), 'two monsters whose Levels add up can call it');
  ok(d.callBalance('player', 0, 2, 0, 1).ok, 'the Balance call resolves');
  eq(p.monsters[2] && p.monsters[2].name, NC.CARDS['sunforge-champion'].name, 'the called monster takes the free zone');
  eq(p.monsters[0].name, NC.CARDS['desert-scout'].name, 'the first partner stays on the field');
  eq(p.monsters[1].name, NC.CARDS['copper-falcon'].name, 'the second partner stays on the field');
  eq(p.monsters[0].balancedTurn, 5, 'the first partner is marked balanced');
  eq(p.monsters[1].balancedTurn, 5, 'the second partner is marked balanced');
  d.state.phase = 'battle';
  ok(d.validateAttack('player', 0, null), 'a balanced partner cannot attack');
  d.state.phase = 'main2';
  ok(d.changePosition('player', 0).ok === false, 'a balanced partner cannot change position');
  d.state.phase = 'main';
  ok(d.validateBalance('player', 0, 3, 0, 1), 'only one Balance call per turn');
  var d2 = fresh();
  d2.state.turn = 5;
  var q = d2.state.players.player;
  q.monsters[0] = mon('desert-scout');
  q.monsters[1] = mon('copper-falcon');
  q.monsters[0].summonedTurn = 1;
  q.monsters[1].summonedTurn = 1;
  q.hand = [{ id: 'mountain-titan' }];
  ok(d2.validateBalance('player', 0, 2, 0, 1), 'Levels that do not add up are refused');
  ok(d2.validateBalance('player', 0, 0, 0, 1), 'the called monster needs a free zone');
  ok(d2.validateBalance('player', 0, 2, 0, 0), 'one monster cannot be both partners');
  d2.state.phase = 'battle';
  ok(d2.validateBalance('player', 0, 2, 0, 1), 'a Balance call waits for a Main Phase');
  d2.state.phase = 'main';
  d2.state.players.player.monsters[1].faceDown = true;
  ok(d2.validateBalance('player', 0, 2, 0, 1), 'a face-down monster cannot be a partner');
  d2.state.players.player.monsters[1].faceDown = false;
  d2.state.players.player.hand = [{ id: 'sunforge-champion' }];
  d2.callBalance('player', 0, 2, 0, 1);
  d2.state.turn = 6;
  d2.state.active = 'player';
  d2.state.phase = 'battle';
  ok(!d2.validateAttack('player', 0, null), 'the partners may attack from the next turn');
})();

/* ---------------- Growth ---------------- */
(function growth() {
  var d = fresh();
  d.state.turn = 5;
  d.state.players.player.monsters[0] = mon('desert-scout');
  d.state.players.player.monsters[0].summonedTurn = 4;
  d.state.players.player.hand = [{ id: 'saber-captain' }];
  ok(!d.validateUpgrade('player', 0, 0), 'a monster that lasted a turn can be upgraded');
  ok(d.canUpgrade('player', 0), 'the upgrade is visible to the UI');
  ok(d.upgradeMonster('player', 0, 0).ok, 'the upgrade resolves');
  var top = d.state.players.player.monsters[0];
  eq(top.name, NC.CARDS['saber-captain'].name, 'the evolution takes the zone');
  eq(top.cargo.length, 1, 'the base card slides under as cargo');
  eq(top.cargo[0].name, NC.CARDS['desert-scout'].name, 'the cargo is the base card');
  eq(top.summonedTurn, d.state.turn, 'the upgrade arrives this turn');
  d.state.phase = 'battle';
  ok(d.validateAttack('player', 0, null), 'an upgraded monster cannot attack the turn it appears');

  var d2 = fresh();
  d2.state.turn = 5;
  d2.state.players.player.monsters[0] = mon('desert-scout');
  d2.state.players.player.monsters[0].summonedTurn = 5;
  d2.state.players.player.hand = [{ id: 'saber-captain' }];
  ok(d2.validateUpgrade('player', 0, 0), 'a monster deployed this turn cannot be upgraded');

  var d3 = fresh();
  d3.state.turn = 5;
  d3.state.players.player.monsters[0] = mon('desert-scout');
  d3.state.players.player.monsters[0].summonedTurn = 4;
  d3.state.players.player.hand = [{ id: 'bronze-ox' }];
  ok(d3.validateUpgrade('player', 0, 0), 'the upgrade needs its named card in hand');

  var d4 = fresh();
  d4.state.players.player.monsters[0] = mon('bronze-ox');
  ok(!d4.upgradeTarget('player', 0), 'a monster without an upgrade has no target');

  var d5 = fresh('battle');
  d5.state.players.player.monsters[0] = mon('desert-scout');
  d5.state.players.player.monsters[0].summonedTurn = 1;
  d5.state.players.player.hand = [{ id: 'saber-captain' }];
  ok(d5.validateUpgrade('player', 0, 0), 'the upgrade waits for a Main Phase');

  var d6 = fresh();
  d6.state.turn = 5;
  d6.state.players.player.monsters[0] = mon('desert-scout');
  d6.state.players.player.monsters[0].summonedTurn = 4;
  d6.state.players.player.hand = [{ id: 'saber-captain' }];
  d6.upgradeMonster('player', 0, 0);
  d6.destroyMonster('player', 0, 'effect');
  var base = null;
  d6.state.players.player.monsters.forEach(function (m) { if (m && m.name === NC.CARDS['desert-scout'].name) base = m; });
  ok(!!base, 'the base card is redeployed when the upgrade is destroyed');
  eq(base && base.position, 'defense', 'the redeployed base stands in Defense Position');
})();

/* ---------------- full AI vs AI games ---------------- */
(function simulate() {
  var games = 300, wins = { player: 0, ai: 0, none: 0 }, turns = [], maxActions = 0;
  for (var g = 0; g < games; g++) {
    var d = E.createDuel();
    d.start();
    var steps = 0, actions = 0;
    while (!d.state.winner && steps++ < 800) {
      var s = A.step(d, d.state.window ? d.state.window.side : d.state.active);
      if (s.kind === 'action') actions++;
      if (s.result && s.result.ok === false) {
        throw new Error('simulation produced an illegal action: ' + JSON.stringify(s.action) +
          ' -> ' + s.result.error);
      }
      d.events.length = 0;
    }
    if (steps >= 800) throw new Error('game did not terminate within 800 steps');
    wins[d.state.winner || 'none']++;
    turns.push(d.state.turn);
    maxActions = Math.max(maxActions, actions);
  }
  ok(wins.none === 0, 'all simulated games reached a winner');
  turns.sort(function (a, b) { return a - b; });
  console.log('\n  Simulations: ' + games + ' games');
  console.log('  Wins: player ' + wins.player + ' / ai ' + wins.ai);
  console.log('  Median turn count: ' + turns[Math.floor(turns.length / 2)] +
    ' (min ' + turns[0] + ', max ' + turns[turns.length - 1] + ')');
  console.log('  Max actions in a game: ' + maxActions);
  ok(wins.player > 0 && wins.ai > 0, 'both sides can win (AI is not trivially broken)');
})();

/* ---- deck builder rules (js/deckbuilder.js) ---- */
(function deckBuilder() {
  var DB = require(path.join(__dirname, '..', 'js', 'deckbuilder.js'));
  eq(DB.MAIN_SIZE, 40, 'the deck is 40 cards');
  eq(DB.EXTRA_SIZE, 4, 'the Extra Deck is 4 cards');

  var good = DB.validate(NC.DECK, NC.EXTRA_DECK);
  ok(good.ok, 'the starter deck is legal: ' + good.errors[0]);
  eq(good.deck.length, 40, 'starter deck has 40 cards');
  eq(good.extra.length, 4, 'starter extra deck has 4 cards');

  var short = NC.DECK.slice(0, 39);
  ok(!DB.validate(short, NC.EXTRA_DECK).ok, 'a 39-card deck is rejected');
  ok(!DB.validate(NC.DECK, NC.EXTRA_DECK.slice(0, 3)).ok, 'a 3-card Extra Deck is rejected');

  var tooMany = NC.DECK.concat([NC.DECK[0], NC.DECK[0], NC.DECK[0]]);
  var v = DB.validate(tooMany, NC.EXTRA_DECK);
  ok(!v.ok, 'more than three copies is rejected');
  ok(/three|3/.test(v.errors.join(' ')), 'the copy-limit error names the limit');

  var junk = NC.DECK.slice(0, 39).concat(['not-a-card']);
  ok(!DB.validate(junk, NC.EXTRA_DECK).ok, 'unknown card ids are rejected');

  /* the Extra Deck may only hold Extra Deck cards */
  var wrongExtra = NC.EXTRA_DECK.slice(0, 3).concat(['desert-scout']);
  ok(!DB.validate(NC.DECK, wrongExtra).ok, 'a normal monster cannot sit in the Extra Deck');

  ok(NC.POOL.length >= 45, 'the pool exposes at least 45 choosable cards');
  ok(NC.POOL.indexOf('desert-scout') >= 0, 'the pool includes normal monsters');
  ok(NC.EXTRA_DECK.every(function (id) { return NC.CARDS[id].extra === true; }),
    'extra-deck cards are flagged');

  /* a duel built from a chosen deck deals exactly that deck */
  var alt = [];
  var picks = Object.keys(NC.CARDS).filter(function (id) {
    return !NC.CARDS[id].extra && NC.CARDS[id].type === 'monster';
  });
  for (var i = 0; alt.length < 40; i++) alt.push(picks[i % picks.length]);
  var chosen = DB.validate(alt, NC.EXTRA_DECK);
  ok(chosen.ok, 'a deck built from monsters only is legal');
  var d = E.createDuel({ deck: chosen.deck, extra: chosen.extra });
  d.start();
  eq(d.state.players.player.deck.length + d.state.players.player.hand.length, 40,
    'a chosen deck deals exactly 40 cards');
  eq(d.state.players.player.extraDeck.length, 4, 'the chosen Extra Deck is dealt');
  eq(d.state.players.player.hand.length, 5, 'the opening hand is still five cards');
  var steps = 0;
  while (!d.state.winner && steps++ < 800) {
    var s = A.step(d, d.state.window ? d.state.window.side : d.state.active);
    if (s.result && s.result.ok === false) throw new Error('chosen deck: ' + s.result.error);
    d.events.length = 0;
  }
  ok(steps < 800, 'a duel from a chosen deck reaches a winner');
})();

console.log('\n  ' + pass + ' checks passed, ' + fail + ' failed.');
if (fail) process.exit(1);
