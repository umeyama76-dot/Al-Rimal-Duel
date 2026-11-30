/* Al-Rimal Duel — heuristic opponent AI. Side-parameterised so it can also
 * drive both sides in the headless simulation tests. */
(function (root) {
  'use strict';

  var CARDS = root.RimalCards.CARDS;
  function other(s) { return s === 'player' ? 'ai' : 'player'; }

  var EFFECT_BONUS = {
    draw1: 250, heal500: 200, burn300: 250, burn500: 350,
    pierce: 320, attackBoost500: 250, teamDef300: 180,
    drawOnDestroy: 150, weakenAttacker500: 200, ramToDefense: 200,
    destroyDefender: 420, teamBoost300: 300, indestructible: 700
  };

  function attackers(d, me) {
    var out = [];
    d.P(me).monsters.forEach(function (m, i) {
      if (!m) return;
      if (m.position !== 'attack' || m.faceDown) return;
      if (m.summonedTurn === d.state.turn || m.hasAttacked) return;
      if (m.cannotAttackTurn === d.state.turn || m.stackedTurn === d.state.turn) return;
      if (m.balancedTurn === d.state.turn) return;
      out.push({ m: m, zone: i, atk: d.effAtk(m) + (m.effect === 'attackBoost500' ? 500 : 0) });
    });
    return out;
  }

  function bestEnemyAtk(d, me) {
    var F = d.P(other(me)), best = 0;
    F.monsters.forEach(function (m) {
      if (!m || m.faceDown) return;
      var v = m.position === 'defense' ? d.effDef(m, other(me)) : d.effAtk(m);
      if (v > best) best = v;
    });
    return best;
  }

  function chooseSummon(d, me) {
    var P = d.P(me), F = d.P(other(me));
    if (!d.canSummonMore(me)) return null;
    if (d.state.phase === 'battle') return null;
    var zone = -1;
    for (var z = 0; z < (root.RimalEngine.NORMAL_ZONES || 5); z++) {
      if (!P.monsters[z]) { zone = z; break; }
    }
    if (zone < 0) return null;

    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (c.type !== 'monster') return;
      var score = c.atk + c.def * 0.4 + c.level * 15 + (EFFECT_BONUS[c.effect] || 0);
      if (!best || score > best.score) best = { score: score, idx: idx, card: c };
    });
    if (!best) return null;

    var set = best.card.def > best.card.atk &&
      (F.monsters.some(Boolean) || best.card.atk < 1200);
    return { type: 'summon', handIndex: best.idx, zone: zone, set: set };
  }

  function chooseSetResponse(d, me) {
    var P = d.P(me);
    if (P.hasSetResponse) return null;
    var zone = P.supports.indexOf(null);
    if (zone < 0) return null;
    for (var i = 0; i < P.hand.length; i++) {
      if (CARDS[P.hand[i].id].type === 'response') {
        return { type: 'setResponse', handIndex: i, zone: zone };
      }
    }
    return null;
  }

  function chooseTechnique(d, me) {
    var P = d.P(me), F = d.P(other(me));
    if (d.state.phase === 'battle') return null;
    var atkList = attackers(d, me);
    var foe = [];
    F.monsters.forEach(function (m, i) { if (m) foe.push({ m: m, zone: i }); });
    var maxFoe = bestEnemyAtk(d, me);

    for (var i = 0; i < P.hand.length; i++) {
      var card = CARDS[P.hand[i].id];
      if (card.type !== 'technique') continue;

      if (card.effect === 'draw2' && P.hand.length <= 5) {
        return { type: 'technique', handIndex: i, target: null };
      }
      if (card.effect === 'heal800' && P.lp <= 3500) {
        return { type: 'technique', handIndex: i, target: null };
      }
      if (card.effect === 'restock' && P.deck.length <= 6) {
        return { type: 'technique', handIndex: i, target: null };
      }
      if ((card.effect === 'buffAtk600' || card.effect === 'buffAtk1000') && atkList.length) {
        var amt = card.effect === 'buffAtk600' ? 600 : 1000;
        var sorted = atkList.slice().sort(function (a, b) { return b.atk - a.atk; });
        var top = sorted[0];
        if (foe.length === 0 || top.atk + amt > maxFoe) {
          return { type: 'technique', handIndex: i, target: { side: me, zone: top.zone } };
        }
      }
      if (card.effect === 'teamBuff300' && atkList.length >= 2 && foe.length) {
        return { type: 'technique', handIndex: i, target: null };
      }
      if (card.effect === 'destroyDefense') {
        var defs = [];
        F.monsters.forEach(function (m, z) {
          if (m && (m.position === 'defense' || m.faceDown)) {
            defs.push({ m: m, zone: z, def: d.effDef(m, other(me)) });
          }
        });
        if (defs.length) {
          defs.sort(function (a, b) { return b.def - a.def; });
          return { type: 'technique', handIndex: i, target: { side: other(me), zone: defs[0].zone } };
        }
      }
      if (card.effect === 'directAttack' && foe.length && atkList.length) {
        var total = atkList.reduce(function (s, a) { return s + a.atk; }, 0);
        if (total >= F.lp || atkList.length >= 2) {
          return { type: 'technique', handIndex: i, target: null };
        }
      }
      if (card.effect === 'weakenEnemy500' && foe.length >= 2 && atkList.length) {
        return { type: 'technique', handIndex: i, target: null };
      }
      if (card.effect === 'returnDraw2' && P.hand.length <= 4) {
        var own = P.monsters.map(function (m, z) { return { m: m, zone: z }; })
          .filter(function (x) { return x.m; });
        if (own.length >= 2) {
          own.sort(function (a, b) { return (a.m.atk + a.m.def) - (b.m.atk + b.m.def); });
          return { type: 'technique', handIndex: i, target: { side: me, zone: own[0].zone } };
        }
      }
    }
    return null;
  }

  function attackScore(d, me, a, target) {
    if (target === null) return a.atk + 4;
    if (target.faceDown || target.position === 'defense') {
      var def = d.effDef(target, other(me));
      if (a.atk > def) return 5 + (a.m.effect === 'pierce' ? a.atk - def : 0);
      if (a.atk < def) return -(def - a.atk) - 3;
      return 0;
    }
    var tatk = d.effAtk(target) - (target.effect === 'weakenAttacker500' ? 500 : 0);
    if (a.atk > tatk) return 8 + (a.atk - tatk);
    if (a.atk < tatk) return -(tatk - a.atk) - 6;
    return -1;
  }

  function chooseAttack(d, me) {
    if (d.state.phase !== 'battle') return null;
    if (d.state.battleEnded) return null;
    var F = d.P(other(me));
    var list = attackers(d, me);
    if (!list.length) return null;
    var canDirect = (!F.monsters.some(Boolean) || d.state.direct[me]) && !d.state.directUsed[me];

    var best = null;
    list.forEach(function (a) {
      if (canDirect) {
        var ds = attackScore(d, me, a, null);
        if (!best || ds > best.score) best = { score: ds, az: a.zone, tz: null };
      }
      F.monsters.forEach(function (t, tz) {
        if (!t) return;
        if (t.summonedTurn === d.state.turn) return;
        var s = attackScore(d, me, a, t);
        if (!best || s > best.score) best = { score: s, az: a.zone, tz: tz };
      });
    });
    if (!best || best.score <= 0) return null;
    return { type: 'attack', az: best.az, tz: best.tz };
  }

  function choosePosition(d, me) {
    var P = d.P(me), F = d.P(other(me));
    var foeAtk = 0;
    F.monsters.forEach(function (m) { if (m && !m.faceDown) foeAtk = Math.max(foeAtk, d.effAtk(m)); });
    for (var i = 0; i < P.monsters.length; i++) {
      var m = P.monsters[i];
      if (!m || m.faceDown) continue;
      if (m.position !== 'defense') continue;
      if (m.summonedTurn === d.state.turn || m.positionChanged) continue;
      if (m.balancedTurn === d.state.turn) continue;
      if (d.effAtk(m) <= 0) continue;
      if (d.effAtk(m) > foeAtk) return { type: 'position', zone: i };
    }
    return null;
  }

  /* Exchange: two cards from hand cycle under the deck to call a bigger one.
   * It spends the deployment, so it only wins when the trade is clearly better
   * than the best plain deployment would be. */
  function chooseExchange(d, me) {
    var P = d.P(me);
    if (P.hasSummoned || d.state.phase === 'battle' || d.state.window) return null;
    var zone = -1;
    for (var z = 0; z < (root.RimalEngine.NORMAL_ZONES || 5); z++) if (!P.monsters[z]) { zone = z; break; }
    if (zone < 0) return null;
    var bestSummon = 0;
    P.hand.forEach(function (entry) {
      var c = CARDS[entry.id];
      if (c.type === 'monster') bestSummon = Math.max(bestSummon, c.atk + c.def * 0.4);
    });
    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (c.type !== 'monster') return;
      var pairs = d.exchangePairs(me, idx);
      if (!pairs.length) return;
      var score = c.atk + c.def * 0.4 + (EFFECT_BONUS[c.effect] || 0);
      if (score <= bestSummon + 150) return;
      if (!best || score > best.score) best = { score: score, idx: idx, pairs: pairs };
    });
    if (!best) return null;
    return { type: 'exchange', handIndex: best.idx, zone: zone,
      a: best.pairs[0][0], b: best.pairs[0][1] };
  }

  /* Lane Route: a lane with three route points calls a monster into it for free,
   * on top of the normal deployment. */
  function chooseRoute(d, me) {
    var P = d.P(me);
    if (P.hasRouted || d.state.phase === 'battle' || d.state.window) return null;
    var cost = root.RimalEngine.ROUTE_COST || 3;
    var lane = d.bestRouteLane ? d.bestRouteLane(me) : -1;
    if (lane < 0 || d.routeOf(me, lane) < cost) return null;
    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (c.type !== 'monster') return;
      var score = c.atk + c.def * 0.4 + (EFFECT_BONUS[c.effect] || 0);
      if (!best || score > best.score) best = { score: score, idx: idx };
    });
    if (!best) return null;
    return { type: 'route', handIndex: best.idx, zone: lane };
  }

  /* Balance Call: two monsters whose Levels add up to a card in hand bring it
   * in, at the price of their attacks this turn. */
  function chooseBalance(d, me) {
    var P = d.P(me);
    if (P.hasBalanced || d.state.phase === 'battle' || d.state.window) return null;
    var zone = -1;
    for (var z = 0; z < (root.RimalEngine.NORMAL_ZONES || 5); z++) {
      if (!P.monsters[z]) { zone = z; break; }
    }
    if (zone < 0) return null;
    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (c.type !== 'monster') return;
      var pairs = d.balancePairs(me, idx);
      if (!pairs.length) return;
      var score = c.atk + c.def * 0.4 + (EFFECT_BONUS[c.effect] || 0) + 250;
      if (!best || score > best.score) best = { score: score, idx: idx, pairs: pairs };
    });
    if (!best) return null;
    return { type: 'balance', handIndex: best.idx, zone: zone, a: best.pairs[0][0], b: best.pairs[0][1] };
  }

  /* Growth: a monster that lasted a turn becomes the evolution already sitting
   * in hand, and the base card rides along as cargo. */
  function chooseUpgrade(d, me) {
    var P = d.P(me);
    if (d.state.phase === 'battle' || d.state.window) return null;
    for (var z = 0; z < P.monsters.length; z++) {
      var m = P.monsters[z];
      if (!m || m.faceDown) continue;
      if (!d.canUpgrade(me, z)) continue;
      for (var i = 0; i < P.hand.length; i++) {
        if (!d.validateUpgrade(me, z, i)) {
          var up = CARDS[P.hand[i].id];
          if (up.atk >= d.effAtk(m) - 200) return { type: 'upgrade', zone: z, handIndex: i };
        }
      }
    }
    return null;
  }

  /* Beacon marks: three of them call a pushed monster from the hand for free,
   * so the AI takes the biggest one as soon as it can. */
  function chooseBeacon(d, me) {
    var P = d.P(me);
    if (P.hasBeaconCalled || d.state.window) return null;
    if (d.marksOf(me) < (root.RimalEngine.BEACON_COST || 3)) return null;
    var zone = -1;
    for (var z = 0; z < (root.RimalEngine.NORMAL_ZONES || 5); z++) {
      if (!P.monsters[z]) { zone = z; break; }
    }
    if (zone < 0) return null;
    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (!c.beacon) return;
      if (!d.canBeacon(me, idx)) return;
      var score = c.atk + c.def * 0.4;
      if (!best || score > best.score) best = { score: score, idx: idx };
    });
    if (!best) return null;
    return { type: 'beacon', handIndex: best.idx, zone: zone };
  }

  /* Caravan Line: a free call when two monsters already share an Attribute.
   * The pair has to sit out the turn, so it only takes cards worth the wait. */
  function chooseCaravan(d, me) {
    var P = d.P(me);
    if (P.hasCalledLine || d.state.phase === 'battle' || d.state.window) return null;
    if (!d.caravanAttributes(me).length) return null;
    var zone = -1;
    for (var z = 0; z < (root.RimalEngine.NORMAL_ZONES || 5); z++) {
      if (!P.monsters[z]) { zone = z; break; }
    }
    if (zone < 0) return null;
    var best = null;
    P.hand.forEach(function (entry, idx) {
      var c = CARDS[entry.id];
      if (c.type !== 'monster') return;
      if (!d.canCaravan(me, idx)) return;
      var score = c.atk + c.def * 0.4 + c.level * 15 + (EFFECT_BONUS[c.effect] || 0) + 350;
      if (!best || score > best.score) best = { score: score, idx: idx };
    });
    if (!best) return null;
    return { type: 'caravan', handIndex: best.idx, zone: zone };
  }

  /* Load Stack: spend cargo that is worth spending, then build a stack when the
   * card on top has a cargo effect and the weaker monster is the one covered. */
  function chooseCargo(d, me) {
    var P = d.P(me), F = d.P(other(me));
    if (d.state.phase === 'battle' || d.state.window) return null;
    for (var i = 0; i < P.monsters.length; i++) {
      var m = P.monsters[i];
      if (!m || !m.cargo || !m.cargo.length || m.cargoUsed) continue;
      var eff = CARDS[m.id].cargoEffect;
      if (eff === 'cargoDestroyDefense') {
        if (F.monsters.some(function (x) { return x && (x.position === 'defense' || x.faceDown); })) {
          return { type: 'cargo', zone: i };
        }
      } else if (eff === 'cargoDraw') {
        if (P.deck.length > 4) return { type: 'cargo', zone: i };
      } else if (eff === 'cargoHeal') {
        if (P.lp <= 4500) return { type: 'cargo', zone: i };
      } else if (eff === 'cargoBurn') {
        return { type: 'cargo', zone: i };
      }
    }
    return null;
  }

  function chooseStack(d, me) {
    var P = d.P(me);
    if (P.hasStacked || d.state.phase === 'battle' || d.state.window) return null;
    var zones = [];
    P.monsters.forEach(function (m, z) {
      if (m && !m.faceDown && !(m.cargo && m.cargo.length)) zones.push(z);
    });
    var best = null;
    zones.forEach(function (tz) {
      zones.forEach(function (cz) {
        if (tz === cz) return;
        if (!d.canStack(me, tz, cz)) return;
        var top = P.monsters[tz], cargo = P.monsters[cz];
        if (!CARDS[top.id].cargoEffect) return;
        if (d.effAtk(cargo) > d.effAtk(top)) return;
        best = { type: 'stack', top: tz, cargo: cz };
      });
    });
    return best;
  }

  /* An extra deck card is called when its condition is met. It costs nothing,
   * so the AI simply takes it as soon as it is legal. */
  function chooseExtra(d, me) {
    var P = d.P(me);
    if (!d.canSummonMore(me)) return null;
    if (d.state.phase === 'battle') return null;
    /* a normal lane first, so the optional extra seat stays open for the call
       that follows; the extra seat is the fallback when the board is full */
    var zone = d.findFreeNormalZone(me);
    if (zone < 0) zone = d.defaultCallZone(me);
    if (zone < 0) return null;
    for (var i = 0; i < P.extraDeck.length; i++) {
      if (d.canCallExtra(me, i, zone)) return { type: 'extra', index: i, zone: zone };
    }
    return null;
  }

  /* A pending Response: the AI decides for itself whether to activate it.
   * These are all worth a card, so it takes the first offer and passes when
   * the window belongs to the other side. */
  function chooseWindow(d, me) {
    var w = d.state.window;
    if (!w) return null;
    if (w.side !== me) return { type: 'pass' };
    if (!w.options.length) return { type: 'pass' };
    return { type: 'window', slot: w.options[0].slot };
  }

  function choose(d, me) {
    me = me || 'ai';
    if (d.state.winner) return null;
    if (d.state.window) return chooseWindow(d, me);
    if (d.state.active !== me) return null;
    if (d.state.phase === 'battle') return chooseAttack(d, me);
    return chooseExtra(d, me) || chooseBeacon(d, me) || chooseUpgrade(d, me) ||
      chooseRoute(d, me) || chooseBalance(d, me) || chooseExchange(d, me) ||
      chooseCargo(d, me) || chooseStack(d, me) ||
      chooseCaravan(d, me) || chooseSummon(d, me) || chooseSetResponse(d, me) ||
      chooseTechnique(d, me) || choosePosition(d, me);
  }

  function apply(d, a, me) {
    me = me || 'ai';
    switch (a.type) {
      case 'summon': return d.summon(me, a.handIndex, a.zone, { set: a.set });
      case 'setResponse': return d.setResponse(me, a.handIndex, a.zone);
      case 'technique': return d.activateTechnique(me, a.handIndex, a.target);
      case 'attack': return d.attack(me, a.az, a.tz);
      case 'position': return d.changePosition(me, a.zone);
      case 'phase': return d.advancePhase(me);
      case 'extra': return d.callExtra(me, a.index, a.zone);
      case 'stack': return d.stackMonsters(me, a.top, a.cargo);
      case 'unstack': return d.unstackMonster(me, a.zone);
      case 'cargo': return d.spendCargo(me, a.zone);
      case 'caravan': return d.callCaravan(me, a.handIndex, a.zone);
      case 'beacon': return d.callBeacon(me, a.handIndex, a.zone);
      case 'upgrade': return d.upgradeMonster(me, a.zone, a.handIndex);
      case 'balance': return d.callBalance(me, a.handIndex, a.zone, a.a, a.b);
      case 'route': return d.callRoute(me, a.handIndex, a.zone);
      case 'exchange': return d.callExchange(me, a.handIndex, a.zone, a.a, a.b);
      case 'window': return d.activateWindow(me, a.slot);
      case 'pass': return d.passWindow(me);
    }
    return { ok: false, error: 'unknown action' };
  }

  /* One complete decision: play a card/attack, walk to the next phase, or end
   * the turn. Shared by the UI and the headless simulations. */
  function step(d, me) {
    me = me || 'ai';
    /* a Response belonging to the other side: the AI must wait for them */
    if (d.state.window && d.state.window.side !== me) return { kind: 'wait' };
    var a = choose(d, me);
    if (a) return { kind: 'action', action: a, result: apply(d, a, me) };
    if (d.state.phase === 'main' || d.state.phase === 'battle') {
      return { kind: 'phase', result: d.advancePhase(me) };
    }
    d.endTurn();
    return { kind: 'endTurn' };
  }

  async function aiTurn(duel, ui) {
    var guard = 0;
    while (!duel.state.winner && duel.state.active === 'ai' && guard++ < 40) {
      var s = step(duel, 'ai');
      await ui.drain();
      if (s.kind === 'wait') break;
      if (s.kind === 'action' && s.result && s.result.ok === false) break;
      if (s.kind === 'endTurn') break;
      await ui.delay(360);
    }
  }

  root.RimalAI = { aiTurn: aiTurn, choose: choose, apply: apply, step: step };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RimalAI;
})(typeof window !== 'undefined' ? window : globalThis);
