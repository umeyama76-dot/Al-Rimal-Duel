/* Al-Rimal Duel — browser UI.
 *
 * Modes:
 *   'ai'  — one player against the built-in opponent.
 *   'lan' — two players, each on their own device, over the local server.
 *           This browser only ever holds a state redacted for its own seat.
 */
(function () {
  'use strict';

  var NC = window.RimalCards;
  var NE = window.RimalEngine;
  var NA = window.RimalAI;
  var NET = window.RimalNet;
  var CARDS = NC.CARDS;
  var ART = NC.ART;

  var APP = { name: 'Al-Rimal Duel', tagline: 'a clean card duel', taglineAr: 'مبارزة بطاقات نظيفة' };

  var SFX = window.RimalSfx;
  var PREFS_KEY = 'alrimal.prefs';

  /* Eight geometric emblems: no faces, no figures, no religious symbols. */
  var EMBLEMS = [
    { id: 'star', glyph: '✦', name: 'Star' },
    { id: 'dune', glyph: '≈', name: 'Dune' },
    { id: 'arch', glyph: '▭', name: 'Arch' },
    { id: 'ring', glyph: '○', name: 'حلقة' },
    { id: 'peak', glyph: '△', name: 'قمة' },
    { id: 'lattice', glyph: '▦', name: 'شبكة' },
    { id: 'wave', glyph: '∿', name: 'موجة' },
    { id: 'sunwheel', glyph: '✷', name: 'شمس دائرة' }
  ];
  var THEMES = [
    { id: 'dune', name: 'الكثيب' },
    { id: 'night', name: 'قافلة الليل' },
    { id: 'manuscript', name: 'المخطوط' }
  ];

  var prefs = {
    name: '', emblem: 'star', theme: 'dune',
    deck: null, extraDeck: null,
    muted: false, volume: 0.6, speed: 'normal', foresight: true,
    fieldZoom: 1,
    wins: 0, losses: 0, badges: []
  };
  var FIELD_ZOOM_LEVELS = [1, 1.15, 1.3];

  /* Badges are plain achievements: no points, no currency, no purchases. */
  var BADGES = [
    { id: 'first-win', glyph: '✦', name: 'أول فوز', hint: 'افز بمبارزة.' },
    { id: 'five-wins', glyph: '✧', name: 'خمسة انتصارات', hint: 'افز بخمس مبارزات.' },
    { id: 'steady', glyph: '◈', name: 'يد ثابتة', hint: 'افز و3000 نقطة حياة أو أكثر باقية.' },
    { id: 'comeback', glyph: '▲', name: 'عودة', hint: 'افز بعد أن تنزل دون 1500 نقطة حياة.' },
    { id: 'full-lane', glyph: '▦', name: 'خمسة ممرات', hint: 'تحكّم بخمسة وحوش في وقت واحد.' },
    { id: 'patient', glyph: '○', name: 'مبارز صبور', hint: 'افز بمبارزة تتجاوز الدور 15.' }
  ];
  var run = { maxMonsters: 0, minLp: 0, techniques: 0 };
  function resetRun() { run = { maxMonsters: 0, minLp: NE.LP_START, techniques: 0 }; }
  var reducedMotion = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SPEED = { normal: 1, fast: 0.55, calm: 1.25, reduced: 0.08 };

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        Object.keys(prefs).forEach(function (k) { if (p[k] !== undefined) prefs[k] = p[k]; });
      }
    } catch (e) { /* storage unavailable: defaults are fine */ }
    if (FIELD_ZOOM_LEVELS.indexOf(Number(prefs.fieldZoom)) < 0) prefs.fieldZoom = 1;
    else prefs.fieldZoom = Number(prefs.fieldZoom);
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
  }
  /* ---------------- deck ---------------- */
  function savedDeck() {
    var C = window.RimalCards;
    var d = prefs.deck, x = prefs.extraDeck;
    if (window.RimalDeckBuilder && window.RimalDeckBuilder.validate(d, x).ok) return { deck: d.slice(), extra: x.slice() };
    return { deck: C.DECK.slice(), extra: C.EXTRA_DECK.slice() };
  }

  function deckSummary() {
    var d = savedDeck();
    return d.deck.length + ' بطاقة · ' + d.extra.length + ' للرف الإضافي';
  }

  function openDeckBuilder(fromMenu) {
    if (!window.RimalDeckBuilder) { toast('بناء الرف لا يزال يُحمَّل.'); return; }
    var cur = savedDeck();
    if (fromMenu) closeModal(); else $('#settings').hidden = true;
    window.RimalDeckBuilder.open({
      deck: cur.deck, extra: cur.extra,
      onSave: function (deck, extra) {
        prefs.deck = deck;
        prefs.extraDeck = extra;
        savePrefs();
        if (fromMenu) showStart();
        else { $('#settings').hidden = false; renderSettings(); }
        toast('حُفظ الرف — سيُطبَّق في مبارزتك القادمة.');
      },
      onClose: function () {
        if (fromMenu) showStart();
        else $('#settings').hidden = false;
      }
    });
  }

  function emblemOf(id) {
    for (var i = 0; i < EMBLEMS.length; i++) if (EMBLEMS[i].id === id) return EMBLEMS[i];
    return EMBLEMS[0];
  }
  function applyPrefs() {
    document.documentElement.dataset.theme = prefs.theme;
    document.body.classList.toggle('reduce-fx', reducedMotion || prefs.speed === 'reduced');
    applyFieldZoom();
    if (SFX) { SFX.setMuted(prefs.muted); SFX.setVolume(prefs.volume); }
    renderProfileChip();
    var btn = $('#btn-sound');
    if (btn) {
      btn.classList.toggle('off', prefs.muted);
      btn.textContent = prefs.muted ? '🔇' : '🔊';
      btn.title = prefs.muted ? 'المؤثرات الصوتية مطفأة' : 'المؤثرات الصوتية مشغّلة';
    }
  }

  function applyFieldZoom() {
    var zoom = Number(prefs.fieldZoom) || 1;
    var smallScreen = window.matchMedia && window.matchMedia('(max-width: 999px)').matches;
    document.documentElement.style.setProperty('--field-zoom', String(zoom));
    document.documentElement.classList.toggle('field-zoom-active', smallScreen && zoom > 1);
  }

  function renderProfileChip() {
    var btn = $('#profile-btn');
    if (!btn) return;
    var em = emblemOf(prefs.emblem);
    btn.innerHTML =
      '<span class="pc-emblem">' + em.glyph + '</span>' +
      '<span class="pc-name">' + esc(prefs.name || 'مبارز') + '</span>' +
      '<span class="pc-record">' + (prefs.wins || 0) + '–' + (prefs.losses || 0) + '</span>';
    btn.title = 'الملف: ' + (prefs.name || 'مبارز');
  }

  function $(s) { return document.querySelector(s); }
  function delay(ms) {
    var f = SPEED[prefs.speed] || 1;
    if (reducedMotion) f = Math.min(f, 0.08);
    return new Promise(function (r) { setTimeout(r, Math.round(ms * f)); });
  }
  function sfx(name, pan) {
    if (!SFX) return;
    SFX.play(name, { pan: pan == null ? 0 : pan });
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function otherSide(s) { return s === 'player' ? 'ai' : 'player'; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var ui = {
    duel: null,
    mode: 'ai',          // 'ai' | 'lan'
    mySide: 'player',    // the seat this browser plays
    sel: null,           // {kind:'hand', index, set} | {kind:'attacker', zone}
    targeting: null,     // {handIndex, card, targets}
    busy: false,         // an action of ours is in flight
    animating: false,    // a batch is playing
    ended: false,
    lobby: null,         // { code, waiting, error }
    syncSeq: 0,
    syncOn: false,
    dealUntil: 0,
    lastLp: {},
    batchWaiters: []
  };

  function isBusy() { return ui.busy || ui.animating; }
  function isHuman(side) {
    var d = ui.duel;
    if (!d) return false;
    /* one-device duel: whoever is to move is the human who can see a hand */
    if (ui.mode === 'local') return side === d.state.active;
    return side === (ui.mode === 'ai' ? 'player' : ui.mySide);
  }
  function rowOf(side) { return side === ui.mySide ? 'player' : 'ai'; }
  function activeSide() { return ui.duel ? ui.duel.state.active : 'player'; }
  function plainName(side) {
    if (ui.duel && ui.duel.state.labels && ui.duel.state.labels[side]) {
      if (ui.mode === 'lan') return ui.duel.state.labels[side];
    }
    if (ui.mode === 'ai') return side === 'player' ? 'أنت' : 'الخصم';
    return side === 'player' ? 'اللاعب 1' : 'اللاعب 2';
  }
  function sideLabel(side) {
    return plainName(side) + (ui.mode === 'lan' && side === ui.mySide ? ' (أنت)' : '');
  }
  function canActSide(side) {
    /* a pending Response has the floor: nothing else may be played until the
       prompt is answered, so no lane lights up behind it */
    return !!ui.duel && !isBusy() && !ui.lobby && !ui.passGate && !ui.duel.state.winner &&
      !ui.duel.state.window &&
      ui.duel.state.active === side && isHuman(side);
  }

  /* ---------------- card rendering ---------------- */
  var RACE_AR = {
    Warrior: 'محارب', Machine: 'آلة', Plant: 'نبات', Rock: 'صخر', Aqua: 'مائي',
    'Winged Beast': 'طير', Beast: 'وحش', Reptile: 'زاحف', Insect: 'حشرة', Pyro: 'لهب'
  };
  var ATTR_AR = { EARTH: 'الأرض', WIND: 'الريح', WATER: 'الماء', FIRE: 'النار', LIGHT: 'النور', DARK: 'الظلام' };
  /* A shape, not a Latin initial: the gem has to read on a 54 px card and in an
     Arabic interface. Each one is safe text, never an emoji. */
  var ATTR_MARK = { EARTH: '▲', WIND: '≈', WATER: '▼', FIRE: '✶', LIGHT: '✧', DARK: '●' };
  function raceAr(r) { return RACE_AR[r] || r; }
  function attrAr(a) { return ATTR_AR[a] || a; }
  /* Every race gets an original abstract seal, drawn as a plain path so it can
     be tinted by CSS, reused as the arrival burst, and still read at 54 px.
     No letters, no emoji, no borrowed marks. */
  var RACE_CREST = {
    warrior:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 86 20v26c0 20-15 36-36 44C29 82 14 66 14 46V20z"/><path class="cut" d="M50 24 63 50h-8l5 26-20-30h8z"/></svg>',
    beast:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 12c7 20 10 42 8 66-1 7-8 9-11 3-4-22-2-47 3-69z"/><path d="M52 6c7 22 10 46 8 72-1 7-8 9-11 3-4-24-2-51 3-75z"/><path d="M76 14c6 19 9 39 7 60-1 7-8 9-11 3-4-20-2-43 4-63z"/></svg>',
    machine:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 86 26v48L50 94 14 74V26z"/><path class="cut" d="M50 30 68 40v20L50 70 32 60V40z"/></svg>',
    plant:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M46 94h8V40h-8z"/><path d="M46 62C30 62 16 50 14 30c17 0 32 12 32 32z"/><path d="M54 50c0-18 13-30 32-30 0 20-14 32-32 32z"/></svg>',
    rock:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8 84 36 72 88 28 88 16 36z"/><path class="cut" d="M50 8 50 88 28 88 16 36z"/></svg>',
    aqua:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c6 12 14 20 14 28a14 14 0 0 1-28 0c0-8 8-16 14-28z"/><path d="M4 58c14-16 28-16 42 0s28 16 42 0v14c-14 16-28 16-42 0S18 56 4 72z"/><path d="M4 78c14-16 28-16 42 0s28 16 42 0v14c-14 16-28 16-42 0S18 76 4 92z"/></svg>',
    'winged-beast':
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M48 92C38 68 26 48 6 28c20-3 36 5 44 22z"/><path d="M52 92c10-24 22-44 42-64-20-3-36 5-44 22z"/><path d="M50 30c3 10 3 22 0 34-3-12-3-24 0-34z"/></svg>',
    reptile:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 80 30 50 54 20 30z"/><path d="M50 34 76 56 50 78 24 56z"/><path d="M50 58 72 76 50 94 28 76z"/></svg>',
    insect:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 24c18 0 31 15 31 34S68 94 50 94 19 77 19 58s13-34 31-34z"/><path class="cut" d="M46 30h8v60h-8z"/><path d="M44 20 28 4l18 8z"/><path d="M56 20 72 4l-18 8z"/></svg>',
    pyro:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4c6 20 26 30 26 52 0 20-12 36-26 36S24 76 24 56c0-14 10-22 14-34 2 10 6 14 10 18 3-14 2-24 2-36z"/><path class="cut" d="M50 46c4 10 10 16 10 26 0 9-5 16-10 20-5-4-10-11-10-20 0-10 6-16 10-26z"/></svg>'
  };
  function raceSlug(r) {
    return String(r == null ? '' : r).toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  /* Extra-deck cards carry type 'extra' (the tag itself marks the deck), but
   * they are monsters in every way a player reads a card: art, level, ATK/DEF.
   * One predicate keeps every face honest. */
  function isMonsterCard(c) { return !!c && (c.type === 'monster' || c.type === 'extra'); }

  function cardEl(id, opts) {
    opts = opts || {};
    var c = CARDS[id];
    var e = document.createElement('div');
    var boss = isMonsterCard(c) && c.level >= 5;
    var rSlug = isMonsterCard(c) ? raceSlug(c.race) : '';
    e.className = 'card ' + (isMonsterCard(c) ? 'monster' : c.type) +
      (c.type === 'extra' ? ' extra' : '') +
      (c.attribute ? ' attr-' + c.attribute.toLowerCase() : '') +
      (rSlug ? ' race-' + rSlug : '') +
      (boss ? ' boss' : '');
    e.dataset.cardId = id;
    /* the tag a player reads at a glance: monster / technique / response, and
       the extra deck gets its own so it never looks like a main-deck monster */
    e.dataset.kind = c.extra ? 'extra' : c.type;
    if (rSlug) e.dataset.race = rSlug;

    if (isMonsterCard(c)) {
      var atk = opts.effAtk != null ? opts.effAtk : c.atk;
      var def = opts.effDef != null ? opts.effDef : c.def;
      var pips = '';
      for (var i = 0; i < c.level; i++) pips += '<i></i>';
      e.innerHTML =
        '<div class="card-inner">' +
          '<div class="card-top">' +
            '<span class="attr-gem" title="' + esc(attrAr(c.attribute)) + '"' +
              ' aria-label="' + esc(attrAr(c.attribute)) + '">' +
              (ATTR_MARK[c.attribute] || esc(c.attribute.charAt(0))) + '</span>' +
            '<span class="cname">' + esc(c.name) + '</span>' +
            '<span class="clv" title="المستوى ' + c.level + '">' + c.level + '</span>' +
          '</div>' +
          '<div class="card-level" aria-hidden="true">' + pips + '</div>' +
          '<div class="card-art">' + ART[c.art] +
            (rSlug && RACE_CREST[rSlug]
              ? '<span class="race-crest" aria-hidden="true">' + RACE_CREST[rSlug] + '</span>'
              : '') +
          '</div>' +
          '<div class="card-meta">' +
            '<span class="race">' + esc(raceAr(c.race)) + '</span>' +
            '<span class="sep">·</span>' +
            '<span class="attr">' + esc(attrAr(c.attribute)) + '</span>' +
            (c.extra ? '<span class="tag extra-tag">الرف الإضافي</span>'
              : (c.effect ? '<span class="tag">FX</span>' : '')) +
          '</div>' +
          '<div class="card-foot">' +
            '<span class="stat atk"><i>هجوم</i><b' + (atk !== c.atk ? ' class="mod"' : '') +
              '>' + atk + '</b></span>' +
            '<span class="stat def"><i>دفاع</i><b' + (def !== c.def ? ' class="mod"' : '') +
              '>' + def + '</b></span>' +
          '</div>' +
        '</div>' +
        (c.extra ? '<span class="kind-mark" aria-hidden="true">✦</span>' : '');
    } else {
      var tech = c.type === 'technique';
      e.innerHTML =
        '<div class="card-inner">' +
          '<div class="card-top">' +
            '<span class="type-pip">' + (tech ? 'T' : 'R') + '</span>' +
            '<span class="cname">' + esc(c.name) + '</span>' +
          '</div>' +
          '<div class="card-art">' + ART[c.art] + '</div>' +
          '<div class="card-text">' + esc(c.text) + '</div>' +
          '<div class="card-tag">' + (tech ? '✦ تقنية' : '◈ ردّ') + '</div>' +
        '</div>';
    }
    return e;
  }

  function backEl() {
    var e = document.createElement('div');
    e.className = 'card back';
    e.innerHTML = '<div class="back-frame"><span class="back-star">&#10022;</span></div>';
    return e;
  }

  var NORMAL_ZONES = NE.NORMAL_ZONES || 5;
  var EXTRA_ZONE = NE.EXTRA_ZONE || 5;

  /* A lane is a control as much as a rectangle: it takes focus, carries a
   * name for a screen reader, and Enter/Space do what a tap does. */
  function zoneEl(side, kind, index) {
    var z = document.createElement('div');
    z.className = 'zone ' + kind;
    z.dataset.zone = index;
    z.dataset.side = side;
    z.dataset.kind = kind;
    z.setAttribute('role', 'button');
    z.tabIndex = 0;
    z.setAttribute('aria-label', (kind === 'monster' ? 'منطقة وحش ' : 'منطقة دعم ') +
      (kind === 'monster' && index === EXTRA_ZONE ? 'إضافية' : String(index + 1)));
    if (kind === 'monster' && index === EXTRA_ZONE) {
      z.classList.add('extra');
      z.title = 'المنطقة الإضافية';
    } else {
      z.dataset.lane = String(index + 1);
    }
    return z;
  }

  /* ---------------- main render ---------------- */
  /* The phase stepper under the board follows the board reference: four steps,
     the draw always behind you, then your main phases either side of battle. */
  var PHASE_STEPS = [
    { key: 'draw', short: 'سحب', long: 'دور السحب', fixed: true },
    { key: 'main', short: 'رئيسي', long: 'الدور الرئيسي 1' },
    { key: 'battle', short: 'معركة', long: 'دور المعركة' },
    { key: 'main2', short: 'رئيسي 2', long: 'الدور الرئيسي 2' }
  ];
  function phaseName() {
    var key = (ui.duel && ui.duel.state.phase) || 'main';
    for (var i = 0; i < PHASE_STEPS.length; i++) if (PHASE_STEPS[i].key === key) return PHASE_STEPS[i].long;
    return PHASE_STEPS[0].long;
  }
  function phaseText() {
    var d = ui.duel;
    if (!d) return '';
    if (d.state.winner) return 'انتهت المبارزة';
    if (ui.lobby) return 'بانتظار لاعب ثانٍ';
    if (d.state.active === ui.mySide) return phaseName() + ' — دورك';
    if (ui.mode === 'ai') return phaseName() + ' — دور الخصم';
    return phaseName() + ' — ' + plainName(d.state.active);
  }

  function render() {
    var d = ui.duel;
    if (!d) return;
    /* one place that guarantees the result screen, whatever path ended the duel */
    if (d.state.winner && !ui.ended) { endGame(); return; }
    var mine = ui.mySide, theirs = otherSide(mine);

    $('#turn-badge').textContent = 'الدور ' + d.state.turn;
    var myLabel = sideLabel(mine);
    var em = emblemOf(prefs.emblem);
    $('#player-portrait').textContent = ui.mode === 'ai' ? em.glyph : '\u2726';
    $('#player-portrait').title = ui.mode === 'ai' ? 'الشعار: ' + em.name : 'أنت';
    $('#ai-portrait').textContent = '\u25c8';
    $('#ai-portrait').title = plainName(theirs);
    $('#player-name').textContent = ui.mode === 'ai' ? (prefs.name || myLabel) : myLabel;
    $('#ai-name').textContent = sideLabel(theirs);
    updateSide('player', mine);
    updateSide('ai', theirs);

    $('#phase-label').textContent = phaseText();
    renderPhaseRail();

    document.body.classList.toggle('opp-turn', ui.mode === 'ai' && d.state.active === theirs);
    document.body.classList.toggle('lan', ui.mode === 'lan');
    document.body.classList.toggle('my-turn', !d.state.winner && d.state.active === mine);

    if (!d.state.winner) {
      var mineP = d.state.players[mine];
      var laneCount = 0;
      for (var mi = 0; mi < mineP.monsters.length; mi++) if (mineP.monsters[mi]) laneCount++;
      if (laneCount > run.maxMonsters) run.maxMonsters = laneCount;
      if (mineP.lp < run.minLp) run.minLp = mineP.lp;
    }

    renderHands();
    renderZones();
    markPiles();
    var pv = $('#preview');
    if (pv && !pv.classList.contains('has-card')) resetPreview();
    renderContext();
    renderStatus();
    renderFeed();
    fitSidebar();
    renderWindowPrompt();

    var endLocked = isBusy() || !!ui.lobby || !!ui.passGate || !!d.state.winner ||
      !!d.state.window || !isHuman(d.state.active);
    ['#end-turn', '#end-turn-phone'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = endLocked;
    });
    var logPhone = $('#log-phone');
  if (logPhone) logPhone.addEventListener('click', function () { if (ui.duel) openLogView(); });
  ['#restart', '#restart-phone'].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      b.textContent = ui.mode === 'lan' ? 'اترك' : 'القائمة';
      b.disabled = isBusy();
    });

    /* one device, two players: every hand-over gets a cover screen */
    if (ui.mode === 'local' && !ui.lobby && !d.state.winner && !ui.passGate &&
        ui.passFor !== d.state.active) {
      showPassGate(d.state.active);
    }
  }

  function showPassGate(side) {
    ui.passGate = side;
    openModal();
    $('#modal-box').innerHTML =
      '<div class="pass-gate">' +
      '<p class="pg-kicker">مرّر الجهاز</p>' +
      '<h2>' + esc(plainName(side)) + ' — دورك</h2>' +
      '<p class="muted">اليد الأخرى مخفية حتى يعود الجهاز. ' +
      'اضغط «جاهز» عندما يكون في اليد الصحيحة.</p>' +
      '<div class="modal-actions"><button class="btn primary" id="pass-ready">جاهز</button></div>' +
      '</div>';
    $('#pass-ready').addEventListener('click', function () {
      ui.passGate = null;
      ui.passFor = side;
      closeModal();
      sfx('turn', 0.2);
      render();
    });
  }

  function advancePhase() {
    var d = ui.duel;
    if (!d || isBusy()) return;
    if (!canActSide(d.state.active)) return;
    ui.sel = null;
    ui.targeting = null;
    doAction({ type: 'phase', side: d.state.active });
  }

  function updateSide(row, side) {
    var P = ui.duel.state.players[side];
    var pct = Math.max(0, Math.min(100, (P.lp / NE.LP_START) * 100));
    $('#' + row + '-lp').textContent = P.lp;
    $('#' + row + '-lp-fill').style.width = pct + '%';
    ['deck', 'archive', 'extra', 'hand-count'].forEach(function (k) {
      var n = $('#' + row + '-' + k);
      if (!n) return;
      n.textContent = k === 'deck' ? P.deck.length
        : k === 'archive' ? P.archive.length
        : k === 'extra' ? (P.extraDeck ? P.extraDeck.length : 0)
        : P.hand.length;
    });
    var piles = { deck: P.deck.length, extra: (P.extraDeck || []).length, archive: P.archive.length, hand: P.hand.length };
    for (var k in piles) {
      var t = $('#' + row + '-tile-' + k);
      if (t) t.textContent = piles[k];
    }

    var prev = ui.lastLp[row];
    if (P.lp > 0 && P.lp <= 1500 && prev != null && prev > 1500) {
      sfx('lowlp', side === ui.mySide ? 0.25 : -0.25);
    }
    if (prev != null && prev !== P.lp) {
      var box = $('#' + row + '-score');
      box.classList.remove('lp-loss', 'lp-gain');
      void box.offsetWidth;
      box.classList.add(P.lp < prev ? 'lp-loss' : 'lp-gain');
    }
    ui.lastLp[row] = P.lp;

    /* Beacon marks: three pips under the life points, on both plates */
    var box = $('#' + row + '-score');
    if (box) {
      var marks = (ui.duel.state.marks && ui.duel.state.marks[side]) || 0;
      var mr = box.querySelector('.beacon-row');
      if (!mr) {
        mr = document.createElement('div');
        mr.className = 'beacon-row';
        (box.querySelector('.duelist-body') || box).appendChild(mr);
      }
      if (mr.getAttribute('data-marks') !== String(marks)) {
        mr.setAttribute('data-marks', String(marks));
        mr.innerHTML = '';
        for (var pi = 0; pi < 3; pi++) {
          mr.appendChild(el('span', 'beacon-pip' + (pi < marks ? ' on' : ''), ''));
        }
      }
      mr.title = 'علامات المِنارة: ' + marks + ' من 3' + (marks >= 3 ? ' — يمكن نداء مِنارة' : '');
      mr.classList.toggle('ready', marks >= 3);
    }
  }

  function renderHands() {
    renderHandRow(ui.mySide, '#player-hand');
    renderHandRow(otherSide(ui.mySide), '#ai-hand');
  }

  function renderHandRow(side, sel) {
    var P = ui.duel.state.players[side];
    var row = $(sel);
    row.innerHTML = '';
    /* the fan's card width divides the row, so a long hand shrinks to fit
       instead of walking off the stage (see .hand-card in css/board.css) */
    row.style.setProperty('--bd-hand-n', String(Math.max(1, P.hand.length)));
    var reveal = isHuman(side);
    row.classList.toggle('revealed', reveal);
    row.classList.toggle('hidden-hand', !reveal);

    if (!reveal) {
      for (var i = 0; i < P.hand.length; i++) {
        var back = miniBack();
        fanCard(back, i, P.hand.length);
        row.appendChild(back);
      }
      return;
    }
    if (!P.hand.length) {
      row.appendChild(el('span', 'muted', 'لا بطاقات في اليد'));
      return;
    }
    var dealing = Date.now() < ui.dealUntil;
    P.hand.forEach(function (entry, idx) {
      var c = cardEl(entry.id, {});
      c.classList.add('hand-card');
      c.setAttribute('role', 'button');
      c.tabIndex = 0;
      c.setAttribute('aria-label', CARDS[entry.id].name +
        (CARDS[entry.id].type === 'monster' ? ' — وحش' :
          CARDS[entry.id].type === 'response' ? ' — ردّ' : ' — تقنية'));
      fanCard(c, idx, P.hand.length);
      var cardDef = CARDS[entry.id];
      if (side === ui.duel.state.active && ui.duel.state.phase === 'battle') {
        c.classList.add('illegal');
        c.title = 'لا تُلعَب ' + cardDef.name + ' إلا في الدور الرئيسي.';
      }
      if (dealing) {
        c.classList.add('deal-in');
        c.style.animationDelay = (idx * 55) + 'ms';
      }
      if (ui.sel && ui.sel.kind === 'hand' && ui.sel.side === side &&
          ui.sel.index === idx) c.classList.add('selected');
      if (ui.exchange && ui.exchange.side === side) {
        if (ui.exchange.handIndex === idx) c.classList.add('trade-call');
        else if (ui.exchange.picks.indexOf(idx) >= 0) c.classList.add('trade-picked');
        else if (cardDef.type === 'monster') c.classList.add('tradeable');
      }
      c.addEventListener('click', function (e) { onHand(side, idx, e.currentTarget); });
      row.appendChild(c);
    });
  }

  function miniBack() {
    var b = document.createElement('div');
    b.className = 'mini-back';
    return b;
  }

  /* The perspective board fans the hand: rotation and a small drop are set here
   * because they depend on how many cards are held. The CSS only reads them. */
  function fanCard(node, idx, count) {
    var mid = (count - 1) / 2;
    var rot = count > 1 ? (idx - mid) / mid * 16 : 0;
    /* the arc grows with the square of the distance from the middle, so a long
       hand would swing its outer cards out of the hand band: the amplitude
       fades once the fan passes seven cards */
    var amp = 1.7 * Math.min(1, 7 / Math.max(7, count));
    node.style.setProperty('--bd-rot', rot.toFixed(2) + 'deg');
    node.style.setProperty('--bd-arc', (Math.abs(idx - mid) * Math.abs(idx - mid) * amp).toFixed(1) + 'px');
    node.style.zIndex = String(10 + Math.round(mid - Math.abs(idx - mid)));
  }

  /* Predicted result of attacking one target — shown on the zone itself. */
  function strikeHint(az, side, tz) {
    var d = ui.duel;
    var A = d.state.players[side].monsters[az];
    var m = d.state.players[otherSide(side)].monsters[tz];
    if (!A || !m) return null;
    if (m.faceDown) return { text: 'مخفي', cls: '' };
    var atk = d.effAtk(A) + (A.effect === 'attackBoost500' ? 500 : 0);
    if (m.position === 'defense') {
      var def = d.effDef(m, otherSide(side));
      if (atk > def) return { text: A.effect === 'pierce' ? 'يكسر ' + (atk - def) : 'يكسره', cls: 'good' };
      if (atk === def) return { text: 'يُصدّ', cls: '' };
      return { text: 'تخسر ' + (def - atk) + ' LP', cls: 'bad' };
    }
    var t = d.effAtk(m);
    if (atk > t) return { text: 'يكسر ' + (atk - t), cls: 'good' };
    if (atk === t) return { text: 'يسقطان', cls: 'bad' };
    return { text: 'تخسر ' + (t - atk) + ' LP', cls: 'bad' };
  }

  /* one monster zone, wherever it is drawn (lane or Extra Zone) */
  function monsterZone(side, i, m, canAct, P) {
    var d = ui.duel;
    var extra = i === EXTRA_ZONE;
    var z = zoneEl(side, 'monster', i);
    if (m) {
      z.classList.add('occupied');
      z.setAttribute('aria-label', (extra ? 'المنطقة الإضافية' : 'منطقة وحش ' + (i + 1)) +
        ' — ' + sideLabel(side) + ' — ' + (m.faceDown ? 'وحش مخفي' : m.name) +
        (m.position === 'defense' ? '، دفاع' : '، هجوم') +
        (m.hasAttacked ? '، هجم هذا الدور' :
          (side === d.state.active && canAttackNow(d, m) ? '، جاهز للهجوم' : '')));
      if (m.summonedTurn === d.state.turn) z.classList.add('fresh');
      if (m.faceDown) {
        var back = backEl();
        /* a set monster is in Defense Position, so it lies on its side */
        if (m.position === 'defense') back.classList.add('in-defense');
        if (side === ui.mySide) {
          back.dataset.cardId = m.id;
          back.title = 'وحش مخفي: ' + m.name;
        }
        z.appendChild(back);
      } else {
        z.appendChild(fieldMonsterEl(side, i, m, canAct));
        z.classList.add(m.position === 'defense' ? 'is-defense' : 'is-attack');
        if (m.position === 'defense') z.appendChild(el('span', 'def-chip', 'دفاع'));
      }
    } else if (extra) {
      /* nothing is written inside the slot: the dashed rim and the pile count
         beside the field say what it is and what it holds */
      z.classList.add('empty-extra');
      z.setAttribute('aria-label', 'المنطقة الإضافية' +
        (P.extraDeck.length ? ' — ' + P.extraDeck.length + ' في الرف الإضافي' : ' — فارغة'));
      z.title = 'المنطقة الإضافية — مقعد سادس اختياري، لا شرط للنداء';
    }

    var selAttacker = ui.sel && ui.sel.kind === 'attacker';
    var selMonster = ui.sel && (ui.sel.kind === 'monster' || selAttacker) && ui.sel.side === side;
    if (ui.targeting && allowedTarget(side, i)) z.classList.add('targetable');

    if (canAct && ui.sel && ui.sel.kind === 'hand' && ui.sel.side === side && !extra) {
      var handCard = CARDS[d.state.players[side].hand[ui.sel.index].id];
      if (!m && handCard.type === 'monster') z.classList.add('placeable');
    }
    if (canAct && ui.sel && ui.sel.kind === 'extra' && ui.sel.side === side && !m) {
      z.classList.add('placeable');
    }
    if (canAct && extra && !m && P.extraDeck.length) z.classList.add('callable');

    if (!extra) {
      z.dataset.route = String(d.routeOf ? d.routeOf(side, i) : 0);
      var dots = el('span', 'lane-route');
      dots.appendChild(el('i'));
      dots.appendChild(el('i'));
      dots.appendChild(el('i'));
      z.appendChild(dots);
      if (d.routeOf && d.routeOf(side, i) >= (NE.ROUTE_COST || 3)) z.classList.add('route-ready');
    }

    if (selMonster && i === ui.sel.zone) z.classList.add('attacker-selected');
    if (selAttacker) {
      var fresh = m && m.summonedTurn === d.state.turn;
      if (side !== ui.sel.side && m && !fresh) z.classList.add('attack-target');
      else if (side === ui.sel.side && i !== ui.sel.zone) z.classList.add('dimmed');
    }
    if (selAttacker && side !== ui.sel.side && m && prefs.foresight) {
      var hint = strikeHint(ui.sel.zone, ui.sel.side, i);
      if (hint) z.appendChild(el('span', 'target-hint ' + hint.cls, hint.text));
    }
    z.addEventListener('click', function () { onZoneClick(side, 'monsters', i); });
    return z;
  }

  function renderZones() {
    var d = ui.duel;
    var active = d.state.active;
    var interactive = !isBusy() && !d.state.winner;
    var activeProjections = {};

    [otherSide(ui.mySide), ui.mySide].forEach(function (side) {
      var row = rowOf(side);
      var P = d.state.players[side];
      var canAct = interactive && side === active && isHuman(side);
      var mrow = $('#' + row + '-monsters');
      var srow = $('#' + row + '-supports');
      var exrow = $('#' + row + '-extra-zone');
      var faceUpMonsters = [];
      mrow.innerHTML = '';
      srow.innerHTML = '';
      if (exrow) exrow.innerHTML = '';

      P.monsters.forEach(function (m, i) {
        var z = monsterZone(side, i, m, canAct, P);
        if (i === EXTRA_ZONE) { if (exrow) exrow.appendChild(z); }
        else mrow.appendChild(z);
        if (m && !m.faceDown) faceUpMonsters.push({ zone: z, monster: m });
      });

      P.supports.forEach(function (card, i) {
        var z = zoneEl(side, 'support', i);
        if (card) {
          z.classList.add('occupied');
          var setBack = backEl();
          /* your own set Response can be inspected without flipping it */
          if (side === ui.mySide) {
            setBack.dataset.cardId = card.id;
            setBack.title = 'ردّ مخفي: ' + card.name;
          }
          z.appendChild(setBack);
        }
        if (canAct && ui.sel && ui.sel.kind === 'hand' && ui.sel.side === side) {
          var hc = CARDS[d.state.players[side].hand[ui.sel.index].id];
          if (!card && hc.type === 'response') z.classList.add('placeable');
        }
        z.addEventListener('click', function () { onZoneClick(side, 'supports', i); });
        srow.appendChild(z);
      });

      faceUpMonsters.forEach(function (entry) {
        var projectionKey = projectMonster(entry.zone, entry.monster);
        if (projectionKey) activeProjections[projectionKey] = true;
      });
    });

    var fx = layer();
    if (fx) {
      Array.prototype.forEach.call(fx.querySelectorAll('.field-projection'), function (p) {
        if (!activeProjections[p.dataset.projectionKey]) p.remove();
      });
    }
  }

  function projectMonster(zone, monster) {
    var fx = layer();
    var card = zone.querySelector('.field-card');
    var source = card && card.querySelector('.card-art svg');
    if (!fx || !source) return null;

    var key = zone.dataset.side + '-' + zone.dataset.zone;
    var projection = fx.querySelector('.field-projection[data-projection-key="' + key + '"]');
    if (!projection || projection.dataset.cardId !== monster.id) {
      if (projection) projection.remove();
      projection = el('div', 'field-projection');
      projection.dataset.projectionKey = key;
      projection.dataset.cardId = monster.id;
      ['projection-back', 'projection-mid', 'projection-front'].forEach(function (cls) {
        var image = source.cloneNode(true);
        image.setAttribute('class', cls);
        projection.appendChild(image);
      });
      fx.appendChild(projection);
    }

    var bounds = card.getBoundingClientRect();
    var layerBounds = fx.getBoundingClientRect();
    var tint = {
      EARTH: '#c4e98b', WATER: '#72d4ff', FIRE: '#ffac72',
      WIND: '#9bf0c4', LIGHT: '#fff0a1', DARK: '#c9afff'
    }[CARDS[monster.id].attribute] || '#a9efff';
    projection.style.left = (bounds.left - layerBounds.left + bounds.width / 2) + 'px';
    projection.style.top = (bounds.top - layerBounds.top + bounds.height * 0.45) + 'px';
    projection.style.width = (bounds.width * 0.52) + 'px';
    projection.style.height = (bounds.height * 0.46) + 'px';
    projection.style.setProperty('--projection-ink', tint);
    return key;
  }

  function fieldMonsterEl(side, zone, m, canAct) {
    var d = ui.duel;
    var e = cardEl(m.id, { effAtk: d.effAtk(m), effDef: d.effDef(m, side) });
    var extra = CARDS[m.id].extra;
    e.classList.add('field-card');
    e.appendChild(el('span', 'field-kind' + (extra ? ' extra' : ''), extra ? 'إضافي' : 'وحش'));
    var stateLabel = m.hasAttacked ? 'هجم'
      : m.position === 'defense' ? ''
        : side === d.state.active && canAttackNow(d, m) ? 'جاهز' : '';
    if (stateLabel) {
      var stateClass = m.hasAttacked ? 'spent' : 'ready';
      e.appendChild(el('span', 'field-state ' + stateClass, stateLabel));
    }
    if (m.cargo && m.cargo.length) {
      /* Load Stack: the card below is cargo, not a cost */
      e.classList.add('loaded');
      e.appendChild(el('span', 'load-badge', '×2'));
      e.title = m.name + ' — يحمل ' + m.cargo.map(function (c) { return c.name; }).join('، ');
    }
    if (m.position === 'defense') e.classList.add('in-defense');
    if (m.hasAttacked) e.classList.add('spent');
    if (canAct && canAttackNow(d, m)) {
      e.classList.add('ready');
      e.title = 'اضغط لتهجم بـ' + m.name;
    }
    return e;
  }

  function allowedTarget(side, zone) {
    if (!ui.targeting) return false;
    return ui.targeting.targets.some(function (t) { return t.side === side && t.zone === zone; });
  }

  /* ---------------- status line (sidebar) ---------------- */
  function addBtn(host, text, fn, cls) {
    var b = document.createElement('button');
    b.className = 'btn ' + (cls || 'ghost') + ' small';
    b.textContent = text;
    b.addEventListener('click', fn);
    host.appendChild(b);
    return b;
  }

  function renderContext() {
    var ctx = $('#context');
    var d = ui.duel;
    ctx.innerHTML = '';
    if (!d) return;
    if (ui.lobby) {
      ctx.innerHTML = '<span class="muted">بانتظار الجهاز الثاني.</span>';
      return;
    }
    if (isBusy()) {
      ctx.innerHTML = '<span class="muted">' +
        (ui.mode === 'ai' && d.state.active === 'ai' ? 'الخصم يفكر&hellip;' : 'يُحلّ&hellip;') +
        '</span>';
      return;
    }
    if (d.state.winner) {
      ctx.innerHTML = '<span class="muted">انتهت المبارزة.</span>';
      return;
    }
    if (d.state.window) {
      ctx.innerHTML = d.state.window.side === ui.mySide
        ? '<span class="muted">ردّ مخفي يستطيع الإجابة &mdash; اختر <b>تفعيل</b> أو <b>امتناع</b> بالأسفل.</span>'
        : '<span class="muted">بانتظار ' + esc(plainName(d.state.window.side)) + ' ليقرّر الردّ&hellip;</span>';
      return;
    }
    if (!isHuman(d.state.active)) {
      ctx.innerHTML = '<span class="muted">بانتظار ' + esc(plainName(d.state.active)) + '&hellip;</span>';
      return;
    }
    if (ui.targeting) {
      ctx.innerHTML = '<span class="muted">اختر هدفًا لـ<b>' + esc(ui.targeting.card.name) + '</b>.';
      return;
    }
    if (ui.sel && ui.sel.kind === 'hand') {
      var entry = d.state.players[ui.mySide].hand[ui.sel.index];
      var c = entry && CARDS[entry.id];
      if (!c) { ctx.innerHTML = ''; return; }
      ctx.innerHTML = '<span class="muted">' + esc(c.name) + ' &mdash; ' +
        (c.type === 'monster' ? 'اختر منطقة وحش مضيئة.' : 'اختر منطقة دعم مضيئة لإعدادها.') + '</span>';
      return;
    }
    if (ui.sel && ui.sel.kind === 'extra') {
      var exCard = d.state.players[ui.mySide].extraDeck[ui.sel.index];
      var exName = exCard ? CARDS[exCard].name : '';
      ctx.innerHTML = '<span class="muted"><b>' + esc(exName) +
        '</b> &mdash; اختر منطقة وحش فارغة لإدخاله فيها.</span>';
      return;
    }
    if (ui.sel && ui.sel.kind === 'monster') {
      var mm = d.state.players[ui.mySide].monsters[ui.sel.zone];
      ctx.innerHTML = '<span class="muted"><b>' + esc(mm ? mm.name : 'وحش') +
        '</b> &mdash; اختر فعلًا من قائمة البطاقة.</span>';
      return;
    }
    if (ui.sel && ui.sel.kind === 'attacker') {
      var m = d.state.players[ui.mySide].monsters[ui.sel.zone];
      ctx.innerHTML = '<span class="muted">الهجوم بـ<b>' + esc(m ? m.name : '') + '</b>.</span>';
      return;
    }
    var ph = d.state.phase || 'main';
    var line = ph === 'battle'
      ? 'دور المعركة &mdash; اضغط وحشًا مضيئًا، ثم هدفًا أحمر.'
      : ph === 'main2'
        ? 'الدور الرئيسي 2 &mdash; العب ما تحتاجه، ثم أنهِ دورك.'
        : 'الدور الرئيسي 1 &mdash; اضغط بطاقة في يدك، أو انتقل إلى المعركة.';
    ctx.innerHTML = '<span class="muted">' + line + '</span>';
  }

  /* ---------------- card action menu ---------------- */
  function canAttackNow(d, m) {
    return !!m && !m.faceDown && m.position === 'attack' &&
      m.summonedTurn !== d.state.turn && !m.hasAttacked &&
      d.state.phase === 'battle' && !d.state.battleEnded;
  }

  function canChangeNow(d, m) {
    return !!m && m.summonedTurn !== d.state.turn && !m.positionChanged &&
      d.state.phase !== 'battle';
  }

  function closeCardMenu() {
    var m = $('#card-menu');
    if (!m) return;
    m.hidden = true;
    m.innerHTML = '';
  }

  function placeMenu(anchor) {
    var menu = $('#card-menu'), table = $('#table');
    if (!menu || !table || !anchor) return;
    var a = anchor.getBoundingClientRect(), t = table.getBoundingClientRect();
    var w = menu.offsetWidth, h = menu.offsetHeight;
    /* The menu is absolutely placed inside the table, but the table can be
     * taller than the window (short windows scroll). Clamping to the table
     * alone could leave the menu below the fold, so the window is the outer
     * bound and the table the inner one. */
    var vL = Math.max(8, 8 - t.left);
    var vR = Math.min(t.width - 8, window.innerWidth - t.left - 8);
    if (vR - vL < w) {
      /* On narrow screens the board can extend past the viewport; let the menu
         escape its edge when needed so the whole action stays readable. */
      vL = 8 - t.left;
      vR = window.innerWidth - t.left - 8;
    }
    var vT = Math.max(6, 6 - t.top);
    var vB = Math.min(t.height - 8, window.innerHeight - t.top - 8);
    var left = a.left - t.left + a.width / 2 - w / 2;
    left = Math.max(vL, Math.min(left, vR - w));
    var top = a.top - t.top - h - 8;
    if (top < vT) top = a.bottom - t.top + 8;
    /* On a phone the card reader is a fixed sheet along the bottom; the menu
       must stay above it instead of being painted over the card it explains. */
    var pv = $('#preview');
    var pvBottom = vB;
    if (pv && pv.classList.contains('has-card') && getComputedStyle(pv).position === 'fixed') {
      var pr = pv.getBoundingClientRect();
      if (pr.height > 0) pvBottom = Math.min(vB, pr.top - t.top - 8);
    }
    top = Math.max(vT, Math.min(top, pvBottom - h));
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';
  }

  function openCardMenu(anchor, title, items, hint) {
    var menu = $('#card-menu');
    if (!menu) return;
    menu.innerHTML = '';
    if (title) menu.appendChild(el('div', 'menu-title', title));
    items.forEach(function (it) {
      if (!it) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'card-menu-item';
      if (it.primary) b.classList.add('primary');
      if (it.danger) b.classList.add('danger');
      if (it.disabled) b.disabled = true;
      b.innerHTML = '<span class="mi">' + it.icon + '</span>' + esc(it.label);
      if (!it.disabled) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          closeCardMenu();
          sfx('click', 0);
          it.run();
        });
      }
      menu.appendChild(b);
    });
    if (hint) menu.appendChild(el('div', 'menu-hint', hint));
    menu.hidden = false;
    placeMenu(anchor);
  }

  var ICON = { attack: '\u2694', set: '\u25a3', act: '\u25c8', flip: '\u21bb', up: '\u2191', down: '\u2193', direct: '\u27a4', mark: '\u2726', balance: '\u21c4' };

  function pickZone(side, index, set, mode) {
    ui.targeting = null;
    ui.sel = {
      kind: 'hand', side: side, index: index, set: !!set,
      caravan: mode === 'caravan', beacon: mode === 'beacon'
    };
    render();
  }

  function openHandMenu(side, index, anchor) {
    var d = ui.duel, P = d.state.players[side];
    var entry = P.hand[index];
    if (!entry) return;
    var c = CARDS[entry.id];
    var hint = playHint(c.id, $(side === ui.mySide ? '#player-hand' : '#ai-hand'));

    if (c.type === 'monster') {
      var items = [
        { icon: ICON.attack, label: 'إنزال في وضع الهجوم', primary: true,
          run: function () { pickZone(side, index, false); } },
        { icon: ICON.set, label: 'إخفاء في الدفاع (وجهًا لأسفل)',
          run: function () { pickZone(side, index, true); } }
      ];
      if (d.canCaravan && d.canCaravan(side, index)) {
        items.push({ icon: ICON.act, label: 'استدعاء على خطّ القافلة (مجانًا)',
          run: function () { pickZone(side, index, false, 'caravan'); } });
      }
      if (d.canBeacon && d.canBeacon(side, index)) {
        items.push({ icon: ICON.mark, label: 'نداء مِنارة (3 علامات)',
          run: function () { pickZone(side, index, false, 'beacon'); } });
      }
      if (d.canRoute && d.canRoute(side)) {
        for (var ln = 0; ln < 5; ln++) {
          if (d.routeOf(side, ln) < (NE.ROUTE_COST || 3)) continue;
          if (d.state.players[side].monsters[ln]) continue;
          (function (lane) {
            items.push({ icon: ICON.act, label: 'استدعاء عبر الممر ' + (lane + 1) + ' (3 مسار)',
              primary: true,
              run: function () { doAction({ type: 'route', side: side, handIndex: index, zone: lane }); } });
          })(ln);
        }
      }
      if (d.canExchange && d.canExchange(side, index)) {
        var pairs = d.exchangePairs(side, index);
        items.push({ icon: ICON.balance, label: 'مبادلة: بادل بطاقتين بها',
          run: function () { startExchange(side, index, pairs); } });
      }
      if (d.canBalance && d.canBalance(side, index)) {
        items.push({ icon: ICON.balance, label: 'استدعاء بالتوازن (اختر شريكين)',
          run: function () { startBalance(side, index); } });
      }
      openCardMenu(anchor, c.name, items, hint || 'إنزال واحد كل دور.');
      return;
    }
    if (c.type === 'response') {
      openCardMenu(anchor, c.name, [
        { icon: ICON.set, label: 'إخفاء في منطقة دعم', primary: true,
          run: function () { pickZone(side, index, false); } }
      ], hint || 'سيسألك قبل أن يعمل.');
      return;
    }
    if (c.target) {
      var targets = d.validTargets(side, c);
      openCardMenu(anchor, c.name, [{
        icon: ICON.act, label: 'اختر هدفًا\u2026', primary: true,
        run: function () {
          if (!targets.length) { toast('لا هدف صالحًا لـ' + c.name + '.'); return; }
          ui.targeting = { side: side, handIndex: index, card: c, targets: targets };
          ui.sel = { kind: 'hand', side: side, index: index };
          render();
        }
      }], hint);
      return;
    }
    openCardMenu(anchor, c.name, [{
      icon: ICON.act, label: 'تفعيل', primary: true,
      run: function () { doAction({ type: 'technique', side: side, handIndex: index, target: null }); }
    }], hint);
  }

  function openBoardMenu(side, zone, anchor) {
    var d = ui.duel;
    var m = d.state.players[side].monsters[zone];
    if (!m) return;
    var canAtk = canAttackNow(d, m);
    var canPos = canChangeNow(d, m);
    var items = [];
    var F = d.state.players[otherSide(side)];
    var canDirect = (!F.monsters.some(Boolean) || d.state.direct[side]) && !d.state.directUsed[side];

    if (canAtk) {
      items.push({ icon: ICON.attack, label: 'إعلان هجوم', primary: true, run: function () {
        ui.sel = { kind: 'attacker', side: side, zone: zone }; render();
      } });
      if (canDirect) {
        items.push({ icon: ICON.direct, label: 'هجوم مباشر', run: function () {
          attackWith(zone, null);
        } });
      } else if (d.state.directUsed[side]) {
        items.push({ icon: ICON.direct, label: 'استُخدم الهجوم المباشر هذا الدور', disabled: true });
      } else {
        items.push({ icon: ICON.direct, label: 'الهجوم المباشر يمنعه وحش', disabled: true });
      }
    }
    if (canPos) {
      if (m.faceDown) {
        items.push({ icon: ICON.flip, label: 'اكشف الوجه (دفاع)', run: function () {
          doAction({ type: 'position', side: side, zone: zone });
        } });
      } else if (m.position === 'attack') {
        items.push({ icon: ICON.down, label: 'تحويل إلى وضع الدفاع', run: function () {
          doAction({ type: 'position', side: side, zone: zone });
        } });
      } else {
        items.push({ icon: ICON.up, label: 'تحويل إلى وضع الهجوم', run: function () {
          doAction({ type: 'position', side: side, zone: zone });
        } });
      }
    }

    /* Growth: the evolution named on the card, out of the hand */
    var upTo = d.upgradeTarget(side, zone);
    if (upTo) {
      var upCard = CARDS[upTo];
      var upIdx = -1;
      for (var hi = 0; hi < d.state.players[side].hand.length; hi++) {
        if (d.state.players[side].hand[hi].id === upTo) { upIdx = hi; break; }
      }
      if (upIdx >= 0 && !d.validateUpgrade(side, zone, upIdx)) {
        items.push({ icon: ICON.up, label: 'ترقية إلى ' + upCard.name + ' (' + upCard.atk + '/' + upCard.def + ')',
          primary: true,
          run: function () { doAction({ type: 'upgrade', side: side, zone: zone, handIndex: upIdx }); } });
      } else if (upIdx < 0) {
        items.push({ icon: ICON.up, label: upCard.name + ' في يدك يرقّي هذا', disabled: true });
      } else if (m.summonedTurn >= d.state.turn) {
        items.push({ icon: ICON.up, label: 'الترقية بعد أن يبقى دورًا كاملًا', disabled: true });
      } else if (m.faceDown) {
        items.push({ icon: ICON.up, label: 'اكشفه لتتمكن من ترقيته', disabled: true });
      }
    }

    /* Load Stack: spend or split what it carries, or form a new stack */
    if (m.cargo && m.cargo.length) {
      var cargoNames = m.cargo.map(function (c) { return c.name; }).join(', ');
      var eff = CARDS[m.id].cargoEffect;
      if (!d.validateSpendCargo(side, zone)) {
        items.push({ icon: ICON.act, label: 'إنفاق المؤونة — ' + cargoText(eff), primary: true,
          run: function () { doAction({ type: 'cargo', side: side, zone: zone }); } });
      }
      if (!d.validateUnstack(side, zone)) {
        items.push({ icon: ICON.up, label: 'فصل الحِمل (' + cargoNames + ')',
          run: function () { doAction({ type: 'unstack', side: side, zone: zone }); } });
      }
    } else if (!m.faceDown && d.stackPartners(side, zone).length) {
      items.push({ icon: ICON.set, label: 'شحن وحش آخر تحته…',
        run: function () { startStack(side, zone); } });
    }

    var hint = playHint(m.id, elForZone(rowOf(side), 'monsters', zone)) ||
      (canAtk || canPos || items.length ? '' : 'لا فعل متاح له الآن.');
    openCardMenu(anchor, m.name, items, hint);
  }

  /* the first extra-deck card whose condition is met, or -1 */
  function readyExtraIndex(side) {
    var d = ui.duel, P = d.state.players[side];
    for (var i = 0; i < P.extraDeck.length; i++) if (d.canCallExtra(side, i)) return i;
    return -1;
  }

  /* Arming instead of calling: the player picks the lane, because an
   * extra-deck monster no longer belongs to a single zone. */
  function armExtra(side, index) {
    closeCardMenu();
    ui.targeting = null;
    ui.sel = { kind: 'extra', side: side, index: index };
    render();
  }

  function openExtraMenu(side, anchor) {
    var d = ui.duel, P = d.state.players[side];
    var items = [];
    for (var i = 0; i < P.extraDeck.length; i++) {
      (function (idx) {
        var c = CARDS[P.extraDeck[idx]];
        var ready = d.canCallExtra(side, idx);
        items.push({
          icon: ICON.act, label: c.name + '  هجوم ' + c.atk + ' · دفاع ' + c.def,
          primary: ready, disabled: !ready,
          run: function () { armExtra(side, idx); }
        });
      })(i);
    }
    if (!items.length) items.push({ icon: ICON.act, label: 'الرف الإضافي فارغ', disabled: true });
    openCardMenu(anchor, 'الرف الإضافي', items,
      !d.canSummonMore(side)
        ? 'أنزلت وحشًا هذا الدور بالفعل.'
        : 'تُستدعى البطاقة عندما يتحقق شرطها. لا يُدفع عنها شيء.');
  }

  function openSupportMenu(side, zone, anchor) {
    var d = ui.duel, P = d.state.players[side];
    var card = P.supports[zone];
    if (!card) return;
    var win = d.state.window;
    if (win && win.side === side) {
      var opt = null;
      for (var i = 0; i < win.options.length; i++) if (win.options[i].slot === zone) opt = win.options[i];
      if (opt) {
        openCardMenu(anchor, opt.name, [{
          icon: ICON.act, label: 'فعّلها الآن', primary: true,
          run: function () { windowActivate(zone); }
        }], 'هذه فرصتك للردّ.');
        return;
      }
    }
    openCardMenu(anchor, 'ردّ مخفي', [{
      icon: ICON.act, label: 'بانتظار مُحفِّز', disabled: true
    }], 'لا ينكشف من نفسه: يسألك أولًا.');
  }

  /* ---------------- phase rail + response prompt ---------------- */
  function renderPhaseRail() {
    var host = $('#phase-steps');
    if (!host) return;
    var d = ui.duel;
    host.innerHTML = '';
    var prog = $('#phase-progress');
    if (!d || ui.lobby) { if (prog) prog.textContent = ''; return; }
    var cur = d.state.winner ? null : (d.state.phase || 'main');
    var idx = 0;
    for (var i = 0; i < PHASE_STEPS.length; i++) if (PHASE_STEPS[i].key === cur) idx = i;
    var canNext = !isBusy() && canActSide(d.state.active) && isHuman(d.state.active);
    PHASE_STEPS.forEach(function (p, i) {
      var step = el('span', 'step-item', '');
      var mark = el('span', 'step-mark', '');
      var label = el('span', 'step-label', p.short);
      step.appendChild(mark);
      step.appendChild(label);
      step.setAttribute('aria-label', p.long);
      step.title = p.long;
      if (!cur || i < idx) { step.classList.add('done'); mark.textContent = '✓'; }
      if (p.key === cur) {
        step.classList.add('on');
        mark.textContent = '▶';
        step.setAttribute('aria-current', 'step');
      } else if (cur && i === idx + 1 && canNext) {
        step.classList.add('next');
        step.title = 'انتقل إلى ' + p.long;
        step.setAttribute('role', 'button');
        step.tabIndex = 0;
        mark.textContent = '▸';
        step.addEventListener('click', advancePhase);
        step.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') advancePhase(); });
      }
      host.appendChild(step);
      if (i < PHASE_STEPS.length - 1) host.appendChild(el('span', 'step-line', ''));
    });
    if (prog) prog.textContent = (cur ? Math.min(idx + 1, PHASE_STEPS.length) : PHASE_STEPS.length) + ' / ' + PHASE_STEPS.length;
  }

  function renderWindowPrompt() {
    var host = $('#window-prompt');
    if (!host) return;
    var d = ui.duel;
    var w = d && d.state.window;
    if (!w || !d || ui.lobby || d.state.winner) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    /* one device: both seats are human, so the holder answers for either */
    var mineToAnswer = ui.mode === 'local' ? true : w.side === ui.mySide;
    if (!mineToAnswer) {
      host.innerHTML = '<div class="wp-text">' + esc(plainName(w.side)) +
        ' يقرّر هل يردّ\u2026</div>';
      return;
    }
    var names = w.options.map(function (o, i) {
      return '<button class="btn primary small" data-wslot="' + o.slot + '">' +
        'فعّل ' + esc(o.name) + '</button>';
    }).join('');
    host.innerHTML = '<div class="wp-text"><b>' +
      esc(w.options[0].name) + '</b> يستطيع الردّ. أتريد تفعيله؟</div>' +
      '<div class="wp-actions">' + names +
      '<button class="btn ghost small" id="wp-hold">امتناع</button></div>';
    host.querySelectorAll('[data-wslot]').forEach(function (b) {
      b.addEventListener('click', function () { windowActivate(Number(b.dataset.wslot)); });
    });
    var hold = host.querySelector('#wp-hold');
    if (hold) hold.addEventListener('click', windowHold);
  }

  /* Only the side that owns the window may answer it — in one-device play that
   * is either seat, so the actor is read from the window, never assumed. */
  function windowSide() {
    var d = ui.duel;
    return (d && d.state.window && d.state.window.side) || ui.mySide;
  }

  function windowActivate(slot) {
    if (!ui.duel || !ui.duel.state.window) return;
    doAction({ type: 'window', side: windowSide(), slot: slot });
  }

  function windowHold() {
    if (!ui.duel || !ui.duel.state.window) return;
    doAction({ type: 'pass', side: windowSide() });
  }

  /* ---------------- action dispatch ---------------- */
  function applyLocal(a) {
    var d = ui.duel;
    switch (a.type) {
      case 'summon': return d.summon(a.side, a.handIndex, a.zone, { set: a.set, releases: a.releases || [] });
      case 'setResponse': return d.setResponse(a.side, a.handIndex, a.zone);
      case 'technique': return d.activateTechnique(a.side, a.handIndex, a.target);
      case 'attack': return d.attack(a.side, a.az, a.tz);
      case 'position': return d.changePosition(a.side, a.zone);
      case 'phase': return d.advancePhase(a.side);
      case 'extra': return d.callExtra(a.side, a.index, a.zone);
      case 'stack': return d.stackMonsters(a.side, a.top, a.cargo);
      case 'unstack': return d.unstackMonster(a.side, a.zone);
      case 'cargo': return d.spendCargo(a.side, a.zone);
      case 'caravan': return d.callCaravan(a.side, a.handIndex, a.zone);
      case 'beacon': return d.callBeacon(a.side, a.handIndex, a.zone);
      case 'upgrade': return d.upgradeMonster(a.side, a.zone, a.handIndex);
      case 'balance': return d.callBalance(a.side, a.handIndex, a.zone, a.a, a.b);
      case 'route': return d.callRoute(a.side, a.handIndex, a.zone);
      case 'exchange': return d.callExchange(a.side, a.handIndex, a.zone, a.a, a.b);
      case 'window': return d.activateWindow(a.side, a.slot);
      case 'pass': return d.passWindow(a.side);
      case 'endTurn': d.endTurn(); return { ok: true };
    }
    return { ok: false, error: 'فعل غير معروف.' };
  }

  async function doAction(action) {
    if (isBusy() || ui.lobby || !ui.duel || ui.duel.state.winner) return;
    ui.busy = true;
    ui.sel = null;
    ui.targeting = null;
    render();

    if (ui.mode === 'lan') {
      var r;
      try {
        r = await NET.send(action);
      } catch (e) {
        ui.busy = false;
        toast(e.message || 'تعذّر إرسال الفعل.');
        render();
        return;
      }
      if (r.ok === false) {
        ui.busy = false;
        toast(r.error || 'هذا الفعل غير مسموح.');
        render();
        return;
      }
      // The long poll may already have applied this action's batch.
      if (!(r.seq && ui.syncSeq >= r.seq)) await waitForBatch(5000);
      ui.busy = false;
      render();
      if (ui.duel.state.winner) endGame();
      return;
    }

    var resumeAiTurn = ui.mode === 'ai' &&
      (action.type === 'window' || action.type === 'pass') &&
      ui.duel.state.active === 'ai' &&
      ui.duel.state.window && ui.duel.state.window.side === 'player';
    var res = applyLocal(action);
    if (res && res.ok === false) {
      ui.busy = false;
      toast(res.error);
      render();
      return;
    }
    await drainEvents();
    ui.busy = false;
    render();
    if (ui.duel.state.winner) { endGame(); return; }
    await aiRespond();
    if (resumeAiTurn) await runAiTurn();
  }

  /* The opponent's own Response windows are theirs to answer. */
  async function aiRespond() {
    if (ui.mode !== 'ai') return;
    var guard = 0;
    while (guard++ < 6) {
      var d = ui.duel;
      if (!d || d.state.winner || ui.lobby) return;
      var w = d.state.window;
      if (!w || w.side === 'player') { render(); return; }
      var a = NA.choose(d, 'ai');
      if (!a) { d.passWindow('ai'); }
      else {
        var r = NA.apply(d, a, 'ai');
        if (r && r.ok === false) d.passWindow('ai');
      }
      await drainEvents();
      render();
    }
  }

  async function runAiTurn() {
    var d = ui.duel;
    if (ui.mode !== 'ai' || !d || d.state.winner ||
        d.state.active !== 'ai' || d.state.window) return;
    ui.busy = true;
    render();
    try {
      await NA.aiTurn(d, { drain: drainEvents, delay: delay });
    } finally {
      ui.busy = false;
      render();
    }
    if (d.state.winner) endGame();
  }

  function toast(msg) {
    sfx('error');
    addLog(msg, 'warn');
    var h = $('#hint-flash');
    h.textContent = msg;
    h.classList.remove('show');
    void h.offsetWidth;
    h.classList.add('show');
  }

  async function endTurn() {
    if (!canActSide(activeSide())) return;
    var me = activeSide();
    await doAction({ type: 'endTurn', side: me });
    await runAiTurn();
  }

  function onHand(side, i, anchor) {
    if (isBusy() || !ui.duel || ui.lobby) return;
    if (!canActSide(side)) return;
    var d = ui.duel;
    var entry = d.state.players[side].hand[i];
    if (!entry) return;
    if (ui.exchange) { sfx('select', 0.3); exchangePick(side, i); return; }
    showPreview(entry.id, anchor);
    sfx('select', side === ui.mySide ? 0.3 : -0.3);
    /* tapping the same card twice closes the menu */
    var menu = $('#card-menu');
    if (menu && !menu.hidden && ui.menuCard === i + ':' + side) { closeCardMenu(); ui.menuCard = null; return; }
    ui.menuCard = i + ':' + side;
    openHandMenu(side, i, anchor);
  }

  function onZoneClick(side, kind, index) {
    var anchor = elForZone(rowOf(side), kind, index);
    if (kind === 'supports') return onSupportClick(side, index, anchor);
    return onMonsterClick(side, index, anchor);
  }

  function onMonsterClick(side, zone, anchor) {
    if (isBusy() || !ui.duel || ui.lobby) return;
    var d = ui.duel;
    var tapped = d.state.players[side].monsters[zone];
    if (tapped && (!tapped.faceDown || side === ui.mySide)) showPreview(tapped.id, anchor);

    if (ui.targeting) {
      if (allowedTarget(side, zone)) resolveTarget({ side: side, zone: zone });
      return;
    }
    if (ui.sel && ui.sel.kind === 'hand') {
      if (ui.sel.side === side && side === d.state.active && isHuman(side) && zone !== EXTRA_ZONE) {
        var hc = CARDS[d.state.players[side].hand[ui.sel.index].id];
        if (hc.type === 'monster') trySummon(zone);
      }
      return;
    }
    if (ui.sel && ui.sel.kind === 'extra') {
      if (ui.sel.side === side && !d.state.players[side].monsters[zone]) {
        var exSel = ui.sel;
        ui.sel = null;
        doAction({ type: 'extra', side: side, index: exSel.index, zone: zone });
      }
      return;
    }
    if (ui.sel && ui.sel.kind === 'attacker') {
      if (side !== ui.sel.side && d.state.players[side].monsters[zone]) attackWith(ui.sel.zone, zone);
      return;
    }

    var m = d.state.players[side].monsters[zone];
    if (!m) {
      if (side === ui.mySide && canActSide(side) && readyExtraIndex(side) >= 0) {
        openExtraMenu(side, anchor);
      }
      return;
    }
    if (side !== ui.mySide) { closeCardMenu(); return; }
    if (!canActSide(side)) return;
    sfx('select', 0.3);
    openBoardMenu(side, zone, anchor);
  }

  function onSupportClick(side, zone, anchor) {
    if (isBusy() || !ui.duel || ui.lobby) return;
    var d = ui.duel;
    var setCard = d.state.players[side].supports[zone];
    if (setCard) showPreview(setCard.id, anchor);
    if (ui.sel && ui.sel.kind === 'hand' && ui.sel.side === side) {
      var c = CARDS[d.state.players[side].hand[ui.sel.index].id];
      if (c.type === 'response') {
        var idx = ui.sel.index;
        closeCardMenu();
        doAction({ type: 'setResponse', side: side, handIndex: idx, zone: zone });
      }
      return;
    }
    var w = d.state.window;
    var mine = side === ui.mySide;
    if (!mine) return;
    if (!d.state.players[side].supports[zone]) return;
    if (!canActSide(side) && !(w && w.side === side)) return;
    openSupportMenu(side, zone, anchor);
  }

  function resolveTarget(t) {
    var tg = ui.targeting;
    if (!tg) return;
    if (tg.kind === 'stack') { stackTarget(t.side, t.zone); return; }
    if (tg.kind === 'balance') { balancePick(t.side, t.zone); return; }
    ui.targeting = null;
    ui.sel = null;
    doAction({ type: 'technique', side: tg.side, handIndex: tg.handIndex, target: t });
  }

  function cargoText(effect) {
    switch (effect) {
      case 'cargoDestroyDefense': return 'يدمّر أقوى وحش في وضع الدفاع';
      case 'cargoHeal': return 'يستعيد 800 نقطة حياة';
      case 'cargoDraw': return 'يسحب بطاقة';
      case 'cargoBurn': return 'يلحق 500 ضرر';
    }
    return 'يحلّ';
  }

  /* "Exchange": two cards out of hand go under the deck to call this one */
  function startExchange(side, index, pairs) {
    var d = ui.duel, P = d.state.players[side];
    var c = CARDS[P.hand[index].id];
    ui.sel = null;
    ui.targeting = null;
    if (pairs.length === 1) {
      ui.exchange = null;
      ui.sel = { kind: 'hand', side: side, index: index, exchange: pairs[0].slice() };
      toast('بادل ' + CARDS[P.hand[pairs[0][0]].id].name + ' + ' +
        CARDS[P.hand[pairs[0][1]].id].name + ' بـ' + c.name + ' — اختر منطقة.');
      render();
      return;
    }
    ui.exchange = { side: side, handIndex: index, picks: [] };
    toast('بادل وحشين يساوي مجموعهما المستوى ' + c.level +
      ' — اضغطهما في يدك، ثم اختر منطقة.');
    render();
  }

  function exchangePick(side, i) {
    var d = ui.duel, ex = ui.exchange;
    if (!ex || side !== ex.side) return;
    if (i === ex.handIndex) { toast('هذا هو الوحش الذي تستدعيه.'); return; }
    if (CARDS[d.state.players[side].hand[i].id].type !== 'monster') {
      toast('الوحوش فقط لها مستوى يُتبادل.');
      return;
    }
    var at = ex.picks.indexOf(i);
    if (at >= 0) { ex.picks.splice(at, 1); render(); return; }
    ex.picks.push(i);
    if (ex.picks.length < 2) { render(); return; }
    var want = CARDS[d.state.players[side].hand[ex.handIndex].id].level;
    var sum = d.exchangeSum(side, ex.picks[0], ex.picks[1]);
    if (sum !== want) {
      toast('مجموعهما ' + (sum < 0 ? '؟' : sum) + ' لا ' + want + '. اختر مرة أخرى.');
      ex.picks = [];
      render();
      return;
    }
    var free = false;
    for (var z = 0; z < 5; z++) if (!d.state.players[side].monsters[z]) free = true;
    if (!free) { toast('لا منطقة وحش فارغة للاستدعاء.'); return; }
    ui.exchange = null;
    ui.sel = { kind: 'hand', side: side, index: ex.handIndex, exchange: ex.picks.slice() };
    render();
  }

  /* "Call by Balance": two partners whose Levels add up to the card in hand */
  function startBalance(side, index) {
    var d = ui.duel, P = d.state.players[side];
    var targets = [];
    for (var i = 0; i < P.monsters.length; i++) {
      var m = P.monsters[i];
      if (m && !m.faceDown) targets.push({ side: side, zone: i });
    }
    if (!targets.length) { toast('استدعاء التوازن يحتاج وحشين مكشوفين.'); return; }
    ui.sel = null;
    ui.targeting = { kind: 'balance', side: side, handIndex: index, targets: targets, picks: [] };
    toast('اختر الشريكين: يجب أن يساوي مجموعهما المستوى ' +
      CARDS[P.hand[index].id].level + '.');
    render();
  }

  function balancePick(side, zone) {
    var d = ui.duel;
    var tg = ui.targeting;
    if (!tg || tg.kind !== 'balance') return;
    if (tg.picks.indexOf(zone) >= 0) return;
    tg.picks.push(zone);
    if (tg.picks.length < 2) { render(); return; }
    var P = d.state.players[tg.side];
    var card = CARDS[P.hand[tg.handIndex].id];
    var a = P.monsters[tg.picks[0]], b = P.monsters[tg.picks[1]];
    if (!a || !b || a.level + b.level !== card.level) {
      toast('المستويان ' + (a ? a.level : '؟') + ' + ' + (b ? b.level : '?') +
        ' لا يساويان ' + card.level + '. اختر مرة أخرى.');
      tg.picks = [];
      render();
      return;
    }
    var free = false;
    for (var i = 0; i < d.state.players[tg.side].monsters.length - 1; i++) {
      if (!P.monsters[i]) free = true;
    }
    if (!free) { ui.targeting = null; toast('لا منطقة وحش فارغة للاستدعاء.'); render(); return; }
    ui.targeting = null;
    ui.sel = { kind: 'hand', side: tg.side, index: tg.handIndex, balance: [tg.picks[0], tg.picks[1]] };
    render();
  }

  /* "Load another monster": the next click on a legal partner forms the stack */
  function startStack(side, zone) {
    var d = ui.duel;
    var partners = d.stackPartners(side, zone);
    if (!partners.length) { toast('لا وحش بالمستوى نفسه للشحن معه.'); return; }
    ui.sel = null;
    ui.targeting = {
      kind: 'stack', side: side, zone: zone,
      targets: partners.map(function (z) { return { side: side, zone: z }; })
    };
    render();
  }

  function stackTarget(side, zone) {
    var tg = ui.targeting;
    var d = ui.duel;
    var top = d.canStack(side, tg.zone, zone) ? tg.zone : zone;
    var cargo = top === tg.zone ? zone : tg.zone;
    ui.targeting = null;
    doAction({ type: 'stack', side: side, top: top, cargo: cargo });
  }

  function attackWith(az, tz) {
    var me = activeSide();
    doAction({ type: 'attack', side: me, az: az, tz: tz });
  }

  function trySummon(zone) {
    var d = ui.duel;
    var sel = ui.sel;
    if (!sel || sel.kind !== 'hand') return;
    var side = sel.side;
    if (!canActSide(side)) return;
    var card = CARDS[d.state.players[side].hand[sel.index].id];
    if (card.type !== 'monster') return;
    if (sel.caravan) {
      doAction({ type: 'caravan', side: side, handIndex: sel.index, zone: zone });
      return;
    }
    if (sel.beacon) {
      doAction({ type: 'beacon', side: side, handIndex: sel.index, zone: zone });
      return;
    }
    if (sel.exchange) {
      doAction({ type: 'exchange', side: side, handIndex: sel.index, zone: zone,
        a: sel.exchange[0], b: sel.exchange[1] });
      return;
    }
    if (sel.balance) {
      doAction({ type: 'balance', side: side, handIndex: sel.index, zone: zone, a: sel.balance[0], b: sel.balance[1] });
      return;
    }
    doAction({ type: 'summon', side: side, handIndex: sel.index, zone: zone, set: !!sel.set });
  }

  /* ---------------- LAN lobby ---------------- */
  function openModal() {
    $('#modal-box').classList.remove('main-menu-modal', 'result-modal', 'result-win', 'result-loss');
    $('#modal').hidden = false;
  }
  function closeModal() {
    $('#modal').hidden = true;
    $('#modal-box').innerHTML = '';
    $('#modal-box').classList.remove('main-menu-modal', 'result-modal', 'result-win', 'result-loss');
  }

  function setLobbyError(msg) {
    ui.lobby.error = msg;
    renderLobby();
  }

  function renderLobby() {
    var L = ui.lobby;
    if (!L) return;
    openModal();
    var box = $('#modal-box');
    var share = NET.shareUrl();
    var supported = NET.isSupported();

    if (L.waiting) {
      box.innerHTML =
        '<h2>الغرفة <span class="room-code">' + esc(L.code) + '</span></h2>' +
        '<p class="muted">على الجهاز الآخر، افتح <b>' + esc(share) + '</b> وأدخل هذا الرمز.</p>' +
        '<div class="room-panel"><span class="room-panel-code">' + esc(L.code) + '</span>' +
        '<span class="room-panel-hint">بانتظار اللاعب 2</span></div>' +
        '<div class="lobby-status"><span class="pulse-dot"></span> جاهز عند انضمام اللاعب الثاني&hellip;</div>' +
        '<div class="modal-actions">' +
        '<button class="btn ghost" id="lan-copy">انسخ الرابط</button>' +
        '<button class="btn ghost" id="lan-back">إلغاء</button></div>';
      box.querySelector('#lan-copy').addEventListener('click', function () {
        var txt = share + '  — الغرفة ' + L.code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { toast('نُسخ الرابط.'); }, function () { toast(txt); });
        } else toast(txt);
      });
      box.querySelector('#lan-back').addEventListener('click', leaveLan);
      return;
    }

    if (L.connecting) {
      box.innerHTML = '<h2>جارٍ الانضمام&hellip;</h2><div class="lobby-status"><span class="pulse-dot"></span> ' +
        'نبحث عن الغرفة <b>' + esc(L.code) + '</b>.</div>';
      return;
    }

    box.innerHTML =
      '<h2>جهازان</h2>' +
      '<p class="muted">كل لاعب على جهازه في الشبكة نفسها. ' +
      'افتح <b>' + esc(share) + '</b> على الجهازين، ثم أنشئ غرفة أو انضم إليها.</p>' +
      (supported ? '' :
        '<p class="notice">فُتحت هذه الصفحة من ملف، فلا تستطيع الوصول إلى الخادم المحلي. ' +
        'شغّل <b>node server.js</b> وافتح العنوان الذي يطبعه.</p>') +
      (L.error && !L.connecting ? '<p class="notice">' + esc(L.error) + '</p>' : '') +
      '<div class="join-row">' +
      '<input id="room-input" maxlength="4" placeholder="الرمز" autocapitalize="characters" ' +
      'autocomplete="off" spellcheck="false"' + (supported ? '' : ' disabled') + '>' +
      '<button class="btn primary" id="join-room"' + (supported ? '' : ' disabled') + '>انضم إلى غرفة</button>' +
      '</div>' +
      '<div class="or-line"><span>أو</span></div>' +
      '<button class="btn ghost wide" id="create-room"' + (supported ? '' : ' disabled') + '>' +
      'أنشئ غرفة على هذا الجهاز</button>' +
      '<div class="modal-actions"><button class="btn ghost" id="lan-back">رجوع</button></div>';

    var input = box.querySelector('#room-input');
    box.querySelector('#join-room').addEventListener('click', function () {
      var code = String(input.value || '').trim().toUpperCase();
      if (code.length !== 4) { setLobbyError('أدخل رمز الغرفة المكوّن من أربعة أحرف.'); return; }
      lanJoin(code);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') box.querySelector('#join-room').click();
    });
    input.addEventListener('input', function () {
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    box.querySelector('#create-room').addEventListener('click', lanCreate);
    box.querySelector('#lan-back').addEventListener('click', leaveLan);
  }

  function openLanLobby() {
    ui.mode = 'ai';
    ui.lobby = { code: '', waiting: false, error: null };
    renderLobby();
  }

  function lanCreate() {
    if (!NET.isSupported()) { setLobbyError('افتح هذه الصفحة من عنوان الخادم المحلي.'); return; }
    var L = ui.lobby;
    L.connecting = true;
    L.code = '';
    renderLobby();
    NET.create().then(function (res) {
      ui.mode = 'lan';
      ui.mySide = res.side;
      ui.syncSeq = 0;
      ui.lobby = { code: res.room, waiting: true, error: null };
      startSync();
      renderLobby();
      render();
    }).catch(function (e) {
      L.connecting = false;
      setLobbyError(e.message);
    });
  }

  function lanJoin(code) {
    var L = ui.lobby;
    L.connecting = true;
    L.code = code;
    renderLobby();
    NET.join(code).then(function (res) {
      ui.mode = 'lan';
      ui.mySide = res.side;
      ui.syncSeq = res.seq || 0;
      ui.lobby = null;
      if (!ui.duel) ui.duel = NE.createDuel();
      ui.duel.state = res.state;
      ui.dealUntil = Date.now() + 1500;
      ui.lastLp = {};
      closeModal();
      startSync();
      render();
    }).catch(function (e) {
      L.connecting = false;
      setLobbyError(e.message);
    });
  }

  function leaveLan() {
    ui.syncOn = false;
    NET.reset();
    ui.mode = 'ai';
    ui.mySide = 'player';
    ui.lobby = null;
    ui.duel = null;
    ui.syncSeq = 0;
    ui.lastLp = {};
    closeModal();
    showStart();
  }

  /* ---------------- LAN sync ---------------- */
  function startSync() {
    if (ui.syncOn) return;
    ui.syncOn = true;
    syncLoop();
  }

  async function syncLoop() {
    var room = NET.room;
    while (ui.mode === 'lan' && ui.syncOn && NET.room === room) {
      var res;
      try {
        res = await NET.sync(ui.syncSeq);
      } catch (e) {
        if (NET.room !== room) return;
        ui.syncOn = false;
        lanLost(e.message);
        return;
      }
      if (ui.mode !== 'lan' || !ui.syncOn || NET.room !== room) return;
      if (res.state && res.seq > ui.syncSeq) {
        await applyRemote(res);
      } else if (res.state && !ui.duel) {
        ui.syncSeq = res.seq;
        ui.duel = NE.createDuel();
        ui.duel.state = res.state;
        render();
      }
    }
  }

  async function applyRemote(res) {
    ui.animating = true;
    ui.syncSeq = res.seq;
    NET.seq = res.seq;
    NET.save();
    if (ui.lobby) {
      ui.lobby = null;
      closeModal();
      ui.dealUntil = Date.now() + 1500;
      ui.lastLp = {};
    }
    if (!ui.duel) ui.duel = NE.createDuel();
    ui.duel.state = res.state;
    ui.duel.events.length = 0;
    await playEvents(res.events || []);
    ui.animating = false;
    render();
    flushWaiters();
    if (ui.duel.state.winner) endGame();
  }

  function lanLost(msg) {
    ui.lobby = null;
    openModal();
    $('#modal-box').innerHTML =
      '<h2>انقطع الاتصال</h2>' +
      '<p class="muted">' + esc(msg || 'الغرفة لم تعد متاحة.') + '</p>' +
      '<div class="modal-actions"><button class="btn primary" id="lan-menu">رجوع إلى القائمة</button></div>';
    $('#lan-menu').addEventListener('click', leaveLan);
  }

  function waitForBatch(ms) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () {
        if (done) return;
        done = true;
        resolve(false);
      }, ms || 4000);
      ui.batchWaiters.push(function () {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(true);
      });
    });
  }

  function flushWaiters() {
    var w = ui.batchWaiters;
    ui.batchWaiters = [];
    w.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
  }

  /* ---------------- animation ---------------- */
  function layer() { return document.getElementById('fx-layer'); }

  function centerIn(node, ref) {
    var r = node.getBoundingClientRect(), b = ref.getBoundingClientRect();
    return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 };
  }

  /* A zone is not always inside its row: the Extra Zone lives in the middle
   * band, so fall back to a lookup by side/kind/zone. */
  function elForZone(row, kind, zone) {
    return document.querySelector('#' + row + '-' + kind + ' .zone[data-zone="' + zone + '"]') ||
      document.querySelector('.zone[data-side="' + row + '"][data-kind="monster"][data-zone="' + zone + '"]') ||
      document.querySelector('.zone[data-side="' + row + '"][data-kind="support"][data-zone="' + zone + '"]');
  }
  function scoreEl(row) { return $('#' + row + '-score'); }

  function keep(node, ms) {
    setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms);
  }

  function shakeTable(kind) {
    var t = $('#table');
    if (!t) return;
    t.classList.remove('fx-shake', 'fx-shake-hard');
    void t.offsetWidth;
    t.classList.add(kind === 'hard' ? 'fx-shake-hard' : 'fx-shake');
  }

  function hurtFx() {
    if (!fxOn()) return;
    document.body.classList.remove('fx-hurt');
    void document.body.offsetWidth;
    document.body.classList.add('fx-hurt');
    setTimeout(function () { document.body.classList.remove('fx-hurt'); }, 640);
  }

  function hitZone(node, position) {
    if (!node || !node.classList.contains('zone')) return;
    var hitClass = position === 'defense' ? 'fx-hit-defense' : 'fx-hit-attack';
    node.classList.remove('fx-hit-defense', 'fx-hit-attack');
    void node.offsetWidth;
    node.classList.add(hitClass);
    setTimeout(function () { node.classList.remove(hitClass); }, 520);
  }

  function positionFx(row, zone, position) {
    var z = elForZone(row, 'monsters', zone);
    if (!z) return;
    var cls = position === 'defense' ? 'fx-position-defense' : 'fx-position-attack';
    z.classList.remove('fx-position-defense', 'fx-position-attack');
    void z.offsetWidth;
    z.classList.add(cls);
    setTimeout(function () { z.classList.remove(cls); }, 520);
  }

  /* beat: the attacker leans toward its target */
  function lungeZone(row, zone) {
    var z = elForZone(row, 'monsters', zone);
    if (!z) return;
    z.classList.add('fx-lunge');
    setTimeout(function () { z.classList.remove('fx-lunge'); }, 320);
  }

  /* a card flying from the deck to the hand */
  function drawFx(row, count) {
    var L = layer();
    var from = $('#' + row + '-deck-pile');
    var to = $('#' + row + '-hand');
    if (!L || !from || !to) return;
    var a = centerIn(from, L), b = centerIn(to, L);
    var n = Math.max(1, Math.min(count || 1, 3));
    for (var i = 0; i < n; i++) {
      var c = document.createElement('div');
      c.className = 'fx-draw';
      c.style.left = a.x + 'px';
      c.style.top = a.y + 'px';
      c.style.setProperty('--dx', (b.x - a.x) + 'px');
      c.style.setProperty('--dy', (b.y - a.y) + 'px');
      c.style.animationDelay = (i * 60) + 'ms';
      L.appendChild(c);
      keep(c, 720);
    }
  }

  function stampPhase(ev) {
    var st = $('#phase-stamp');
    if (!st || !ev) return;
    st.textContent = ev.phase === 'battle' ? 'دور المعركة'
      : ev.phase === 'main2' ? 'الدور الرئيسي 2' : 'الدور الرئيسي 1';
    st.classList.remove('show');
    void st.offsetWidth;
    st.classList.add('show');
  }

  function burstZone(row, kind, zone, cls) {
    var z = elForZone(row, kind, zone);
    if (!z) return;
    z.classList.add('fx-' + (cls || 'burst'));
    var L = layer();
    if (!L) return;
    var p = centerIn(z, L);
    var colors = cls === 'destroyed' ? ['#ff7a45', '#ffd166', '#e05a3a'] : ['#e7c85a', '#9fe0a8', '#ffffff'];
    for (var i = 0; i < 10; i++) {
      var s = document.createElement('i');
      s.className = 'fx-spark';
      var ang = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
      var d = 30 + Math.random() * 44;
      s.style.left = p.x + 'px';
      s.style.top = p.y + 'px';
      s.style.background = colors[i % colors.length];
      s.style.setProperty('--sx', (Math.cos(ang) * d).toFixed(1) + 'px');
      s.style.setProperty('--sy', (Math.sin(ang) * d).toFixed(1) + 'px');
      s.style.animationDelay = Math.round(Math.random() * 70) + 'ms';
      L.appendChild(s);
      keep(s, 760);
    }
  }

  function fxOn() {
    return !reducedMotion && prefs.speed !== 'reduced' &&
      !document.body.classList.contains('reduce-fx');
  }

  function layerBox() {
    var L = layer();
    return L ? { L: L, r: L.getBoundingClientRect() } : null;
  }

  function boxIn(node, r) {
    var b = node.getBoundingClientRect();
    return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height, cx: b.left - r.left + b.width / 2, cy: b.top - r.top + b.height / 2 };
  }

  /* the attacking card itself leaves its lane and strikes the target */
  async function strikeFx(fromZone, toNode) {
    if (!fxOn() || !fromZone || !toNode) return;
    var lb = layerBox();
    if (!lb) return;
    var card = fromZone.querySelector('.card');
    if (!card) return;
    var a = boxIn(card, lb.r), b = boxIn(toNode, lb.r);
    var ghost = card.cloneNode(true);
    ghost.classList.add('fx-ghost-card');
    var striker = document.createElement('div');
    striker.className = 'fx-striker';
    striker.style.left = a.x + 'px';
    striker.style.top = a.y + 'px';
    striker.style.width = a.w + 'px';
    striker.style.height = a.h + 'px';
    striker.appendChild(ghost);
    lb.L.appendChild(striker);
    fromZone.classList.add('fx-away');

    var dx = b.cx - a.cx, dy = b.cy - a.cy;
    var trail = document.createElement('div');
    trail.className = 'fx-trail';
    trail.style.left = a.cx + 'px';
    trail.style.top = a.cy + 'px';
    trail.style.width = Math.max(30, Math.sqrt(dx * dx + dy * dy)) + 'px';
    trail.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    trail.style.opacity = '0';
    lb.L.appendChild(trail);
    keep(trail, 700);
    if (trail.animate) {
      trail.animate([
        { opacity: 0, transform: 'rotate(' + Math.atan2(dy, dx) + 'rad) scaleX(0.2)' },
        { opacity: 0.52, transform: 'rotate(' + Math.atan2(dy, dx) + 'rad) scaleX(1)', offset: 0.45 },
        { opacity: 0, transform: 'rotate(' + Math.atan2(dy, dx) + 'rad) scaleX(1)' }
      ], { duration: 320, easing: 'ease-out' });
    }

    var arc = dy < 0 ? -10 : 10;
    var anim = striker.animate ? striker.animate([
      { transform: 'translate(0px, 0px) scale(1) rotate(0deg)' },
      { transform: 'translate(' + (dx * 0.58).toFixed(1) + 'px,' + (dy * 0.58 + arc).toFixed(1) + 'px) scale(1.08) rotate(-1deg)', offset: 0.58 },
      { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(1.02) rotate(0deg)' }
    ], { duration: 340, easing: 'cubic-bezier(.22,.72,.28,1)', fill: 'forwards' }) : null;
    if (anim) await anim.finished.catch(function () {});
    else await delay(200);
    striker.remove();
    fromZone.classList.remove('fx-away');
  }

  /* a shockwave ring where the hit lands */
  function waveFx(node, bad) {
    if (!fxOn() || !node) return;
    var lb = layerBox();
    if (!lb) return;
    var b = boxIn(node, lb.r);
    var w = document.createElement('div');
    w.className = 'fx-wave' + (bad ? ' bad' : '');
    w.style.left = b.cx + 'px';
    w.style.top = b.cy + 'px';
    lb.L.appendChild(w);
    if (w.animate) {
      w.animate([
        { opacity: 0.95, transform: 'scale(0.18)' },
        { opacity: 0.48, transform: 'scale(1.25)', offset: 0.55 },
        { opacity: 0, transform: 'scale(1.8)' }
      ], { duration: 400, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
    keep(w, 620);
  }

  /* a destroyed card breaks into shards that fly out of the lane */
  function shardFx(node) {
    if (!fxOn() || !node) return;
    var lb = layerBox();
    if (!lb) return;
    var card = node.querySelector('.card') || node;
    var b = boxIn(card, lb.r);
    var pieces = 5;
    for (var i = 0; i < pieces; i++) {
      var sh = document.createElement('div');
      sh.className = 'fx-shard';
      var w = b.w * (0.14 + Math.random() * 0.16);
      var h = b.h * (0.08 + Math.random() * 0.14);
      sh.style.width = w + 'px';
      sh.style.height = h + 'px';
      sh.style.left = (b.x + Math.random() * (b.w - w)) + 'px';
      sh.style.top = (b.y + Math.random() * (b.h - h)) + 'px';
      lb.L.appendChild(sh);
      var ang = (i / pieces) * Math.PI * 2 + Math.random() * 0.6;
      var dist = 36 + Math.random() * 52;
      if (sh.animate) {
        sh.animate([
          { opacity: 1, transform: 'translate(0,0) rotate(0deg) scale(1)' },
          { opacity: 0.9, transform: 'translate(' + (Math.cos(ang) * dist * 0.6).toFixed(0) + 'px,' +
            (Math.sin(ang) * dist * 0.6 - 24).toFixed(0) + 'px) rotate(' + (Math.random() * 180 - 90).toFixed(0) + 'deg)', offset: 0.45 },
          { opacity: 0, transform: 'translate(' + (Math.cos(ang) * dist).toFixed(0) + 'px,' +
            (Math.sin(ang) * dist + 50).toFixed(0) + 'px) rotate(' + (Math.random() * 320 - 160).toFixed(0) + 'deg) scale(0.7)' }
        ], { duration: 620 + Math.random() * 180, easing: 'cubic-bezier(.3,.7,.4,1)' });
      }
      keep(sh, 700);
    }
  }

  /* a light pillar when a monster is called */
  function pillarFx(node) {
    if (!fxOn() || !node) return;
    var lb = layerBox();
    if (!lb) return;
    var b = boxIn(node, lb.r);
    var pil = document.createElement('div');
    pil.className = 'fx-lightpillar';
    pil.style.left = (b.cx - b.w * 0.29) + 'px';
    pil.style.top = (b.cy - b.h * 1.3) + 'px';
    pil.style.width = (b.w * 0.58) + 'px';
    pil.style.height = (b.h * 2.6) + 'px';
    lb.L.appendChild(pil);
    if (pil.animate) {
      pil.animate([
        { opacity: 0, transform: 'scaleY(0.2) translateY(30px)' },
        { opacity: 0.9, transform: 'scaleY(1) translateY(0)', offset: 0.35 },
        { opacity: 0, transform: 'scaleY(1.05) translateY(-20px)' }
      ], { duration: 560, easing: 'ease-out' });
    }
    keep(pil, 700);
  }

  var ATTR_FX = {
    EARTH: '#9ac46a', WATER: '#5fc0f0', FIRE: '#ff8a52',
    WIND: '#84dcae', LIGHT: '#ffe08a', DARK: '#b79ade'
  };
  var KIND_FX = { technique: '#4fd6a0', response: '#e6a35e', extra: '#ffd45e' };

  /* The card that just arrived says what kind of arrival it is: a monster rises
   * in its own attribute's light, a technique sweeps in green, a set Response
   * drops in bronze, and an Extra Deck call lands in gold. */
  /* one entrance class, cleared after the moment has passed so a later render
   * of the same lane cannot replay (or freeze) it */
  function markArrival(z, kind, color, race) {
    if (!z) return;
    z.style.setProperty('--fx-color', color);
    var classes = ['fx-summoned', 'fx-kind-' + kind];
    if (race) classes.push('fx-race-' + race);
    z.classList.add.apply(z.classList, classes);
    setTimeout(function () {
      if (!z.parentNode) return;
      z.classList.remove.apply(z.classList, classes);
      z.style.removeProperty('--fx-color');
    }, 900);
  }

  function summonFx(row, kind, zone) {
    var z = elForZone(row, kind || 'monsters', zone);
    if (!z) return;
    var face = z.querySelector('.card');
    var card = face && face.dataset.cardId ? CARDS[face.dataset.cardId] : null;
    var kind = card ? (card.extra ? 'extra' : card.type) : 'monster';
    var color = kind === 'monster'
      ? (ATTR_FX[card && card.attribute] || '#e7c85a')
      : (KIND_FX[kind] || '#e7c85a');
    /* Extra Deck calls keep their own gold arrival; main-deck monsters arrive
       in the manner of their race. */
    var rSlug = card && !card.extra ? raceSlug(card.race) : '';
    markArrival(z, kind, color, rSlug);
    var L = layer();
    if (!L) return;
    var p = centerIn(z, L);
    var ring = document.createElement('div');
    ring.className = 'fx-ring';
    ring.style.left = p.x + 'px';
    ring.style.top = p.y + 'px';
    ring.style.borderColor = color;
    ring.style.boxShadow = '0 0 18px ' + color;
    L.appendChild(ring);
    if (kind === 'extra' || (card && card.level >= 5)) {
      var ring2 = ring.cloneNode();
      ring2.className = 'fx-ring fx-ring-late';
      L.appendChild(ring2);
      keep(ring2, 1100);
    }
    keep(ring, 900);
    /* the race seal blooms behind the card as it lands, in the race's own ink */
    if (rSlug && RACE_CREST[rSlug] && fxOn()) {
      var crest = document.createElement('div');
      crest.className = 'fx-crest';
      var zb = z.getBoundingClientRect();
      var size = Math.max(38, Math.min(zb.height * 1.2, 130));
      crest.style.left = p.x + 'px';
      crest.style.top = p.y + 'px';
      crest.style.width = size + 'px';
      crest.style.height = size + 'px';
      var ink = face && window.getComputedStyle
        ? window.getComputedStyle(face).getPropertyValue('--r3').trim() : '';
      crest.style.color = ink || color;
      crest.innerHTML = RACE_CREST[rSlug];
      L.appendChild(crest);
      keep(crest, 820);
    }
  }

  function flipFx(row, kind, zone) {
    var z = elForZone(row, kind, zone);
    if (!z) return;
    z.classList.add('fx-flip');
    setTimeout(function () { z.classList.remove('fx-flip'); }, 620);
  }

  function floatOnScore(row, text, cls) {
    var host = scoreEl(row);
    if (!host) return;
    var f = document.createElement('div');
    f.className = 'dmg-float ' + (cls || '');
    f.textContent = text;
    host.appendChild(f);
    keep(f, 1200);
  }

  function showTurnBanner(ev) {
    var b = $('#turn-banner');
    if (!b) return;
    b.innerHTML = '<span>الدور ' + ev.turn + '</span><b>' + esc(sideLabel(ev.side)) + '</b>';
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  async function playEvents(evs) {
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (ev.text) addLog(ev.text, ev.kind || ev.type);
      var row = ev.side ? rowOf(ev.side) : 'player';
      var foeRow = ev.side ? rowOf(otherSide(ev.side)) : 'ai';
      var pan = row === 'player' ? 0.32 : -0.32;

      switch (ev.type) {
        case 'turn':
          render();
          sfx('turn', pan);
          showTurnBanner(ev);
          await delay(560);
          break;
        case 'draw':
          render();
          sfx('draw', pan);
          drawFx(row, ev.count);
          await delay(240);
          break;
        case 'attack': {
          render();
          var from = elForZone(row, 'monsters', ev.zone);
          var to = ev.targetZone != null
            ? elForZone(foeRow, 'monsters', ev.targetZone)
            : scoreEl(foeRow);
          sfx('attack', pan);
          lungeZone(row, ev.zone);
          await delay(110);
          await strikeFx(from, to || $('#' + foeRow + '-score'));
          waveFx(to, ev.targetZone == null);
          hitZone(to, ev.targetPosition);
          sfx('impact', pan);
          await delay(180);
          break;
        }
        case 'reveal':
          render();
          sfx('flip', pan);
          flipFx(row, 'monsters', ev.zone);
          await delay(300);
          break;
        case 'destroy': {
          var dz = elForZone(row, 'monsters', ev.zone);
          shardFx(dz);
          sfx('destroy', pan);
          shakeTable('soft');
          await delay(300);
          render();
          await delay(120);
          break;
        }
        case 'damage': {
          render();
          sfx('damage', pan);
          floatOnScore(row, '-' + ev.amount, 'loss big');
          var plate = scoreEl(row);
          if (plate) {
            plate.classList.remove('punch');
            void plate.offsetWidth;
            plate.classList.add('punch');
          }
          waveFx(plate, true);
          if (ev.amount >= 1000) hurtFx();
          await delay(420);
          break;
        }
        case 'heal':
          render();
          sfx('heal', pan);
          floatOnScore(row, '+' + ev.amount, 'gain');
          await delay(340);
          break;
        case 'summon': {
          var sz = elForZone(row, 'monsters', ev.zone);
          if (ev.set) {
            sfx('set', pan);
            render();
            summonFx(row, 'monsters', ev.zone);
            var nowZone = elForZone(row, 'monsters', ev.zone);
            if (nowZone) {
              nowZone.classList.add('fx-flip');
              setTimeout(function (z) { z.classList.remove('fx-flip'); }, 620, nowZone);
            }
            await delay(320);
            break;
          }
          if (sz) pillarFx(sz);
          sfx(ev.level >= 5 ? 'boss' : 'deploy', pan);
          render();
          summonFx(row, 'monsters', ev.zone);
          await delay(ev.level >= 5 ? 420 : 330);
          break;
        }
        case 'bounce':
          render();
          sfx('cancel', pan);
          flipFx(row, 'monsters', ev.zone);
          await delay(260);
          break;
        case 'phase':
          render();
          sfx('phase', pan);
          stampPhase(ev);
          await delay(300);
          break;
        case 'response':
        case 'set': {
          render();
          sfx(ev.type === 'response' ? 'block' : 'set', pan);
          var slot = ev.zone != null ? ev.zone : ev.slot;
          markArrival(elForZone(row, 'supports', slot), 'response', KIND_FX.response);
          flipFx(row, 'supports', slot);
          burstZone(row, 'supports', slot, 'ring');
          await delay(430);
          break;
        }
        case 'technique':
          render();
          if (ev.side === ui.mySide) run.techniques++;
          sfx('technique', pan);
          burstZone(row, 'monsters', ev.zone != null ? ev.zone : 1, 'ring');
          await delay(300);
          break;
        case 'buff':
          render();
          sfx('buff', pan);
          burstZone(row, 'monsters', ev.zone != null ? ev.zone : 1, 'ring');
          await delay(280);
          break;
        case 'position':
          render();
          sfx('click', pan);
          positionFx(row, ev.zone, ev.position);
          await delay(240);
          break;
        case 'route': {
          render();
          var rz = elForZone(row, 'monsters', ev.lane);
          if (rz) {
            rz.classList.add('fx-route');
            setTimeout(function (z) { z.classList.remove('fx-route'); }, 760, rz);
          }
          await delay(200);
          break;
        }
        case 'win':
          render();
          shakeTable('soft');
          await delay(460);
          break;
        default:
          render();
          await delay(120);
      }
    }
  }

  async function drainEvents() {
    var evs = ui.duel.events.splice(0);
    await playEvents(evs);
    render();
  }

  function addLog(text, kind) {
    var log = $('#log');
    var div = document.createElement('div');
    div.className = 'log-line ' + (kind || 'info');
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    while (log.children.length > 140) log.removeChild(log.firstChild);
    var btn = $('#log-toggle'), side = $('#bd-sidebar');
    if (btn && side && !side.classList.contains('log-open')) btn.classList.add('has-new');
  }

  /* ---------------- preview ---------------- */
  function zoneIndexIn(row, node) {
    var zones = row.querySelectorAll('.zone');
    for (var i = 0; i < zones.length; i++) if (zones[i] === node) return i;
    return -1;
  }

  /* One plain-language line about whether this card can be played right now. */
  function playHint(id, node) {
    var d = ui.duel;
    if (!d || !d.state || ui.lobby || d.state.winner) return '';
    var row = node && node.closest ? node.closest('.hand-row, .zone-row, .bd-row') : null;
    if (!row || row.id.indexOf('player') !== 0) return '';
    if (d.state.active !== ui.mySide) return 'ليس دورك.';
    var c = CARDS[id];
    var mine = d.state.players[ui.mySide];
    if (!c) return '';

    if (row.id === 'player-hand') {
      var cardNode = node.closest('.card');
      var cards = Array.prototype.slice.call(row.querySelectorAll('.hand-card'));
      var idx = cards.indexOf(cardNode);
      if (idx < 0 || idx >= mine.hand.length) return '';
      if (c.type === 'monster') {
        var free = mine.monsters.indexOf(null);
        var err = d.validateSummon(ui.mySide, idx, free < 0 ? 0 : free);
        return err ? err : 'جاهز للإنزال — اختر منطقة وحش.';
      }
      if (c.type === 'response') {
        if (d.state.phase === 'battle') return 'تُعدّ الردود في الدور الرئيسي فقط.';
        return mine.hasSetResponse ? 'أعددت ردًّا هذا الدور بالفعل.'
          : 'جاهز للإعداد — اختر منطقة دعم.';
      }
      if (d.state.phase === 'battle') return 'تُلعَب التقنيات في الدور الرئيسي فقط.';
      return c.target ? 'جاهز للعب — اختر هدفًا صالحًا.' : 'جاهز للعب.';
    }

    var zIdx = zoneIndexIn(row, node.closest('.zone'));
    var mon = mine.monsters[zIdx];
    if (!mon) return '';
    if (mon.faceDown) {
      return d.state.phase === 'battle' ? 'مخفي: يصدّ ولا يهجم.'
        : 'مخفي: يمكنك كشفه في الدور الرئيسي.';
    }
    if (canAttackNow(d, mon)) return 'يهجم الآن — اضغطه ثم اختر هدفًا.';
    if (mon.hasAttacked) return 'هجم هذا الدور بالفعل.';
    if (mon.summonedTurn === d.state.turn) return 'نزل هذا الدور — يهجم في الدور القادم.';
    if (d.state.phase !== 'battle') return 'يهجم عند بدء دور المعركة.';
    return 'لا فعل له في دور المعركة هذا.';
  }

  function resetPreview() {
    var box = $('#preview');
    if (!box) return;
    box.classList.remove('has-card');
    /* the "what to do now" line lives in #context; this panel is only the card
     * reader, so its empty state says exactly that and no more */
    box.innerHTML = '<p class="muted">اضغط أي بطاقة لترى نصّها وأرقامها هنا.</p>';
  }

  /* A plain read of the table: what each side still holds, and which moves are
   * open to the player this turn. The pile docks carry counts already, but they
   * sit at the edges of a slanted board; this is the quiet column of numbers a
   * duelist can glance at without hunting. */
  function chip(txt, on) {
    return '<span class="ds-chip' + (on ? ' on' : '') + '">' + esc(txt) + '</span>';
  }

  function openMoves(d, side) {
    var P = d.state.players[side], out = [];
    if (!P.hasSummoned || P.bonusSummon) out.push('إنزال');
    var setReady = false;
    for (var i = 0; i < P.hand.length; i++) {
      var c = CARDS[P.hand[i].id];
      if (c && c.type === 'response' && !P.hasSetResponse) { setReady = true; break; }
    }
    if (setReady) out.push('إعداد ردّ');
    /* a stack needs two face-up monsters of one level */
    var levels = {}, stackable = false;
    for (i = 0; i < P.monsters.length; i++) {
      var m = P.monsters[i];
      if (!m || m.faceDown) continue;
      if (levels[m.level]) { stackable = true; break; }
      levels[m.level] = true;
    }
    if (stackable && !P.hasStacked) out.push('حِمل');
    if (P.extraDeck && P.extraDeck.length && d.canSummonMore(side)) {
      for (i = 0; i < P.extraDeck.length; i++) {
        if (d.canCallExtra(side, i)) { out.push('نداء إضافي'); break; }
      }
    }
    var marks = d.marksOf ? d.marksOf(side) : 0;
    var need = NE.BEACON_COST || 3;
    if (marks >= need && !P.hasBeaconCalled) out.push('نداء مِنارة');
    return out;
  }

  function renderStatus() {
    var box = $('#duel-status');
    if (!box) return;
    var d = ui.duel;
    if (!d || ui.lobby || d.state.winner) { box.innerHTML = ''; return; }
    /* one-device duels hand the table over: the side to move is "you" here */
    var mine = ui.mode === 'local' ? d.state.active : ui.mySide;
    var theirs = otherSide(mine);
    var A = d.state.players[mine], B = d.state.players[theirs];
    function n(list, key) {
      if (key === 'monsters') { var k = 0; for (var i = 0; i < list.length; i++) if (list[i]) k++; return k; }
      if (key === 'supports') { k = 0; for (i = 0; i < list.length; i++) if (list[i]) k++; return k; }
      return list.length;
    }
    var rows = [
      ['وحوش', 'monsters'],
      ['ردود', 'supports'],
      ['يد', 'hand'],
      ['رف', 'deck'],
      ['إضافي', 'extraDeck'],
      ['أرشيف', 'archive']
    ];
    var html = '<div class="ds-head"><span class="ds-title">الطاولة</span>' +
      '<span class="ds-who">أنت</span><span class="ds-who">الخصم</span></div><div class="ds-rows">';
    rows.forEach(function (r) {
      html += '<div class="ds-row"><span class="ds-lbl">' + r[0] + '</span>' +
        '<b>' + n(A[r[1]], r[1]) + '</b><b>' + n(B[r[1]], r[1]) + '</b></div>';
    });
    html += '</div>';
    var myTurn = isHuman(d.state.active) && d.state.active === mine;
    if (myTurn) {
      var moves = openMoves(d, mine);
      html += '<div class="ds-foot">' + (moves.length
        ? '<span class="ds-foot-lbl">متاح الآن</span>' + moves.map(function (t) { return chip(t, true); }).join('')
        : '<span class="ds-foot-lbl">لا فعل إضافي هذا الدور</span>') + '</div>';
    } else {
      html += '<div class="ds-foot"><span class="ds-foot-lbl">' +
        (d.state.winner ? '' : 'الدور لـ' + esc(plainName(d.state.active))) + '</span></div>';
    }
    box.innerHTML = html;
  }

  /* The info column is capped to the field's own height. Without this its
   * content (a full card reader) can be taller than the field, the row grows,
   * and the whole board slides down mid-duel. */
  var lastFit = 0;
  function fitSidebar() {
    var side = $('#bd-sidebar');
    var stage = $('#bd-stage');
    if (!side || !stage) return;
    if (!window.matchMedia || !window.matchMedia('(min-width: 1000px)').matches) {
      if (side.style.maxHeight) side.style.maxHeight = '';
      lastFit = 0;
      return;
    }
    var h = Math.round(stage.getBoundingClientRect().height);
    if (h === lastFit) return;
    lastFit = h;
    side.style.maxHeight = h + 'px';
    /* the card reader scales with the column, so a short window shows the whole
       card instead of a face cut in half */
    var w = Math.max(96, Math.min(166, Math.round(h * 0.2)));
    side.style.setProperty('--bd-pvc', w + 'px');
  }
  window.addEventListener('resize', function () {
    lastFit = 0;
    applyFieldZoom();
    fitSidebar();
    if (ui.duel) renderZones();
  });

  /* The duel log hides behind the Events button, which is right for the full
   * record but wrong for "what just happened". The last few lines stay in the
   * column so the table reads as a story without opening anything. */
  var feedKey = '';
  function renderFeed() {
    var box = $('#feed-list');
    if (!box) return;
    var log = $('#log');
    /* enough of the record to fill the column; the newest line stays in view */
    var lines = log ? Array.prototype.slice.call(log.children, -40) : [];
    /* nothing new: leave the DOM (and the reader's scroll position) alone */
    var key = lines.length + '|' + (lines.length ? lines[lines.length - 1].textContent : '');
    if (key === feedKey) return;
    feedKey = key;
    var atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 12;
    box.innerHTML = '';
    lines.forEach(function (line) {
      var d = document.createElement('p');
      d.className = 'feed-line ' + (line.className || '');
      d.textContent = line.textContent;
      box.appendChild(d);
    });
    if (!lines.length) {
      box.innerHTML = '<p class="feed-empty">لم يبدأ شيء بعد.</p>';
    } else {
      /* the record ends here, and says so, so the box never looks half-drawn */
      var end = document.createElement('p');
      end.className = 'feed-end';
      end.textContent = '— نهاية السجل —';
      box.appendChild(end);
    }
    if (atBottom) box.scrollTop = box.scrollHeight;
  }

  /* On phones the whole info column folds away, which used to take the duel log
   * with it. This is the same record, in a plain scrolling sheet. */
  function openLogView() {
    var log = $('#log');
    var lines = log ? Array.prototype.slice.call(log.children) : [];
    openModal();
    var body = lines.length
      ? lines.map(function (line) {
          return '<p class="lv-line ' + (line.className || '') + '">' + esc(line.textContent) + '</p>';
        }).join('')
      : '<p class="muted">لم يبدأ شيء بعد.</p>';
    $('#modal-box').innerHTML =
      '<div class="log-view">' +
      '  <div class="lv-head"><h2>سجل المبارزة</h2>' +
      '    <span class="lv-count">' + lines.length + ' حدث</span></div>' +
      '  <div class="lv-list">' + body + '</div>' +
      '  <div class="modal-actions"><button class="btn primary" id="lv-close">إغلاق</button></div>' +
      '</div>';
    $('#lv-close').addEventListener('click', closeModal);
  }

  /* ---------------- inspecting a pile ---------------- */
  /* The Archive and the Extra Deck are records, not secrets: opening a dock
   * shows what is in it. The Deck itself stays shut, because its order is the
   * one thing a player must not be able to read. */
  var PILE_TITLES = { archive: 'الأرشيف', extra: 'الرف الإضافي' };

  function pileCards(side, key) {
    var P = ui.duel.state.players[side];
    if (key === 'extra') return (P.extraDeck || []).slice();
    if (key === 'archive') return P.archive.map(function (c) { return c.id; });
    return [];
  }

  function showPileView(side, key) {
    var d = ui.duel;
    if (!d || ui.passGate || !PILE_TITLES[key]) return;
    var ids = pileCards(side, key);
    var mine = side === ui.mySide;
    openModal();
    $('#modal-box').innerHTML =
      '<div class="pile-view">' +
      '  <div class="pv-head">' +
      '    <h2>' + esc(PILE_TITLES[key]) + ' — ' + esc(plainName(side)) + '</h2>' +
      '    <span class="pv-count">' + ids.length + ' بطاقة</span>' +
      '  </div>' +
      '  <p class="muted pv-note">' + (key === 'extra'
        ? 'كل بطاقة هنا تُستدعى عندما يتحقق شرطها، ولا يُدفع عنها شيء.'
        : 'كل ما انتهى من الطاولة أو اليد يصل هنا. الترتيب لا يغيّر شيئًا.') +
      '  </p>' +
      '  <div class="pv-grid" id="pv-grid"></div>' +
      '  <div class="modal-actions"><button class="btn primary" id="pv-close">إغلاق</button></div>' +
      '</div>';
    var grid = $('#pv-grid');
    if (!ids.length) {
      grid.innerHTML = '<p class="muted pv-empty">' + (key === 'extra'
        ? 'الرف الإضافي فارغ.' : 'الأرشيف فارغ.') + '</p>';
    } else {
      ids.forEach(function (id) {
        if (!CARDS[id]) return;
        var c = cardEl(id, {});
        c.classList.add('pv-card');
        c.addEventListener('click', function () {
          showPreview(id, null);
          closeModal();
        });
        grid.appendChild(c);
      });
    }
    $('#pv-close').addEventListener('click', closeModal);
    if (!mine) grid.classList.add('theirs');
  }

  function showPreview(id, node) {
    var c = CARDS[id];
    var box = $('#preview');
    if (!c || !box) return;
    box.innerHTML = '';
    box.classList.add('has-card');
    var e = cardEl(id, previewCardOptions(id, node));
    e.classList.add('preview-card');
    box.appendChild(e);
    var p = document.createElement('p');
    p.className = 'preview-text';
    p.textContent = c.text;
    box.appendChild(p);
    var hint = playHint(id, node);
    if (hint) {
      var h = document.createElement('p');
      h.className = 'preview-hint';
      h.textContent = hint;
      box.appendChild(h);
    }
    var expand = el('button', 'preview-expand', 'عرض مكبّر');
    expand.type = 'button';
    expand.setAttribute('aria-label', 'عرض بطاقة ' + c.name + ' بحجم أكبر');
    expand.addEventListener('click', function (event) {
      event.stopPropagation();
      showLargePreview(id, node);
    });
    box.appendChild(expand);
  }

  function previewCardOptions(id, node) {
    var zone = node && node.closest ? node.closest('.zone') : null;
    var d = ui.duel;
    if (!zone || !d || !node.classList.contains('field-card')) return {};
    var side = zone.dataset.side;
    var index = Number(zone.dataset.zone);
    var monster = d.state.players[side] && d.state.players[side].monsters[index];
    if (!monster || monster.faceDown || monster.id !== id) return {};
    return { effAtk: d.effAtk(monster), effDef: d.effDef(monster, side) };
  }

  function showLargePreview(id, node) {
    var c = CARDS[id];
    if (!c) return;
    openModal();
    var box = $('#modal-box');
    box.innerHTML =
      '<div class="card-inspect-view" role="dialog" aria-modal="true" aria-labelledby="inspect-title">' +
      '  <div class="inspect-copy">' +
      '    <div class="inspect-head"><h2 id="inspect-title">' + esc(c.name) + '</h2>' +
      '      <button class="btn ghost small" id="inspect-close" type="button" aria-label="إغلاق تفاصيل البطاقة">إغلاق</button></div>' +
      '    <p class="inspect-text"></p><p class="inspect-hint" hidden></p>' +
      '  </div><div class="inspect-card-slot"></div>' +
      '</div>';
    box.querySelector('.inspect-text').textContent = c.text;
    var hint = playHint(id, node);
    var hintNode = box.querySelector('.inspect-hint');
    if (hint) {
      hintNode.textContent = hint;
      hintNode.hidden = false;
    }
    var card = cardEl(id, previewCardOptions(id, node));
    card.classList.add('inspection-card');
    box.querySelector('.inspect-card-slot').appendChild(card);
    box.querySelector('#inspect-close').addEventListener('click', closeModal);
    box.querySelector('#inspect-close').focus();
  }

  /* ---------------- settings ---------------- */
  function settingsChip(id, label, on) {
    return '<button class="chip' + (on ? ' on' : '') + '" id="' + id + '">' + esc(label) + '</button>';
  }

  function openSettings() {
    var back = $('#settings');
    if (!back) return;
    back.hidden = false;
    renderSettings();
  }

  function closeSettings() {
    var back = $('#settings');
    if (!back) return;
    back.hidden = true;
    $('#settings-box').innerHTML = '';
  }

  function renderSettings() {
    var box = $('#settings-box');
    if (!box) return;
    box.innerHTML =
      '<h2>ملف المبارز</h2>' +
      '<div class="profile-head">' +
        '<div class="profile-emblem">' + emblemOf(prefs.emblem).glyph + '</div>' +
        '<div class="profile-id">' +
          '<div class="profile-name">' + esc(prefs.name || 'مبارز') + '</div>' +
          '<div class="profile-record">' + (prefs.wins || 0) + ' فوز &middot; ' +
            (prefs.losses || 0) + ' خسارة &middot; ' + prefs.badges.length + '/' +
            BADGES.length + ' شارة</div>' +
        '</div>' +
      '</div>' +
      '<div class="badge-grid">' + BADGES.map(function (b) {
        var on = prefs.badges.indexOf(b.id) >= 0;
        return '<span class="badge' + (on ? ' on' : '') + '" title="' + esc(b.hint) + '">' +
          '<b>' + b.glyph + '</b>' + esc(b.name) + '</span>';
      }).join('') + '</div>' +
      '<h2 class="settings-sub">الإعدادات</h2>' +
      '<div class="set-group">' +
      '<label class="set-label" for="set-name">اسمك</label>' +
      '<input class="input-text" id="set-name" maxlength="14" placeholder="مبارز" value="' + esc(prefs.name) + '">' +
      '<p class="set-note">محفوظ على هذا الجهاز فقط. لا يُرفع إلى أي مكان.</p>' +
      '</div>' +
      '<div class="set-group"><span class="set-label">الشعار</span>' +
      '<div class="emblem-grid" id="set-emblems"></div></div>' +
      '<div class="set-group"><span class="set-label">مظهر الطاولة</span>' +
      '<div class="set-row" id="set-themes">' + THEMES.map(function (t) {
        return settingsChip('theme-' + t.id, t.name, prefs.theme === t.id);
      }).join('') + '</div></div>' +
      '<div class="set-group"><span class="set-label">تكبير ساحة اللعب</span>' +
      '<div class="set-row" id="set-field-zoom">' + FIELD_ZOOM_LEVELS.map(function (level) {
        var percent = Math.round(level * 100);
        return settingsChip('field-zoom-' + percent, percent + '%', prefs.fieldZoom === level);
      }).join('') + '</div>' +
      '<p class="set-note">يُطبّق على الشاشات الصغيرة فقط لتسهيل قراءة البطاقات.</p></div>' +
      '<div class="set-group"><span class="set-label">المؤثرات الصوتية</span>' +
      '<div class="set-row">' + settingsChip('set-sound', prefs.muted ? 'مطفأة' : 'مشغّلة', !prefs.muted) +
      '<input type="range" id="set-volume" min="0" max="100" step="5" value="' +
      Math.round(prefs.volume * 100) + '" aria-label="مستوى الصوت">' +
      '<span class="set-note" id="set-vol-note">' + Math.round(prefs.volume * 100) + '%</span></div>' +
      '<p class="set-note">مؤثرات قصيرة فقط &mdash; <b>بلا موسيقى</b>، بحكم التصميم.</p></div>' +
      '<div class="set-group"><span class="set-label">سرعة المبارزة</span>' +
      '<div class="set-row" id="set-speed">' +
      [['normal', 'عاديّة'], ['fast', 'سريعة'], ['calm', 'هادئة'], ['reduced', 'أدنى']].map(function (o) {
        return settingsChip('speed-' + o[0], o[1], prefs.speed === o[0]);
      }).join('') + '</div>' +
      '<p class="set-note">«أدنى» يطفئ المؤثرات الثقيلة، كما في إعداد تقليل الحركة بالنظام.</p></div>' +
      '<div class="set-group"><span class="set-label">الرف</span>' +
      '<div class="set-row"><button class="btn ghost small" id="set-deck">تعديل الرف</button>' +
      '<span class="set-note" id="set-deck-note">' + deckSummary() + '</span></div>' +
      '<p class="set-note">اختر 40 بطاقة و4 للرف الإضافي. لا شراء ولا فتح ولا عشوائية.</p></div>' +
      '<div class="set-group"><span class="set-label">توقّع الهجوم</span>' +
      '<div class="set-row">' + settingsChip('set-foresight', prefs.foresight ? 'ظاهر' : 'مخفي', prefs.foresight) + '</div>' +
      '<p class="set-note">يعرض النتيجة المتوقعة على كل وحش للخصم قبل أن تقدم.</p></div>' +
      '<div class="modal-actions">' +
      '<button class="btn ghost" id="set-reset">تصفير السجل</button>' +
      '<button class="btn ghost" id="set-close">إغلاق</button></div>';

    var grid = box.querySelector('#set-emblems');
    EMBLEMS.forEach(function (em) {
      var b = el('button', 'emblem' + (prefs.emblem === em.id ? ' on' : ''), em.glyph);
      b.title = 'شعار ' + em.name;
      b.setAttribute('aria-label', 'شعار ' + em.name);
      b.addEventListener('click', function () {
        prefs.emblem = em.id;
        savePrefs();
        renderSettings();
        render();
      });
      grid.appendChild(b);
    });

    THEMES.forEach(function (t) {
      box.querySelector('#theme-' + t.id).addEventListener('click', function () {
        prefs.theme = t.id;
        savePrefs();
        applyPrefs();
        renderSettings();
      });
    });

    FIELD_ZOOM_LEVELS.forEach(function (level) {
      var percent = Math.round(level * 100);
      box.querySelector('#field-zoom-' + percent).addEventListener('click', function () {
        prefs.fieldZoom = level;
        savePrefs();
        applyFieldZoom();
        renderSettings();
      });
    });

    var deckBtn = box.querySelector('#set-deck');
    if (deckBtn) deckBtn.addEventListener('click', function () {
      openDeckBuilder();
    });

    box.querySelector('#set-sound').addEventListener('click', function () {
      prefs.muted = !prefs.muted;
      savePrefs();
      applyPrefs();
      if (!prefs.muted) sfx('buff');
      renderSettings();
    });

    var vol = box.querySelector('#set-volume');
    vol.addEventListener('input', function () {
      prefs.volume = Number(vol.value) / 100;
      savePrefs();
      applyPrefs();
      box.querySelector('#set-vol-note').textContent = vol.value + '%';
      sfx('click');
    });

    ['normal', 'fast', 'calm', 'reduced'].forEach(function (k) {
      box.querySelector('#speed-' + k).addEventListener('click', function () {
        prefs.speed = k;
        savePrefs();
        applyPrefs();
        renderSettings();
        sfx('phase');
      });
    });

    box.querySelector('#set-foresight').addEventListener('click', function () {
      prefs.foresight = !prefs.foresight;
      savePrefs();
      renderSettings();
      render();
    });

    box.querySelector('#set-name').addEventListener('input', function (e) {
      prefs.name = String(e.target.value || '').slice(0, 14);
      savePrefs();
      render();
    });

    box.querySelector('#set-close').addEventListener('click', closeSettings);
    box.querySelector('#set-reset').addEventListener('click', function () {
      if (!window.confirm('أتصفّر سجل الفوز والخسارة والشارات على هذا الجهاز؟')) return;
      prefs.wins = 0;
      prefs.losses = 0;
      prefs.badges = [];
      savePrefs();
      renderProfileChip();
      renderSettings();
    });
  }

  /* ---------------- start / end ---------------- */
  function showStart() {
    ui.busy = false;
    ui.animating = false;
    ui.ended = false;
    ui.lobby = null;
    ui.passGate = null;
    ui.passFor = null;
    ui.mode = ui.mode === 'lan' ? 'ai' : ui.mode;
    ui.mySide = 'player';
    ui.sel = null;
    ui.targeting = null;
    ui.exchange = null;
    if (ui.mode === 'local') ui.mode = 'ai';
    var rec = (prefs.wins || 0) + '–' + (prefs.losses || 0);
    var badges = (prefs.badges || []).length;
    openModal();
    $('#modal-box').classList.add('main-menu-modal');
    $('#modal-box').innerHTML =
      '<div class="main-menu">' +
      '  <div class="mm-head">' +
      '    <span class="mm-mark" aria-hidden="true">✦</span>' +
      '    <h2>' + esc(APP.name) + '</h2>' +
      '    <p class="muted">' + esc(APP.taglineAr || '') + ' &mdash; مجموعة مختارة، بلا عبوات ولا شراء.</p>' +
      '  </div>' +
      '  <div class="mm-grid">' +
      '    <button class="mm-card mm-solo" id="mm-solo">' +
      '      <span class="mm-glyph" aria-hidden="true">⚔</span>' +
      '      <b>لاعب واحد</b><span>لاعب ضد الخصم المدمج.</span></button>' +
      '    <button class="mm-card mm-local" id="mm-local">' +
      '      <span class="mm-glyph" aria-hidden="true">⚇</span>' +
      '      <b>لاعبان محليًا</b><span>لاعبان: تبادلا جهازًا واحدًا، أو تلاقيا على شبكتك المحلية.</span></button>' +
      '    <button class="mm-card" id="mm-deck">' +
      '      <span class="mm-glyph" aria-hidden="true">▤</span>' +
      '      <b>بناء الرف</b><span id="mm-deck-sub">المختار: ' + esc(deckSummary()) + '.</span></button>' +
      '    <button class="mm-card" id="mm-settings">' +
      '      <span class="mm-glyph" aria-hidden="true">⚙</span>' +
      '      <b>الإعدادات</b><span>المظهر والصوت والملف والمؤثرات.</span></button>' +
      '    <button class="mm-card mm-wide" id="mm-rules">' +
      '      <span class="mm-glyph" aria-hidden="true">؟</span>' +
      '      <b>كيف تلعب</b><span>القواعد كاملة: الأدوار، الإنزال، القتال، والأنظمة السبعة.</span></button>' +
      '  </div>' +
      '  <p class="mm-foot">السجل ' + esc(rec) + ' · ' + badges + ' شارة · ' + esc(prefs.name || 'مبارز') + '</p>' +
      '</div>';
    $('#mm-solo').addEventListener('click', function () { closeModal(); newGame('ai'); });
    $('#mm-local').addEventListener('click', openLocalMenu);
    $('#mm-deck').addEventListener('click', function () { openDeckBuilder(true); });
    $('#mm-settings').addEventListener('click', function () { openSettings(); });
    $('#mm-rules').addEventListener('click', openRules);
    ['#end-turn', '#end-turn-phone'].forEach(function (id) { var b = $(id); if (b) b.disabled = true; });
  }

  /* Everything a new duelist needs, in one scroll: the loop, the three ways a
   * card reaches the table, combat, the two decks, and the seven systems that
   * are this build's own. Reached from the menu, so it is readable before a
   * single card is dealt. */
  var RULES = [
    {
      h: 'الهدف',
      p: ['الفوز يعني إنزال نقاط حياة الخصم إلى صفر. يبدأ كل لاعب على ' +
        '<b>6000</b> نقطة حياة، ولا يوجد ربح أو شراء في أي مكان من المبارزة.']
    },
    {
      h: 'الدور',
      p: ['كل دور يمشي على أربع مراحل: <b>السحب</b> ← <b>الرئيسي 1</b> ← ' +
        '<b>المعركة</b> ← <b>الرئيسي 2</b>. تسحب بطاقة في السحب، وتلعب بحرّية في ' +
        'الرئيسيين، وتهجم في المعركة فقط. اضغط المرحلة التالية في لوحة الأدوار، ' +
        'أو <b>إنهاء الدور</b> لتسليمه.'],
      l: ['معركة اختيارية: يمكنك تخطّيها إلى الرئيسي 2 مباشرة.']
    },
    {
      h: 'الطاولة',
      p: ['لكل لاعب <b>خمس مناطق وحش</b> و<b>خمس مناطق دعم</b>. ' +
        'منطقة الوحش تستقبل وحشًا واحدًا، ومنطقة الدعم تستقبل بطاقة ردّ واحدة. ' +
        'وهناك <b>منطقة إضافية</b> واحدة لكل لاعب بين الصفّين: مقعد سادس ' +
        'اختياري، ولا يُشترط أن تصل وحوش الرف الإضافي إليه — يمكن إنزالها في أي ' +
        'منطقة وحش فارغة.'],
      l: ['المنطقة الإضافية ليست شرطًا ولا تكلفة: هي مقعد زائد فقط.']
    },
    {
      h: 'كيف تصل البطاقة إلى الطاولة',
      p: ['<b>الإنزال</b>: اضغط بطاقة وحش في يدك، ثم منطقة وحش مضيئة. ' +
        '<b>الإخفاء</b>: أنزلها مقلوبة في وضع الدفاع، فتبقى مخفيّة حتى يهاجمها أحد. ' +
        '<b>الإعداد</b>: ضع بطاقة ردّ مقلوبة في منطقة دعم؛ لا تُفعّل من نفسها أبدًا، ' +
        'بل يسألك اللعب عند تحقّق شرطها.'],
      l: ['إنزال أو إخفاء واحد فقط كل دور. لا تُدفع وحوش مقابل إنزال وحش.']
    },
    {
      h: 'القتال',
      p: ['في المعركة، اضغط وحشك في وضع الهجوم ثم وحش الخصم. ' +
        'الهجوم الأعلى يكسب الفرق في نقاط الحياة. الوحش في وضع الدفاع لا يهجم، ' +
        'وإن هُزم فهو لا يخصم نقاطًا — لكنه يُدمر. الوحش الذي نزل هذا الدور ' +
        'لا يهجم فيه.'],
      l: ['تلميح ضربة على الهدف يخبرك بالنتيجة قبل أن تهجم إذا كان «توقّع الهجوم» مفعّلًا.']
    },
    {
      h: 'الرف والرف الإضافي',
      p: ['الرف <b>40 بطاقة</b> وثلاث نسخ كحد أقصى من كل بطاقة، والرف الإضافي ' +
        '<b>4 بطاقات</b> ونسختان كحد أقصى. تُبنى من مكتبة واحدة مفتوحة: ' +
        '<b>كل البطاقات لك منذ البداية</b>.'],
      l: ['تُستدعى وحوش الرف الإضافي <b>بشرط</b> فقط، ولا تُدفع عنها بطاقة.']
    },
    {
      h: 'الأنظمة السبعة',
      p: ['هذه الأنظمة تعمل فوق القواعد الأساسية، وكلّها شروط لا أثمان:'],
      l: [
        '<b>الحِمل</b>: شحن وحش تحت وحش آخر؛ إذا سقط الأعلى يُعاد الأسفل في وضع الدفاع.',
        '<b>خطّ القافلة</b>: ثلاث سمات متتابعة في اليد تفتح إنزالًا في منطقة الوحش.',
        '<b>نداء المِنارة</b>: ثلاث علامات تُجمع من مصادر المبارزة تفتح نداءً مجانيًا.',
        '<b>النمو</b>: بطاقة من اليد تُحوّل وحشًا إلى نسخته الأعلى وتورّث مؤونتها.',
        '<b>نداء التوازن</b>: وحشان متعادلان في الهجوم يفتحان استدعاءً من اليد.',
        '<b>ممرّ الحارة</b>: ثلاث نقاط في حارة واحدة تفتح إنزالًا في تلك الحارة.',
        '<b>المبادلة</b>: وحشٌ لك يُبادل ببطاقة من اليد تبقى على الطاولة.'
      ]
    },
    {
      h: 'الأرشيف',
      p: ['كل بطاقة مُزالة أو مُستهلكة تذهب إلى <b>الأرشيف</b>، وهو مفتوح للطرفين: ' +
        'اضغط رصيف الأرشيف أعلى الطاولة أو أسفلها لتصفح ما فيه.']
    }
  ];

  function openRules() {
    openModal();
    var body = RULES.map(function (sec) {
      return '<section class="rule-sec">' +
        '<h3>' + esc(sec.h) + '</h3>' +
        sec.p.map(function (t) { return '<p>' + t + '</p>'; }).join('') +
        (sec.l && sec.l.length
          ? '<ul>' + sec.l.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>'
          : '') +
        '</section>';
    }).join('');
    $('#modal-box').innerHTML =
      '<div class="rules">' +
      '  <h2>كيف تلعب</h2>' +
      '  <p class="muted">قواعد «' + esc(APP.name) + '» كما هي في هذا البناء — ' +
      '    مبارزة بطاقات بنظام أدوار، بلا شراء ولا فتح.</p>' +
      '  <div class="rules-body">' + body + '</div>' +
      '  <div class="modal-actions"><button class="btn primary" id="rules-close">رجوع إلى القائمة</button></div>' +
      '</div>';
    $('#rules-close').addEventListener('click', function () { closeModal(); showStart(); });
  }

  /* local multiplayer: one device, or two devices on the network */
  function openLocalMenu() {
    openModal();
    $('#modal-box').innerHTML =
      '<h2>لاعبان محليًا</h2>' +
      '<p class="muted">لاعبان وطاولة واحدة. اختر كيف تتقاسمانها.</p>' +
      '<div class="mode-grid">' +
      '  <button class="mode-card" id="local-one"><b>جهاز واحد</b>' +
      '    <span>تبادلا الجهاز بعد كل دور. تبقى الأيدي مخفية بين الأدوار.</span></button>' +
      '  <button class="mode-card" id="local-lan"><b>جهازان</b>' +
      '    <span>كل لاعب على جهازه عبر شبكتك المحلية. رمز غرفة واحد، بلا حسابات.</span></button>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" id="local-back">رجوع</button></div>';
    $('#local-one').addEventListener('click', function () { closeModal(); newGame('local'); });
    $('#local-lan').addEventListener('click', openLanLobby);
    $('#local-back').addEventListener('click', showStart);
  }

  function awardResult(mine) {
    if (ui.mode !== 'ai') return [];
    if (mine) prefs.wins = (prefs.wins || 0) + 1;
    else prefs.losses = (prefs.losses || 0) + 1;
    var earned = [];
    function give(id) {
      if (prefs.badges.indexOf(id) >= 0) return;
      prefs.badges.push(id);
      earned.push(id);
    }
    if (mine) {
      give('first-win');
      if (prefs.wins >= 5) give('five-wins');
      if (ui.duel.state.players[ui.mySide].lp >= 3000) give('steady');
      if (run.minLp < 1500) give('comeback');
      if (ui.duel.state.turn > 15) give('patient');
    }
    if (run.maxMonsters >= 5) give('full-lane');
    savePrefs();
    renderProfileChip();
    return earned;
  }

  function endGame() {
    if (ui.ended) return;
    ui.ended = true;
    var w = ui.duel.state.winner;
    var mine = w === ui.mySide;
    sfx(mine ? 'win' : 'lose');
    var earned = awardResult(mine);
    var title, body;
    if (ui.mode === 'lan') {
      title = mine ? 'أحسنت! أنت الفائز' : plainName(w) + ' يفوز';
      body = mine
        ? 'حُسمت المبارزة لصالحك. أحسنت قراءة الساحة.'
        : 'انتهت المبارزة لصالح ' + plainName(w) + '.';
    } else if (ui.mode === 'local') {
      title = plainName(w) + ' يفوز';
      body = 'انتهت المبارزة على هذا الجهاز. مرّر الجهاز لجولة أخرى أو ابدأ جولة جديدة.';
    } else {
      title = mine ? 'انتصار مستحق!' : 'حاول مجددًا';
      body = mine
        ? 'حُسمت المبارزة لصالحك. أحسنت التخطيط.'
        : 'انتهت المبارزة لصالح خصمك. راجع اختياراتك وجرّب خطة جديدة.';
    }
    openModal();
    $('#modal-box').classList.add('result-modal', mine ? 'result-win' : 'result-loss');
    var badgeLine = '';
    if (earned.length) {
      var names = earned.map(function (id) {
        for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i].name;
        return id;
      });
      badgeLine = '<p class="badge-earned"><b>شارة جديدة:</b> ' + esc(names.join('، ')) + '</p>';
    }
    $('#modal-box').innerHTML =
      '<div class="result-emblem" aria-hidden="true">' + (mine ? '✦' : '◈') + '</div>' +
      '<p class="result-kicker">انتهت المبارزة</p>' +
      '<h2>' + esc(title) + '</h2><p class="muted result-body">' + esc(body) + '</p>' + badgeLine +
      '<div class="modal-actions">' +
      (ui.mode === 'lan'
        ? '<button class="btn primary" id="again">اترك المبارزة</button>'
        : '<button class="btn primary" id="again">جولة جديدة</button>' +
          '<button class="btn ghost" id="to-menu">القائمة الرئيسية</button>') +
      '</div>';
    $('#again').addEventListener('click', function () {
      closeModal();
      if (ui.mode === 'lan') leaveLan();
      else if (ui.mode === 'local') newGame('local');
      else newGame('ai');
    });
    var toMenu = $('#to-menu');
    if (toMenu) toMenu.addEventListener('click', function () { closeModal(); showStart(); });
  }

  /* ---------------- setup ---------------- */
  async function newGame(mode) {
    ui.mode = mode || 'ai';
    ui.mySide = 'player';
    ui.passGate = null;
    ui.passFor = null;
    var chosen = savedDeck();
    ui.duel = NE.createDuel({ deck: chosen.deck, extra: chosen.extra });
    ui.sel = null;
    ui.targeting = null;
    ui.busy = true;
    ui.ended = false;
    ui.lobby = null;
    ui.lastLp = {};
    resetRun();
    ui.dealUntil = Date.now() + 1500;
    $('#log').innerHTML = '';
    feedKey = '';
    $('#preview').classList.remove('has-card');
    resetPreview();
    $('#hint-flash').classList.remove('show');
    render();
    ui.duel.start();
    await drainEvents();
    ui.busy = false;
    render();
  }

  var lastHover = { id: '', at: 0 };
  function previewFromEvent(e) {
    var node = e.target.closest && e.target.closest('.card[data-card-id]');
    if (node && node.closest('#preview, .card-inspect-view')) return;
    if (!node && e.type === 'focusin' && e.target.closest) {
      var zone = e.target.closest('.zone');
      node = zone && zone.querySelector('.field-card[data-card-id]');
    }
    if (!node) return;
    showPreview(node.dataset.cardId, node);
    var now = Date.now();
    if (node.dataset.cardId !== lastHover.id && now - lastHover.at > 140) {
      lastHover.id = node.dataset.cardId;
      lastHover.at = now;
      sfx('hover', 0.1);
    }
  }
  document.addEventListener('mouseover', previewFromEvent);
  document.addEventListener('touchstart', previewFromEvent, { passive: true });
  document.addEventListener('focusin', previewFromEvent);

  document.addEventListener('click', function (e) {
    var menu = $('#card-menu');
    if (!menu || menu.hidden) return;
    if (e.target.closest && (e.target.closest('#card-menu') || e.target.closest('.card') ||
        e.target.closest('.zone') || e.target.closest('.hand-card'))) return;
    closeCardMenu();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#card-menu') && !$('#card-menu').hidden) { closeCardMenu(); return; }
    if (!$('#settings').hidden) { closeSettings(); return; }
    if (!$('#modal').hidden) {
      /* records and logs are a look, not a decision: Escape closes them */
      if (document.querySelector('.pile-view') || document.querySelector('.log-view') ||
          document.querySelector('.card-inspect-view')) closeModal();
      return;
    }
    ui.sel = null;
    ui.targeting = null;
    ui.exchange = null;
    render();
  });

  /* the Archive and Extra Deck docks open their own record.
   * The board rebuilds its markup on every mount, and the opponent's docks sit
   * under the row wrapper, so the binding is delegated on the document and the
   * affordances are (re)applied on every render. */
  function openPile(pile) {
    if (!pile) return;
    var key = pile.getAttribute('data-pile');
    if (key === 'deck') {
      toast('الرف مغلق: ترتيب بطاقاته هو ما لا يجوز كشفه.');
      return;
    }
    if (key !== 'archive' && key !== 'extra') return;
    showPileView(pile.getAttribute('data-side'), key);
  }

  function markPiles() {
    document.querySelectorAll('.bd-pile[data-pile="deck"]').forEach(function (pile) {
      if (pile.dataset.deckReady) return;
      pile.dataset.deckReady = '1';
      pile.setAttribute('role', 'button');
      pile.setAttribute('tabindex', '0');
      pile.setAttribute('aria-label', 'الرف — مغلق');
      pile.title = 'الرف مغلق: ترتيب البطاقات سرّي';
      pile.classList.add('locked');
    });
    document.querySelectorAll('.bd-pile[data-pile="archive"], .bd-pile[data-pile="extra"]')
      .forEach(function (pile) {
        var key = pile.getAttribute('data-pile');
        var mine = pile.getAttribute('data-side') === 'player';
        if (pile.getAttribute('role') !== 'button') {
          pile.setAttribute('role', 'button');
          pile.setAttribute('tabindex', '0');
          pile.setAttribute('aria-label', 'افتح ' + PILE_TITLES[key] + (mine ? '' : ' للخصم'));
          pile.title = 'افتح ' + PILE_TITLES[key];
        }
      });
  }

  document.addEventListener('click', function (e) {
    var pile = e.target.closest && e.target.closest('.bd-pile');
    if (pile) openPile(pile);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target;
    if (!t || !t.closest) return;
    var pile = t.closest('.bd-pile');
    if (pile) { e.preventDefault(); openPile(pile); return; }
    /* a focused lane or hand card answers the keyboard the way it answers a tap */
    var zone = t.closest('.zone'), card = t.closest('.hand-card');
    var act = zone || card;
    if (act) { e.preventDefault(); act.click(); }
  });

  $('#end-turn').addEventListener('click', endTurn);
  $('#btn-settings').addEventListener('click', openSettings);
  $('#profile-btn').addEventListener('click', openSettings);
  $('#preview').addEventListener('click', function () {
    if (window.matchMedia && window.matchMedia('(max-width: 999px)').matches) {
      this.classList.remove('has-card');
      resetPreview();
    }
  });
  $('#btn-sound').addEventListener('click', function () {
    prefs.muted = !prefs.muted;
    savePrefs();
    applyPrefs();
    if (!prefs.muted) sfx('buff');
  });
  $('#settings').addEventListener('click', function (e) {
    if (e.target === $('#settings')) closeSettings();
  });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('.btn, .chip, .tool-btn, .phase-step, .step-item, .emblem')) sfx('click');
  });

  function restartDuel() {
    if (isBusy()) return;
    if (ui.mode === 'lan') leaveLan();
    else showStart();
  }
  ['#restart', '#restart-phone'].forEach(function (id) {
    var b = $(id);
    if (b) b.addEventListener('click', restartDuel);
  });
  var phoneEnd = $('#end-turn-phone');
  if (phoneEnd) phoneEnd.addEventListener('click', endTurn);

  /* the duel log is folded away by default: the button opens it and clears its
     "new events" dot */
  var logBtn = $('#log-toggle');
  var sidebar = $('#bd-sidebar');
  if (logBtn && sidebar) {
    logBtn.addEventListener('click', function () {
      var open = sidebar.classList.toggle('log-open');
      logBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        logBtn.classList.remove('has-new');
        var log = $('#log');
        if (log) log.scrollTop = log.scrollHeight;
      }
    });
  }

  $('#brand-name').textContent = APP.name;
  $('#brand-tag').textContent = APP.taglineAr || APP.tagline;
  document.title = APP.name + ' — ' + (APP.taglineAr || APP.tagline);

  loadPrefs();
  applyPrefs();

  (async function boot() {
    if (NET.isSupported()) {
      var saved = NET.restore();
      if (saved) {
        try {
          var res = await NET.sync(NET.seq || 0, true);
          ui.mode = 'lan';
          ui.mySide = res.side;
          ui.syncSeq = res.seq || 0;
          ui.dealUntil = Date.now() + 1200;
          if (res.state) {
            ui.duel = NE.createDuel();
            ui.duel.state = res.state;
            render();
            startSync();
            return;
          }
          ui.lobby = { code: res.room, waiting: true, error: null };
          renderLobby();
          startSync();
          return;
        } catch (err) {
          NET.reset();
        }
      }
    }
    showStart();
  })();

  /* Debug hook (harmless): inspect state or force a re-render from the console. */
  /* one card face implementation, shared with the deck builder */
  window.RimalCardFace = function (id, o) {
    var opts = {};
    Object.keys(o || {}).forEach(function (k) { opts[k] = o[k]; });
    return cardEl(id, opts);
  };

  window.RimalDuelDebug = {
    ui: ui, render: render, showStart: showStart, newGame: newGame, net: NET, endGame: endGame,
    drainEvents: drainEvents, aiRespond: aiRespond, closeCardMenu: closeCardMenu
  };
})();
