/* Al-Rimal Duel — rules engine (pure, synchronous, UI-agnostic).
 * Every action pushes events into duel.events; the UI drains them to animate.
 */
(function (root) {
  'use strict';

  var CARDS = root.RimalCards.CARDS;
  var DEFAULT_DECK = root.RimalCards.DECK;
  var DEFAULT_EXTRA = root.RimalCards.EXTRA_DECK || [];

  var LP_START = 6000;
  var NORMAL_ZONES = 5;
  var EXTRA_ZONE = NORMAL_ZONES;       /* one Extra Zone per side */
  var MAX_MONSTERS = NORMAL_ZONES + 1; /* five lanes + the Extra Zone */
  var MAX_SUPPORTS = 5;
  var MAX_EXTRA = 4;
  var HAND_START = 5;
  var SECOND_DRAW = 1;
  var MAX_ATTACKS = 99;
  var MAX_ACTIONS = 40;
  var ROUTE_COST = 3;
  var ROUTE_MAX = 3;
  var BEACON_MAX = 3;    /* marks a side can hold */
  var BEACON_COST = 3;   /* marks a Beacon call spends */

  var UID = 1;
  function other(s) { return s === 'player' ? 'ai' : 'player'; }
  function fallbackLabel(s) { return s === 'player' ? 'أنت' : 'الخصم'; }
  var ATTR_AR = { EARTH: 'الأرض', WIND: 'الريح', WATER: 'الماء', FIRE: 'النار', LIGHT: 'النور', DARK: 'الظلام' };
  function attrAr(a) { return ATTR_AR[a] || a; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function makeMonster(id) {
    var c = CARDS[id];
    return {
      uid: UID++, id: id, name: c.name, level: c.level,
      atk: c.atk, def: c.def, attribute: c.attribute, race: c.race,
      art: c.art, effect: c.effect || null, text: c.text,
      position: 'attack', faceDown: false, summonedTurn: -1,
      hasAttacked: false, positionChanged: false, mods: [],
      cargo: [], stackedTurn: -1, cargoUsed: false, cannotAttackTurn: -1
    };
  }

  function makeSupport(id) {
    var c = CARDS[id];
    return {
      uid: UID++, id: id, name: c.name, effect: c.effect,
      text: c.text, faceDown: true
    };
  }

  var RESPONSE_TRIGGER = {
    negateAttack: 'attack',
    destroyAttacker: 'attack',
    weakenAttacker800: 'attack',
    destroyBigSummon: 'bigSummon',
    reflectDamage: 'battleDamage',
    drawOnOwnDestroy: 'ownDestroy',
    negateTechnique: 'technique'
  };
  var RESPONSE_PRIORITY = {
    destroyAttacker: 1,
    negateAttack: 2,
    weakenAttacker800: 3,
    destroyBigSummon: 1,
    reflectDamage: 1,
    drawOnOwnDestroy: 1,
    negateTechnique: 1
  };

  function Duel(opts) {
    opts = opts || {};
    this.events = [];
    this.state = {
      turn: 0,
      active: 'player',
      winner: null,
      phase: 'main',
      window: null,       /* a Response is waiting for its owner to decide */
      battleEnded: false,
      marks: { player: 0, ai: 0 },
      routes: { player: [0, 0, 0, 0, 0], ai: [0, 0, 0, 0, 0] },
      direct: { player: false, ai: false },
      directUsed: { player: false, ai: false },
      attacksUsed: { player: 0, ai: 0 },
      labels: opts.labels || { player: 'أنت', ai: 'الخصم' },
      players: {
        player: this.newPlayer(opts.playerDeck || DEFAULT_DECK, opts.playerExtra),
        ai: this.newPlayer(opts.aiDeck || DEFAULT_DECK, opts.aiExtra)
      }
    };
  }

  function emptyBoard(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(null);
    return out;
  }

  Duel.prototype.newPlayer = function (deckIds, extraIds) {
    return {
      lp: LP_START,
      deck: shuffle(deckIds.slice()),
      extraDeck: (extraIds || DEFAULT_EXTRA).slice(),
      hand: [],
      monsters: emptyBoard(MAX_MONSTERS),
      supports: emptyBoard(MAX_SUPPORTS),
      archive: [],
      hasSummoned: false,
      bonusSummon: false,
      hasSetResponse: false,
      hasCalledLine: false,
      hasStacked: false,
      hasBeaconCalled: false,
      hasBalanced: false,
      hasRouted: false
    };
  };

  Duel.prototype.P = function (side) { return this.state.players[side]; };
  Duel.prototype.name = function (side) {
    return (this.state.labels && this.state.labels[side]) || fallbackLabel(side);
  };
  Duel.prototype.poss = function (side) {
    var n = this.name(side);
    return this.who(side);
  };
  /* Logs need a third-person subject every time: "أنت" would break the verb. */
  Duel.prototype.who = function (side) {
    var n = this.name(side);
    if (n === 'You' || n === 'أنت') return 'اللاعب';
    return n;
  };
  Duel.prototype.verb = function (side, plural, singular) { return singular; };
  Duel.prototype.emit = function (type, props) {
    var ev = { type: type };
    if (props) for (var k in props) if (Object.prototype.hasOwnProperty.call(props, k)) ev[k] = props[k];
    this.events.push(ev);
    return ev;
  };
  Duel.prototype.log = function (text, kind) {
    this.emit('log', { text: text, kind: kind || 'info' });
  };

  /* ---------------- setup ---------------- */
  Duel.prototype.start = function () {
    this.state.turn = 1;
    this.state.active = 'player';
    this.emit('turn', { side: 'player', turn: 1, text: '— الدور 1: ' + this.who('player') + ' —' });
    this.draw('player', HAND_START, { silentCount: true });
    /* going second is a real disadvantage, so the second duelist gets one extra card */
    this.draw('ai', HAND_START + SECOND_DRAW, { silentCount: true });
    this.log('يسحب كل لاعب يده الافتتاحية، و' + this.who('ai') +
      ' يلعب ثانيًا فيسحب بطاقة إضافية.');
    return this;
  };

  /* ---------------- stats ---------------- */
  Duel.prototype.effAtk = function (m) {
    var v = m.atk;
    for (var i = 0; i < m.mods.length; i++) if (m.mods[i].stat === 'atk') v += m.mods[i].amount;
    return Math.max(0, v);
  };
  Duel.prototype.effDef = function (m, side) {
    var v = m.def;
    for (var i = 0; i < m.mods.length; i++) if (m.mods[i].stat === 'def') v += m.mods[i].amount;
    if (side) {
      var arr = this.P(side).monsters;
      for (var j = 0; j < arr.length; j++) {
        var o = arr[j];
        if (o && o.uid !== m.uid && !o.faceDown && o.effect === 'teamDef300') v += 300;
      }
    }
    return Math.max(0, v);
  };

  /* ---------------- drawing ---------------- */
  Duel.prototype.draw = function (side, n, opts) {
    opts = opts || {};
    var P = this.P(side);
    var drawn = 0;
    for (var i = 0; i < n; i++) {
      if (!P.deck.length) {
        this.state.winner = other(side);
        this.emit('win', { side: other(side), text: this.who(side) + ' لم يبقَ في رفّه ما يسحبه، فخسر المبارزة.' });
        return drawn;
      }
      P.hand.push({ id: P.deck.pop() });
      drawn++;
    }
    if (!opts.silentCount) {
      this.emit('draw', { side: side, count: drawn, text: this.who(side) + ' يسحب ' + drawn + (drawn > 1 ? ' بطاقات.' : ' بطاقة.') });
    }
    return drawn;
  };

  /* ---------------- damage / healing ---------------- */
  Duel.prototype.applyDamage = function (side, amount) {
    if (amount <= 0 || this.state.winner) return;
    var P = this.P(side);
    P.lp = Math.max(0, P.lp - amount);
    this.emit('damage', { side: side, amount: amount, lp: P.lp, text: this.who(side) + ' يتلقى ' + amount + ' ضرر (LP ' + P.lp + ').' });
    if (P.lp <= 0) {
      this.state.winner = other(side);
      this.emit('win', { side: other(side), text: this.who(other(side)) + ' يفوز بالمبارزة!' });
    }
  };

  Duel.prototype.damage = function (side, amount, kind) {
    if (amount <= 0 || this.state.winner) return;
    if (kind === 'battle' && this.openWindow(side, 'battleDamage', { side: side, amount: amount })) return;
    this.applyDamage(side, amount);
  };

  Duel.prototype.heal = function (side, amount) {
    var P = this.P(side);
    P.lp += amount;
    this.emit('heal', { side: side, amount: amount, lp: P.lp, text: this.who(side) + ' يستعيد ' + amount + ' نقطة حياة (LP ' + P.lp + ').' });
  };

  /* ---------------- responses ---------------- */
  /* Which of a side's face-down cards could respond to this trigger, in the
   * order they would be offered. Nothing activates on its own: the owner always
   * chooses Activate or Hold. */
  Duel.prototype.windowOptions = function (side, trigger, ctx) {
    var P = this.P(side), out = [];
    for (var i = 0; i < MAX_SUPPORTS; i++) {
      var s = P.supports[i];
      if (!s || !s.faceDown) continue;
      if (RESPONSE_TRIGGER[s.effect] !== trigger) continue;
      if (!this.responseCondition(s.effect, ctx)) continue;
      out.push({ slot: i, id: s.id, name: s.name, effect: s.effect });
    }
    out.sort(function (a, b) {
      return (RESPONSE_PRIORITY[a.effect] || 50) - (RESPONSE_PRIORITY[b.effect] || 50);
    });
    return out;
  };

  Duel.prototype.openWindow = function (side, trigger, ctx) {
    if (this.state.window) return false;      /* one window at a time */
    var opts = this.windowOptions(side, trigger, ctx);
    if (!opts.length) return false;
    this.state.window = { side: side, trigger: trigger, ctx: ctx || {}, options: opts };
    this.emit('window', {
      side: side, trigger: trigger, options: opts,
      text: this.who(side) + ' يمكنه تفعيل ردّ.'
    });
    return true;
  };

  Duel.prototype.responseCondition = function (effect, ctx) {
    if (effect === 'destroyBigSummon') return !!(ctx && ctx.atk >= 1800);
    if (effect === 'reflectDamage') return !!(ctx && ctx.amount > 0);
    if (effect === 'drawOnOwnDestroy') return !!(ctx && ctx.cause === 'battle');
    return true;
  };

  Duel.prototype.activateWindow = function (side, slot) {
    var w = this.state.window;
    if (!w) return { ok: false, error: 'لا شيء للردّ عليه.' };
    if (w.side !== side) return { ok: false, error: 'هذا الردّ ليس لك.' };
    var opt = null;
    for (var i = 0; i < w.options.length; i++) if (w.options[i].slot === slot) opt = w.options[i];
    if (!opt) return { ok: false, error: 'هذه البطاقة لا تستطيع الردّ الآن.' };
    var P = this.P(side);
    var card = P.supports[slot];
    if (!card) return { ok: false, error: 'منطقة الدعم فارغة.' };
    P.supports[slot] = null;
    P.archive.push({ id: card.id });
    this.state.window = null;
    this.emit('response', {
      side: side, slot: slot, name: card.name, effect: card.effect,
      text: this.who(side) + ' يفعّل ' + card.name + '.'
    });
    this.resumeWindow(w, card.effect);
    return { ok: true };
  };

  Duel.prototype.passWindow = function (side) {
    var w = this.state.window;
    if (!w) return { ok: false, error: 'لا شيء للردّ عليه.' };
    if (w.side !== side) return { ok: false, error: 'لم يحن دورك للردّ.' };
    this.state.window = null;
    this.emit('pass', { side: side, text: this.who(side) + ' يحتفظ بردّه.' });
    this.resumeWindow(w, null);
    return { ok: true };
  };

  /* Pick the interrupted action back up once the window is closed. */
  Duel.prototype.resumeWindow = function (w, effect) {
    var ctx = w.ctx || {};
    switch (w.trigger) {
      case 'attack':
        return this.resolveAttack(ctx, effect);
      case 'battleDamage':
        if (effect === 'reflectDamage') {
          this.log('ينعكس ضرر المعركة على المهاجم!', 'response');
          this.applyDamage(other(ctx.side), ctx.amount);
          return;
        }
        this.applyDamage(ctx.side, ctx.amount);
        return;
      case 'bigSummon':
        if (effect === 'destroyBigSummon') this.destroyMonster(ctx.side, ctx.zone, 'response');
        return;
      case 'ownDestroy':
        if (effect === 'drawOnOwnDestroy') this.draw(ctx.side, 1);
        return;
      case 'technique':
        return this.finishTechnique(ctx, effect);
    }
  };

  /* Nothing else may happen while a Response is pending. */
  Duel.prototype.pendingGuard = function () {
    return this.state.window ? 'أكمل الردّ المعلّق أولًا.' : null;
  };

  /* ---------------- destroy / release ---------------- */
  Duel.prototype.destroyMonster = function (side, zone, cause) {
    var P = this.P(side);
    var m = P.monsters[zone];
    if (!m) return null;
    if (cause === 'battle' && m.effect === 'indestructible') {
      this.log(m.name + ' لا يُدمَّر في المعركة.', 'effect');
      return null;
    }
    P.monsters[zone] = null;
    /* Load Stack: the cargo is never destroyed with the card on top of it. */
    if (m.cargo && m.cargo.length) {
      var self = this, freed = m.cargo.length;
      m.cargo.forEach(function (c) {
        c.cargo = [];
        c.position = 'defense';
        c.faceDown = false;
        c.hasAttacked = true;
        var free = self.findFreeNormalZone(side, zone);
        if (free >= 0) {
          P.monsters[free] = c;
          self.log(c.name + ' يُعاد إنزاله من الحِمل في وضع الدفاع.', 'effect');
        } else {
          P.hand.push({ id: c.id });
          self.log(c.name + ' يعود إلى اليد — لا منطقة فارغة للحِمل.', 'effect');
        }
      });
      this.emit('cargoDrop', {
        side: side, name: m.name, count: freed,
        text: 'تخرج ' + freed + ' بطاقة من حِمل ' + m.name + ' إلى الميدان.'
      });
    }
    P.archive.push({ id: m.id });
    this.emit('destroy', { side: side, zone: zone, name: m.name, cause: cause, text: m.name + ' يُدمَّر.' });
    if (m.effect === 'drawOnDestroy' && cause === 'battle') this.draw(side, 1);
    this.openWindow(side, 'ownDestroy', { side: side, cause: cause, name: m.name });
    return m;
  };

  /* The second duelist is a turn behind, so their opening turn allows two
   * deployments. Everything else is one per turn. */
  Duel.prototype.canSummonMore = function (side) {
    var P = this.P(side), S = this.state;
    if (!P.hasSummoned) return true;
    return S.turn === 2 && side === 'ai' && !P.bonusSummon;
  };

  /* ---------------- summon ---------------- */
  Duel.prototype.validateSummon = function (side, handIndex, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'تُنزَل الوحوش في الدور الرئيسي فقط.';
    if (!this.canSummonMore(side)) return 'إنزال أو إخفاء وحش واحد فقط كل دور.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    var card = CARDS[entry.id];
    if (card.type !== 'monster') return 'هذه البطاقة ليست وحشًا.';
    if (zone < 0 || zone >= NORMAL_ZONES || P.monsters[zone]) return 'منطقة الوحش هذه مشغولة.';
    return null;
  };

  Duel.prototype.summon = function (side, handIndex, zone, opts) {
    opts = opts || {};
    var err = this.validateSummon(side, handIndex, zone);
    if (err) return { ok: false, error: err };
    var P = this.P(side);
    var entry = P.hand[handIndex];

    P.hand.splice(handIndex, 1);
    var m = makeMonster(entry.id);
    m.summonedTurn = this.state.turn;
    if (opts.set) { m.faceDown = true; m.position = 'defense'; }
    P.monsters[zone] = m;
    if (P.hasSummoned) P.bonusSummon = true; else P.hasSummoned = true;

    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def, set: !!opts.set,
      text: opts.set
        ? this.who(side) + ' يضع وحشًا مخفيًا في وضع الدفاع.'
        : this.who(side) + ' ينزل ' + m.name + ' (' + m.atk + '/' + m.def + ').'
    });

    if (!opts.set) this.afterSummon(side, zone, m);
    return { ok: true };
  };

  Duel.prototype.afterSummon = function (side, zone, m) {
    var foe = other(side);
    var F = this.P(foe);
    var self = this;
    switch (m.effect) {
      case 'draw1':
        this.draw(side, 1);
        break;
      case 'heal500':
        this.heal(side, 500);
        break;
      case 'burn300':
        this.damage(foe, 300, 'effect');
        break;
      case 'burn500':
        this.damage(foe, 500, 'effect');
        break;
      case 'teamBoost300':
        this.P(side).monsters.forEach(function (x) {
          if (x) x.mods.push({ stat: 'atk', amount: 300, expires: self.state.turn });
        });
        this.emit('buff', { side: side, text: 'وحوش ' + this.who(side) + ' تكسب 300 هجوم حتى نهاية الدور.' });
        break;
      case 'ramToDefense': {
        var best = -1, bestAtk = -1;
        F.monsters.forEach(function (x, i) {
          if (x && x.position === 'attack' && !x.faceDown && self.effAtk(x) > bestAtk) { bestAtk = self.effAtk(x); best = i; }
        });
        if (best >= 0) {
          F.monsters[best].position = 'defense';
          this.emit('position', {
            side: foe, zone: best, position: 'defense',
            text: F.monsters[best].name + ' يُغيَّر إلى وضع الدفاع.'
          });
        }
        break;
      }
      case 'destroyDefender': {
        var bz = -1, bd = -1;
        F.monsters.forEach(function (x, i) {
          if (x && (x.position === 'defense' || x.faceDown) && self.effDef(x, foe) > bd) {
            bd = self.effDef(x, foe); bz = i;
          }
        });
        if (bz >= 0) this.destroyMonster(foe, bz, 'effect');
        break;
      }
    }
    if (m.atk >= 1800) {
      this.openWindow(foe, 'bigSummon', { side: side, zone: zone, name: m.name, atk: m.atk });
    }
  };

  /* ---------------- techniques ---------------- */
  Duel.prototype.validTargets = function (side, card) {
    var P = this.P(side), F = this.P(other(side)), out = [], i;
    if (card.target === 'own') {
      for (i = 0; i < MAX_MONSTERS; i++) if (P.monsters[i]) out.push({ side: side, zone: i });
    }
    if (card.target === 'enemy') {
      for (i = 0; i < MAX_MONSTERS; i++) if (F.monsters[i]) out.push({ side: other(side), zone: i });
    }
    if (card.target === 'enemyDefense') {
      for (i = 0; i < MAX_MONSTERS; i++) {
        var x = F.monsters[i];
        if (x && (x.position === 'defense' || x.faceDown)) out.push({ side: other(side), zone: i });
      }
    }
    return out;
  };

  Duel.prototype.validateTechnique = function (side, handIndex, target) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'تُفعَّل التقنيات في الدور الرئيسي فقط.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    var card = CARDS[entry.id];
    if (card.type !== 'technique') return 'هذه البطاقة ليست تقنية.';
    if (card.target) {
      if (!target) return 'هذه البطاقة تحتاج هدفًا.';
      var ok = this.validTargets(side, card).some(function (t) {
        return t.side === target.side && t.zone === target.zone;
      });
      if (!ok) return 'هدف غير صالح.';
    }
    return null;
  };

  Duel.prototype.activateTechnique = function (side, handIndex, target) {
    var err = this.validateTechnique(side, handIndex, target);
    if (err) return { ok: false, error: err };
    var P = this.P(side);
    var entry = P.hand[handIndex];
    var card = CARDS[entry.id];

    P.hand.splice(handIndex, 1);
    var ctx = { side: side, cardId: entry.id, cardName: card.name, target: target || null };
    if (this.openWindow(other(side), 'technique', ctx)) return { ok: true, pending: true };
    this.finishTechnique(ctx, null);
    return { ok: true };
  };

  Duel.prototype.finishTechnique = function (ctx, effect) {
    var P = this.P(ctx.side);
    var card = CARDS[ctx.cardId];
    if (effect === 'negateTechnique') {
      P.archive.push({ id: ctx.cardId });
      this.log(card.name + ' يُلغى.', 'response');
      return;
    }
    this.emit('technique', {
      side: ctx.side, name: card.name,
      text: this.who(ctx.side) + ' يفعّل ' + card.name + '.'
    });
    this.applyTechnique(ctx.side, card, ctx.target);
    P.archive.push({ id: ctx.cardId });
    this.addMark(ctx.side, 'technique');
  };

  Duel.prototype.applyTechnique = function (side, card, target) {
    var self = this;
    var P = this.P(side), F = this.P(other(side));
    var exp = this.state.turn;
    function tgt() {
      if (!target) return null;
      return self.P(target.side).monsters[target.zone];
    }
    switch (card.effect) {
      case 'buffAtk600':
      case 'buffAtk1000': {
        var m = tgt();
        if (!m) break;
        var amt = card.effect === 'buffAtk600' ? 600 : 1000;
        m.mods.push({ stat: 'atk', amount: amt, expires: exp });
        this.emit('buff', { side: side, text: m.name + ' يكسب ' + amt + ' هجوم حتى نهاية الدور.' });
        break;
      }
      case 'buffDef800': {
        var d = tgt();
        if (!d) break;
        d.mods.push({ stat: 'def', amount: 800, expires: exp });
        d.faceDown = false;
        d.position = 'defense';
        this.emit('buff', { side: side, text: d.name + ' يكسب 800 دفاع وينتقل إلى وضع الدفاع.' });
        break;
      }
      case 'teamBuff300':
        P.monsters.forEach(function (x) { if (x) x.mods.push({ stat: 'atk', amount: 300, expires: exp }); });
        this.emit('buff', { side: side, text: 'وحوش ' + this.who(side) + ' تكسب 300 هجوم حتى نهاية الدور.' });
        break;
      case 'draw2':
        this.draw(side, 2);
        break;
      case 'heal800':
        this.heal(side, 800);
        break;
      case 'destroyDefense': {
        var dz = tgt();
        if (dz) this.destroyMonster(target.side, target.zone, 'effect');
        break;
      }
      case 'directAttack':
        this.state.direct[side] = true;
        this.emit('buff', { side: side, text: 'وحوش ' + this.who(side) + ' تستطيع مهاجمة الخصم مباشرة هذا الدور.' });
        break;
      case 'restock': {
        var moved = 0;
        while (moved < 2 && P.archive.length) {
          var a = P.archive.splice(Math.floor(Math.random() * P.archive.length), 1)[0];
          P.deck.push(a.id);
          moved++;
        }
        shuffle(P.deck);
        this.log(this.who(side) + ' يعيد ' + moved + ' بطاقة من الأرشيف إلى الرف.', 'info');
        this.draw(side, 1);
        break;
      }
      case 'weakenEnemy500':
        F.monsters.forEach(function (x) {
          if (!x) return;
          x.mods.push({ stat: 'atk', amount: -500, expires: exp });
          x.mods.push({ stat: 'def', amount: -500, expires: exp });
        });
        this.emit('buff', { side: other(side), text: 'وحوش ' + this.who(other(side)) + ' تخسر 500 هجوم ودفاع حتى نهاية الدور.' });
        break;
      case 'returnDraw2': {
        var rm = tgt();
        if (!rm) break;
        this.P(target.side).monsters[target.zone] = null;
        this.P(target.side).hand.push({ id: rm.id });
        this.emit('bounce', {
          side: target.side, zone: target.zone, name: rm.name,
          text: rm.name + ' يعود إلى يد ' + this.who(target.side) + '.'
        });
        this.draw(side, 2);
        break;
      }
    }
  };

  /* ---------------- responses / position ---------------- */
  Duel.prototype.setResponse = function (side, handIndex, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return { ok: false, error: 'انتهت المبارزة.' };
    if (S.window) return { ok: false, error: 'أكمل الردّ المعلّق أولًا.' };
    if (S.active !== side) return { ok: false, error: 'ليس دورك.' };
    if (S.phase === 'battle') return { ok: false, error: 'تُعدّ الردود في الدور الرئيسي فقط.' };
    if (P.hasSetResponse) return { ok: false, error: 'ردّ واحد فقط كل دور.' };
    var entry = P.hand[handIndex];
    if (!entry) return { ok: false, error: 'لا توجد بطاقة كهذه في يدك.' };
    var card = CARDS[entry.id];
    if (card.type !== 'response') return { ok: false, error: 'هذه البطاقة ليست ردًّا.' };
    if (zone < 0 || zone >= MAX_SUPPORTS || P.supports[zone]) return { ok: false, error: 'منطقة الدعم هذه مشغولة.' };
    P.hand.splice(handIndex, 1);
    P.supports[zone] = makeSupport(entry.id);
    P.hasSetResponse = true;
    this.emit('set', { side: side, zone: zone, text: this.who(side) + ' يضع بطاقة ردّ مخفية.' });
    return { ok: true };
  };

  Duel.prototype.changePosition = function (side, zone) {
    var S = this.state, P = this.P(side), m = P.monsters[zone];
    if (S.winner) return { ok: false, error: 'انتهت المبارزة.' };
    if (S.window) return { ok: false, error: 'أكمل الردّ المعلّق أولًا.' };
    if (S.active !== side) return { ok: false, error: 'ليس دورك.' };
    if (S.phase === 'battle') return { ok: false, error: 'تُغيَّر أوضاع القتال في الدور الرئيسي فقط.' };
    if (!m) return { ok: false, error: 'لا يوجد وحش هناك.' };
    if (m.summonedTurn === S.turn) return { ok: false, error: 'هذا الوحش نزل هذا الدور.' };
    if (m.positionChanged) return { ok: false, error: 'هذا الوحش غيّر وضعه هذا الدور.' };
    if (m.balancedTurn === S.turn) return { ok: false, error: 'هذا الوحش موازَن هذا الدور، لا يغيّر وضعه.' };
    if (m.faceDown) { m.faceDown = false; m.position = 'defense'; }
    else m.position = m.position === 'attack' ? 'defense' : 'attack';
    m.positionChanged = true;
    this.emit('position', {
      side: side, zone: zone, position: m.position,
      text: m.name + ' يُغيَّر إلى وضع ' + (m.position === 'attack' ? 'الهجوم' : 'الدفاع') + '.'
    });
    return { ok: true };
  };

  /* ---------------- battle ---------------- */
  Duel.prototype.validateAttack = function (side, az, tz) {
    var S = this.state, P = this.P(side), F = this.P(other(side));
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase !== 'battle') return 'الهجوم في دور المعركة فقط.';
    if (S.battleEnded) return 'انتهى دور المعركة.';
    if ((S.attacksUsed[side] || 0) >= MAX_ATTACKS) return 'هجوم واحد فقط كل دور.';
    var m = P.monsters[az];
    if (!m) return 'لا يوجد وحش هناك.';
    if (m.position !== 'attack' || m.faceDown) return 'وحوش وضع الهجوم فقط تهجم.';
    if (m.summonedTurn === S.turn) return 'هذا الوحش نزل هذا الدور.';
    if (m.hasAttacked) return 'هذا الوحش هجم هذا الدور.';
    if (m.stackedTurn === S.turn) return 'الحِمل لا يهجم في الدور الذي تشكّل فيه.';
    if (m.cannotAttackTurn === S.turn) return 'هذا الوحش على خطّ القافلة هذا الدور.';
    if (m.balancedTurn === S.turn) return 'هذا الوحش موازَن هذا الدور، لا يهجم.';
    if (tz !== null && tz !== undefined) {
      var tgt = F.monsters[tz];
      if (tgt && tgt.summonedTurn === S.turn) return 'هذا الوحش نزل هذا الدور، لا يُهاجَم بعد.';
    }
    var anyFoe = F.monsters.some(Boolean);
    if (tz === null || tz === undefined) {
      if (anyFoe && !S.direct[side]) return 'يجب مهاجمة وحش ما دام للخصم وحش.';
      if (S.directUsed && S.directUsed[side]) return 'وحش واحد فقط يهجم مباشرة كل دور.';
      return null;
    }
    if (tz < 0 || tz >= MAX_MONSTERS || !F.monsters[tz]) return 'هدف الهجوم غير صالح.';
    return null;
  };

  Duel.prototype.attack = function (side, az, tz) {
    var err = this.validateAttack(side, az, tz);
    if (err) return { ok: false, error: err };
    var P = this.P(side), F = this.P(other(side));
    var atkMon = P.monsters[az];
    atkMon.hasAttacked = true;
    this.state.attacksUsed[side] = (this.state.attacksUsed[side] || 0) + 1;

    if (tz === null || tz === undefined) {
      this.state.directUsed[side] = true;
      this.emit('attack', {
        side: side, zone: az, targetZone: null, name: atkMon.name,
        text: this.who(side) + ': ' + atkMon.name + ' يهاجم مباشرة!'
      });
    } else {
      this.emit('attack', {
        side: side, zone: az, targetZone: tz, name: atkMon.name, targetName: F.monsters[tz].name,
        targetPosition: F.monsters[tz].position, targetFaceDown: !!F.monsters[tz].faceDown,
        text: this.who(side) + ': ' + atkMon.name + ' يهاجم ' + F.monsters[tz].name + '.'
      });
    }

    var ctx = { side: side, az: az, tz: (tz === null || tz === undefined) ? null : tz };
    if (this.openWindow(other(side), 'attack', ctx)) return { ok: true, pending: true };
    this.resolveAttack(ctx, null);
    return { ok: true };
  };

  /* The battle itself, once any Response to the declaration is settled. */
  Duel.prototype.resolveAttack = function (ctx, effect) {
    var side = ctx.side, az = ctx.az, tz = ctx.tz;
    var P = this.P(side), F = this.P(other(side));
    var atkMon = P.monsters[az];
    if (!atkMon) return;
    if (effect === 'destroyAttacker') {
      this.destroyMonster(side, az, 'response');
      return;
    }
    if (effect === 'negateAttack') {
      this.state.battleEnded = true;
      this.state.phase = 'main2';
      this.log('يُلغى الهجوم وينتهي دور المعركة.', 'response');
      return;
    }
    var atk = this.effAtk(atkMon);
    if (atkMon.effect === 'attackBoost500') atk += 500;
    if (effect === 'weakenAttacker800') {
      atk = Math.max(0, atk - 800);
      this.log(atkMon.name + ' يخسر 800 هجوم في حساب الضرر.', 'response');
    }

    if (tz === null || tz === undefined) {
      this.damage(other(side), atk, 'battle');
      return { ok: true };
    }

    var target = F.monsters[tz];
    if (!target) return { ok: true };
    /* An attack down its own lane builds route in that lane: +1 for a resolved
     * attack, +2 instead when the defender is destroyed. The lane keeps its
     * progress even if the monster in it is lost. */
    var lane = (tz === az) ? az : -1;
    var gainRoute = function (n) { if (lane >= 0) this.addRoute(side, lane, n); }.bind(this);

    if (target.faceDown) {
      target.faceDown = false;
      target.position = 'defense';
      this.emit('reveal', {
        side: other(side), zone: tz, name: target.name,
        text: target.name + ' يُكشف في وضع الدفاع (' + target.atk + '/' + this.effDef(target, other(side)) + ').'
      });
    }

    if (target.effect === 'weakenAttacker500') {
      atk = Math.max(0, atk - 500);
      this.log(target.name + ' يضعف المهاجم بـ500 هجوم.', 'effect');
    }

    if (target.position === 'defense') {
      var d = this.effDef(target, other(side));
      if (atk > d) {
        this.destroyMonster(other(side), tz, 'battle');
        this.addMark(side, 'battleWin');
        gainRoute(2);
        if (atkMon.effect === 'pierce') this.damage(other(side), atk - d, 'battle');
        else this.log('يُدمَّر الوحش المدافع دون ضرر.', 'battle');
      } else if (atk < d) {
        this.damage(side, d - atk, 'battle');
        this.addMark(other(side), 'held');
        gainRoute(1);
      } else {
        this.log('يُصدّ الهجوم دون ضرر.', 'battle');
        this.addMark(other(side), 'held');
        gainRoute(1);
      }
      return { ok: true };
    }

    var tAtk = this.effAtk(target);
    if (atk > tAtk) {
      this.destroyMonster(other(side), tz, 'battle');
      this.addMark(side, 'battleWin');
      gainRoute(2);
      this.damage(other(side), atk - tAtk, 'battle');
    } else if (atk < tAtk) {
      this.destroyMonster(side, az, 'battle');
      this.addMark(other(side), 'held');
      gainRoute(1);
      this.damage(side, tAtk - atk, 'battle');
    } else {
      this.destroyMonster(side, az, 'battle');
      this.destroyMonster(other(side), tz, 'battle');
      gainRoute(2);
      this.log('يُدمَّر الوحشان معًا.', 'battle');
    }
    return { ok: true };
  };

  /* ---------------- Load Stack ---------------- */
  /* Two monsters of the same Level may share one zone: the card on top keeps its
   * stats and the card underneath becomes its cargo. Nothing is given up for
   * good — when the stack leaves the field the cargo is redeployed in Defense
   * Position, or returned to the hand if there is no room. */
  Duel.prototype.findFreeNormalZone = function (side, skip) {
    var P = this.P(side);
    for (var i = 0; i < NORMAL_ZONES; i++) if (i !== skip && !P.monsters[i]) return i;
    return -1;
  };

  Duel.prototype.validateStack = function (side, topZone, cargoZone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'يُشكَّل الحِمل في الدور الرئيسي.';
    if (P.hasStacked) return 'حِمل واحد فقط كل دور.';
    if (topZone === cargoZone) return 'اختر وحشين مختلفين.';
    var top = P.monsters[topZone], cargo = P.monsters[cargoZone];
    if (!top || !cargo) return 'يجب أن تحمل المنطقتان وحشين.';
    if (top.faceDown || cargo.faceDown) return 'يجب أن يكون الوحشان مكشوفين.';
    if (top.level !== cargo.level) return 'الحِمل يحتاج وحشين بالمستوى نفسه.';
    if ((top.cargo && top.cargo.length) || (cargo.cargo && cargo.cargo.length)) {
      return 'هذا الوحش يحمل حِملًا بالفعل.';
    }
    return null;
  };

  Duel.prototype.canStack = function (side, topZone, cargoZone) {
    return !this.validateStack(side, topZone, cargoZone);
  };

  /* every zone this monster may be loaded onto (or that may be loaded onto it) */
  Duel.prototype.stackPartners = function (side, zone) {
    var P = this.P(side), out = [];
    for (var i = 0; i < NORMAL_ZONES; i++) {
      if (i === zone) continue;
      if (this.canStack(side, zone, i)) out.push(i);
      else if (this.canStack(side, i, zone)) out.push(i);
    }
    return out;
  };

  Duel.prototype.stackMonsters = function (side, topZone, cargoZone) {
    var err = this.validateStack(side, topZone, cargoZone);
    if (err) return { ok: false, error: err };
    var P = this.P(side);
    var top = P.monsters[topZone], cargo = P.monsters[cargoZone];
    cargo.position = 'defense';
    cargo.faceDown = false;
    cargo.hasAttacked = true;
    top.cargo = (top.cargo || []).concat([cargo]);
    top.stackedTurn = this.state.turn;
    top.cargoUsed = false;
    P.monsters[cargoZone] = null;
    P.hasStacked = true;
    this.emit('stack', {
      side: side, zone: topZone, name: top.name, under: cargo.name, level: top.level,
      text: this.who(side) + ' يشحن ' + cargo.name +
        ' تحت ' + top.name + ' — كلاهما المستوى ' + top.level + '.'
    });
    return { ok: true };
  };

  Duel.prototype.validateUnstack = function (side, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'يُفصَل الحِمل في الدور الرئيسي.';
    var m = P.monsters[zone];
    if (!m) return 'لا يوجد وحش هناك.';
    if (!m.cargo || !m.cargo.length) return 'هذا الوحش لا يحمل مؤونة.';
    if (this.findFreeNormalZone(side, zone) < 0) return 'لا توجد منطقة فارغة للفصل.';
    return null;
  };

  Duel.prototype.unstackMonster = function (side, zone) {
    var err = this.validateUnstack(side, zone);
    if (err) return { ok: false, error: err };
    var P = this.P(side);
    var top = P.monsters[zone];
    var cargo = top.cargo.shift();
    var free = this.findFreeNormalZone(side, zone);
    cargo.position = 'defense';
    cargo.faceDown = false;
    cargo.hasAttacked = true;
    cargo.summonedTurn = this.state.turn;
    P.monsters[free] = cargo;
    if (!top.cargo.length) { top.stackedTurn = -1; top.cargoUsed = false; }
    this.emit('unstack', {
      side: side, zone: free, name: cargo.name, from: zone,
      text: this.who(side) + ' يفصل ' + top.name +
        ' و' + cargo.name + ' إلى منطقتين.'
    });
    return { ok: true };
  };

  Duel.prototype.validateSpendCargo = function (side, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'تُنفَق المؤونة في الدور الرئيسي.';
    var m = P.monsters[zone];
    if (!m) return 'لا يوجد وحش هناك.';
    if (!m.cargo || !m.cargo.length) return 'هذا الوحش لا يحمل مؤونة.';
    if (m.cargoUsed) return 'مؤونته نُفِقت بالفعل.';
    if (!CARDS[m.id].cargoEffect) return 'هذا الوحش بلا أثر للمؤونة.';
    return null;
  };

  Duel.prototype.spendCargo = function (side, zone) {
    var err = this.validateSpendCargo(side, zone);
    if (err) return { ok: false, error: err };
    var self = this;
    var P = this.P(side), F = this.P(other(side));
    var m = P.monsters[zone];
    var effect = CARDS[m.id].cargoEffect;
    var spent = m.cargo.shift();
    m.cargoUsed = true;
    P.archive.push({ id: spent.id });
    this.log(m.name + ' ينفق الحِمل (' + spent.name + ') و' + bagLine(effect) + '.', 'effect');
    switch (effect) {
      case 'cargoDestroyDefense': {
        var bz = -1, bd = -1;
        F.monsters.forEach(function (x, i) {
          if (x && (x.position === 'defense' || x.faceDown) && self.effDef(x, other(side)) > bd) {
            bd = self.effDef(x, other(side)); bz = i;
          }
        });
        if (bz >= 0) this.destroyMonster(other(side), bz, 'effect');
        else this.log('لا يوجد وحش في وضع الدفاع لتدميره.', 'effect');
        break;
      }
      case 'cargoHeal': this.heal(side, 800); break;
      case 'cargoDraw': this.draw(side, 1); break;
      case 'cargoBurn': this.damage(other(side), 500, 'effect'); break;
    }
    this.emit('cargo', {
      side: side, zone: zone, name: m.name, spent: spent.name,
      text: m.name + ' ينفق الحِمل (' + spent.name + ').'
    });
    return { ok: true };
  };

  function bagLine(effect) {
    switch (effect) {
      case 'cargoDestroyDefense': return 'يدمّر أقوى وحش في وضع الدفاع';
      case 'cargoHeal': return 'يستعيد 800 نقطة حياة';
      case 'cargoDraw': return 'يسحب بطاقة';
      case 'cargoBurn': return 'يلحق 500 ضرر';
    }
    return 'يحلّ';
  }

  /* ---------------- Lane Route ---------------- */
  /* Every monster zone is a lane. Attacking down your own lane builds route in
   * that lane; three points let that lane call a monster from your hand. The
   * route belongs to the lane, so losing the monster does not lose the work. */
  Duel.prototype.addRoute = function (side, lane, amount) {
    var S = this.state;
    if (!S.routes[side] || lane < 0 || lane >= NORMAL_ZONES) return;
    var before = S.routes[side][lane];
    if (before >= ROUTE_MAX) return;
    S.routes[side][lane] = Math.min(ROUTE_MAX, before + amount);
    var gained = S.routes[side][lane] - before;
    if (!gained) return;
    this.emit('route', {
      side: side, lane: lane, value: S.routes[side][lane], gain: gained,
      text: 'الممر ' + (lane + 1) + ' يكسب ' + gained + ' مسار (الآن ' +
        S.routes[side][lane] + '/' + ROUTE_COST + ').'
    });
  };

  Duel.prototype.routeOf = function (side, lane) {
    return (this.state.routes[side] || [])[lane] || 0;
  };

  Duel.prototype.bestRouteLane = function (side) {
    var P = this.P(side), best = -1, bestVal = 0;
    for (var i = 0; i < NORMAL_ZONES; i++) {
      if (P.monsters[i]) continue;
      var v = this.routeOf(side, i);
      if (v > bestVal) { bestVal = v; best = i; }
    }
    return best;
  };

  Duel.prototype.validateRoute = function (side, handIndex, lane) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'استدعاء الممر في الدور الرئيسي.';
    if (P.hasRouted) return 'استخدمت ممرًّا هذا الدور.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    if (CARDS[entry.id].type !== 'monster') return 'الوحوش فقط تُستدعى عبر الممر.';
    if (lane < 0 || lane >= NORMAL_ZONES) return 'لا يوجد ممر بهذا الرقم.';
    if (P.monsters[lane]) return 'هذا الممر مشغول.';
    if (this.routeOf(side, lane) < ROUTE_COST) {
      return 'هذا الممر يحتاج ' + ROUTE_COST + ' مسار أولًا.';
    }
    return null;
  };

  Duel.prototype.canRoute = function (side) {
    var P = this.P(side);
    if (P.hasRouted) return false;
    var lane = this.bestRouteLane(side);
    if (lane < 0) return false;
    for (var i = 0; i < P.hand.length; i++) {
      if (CARDS[P.hand[i].id].type === 'monster') return true;
    }
    return false;
  };

  Duel.prototype.callRoute = function (side, handIndex, lane) {
    var err = this.validateRoute(side, handIndex, lane);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var entry = P.hand[handIndex];
    P.hand.splice(handIndex, 1);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    P.monsters[lane] = m;
    P.hasRouted = true;
    S.routes[side][lane] = 0;
    this.emit('summon', {
      side: side, zone: lane, name: m.name, level: m.level, atk: m.atk, def: m.def,
      route: true, set: false,
      text: this.who(side) + ' يسلك الممر ' + (lane + 1) + ' ليستدعي ' + m.name +
        ' (' + m.atk + '/' + m.def + ').'
    });
    this.afterSummon(side, lane, m);
    return { ok: true };
  };

  /* ---------------- Balance Call ---------------- */
  /* Two of your monsters whose Levels add up to a monster in your hand call it
   * in. Both partners stay exactly where they are — they simply sit out the
   * rest of the turn, so nothing is given up and nothing is destroyed. */
  Duel.prototype.balancePairs = function (side, handIndex) {
    var P = this.P(side), entry = P.hand[handIndex], out = [];
    if (!entry || !CARDS[entry.id] || CARDS[entry.id].type !== 'monster') return out;
    var want = CARDS[entry.id].level;
    for (var i = 0; i < MAX_MONSTERS; i++) {
      for (var j = i + 1; j < MAX_MONSTERS; j++) {
        var a = P.monsters[i], b = P.monsters[j];
        if (!a || !b || a.faceDown || b.faceDown) continue;
        if (a.level + b.level === want) out.push([i, j]);
      }
    }
    return out;
  };

  Duel.prototype.canBalance = function (side, handIndex) {
    var P = this.P(side);
    var zoneFree = false;
    for (var z = 0; z < NORMAL_ZONES; z++) if (!P.monsters[z]) zoneFree = true;
    if (!zoneFree) return false;
    return this.balancePairs(side, handIndex).length > 0;
  };

  Duel.prototype.validateBalance = function (side, handIndex, zone, a, b) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'استدعاء التوازن في الدور الرئيسي.';
    if (P.hasBalanced) return 'نفّذت استدعاء توازن هذا الدور.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    var card = CARDS[entry.id];
    if (card.type !== 'monster') return 'الوحوش فقط تُستدعى بالتوازن.';
    if (zone < 0 || zone >= NORMAL_ZONES || P.monsters[zone]) return 'منطقة الوحش هذه مشغولة.';
    if (a === b) return 'اختر وحشين مختلفين.';
    var ma = P.monsters[a], mb = P.monsters[b];
    if (!ma || !mb) return 'يجب أن يكون الشريكان على الميدان.';
    if (ma.faceDown || mb.faceDown) return 'يجب أن يكون الشريكان مكشوفين.';
    if (ma.level + mb.level !== card.level) return 'هذه المستويات لا تساوي المستوى ' + card.level + '.';
    return null;
  };

  Duel.prototype.callBalance = function (side, handIndex, zone, a, b) {
    var err = this.validateBalance(side, handIndex, zone, a, b);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var entry = P.hand[handIndex];
    P.hand.splice(handIndex, 1);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    P.monsters[zone] = m;
    P.hasBalanced = true;
    var la = P.monsters[a].name, lb = P.monsters[b].name;
    P.monsters[a].balancedTurn = S.turn;
    P.monsters[b].balancedTurn = S.turn;
    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def,
      balance: true, set: false,
      text: this.who(side) + ' يوازن ' + la + ' (' +
        P.monsters[a].level + ') و' + lb + ' (' + P.monsters[b].level + ') ليستدعي ' + m.name +
        ' (المستوى ' + m.level + ').'
    });
    this.afterSummon(side, zone, m);
    return { ok: true };
  };

  /* ---------------- Exchange ---------------- */
  /* The quietest of the systems: two cards from hand go to the bottom of the
   * deck, and a monster in hand whose Level equals theirs is called. Nothing is
   * lost — the traded cards cycle — but the deployment is spent. */
  Duel.prototype.exchangeSum = function (side, a, b) {
    var P = this.P(side);
    var ea = P.hand[a], eb = P.hand[b];
    if (!ea || !eb) return -1;
    var ca = CARDS[ea.id], cb = CARDS[eb.id];
    if (!ca || !cb || ca.type !== 'monster' || cb.type !== 'monster') return -1;
    return ca.level + cb.level;
  };

  Duel.prototype.validateExchange = function (side, handIndex, zone, a, b) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'المبادلة في الدور الرئيسي.';
    if (P.hasSummoned) return 'المبادلة تستهلك إنزال هذا الدور.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    var c = CARDS[entry.id];
    if (c.type !== 'monster') return 'الوحوش فقط تُستدعى بالمبادلة.';
    if (zone < 0 || zone >= NORMAL_ZONES || P.monsters[zone]) return 'منطقة الوحش هذه مشغولة.';
    if (a === b) return 'اختر بطاقتين مختلفتين للمبادلة.';
    if (a === handIndex || b === handIndex) return 'الوحش المستدعى ليس جزءًا من المبادلة.';
    var sum = this.exchangeSum(side, a, b);
    if (sum < 0) return 'الوحوش فقط لها مستوى يُتبادل.';
    if (sum !== c.level) return 'هذه المستويات تساوي ' + sum + ' لا ' + c.level + '.';
    return null;
  };

  Duel.prototype.exchangePairs = function (side, handIndex) {
    var P = this.P(side), out = [];
    var entry = P.hand[handIndex];
    if (!entry || !CARDS[entry.id] || CARDS[entry.id].type !== 'monster') return out;
    var want = CARDS[entry.id].level;
    for (var i = 0; i < P.hand.length; i++) {
      for (var j = i + 1; j < P.hand.length; j++) {
        if (i === handIndex || j === handIndex) continue;
        if (this.exchangeSum(side, i, j) === want) out.push([i, j]);
      }
    }
    return out;
  };

  Duel.prototype.canExchange = function (side, handIndex) {
    var P = this.P(side);
    if (P.hasSummoned) return false;
    var zoneFree = false;
    for (var z = 0; z < NORMAL_ZONES; z++) if (!P.monsters[z]) zoneFree = true;
    if (!zoneFree) return false;
    return this.exchangePairs(side, handIndex).length > 0;
  };

  Duel.prototype.callExchange = function (side, handIndex, zone, a, b) {
    var err = this.validateExchange(side, handIndex, zone, a, b);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var entry = P.hand[handIndex];
    var traded = [P.hand[a], P.hand[b]];
    var keep = [];
    P.hand.forEach(function (h, i) {
      if (i !== handIndex && i !== a && i !== b) keep.push(h);
    });
    P.hand = keep;
    /* the two traded cards go under the deck, so they come back later */
    P.deck.push(traded[0].id, traded[1].id);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    P.monsters[zone] = m;
    P.hasSummoned = true;
    this.log(this.who(side) + ' يبادل ' +
      traded.map(function (t) { return CARDS[t.id].name; }).join(' + ') +
      ' بـ' + m.name + ' (المستوى ' + m.level + '). تعود البطاقتان تحت الرف.', 'call');
    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def,
      exchange: true, set: false,
      text: this.who(side) + ' يستدعي ' + m.name + ' بالمبادلة.'
    });
    this.afterSummon(side, zone, m);
    return { ok: true };
  };

  /* ---------------- Growth ---------------- */
  /* A monster that was already on the field when your turn began may be
   * upgraded: the evolution named on its card comes out of your hand into the
   * same zone and the base card slides under it as cargo, exactly like a load
   * stack. Nothing is given up, and the hand is the whole cost. */
  Duel.prototype.upgradeTarget = function (side, zone) {
    var P = this.P(side);
    var m = P.monsters[zone];
    if (!m) return null;
    var card = CARDS[m.id];
    return card.upgrade ? card.upgrade : null;
  };

  Duel.prototype.validateUpgrade = function (side, zone, handIndex) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'الترقية في الدور الرئيسي.';
    var m = P.monsters[zone];
    if (!m) return 'لا يوجد وحش هناك.';
    if (m.faceDown) return 'اكشفه قبل ترقيته.';
    if (m.summonedTurn >= S.turn) return 'هذا الوحش لم يمرّ عليه دور كامل.';
    if (m.cargo && m.cargo.length) return 'هذا الوحش يحمل بطاقة بالفعل.';
    var target = this.upgradeTarget(side, zone);
    if (!target) return 'هذا الوحش بلا ترقية.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    if (entry.id !== target) return 'الترقية تحتاج ' + CARDS[target].name + ' في يدك.';
    return null;
  };

  Duel.prototype.canUpgrade = function (side, zone) {
    var P = this.P(side);
    var target = this.upgradeTarget(side, zone);
    if (!target) return false;
    for (var i = 0; i < P.hand.length; i++) {
      if (!this.validateUpgrade(side, zone, i)) return true;
    }
    return false;
  };

  Duel.prototype.upgradeMonster = function (side, zone, handIndex) {
    var err = this.validateUpgrade(side, zone, handIndex);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var base = P.monsters[zone];
    var entry = P.hand[handIndex];
    P.hand.splice(handIndex, 1);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    m.cargo = (base.cargo || []).concat([base]);
    m.cargoUsed = false;
    m.stackedTurn = -1;
    base.cargo = [];
    base.position = 'defense';
    base.faceDown = false;
    base.hasAttacked = true;
    P.monsters[zone] = m;
    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def,
      upgrade: true, from: base.name, set: false,
      text: this.who(side) + ' يرقّي ' + base.name +
        ' إلى ' + m.name + ' (' + m.atk + '/' + m.def + ').'
    });
    this.afterSummon(side, zone, m);
    return { ok: true };
  };

  /* ---------------- Beacon marks ---------------- */
  /* Marks come from playing well — a battle won, a line held, a Technique that
   * resolved — never from sending a card away. Three of them call one Beacon
   * monster from the hand, in addition to the deployment and at any point of
   * your own turn, the Battle Phase included. */
  Duel.prototype.addMark = function (side, reason) {
    var S = this.state;
    if (!S.marks) S.marks = { player: 0, ai: 0 };
    if ((S.marks[side] || 0) >= BEACON_MAX) return;
    S.marks[side]++;
    this.emit('mark', {
      side: side, marks: S.marks[side], reason: reason,
      text: this.who(side) + ' يكسب علامة منارة (' +
        S.marks[side] + '/' + BEACON_MAX + ')' +
        (reason === 'battleWin' ? ' — وحش دُمِّر في المعركة.'
          : reason === 'held' ? ' — وحش صمد في موقعه.'
          : ' — تقنية حُلّت.')
    });
  };

  Duel.prototype.marksOf = function (side) {
    return (this.state.marks && this.state.marks[side]) || 0;
  };

  Duel.prototype.validateBeacon = function (side, handIndex, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (P.hasBeaconCalled) return 'نداء مِنارة واحد فقط كل دور.';
    if (this.marksOf(side) < BEACON_COST) return 'نداء المِنارة يحتاج ' + BEACON_COST + ' علامات.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    if (!CARDS[entry.id].beacon) return 'وحوش المِنارة فقط تجيب العلامات.';
    if (zone < 0 || zone >= NORMAL_ZONES || P.monsters[zone]) return 'منطقة الوحش هذه مشغولة.';
    return null;
  };

  Duel.prototype.canBeacon = function (side, handIndex) {
    var P = this.P(side);
    for (var z = 0; z < NORMAL_ZONES; z++) {
      if (!P.monsters[z] && !this.validateBeacon(side, handIndex, z)) return true;
    }
    return false;
  };

  Duel.prototype.callBeacon = function (side, handIndex, zone) {
    var err = this.validateBeacon(side, handIndex, zone);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var entry = P.hand[handIndex];
    P.hand.splice(handIndex, 1);
    S.marks[side] = Math.max(0, this.marksOf(side) - BEACON_COST);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    P.monsters[zone] = m;
    P.hasBeaconCalled = true;
    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def,
      beacon: true, set: false,
      text: this.who(side) + ' ينفق ' + BEACON_COST +
        ' علامات منارة ليستدعي ' + m.name + ' (' + m.atk + '/' + m.def + ').'
    });
    this.afterSummon(side, zone, m);
    return { ok: true };
  };

  /* ---------------- Caravan Line ---------------- */
  /* Once per turn, when two monsters of yours share an Attribute, a monster from
   * your hand with that same Attribute may be called into a free zone — in
   * addition to your normal deployment. The matching pair stays on the field but
   * cannot attack this turn: they are on the caravan. */
  Duel.prototype.caravanAttributes = function (side) {
    var P = this.P(side), counts = {}, out = [], k;
    P.monsters.forEach(function (m) {
      if (m && m.attribute) counts[m.attribute] = (counts[m.attribute] || 0) + 1;
    });
    for (k in counts) if (Object.prototype.hasOwnProperty.call(counts, k) && counts[k] >= 2) {
      out.push({ attribute: k, count: counts[k] });
    }
    return out;
  };

  Duel.prototype.caravanHandAttrs = function (side) {
    var P = this.P(side), list = this.caravanAttributes(side), out = {};
    list.forEach(function (a) { out[a.attribute] = a.count; });
    return out;
  };

  Duel.prototype.validateCaravan = function (side, handIndex, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'خطّ القافلة يعمل في الدور الرئيسي.';
    if (P.hasCalledLine) return 'نقل خطّ القافلة وحشًا هذا الدور.';
    var entry = P.hand[handIndex];
    if (!entry) return 'لا توجد بطاقة كهذه في يدك.';
    var card = CARDS[entry.id];
    if (card.type !== 'monster') return 'الوحوش فقط تركب خطّ القافلة.';
    var attrs = this.caravanHandAttrs(side);
    if (!attrs[card.attribute]) return 'يجب أن يشترك وحشان لك في ' + attrAr(card.attribute) + ' أولًا.';
    if (zone < 0 || zone >= NORMAL_ZONES || P.monsters[zone]) return 'منطقة الوحش هذه مشغولة.';
    return null;
  };

  Duel.prototype.canCaravan = function (side, handIndex) {
    var P = this.P(side);
    for (var z = 0; z < NORMAL_ZONES; z++) {
      if (!P.monsters[z] && !this.validateCaravan(side, handIndex, z)) return true;
    }
    return false;
  };

  Duel.prototype.callCaravan = function (side, handIndex, zone) {
    var err = this.validateCaravan(side, handIndex, zone);
    if (err) return { ok: false, error: err };
    var S = this.state, P = this.P(side);
    var entry = P.hand[handIndex];
    var card = CARDS[entry.id];
    P.hand.splice(handIndex, 1);
    var m = makeMonster(entry.id);
    m.summonedTurn = S.turn;
    P.monsters[zone] = m;
    P.hasCalledLine = true;
    P.monsters.forEach(function (x) {
      if (x && x.attribute === card.attribute) x.cannotAttackTurn = S.turn;
    });
    this.emit('summon', {
      side: side, zone: zone, name: m.name, level: m.level, atk: m.atk, def: m.def,
      caravan: true, set: false,
      text: this.who(side) + ' يستدعي ' + m.name +
        ' على خطّ القافلة — رفاقه من ' + attrAr(card.attribute) + ' يثبتون هذا الدور.'
    });
    this.afterSummon(side, zone, m);
    return { ok: true };
  };

  /* ---------------- turn flow ---------------- */
  Duel.prototype.endTurn = function () {
    if (this.state.winner || this.state.window) return;
    var S = this.state;
    var cur = S.active;
    var next = other(cur);

    ['player', 'ai'].forEach(function (s) {
      S.players[s].monsters.forEach(function (m) { if (m) m.mods = []; });
    });
    S.direct = { player: false, ai: false };
    S.directUsed = { player: false, ai: false };
    S.attacksUsed = { player: 0, ai: 0 };
    S.battleEnded = false;
    S.phase = 'main';

    S.active = next;
    S.turn++;

    ['player', 'ai'].forEach(function (s) {
      S.players[s].monsters.forEach(function (m) {
        if (m) { m.hasAttacked = false; m.positionChanged = false; }
      });
    });
    this.P(next).hasSummoned = false;
    this.P(next).bonusSummon = false;
    this.P(next).hasSetResponse = false;
    this.P(next).hasCalledLine = false;
    this.P(next).hasStacked = false;
    this.P(next).hasBeaconCalled = false;
    this.P(next).hasBalanced = false;
    this.P(next).hasRouted = false;

    this.emit('turn', { side: next, turn: S.turn, text: '— الدور ' + S.turn + ': ' + this.who(next) + ' —' });
    this.draw(next, 1);
  };

  /* ---------------- phases ---------------- */
  var PHASE_NAMES = { main: 'الدور الرئيسي 1', battle: 'دور المعركة', main2: 'الدور الرئيسي 2' };

  Duel.prototype.phaseName = function () {
    return PHASE_NAMES[this.state.phase] || PHASE_NAMES.main;
  };

  Duel.prototype.advancePhase = function (side) {
    var S = this.state;
    if (S.winner) return { ok: false, error: 'انتهت المبارزة.' };
    if (S.window) return { ok: false, error: 'أكمل الردّ المعلّق أولًا.' };
    if (S.active !== side) return { ok: false, error: 'ليس دورك.' };
    if (S.phase === 'main') S.phase = 'battle';
    else if (S.phase === 'battle') S.phase = 'main2';
    else return { ok: false, error: 'هذا آخر دور. أنهِ دورك.' };
    this.emit('phase', {
      side: side, phase: S.phase,
      text: this.who(side) + ' يدخل ' + this.phaseName() + '.'
    });
    return { ok: true };
  };

  /* ---------------- extra deck ---------------- */
  /* Extra deck monsters are called when a condition is true on the board. They
   * are never paid for, so nothing is ever sent to the Archive to bring one out. */
  Duel.prototype.extraReady = function (side, card) {
    var P = this.P(side), F = this.P(other(side));
    function ownCount(fn) {
      var n = 0;
      for (var i = 0; i < P.monsters.length; i++) if (P.monsters[i] && fn(P.monsters[i])) n++;
      return n;
    }
    function foeCount() {
      var n = 0;
      for (var i = 0; i < F.monsters.length; i++) if (F.monsters[i]) n++;
      return n;
    }
    switch (card.call) {
      case 'twoEarth': return ownCount(function (m) { return m.attribute === 'EARTH'; }) >= 2;
      case 'outnumbered': return foeCount() > ownCount(function () { return true; });
      case 'fewCards': return P.hand.length <= 2;
      case 'lowLp': return P.lp <= 2500;
      case 'noFoeMonsters': return foeCount() === 0;
    }
    return false;
  };

  /* The sixth lane is optional now: an extra-deck monster may be called into
   * any empty monster zone, and the extra seat is simply the one the game
   * suggests first. Nothing is paid for either way. */
  Duel.prototype.callZones = function (side) {
    var P = this.P(side), out = [];
    for (var i = 0; i <= EXTRA_ZONE; i++) if (!P.monsters[i]) out.push(i);
    return out;
  };

  Duel.prototype.defaultCallZone = function (side) {
    var P = this.P(side);
    if (!P.monsters[EXTRA_ZONE]) return EXTRA_ZONE;
    return this.findFreeNormalZone(side);
  };

  Duel.prototype.canCallExtra = function (side, index, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner || S.window) return false;
    if (S.active !== side) return false;
    if (S.phase === 'battle') return false;
    if (!this.canSummonMore(side)) return false;
    var z = (zone == null) ? this.defaultCallZone(side) : zone;
    if (z == null || z < 0 || z > EXTRA_ZONE) return false;
    if (P.monsters[z]) return false;
    var id = P.extraDeck[index];
    if (!id) return false;
    return this.extraReady(side, CARDS[id]);
  };

  Duel.prototype.validateExtraCall = function (side, index, zone) {
    var S = this.state, P = this.P(side);
    if (S.winner) return 'انتهت المبارزة.';
    if (S.window) return 'أكمل الردّ المعلّق أولًا.';
    if (S.active !== side) return 'ليس دورك.';
    if (S.phase === 'battle') return 'تُستدعى وحوش الرف الإضافي في الدور الرئيسي فقط.';
    if (!this.canSummonMore(side)) return 'إنزال أو إخفاء وحش واحد فقط كل دور.';
    var z = (zone == null) ? this.defaultCallZone(side) : zone;
    if (z != null && z > EXTRA_ZONE) return 'منطقة غير صالحة.';
    if (P.monsters[z]) return 'تلك المنطقة مشغولة.';
    if (z == null || z < 0) return 'لا توجد منطقة وحش فارغة.';
    var id = P.extraDeck[index];
    if (!id) return 'لا توجد بطاقة كهذه في الرف الإضافي.';
    if (!this.extraReady(side, CARDS[id])) return 'شرط هذا الاستدعاء غير متحقق.';
    return null;
  };

  Duel.prototype.callExtra = function (side, index, zone) {
    var z = (zone == null) ? this.defaultCallZone(side) : zone;
    var err = this.validateExtraCall(side, index, z);
    if (err) return { ok: false, error: err };
    var P = this.P(side);
    var id = P.extraDeck.splice(index, 1)[0];
    var m = makeMonster(id);
    m.isExtra = true;
    m.summonedTurn = this.state.turn;
    P.monsters[z] = m;
    if (P.hasSummoned) P.bonusSummon = true; else P.hasSummoned = true;
    this.emit('summon', {
      side: side, zone: z, name: m.name, level: m.level, atk: m.atk, def: m.def,
      extra: true, set: false,
      text: this.who(side) + ' يستدعي ' + m.name + ' من الرف الإضافي.'
    });
    this.afterSummon(side, z, m);
    return { ok: true, zone: z };
  };

  Duel.prototype.canAct = function (side) {
    return !this.state.winner && this.state.active === side;
  };

  function createDuel(opts) { return new Duel(opts); }

  root.RimalEngine = {
    Duel: Duel,
    createDuel: createDuel,
    LP_START: LP_START,
    MAX_MONSTERS: MAX_MONSTERS,
    NORMAL_ZONES: NORMAL_ZONES,
    EXTRA_ZONE: EXTRA_ZONE,
    MAX_EXTRA: MAX_EXTRA,
    MAX_SUPPORTS: MAX_SUPPORTS,
    MAX_ACTIONS: MAX_ACTIONS,
    BEACON_MAX: BEACON_MAX,
    ROUTE_COST: ROUTE_COST,
    ROUTE_MAX: ROUTE_MAX,
    BEACON_COST: BEACON_COST
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RimalEngine;
})(typeof window !== 'undefined' ? window : globalThis);
