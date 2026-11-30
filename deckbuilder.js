/* Al-Rimal Deck Builder — pick the 40 cards you take into a duel.
 *
 * Owner's conditions (improvements.md section 0) hold here as everywhere else:
 * nothing is bought, opened, unlocked or randomised. There are no packs, no
 * points and no currency. You simply choose cards that are already in the pool.
 *
 * The extra deck is fixed at four calls: those cards are chosen by condition,
 * never paid for, so there is nothing to trade away for them.
 *
 * The screen is split like a binder: the whole collection on one side with a
 * name search and type filters, the deck being built on the other, and a
 * reading panel for whichever card is selected.
 */
(function (root) {
  'use strict';

  var CARDS = root.RimalCards.CARDS;
  var POOL = root.RimalCards.POOL;
  var STARTER = root.RimalCards.DECK;
  var EXTRA = root.RimalCards.EXTRA_DECK;

  var MAIN_SIZE = 40;
  var EXTRA_SIZE = 4;
  var MAX_COPIES = 3;

  /* ---------------- rules ---------------- */
  function count(list) {
    var m = {};
    for (var i = 0; i < list.length; i++) m[list[i]] = (m[list[i]] || 0) + 1;
    return m;
  }

  /* Returns { ok, errors:[], deck:[], extra:[] } for a candidate deck. */
  function validate(deck, extra) {
    var errors = [];
    deck = (deck || []).filter(function (id) { return !!CARDS[id]; });
    extra = (extra || []).filter(function (id) { return !!CARDS[id]; });

    if (deck.length !== MAIN_SIZE) {
      errors.push('الرف يحتاج ' + MAIN_SIZE + ' بطاقة بالضبط (فيه ' + deck.length + ').');
    }
    if (extra.length !== EXTRA_SIZE) {
      errors.push('الرف الإضافي يحتاج ' + EXTRA_SIZE + ' بطاقات بالضبط (فيه ' + extra.length + ').');
    }

    var per = count(deck);
    Object.keys(per).forEach(function (id) {
      if (per[id] > MAX_COPIES) {
        errors.push('لا يزيد عدد نسخ ' + CARDS[id].name + ' على ' + MAX_COPIES + '.');
      }
      if (CARDS[id].type !== 'monster' && CARDS[id].type !== 'technique' && CARDS[id].type !== 'response') {
        errors.push(CARDS[id].name + ' لا يدخل الرف.');
      }
    });

    var ex = count(extra);
    Object.keys(ex).forEach(function (id) {
      if (!CARDS[id].extra) errors.push(CARDS[id].name + ' ليس من الرف الإضافي.');
      if (ex[id] > 2) errors.push('لا يزيد عدد نسخ ' + CARDS[id].name + ' على 2 في الرف الإضافي.');
    });

    return { ok: errors.length === 0, errors: errors, deck: deck.slice(), extra: extra.slice() };
  }

  function totalOf(list, id) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (list[i] === id) n++;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Arabic-tolerant search: alef forms, taa marbuta, ya and diacritics all fold. */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u0617-\u061a\u064b-\u0652\u0670\u0671]/g, '')
      .replace(/[\u0622\u0623\u0625]/g, '\u0627')
      .replace(/\u0649/g, '\u064a')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0640/g, '')
      .replace(/[^\w\u0600-\u06ff ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var TYPE_AR = { monster: 'وحش', technique: 'تقنية', response: 'ردّ' };

  /* extra-deck cards are monsters that happen to live in a second deck, so they
   * read with the same level and ATK/DEF as every other monster */
  function isMon(c) { return !!c && (c.type === 'monster' || c.type === 'extra'); }

  function metaOf(c) {
    if (!isMon(c)) return TYPE_AR[c.type] || c.type;
    return 'وحش · مستوى ' + c.level + (c.extra ? ' · الرف الإضافي' : '');
  }

  /* The shared card face lives in ui.js; fall back to a plain block if it has
   * not loaded yet (the builder is a separate script on purpose). */
  function face(id) {
    if (root.RimalCardFace) return root.RimalCardFace(id);
    var d = root.document.createElement('div');
    d.className = 'card ' + CARDS[id].type;
    d.innerHTML = '<div class="card-inner"><div class="card-top">' +
      '<span class="cname">' + esc(CARDS[id].name) + '</span></div></div>';
    return d;
  }

  /* ---------------- the dialog ---------------- */
  function open(opts) {
    opts = opts || {};
    var api = {
      deck: (opts.deck || STARTER).slice(),
      extra: (opts.extra || EXTRA).slice(),
      filter: 'all',
      search: '',
      focus: null
    };

    var back = root.document.createElement('div');
    back.className = 'modal-backdrop deck-backdrop';
    back.innerHTML =
      '<div class="modal deck-builder" role="dialog" aria-label="بناء الرف">' +
      '  <div class="db-head">' +
      '    <div>' +
      '      <h2 class="settings-title">بناء الرف</h2>' +
      '      <p class="db-sub">اختر ' + MAIN_SIZE + ' بطاقة و' + EXTRA_SIZE +
      '       بطاقات للرف الإضافي. لا شراء ولا فتح &mdash; كل بطاقة لك بالفعل.</p>' +
      '    </div>' +
      '    <div class="db-counts">' +
      '      <span class="db-count" id="db-main-count">0/' + MAIN_SIZE + '</span>' +
      '      <span class="db-count" id="db-extra-count">0/' + EXTRA_SIZE + '</span>' +
      '    </div>' +
      '  </div>' +
      '  <div class="db-bar">' +
      '    <label class="db-search">' +
      '      <span class="db-search-glyph" aria-hidden="true">&#8981;</span>' +
      '      <input id="db-search" type="search" autocomplete="off" spellcheck="false"' +
      '        placeholder="ابحث باسم البطاقة&hellip;" aria-label="ابحث باسم البطاقة">' +
      '    </label>' +
      '    <div class="db-tabs" role="tablist" aria-label="تصفية بالنوع"></div>' +
      '  </div>' +
      '  <div class="db-body">' +
      '    <div class="db-pool-wrap">' +
      '      <div class="db-pool" id="db-pool"></div>' +
      '      <p class="db-pool-note" id="db-pool-note"></p>' +
      '    </div>' +
      '    <aside class="db-side">' +
      '      <div class="db-info" id="db-info"></div>' +
      '      <div class="db-lists">' +
      '        <div class="db-list-head">' +
      '          <h3 class="db-h3">في رفّك</h3>' +
      '          <span class="db-list-n" id="db-main-n">0</span>' +
      '        </div>' +
      '        <div class="db-list" id="db-main-list"></div>' +
      '        <div class="db-list-head">' +
      '          <h3 class="db-h3">الرف الإضافي</h3>' +
      '          <span class="db-list-n" id="db-extra-n">0</span>' +
      '        </div>' +
      '        <div class="db-list" id="db-extra-list"></div>' +
      '      </div>' +
      '      <p class="db-error" id="db-error"></p>' +
      '    </aside>' +
      '  </div>' +
      '  <div class="db-foot">' +
      '    <button class="btn ghost small" id="db-reset">الرف الأول</button>' +
      '    <div class="db-foot-right">' +
      '      <button class="btn ghost small" id="db-cancel">إلغاء</button>' +
      '      <button class="btn primary small" id="db-save">حفظ الرف</button>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    function $(sel) { return back.querySelector(sel); }
    var saved = false, closed = false;
    /* One door out: the key listener is removed and the callback fires once, so
       cancel → Escape cannot re-open the screen behind the builder. */
    function close() {
      if (closed) return;
      closed = true;
      root.document.removeEventListener('keydown', onKey);
      if (back.parentNode) back.parentNode.removeChild(back);
      if (!saved && opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') close();
    }

    /* where a card belongs: extra-deck monsters go to the extra list */
    function isExtraCard(id) { return !!CARDS[id].extra; }

    function listFor(id) { return isExtraCard(id) ? api.extra : api.deck; }
    function capFor(id) {
      if (isExtraCard(id)) return 2;
      return MAX_COPIES;
    }
    function sizeFor(id) { return isExtraCard(id) ? EXTRA_SIZE : MAIN_SIZE; }

    function add(id) {
      var list = listFor(id);
      if (totalOf(list, id) >= capFor(id)) {
        flash(id, 'بلغت الحد: ' + capFor(id) + ' نسخ.');
        return;
      }
      if (list.length >= sizeFor(id)) {
        flash(id, isExtraCard(id)
          ? 'الرف الإضافي ممتلئ — أزل بطاقة أولًا.'
          : 'الرف ممتلئ — أزل بطاقة أولًا.');
        return;
      }
      list.push(id);
      if (!api.focus) api.focus = id;
      paint();
    }

    function remove(id) {
      var list = listFor(id);
      var i = list.lastIndexOf(id);
      if (i >= 0) list.splice(i, 1);
      paint();
    }

    var flashTimer = null;
    function flash(id, text) {
      var note = $('#db-error');
      note.textContent = text;
      note.classList.add('warn');
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(function () {
        note.classList.remove('warn');
        paintError();
      }, 2200);
    }

    function tile(id) {
      var c = CARDS[id];
      var n = totalOf(listFor(id), id);
      var t = root.document.createElement('div');
      t.className = 'db-tile' + (n ? ' in' : '') + (c.extra ? ' extra' : '') +
        (api.focus === id ? ' focus' : '');
      t.dataset.cardId = id;
      t.setAttribute('role', 'button');
      t.tabIndex = 0;
      t.setAttribute('aria-label', c.name + ' — ' + metaOf(c));

      var box = root.document.createElement('div');
      box.className = 'db-face';
      box.appendChild(face(id));
      t.appendChild(box);

      var badge = root.document.createElement('span');
      badge.className = 'db-tile-n';
      badge.textContent = n ? '\u00d7' + n : '+';
      t.appendChild(badge);

      var head = root.document.createElement('div');
      head.className = 'db-tile-head';
      head.innerHTML = '<b>' + esc(c.name) + '</b>' +
        '<span>' + esc(metaOf(c)) + '</span>' +
        (isMon(c) ? '<span class="db-tile-stats">' +
          '<i>هجوم</i> ' + c.atk + ' <i>دفاع</i> ' + c.def + '</span>' : '');
      t.appendChild(head);

      function pick() { api.focus = id; paint(); }
      t.addEventListener('click', pick);
      t.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
      });
      t.addEventListener('dblclick', function (e) { e.preventDefault(); add(id); });

      var plus = root.document.createElement('button');
      plus.type = 'button';
      plus.className = 'db-tile-add';
      plus.textContent = '+';
      plus.title = 'أضف إلى الرف';
      plus.setAttribute('aria-label', 'أضف ' + c.name + ' إلى الرف');
      plus.addEventListener('click', function (e) { e.stopPropagation(); add(id); });
      t.appendChild(plus);
      return t;
    }

    function row(id) {
      var c = CARDS[id];
      var extra = isExtraCard(id);
      var n = totalOf(extra ? api.extra : api.deck, id);
      var r = root.document.createElement('div');
      r.className = 'db-row' + (extra ? ' extra' : '');
      r.innerHTML =
        '<span class="db-row-name">' + esc(c.name) + '</span>' +
        (isMon(c)
          ? '<span class="db-row-stats">' + c.atk + ' / ' + c.def + '</span>'
          : '<span class="db-row-stats">' + esc(TYPE_AR[c.type] || '') + '</span>') +
        '<span class="db-row-n">&times;' + n + '</span>' +
        '<button class="db-minus" type="button" title="أزل واحدة">&minus;</button>';
      r.querySelector('.db-row-name').addEventListener('click', function () {
        api.focus = id;
        paint();
      });
      r.querySelector('.db-minus').addEventListener('click', function () { remove(id); });
      return r;
    }

    function infoPanel() {
      var box = $('#db-info');
      var id = api.focus;
      if (!id || !CARDS[id]) {
        box.innerHTML = '<p class="db-info-empty">اختر بطاقة من المكتبة لتقرأ نصّها ' +
          'وتضيفها أو تزيلها.</p>';
        return;
      }
      var c = CARDS[id];
      var list = listFor(id);
      var n = totalOf(list, id);
      var room = list.length < sizeFor(id) && n < capFor(id);
      box.innerHTML =
        '<div class="db-info-head">' +
        '  <b>' + esc(c.name) + '</b>' +
        '  <span>' + esc(metaOf(c)) + '</span>' +
        '</div>' +
        '<p class="db-info-text">' + esc(c.text || '—') + '</p>' +
        (isMon(c)
          ? '<p class="db-info-stats"><span>هجوم <b>' + c.atk + '</b></span>' +
            '<span>دفاع <b>' + c.def + '</b></span>' +
            (c.extra ? '<span class="db-info-flag">الرف الإضافي</span>' : '') + '</p>'
          : '<p class="db-info-stats"><span>' + esc(TYPE_AR[c.type] || c.type) + '</span>' +
            (c.extra ? '<span class="db-info-flag">الرف الإضافي</span>' : '') + '</p>') +
        '<div class="db-info-actions">' +
        '  <button class="btn primary small" type="button" id="db-info-add"' +
        (room ? '' : ' disabled') + '>أضف إلى الرف</button>' +
        '  <button class="btn ghost small" type="button" id="db-info-remove"' +
        (n ? '' : ' disabled') + '>أزل واحدة</button>' +
        '  <span class="db-info-n">في رفّك: &times;' + n + '</span>' +
        '</div>';
      var addBtn = box.querySelector('#db-info-add');
      if (addBtn) addBtn.addEventListener('click', function () { add(id); });
      var remBtn = box.querySelector('#db-info-remove');
      if (remBtn) remBtn.addEventListener('click', function () { remove(id); });
    }

    function paintError() {
      var v = validate(api.deck, api.extra);
      var note = $('#db-error');
      note.textContent = v.ok ? '' : v.errors[0];
      $('#db-save').disabled = !v.ok;
    }

    function paintTabs() {
      var types = [
        { key: 'all', label: 'الكل' },
        { key: 'monster', label: 'الوحوش' },
        { key: 'technique', label: 'التقنيات' },
        { key: 'response', label: 'الردود' },
        { key: 'extra', label: 'الرف الإضافي' }
      ];
      var tabs = $('.db-tabs');
      tabs.innerHTML = '';
      types.forEach(function (t) {
        var b = root.document.createElement('button');
        b.type = 'button';
        b.className = 'db-tab' + (api.filter === t.key ? ' on' : '');
        b.textContent = t.label;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', api.filter === t.key ? 'true' : 'false');
        b.addEventListener('click', function () {
          api.filter = t.key;
          paintTabs();
          paintPool();
        });
        tabs.appendChild(b);
      });
    }

    function paintPool() {
      var pool = $('#db-pool');
      var q = norm(api.search);
      var shown = POOL.filter(function (id) {
        var c = CARDS[id];
        if (api.filter === 'extra') { if (!c.extra) return false; }
        else if (api.filter !== 'all' && c.type !== api.filter) return false;
        if (!q) return true;
        return norm(c.name).indexOf(q) >= 0 || norm(c.text || '').indexOf(q) >= 0;
      });
      pool.innerHTML = '';
      shown.forEach(function (id) { pool.appendChild(tile(id)); });
      var note = $('#db-pool-note');
      note.textContent = shown.length
        ? shown.length + ' بطاقة'
        : 'لا بطاقات بهذا الوصف — جرّب كلمة أخرى.';
      if (api.focus && shown.indexOf(api.focus) < 0 && shown.length) {
        /* keep the reading panel on a card that is actually on screen */
        api.focus = shown[0];
        infoPanel();
      }
    }

    function paintLists() {
      var mainList = $('#db-main-list');
      mainList.innerHTML = '';
      var ids = Object.keys(count(api.deck)).sort(function (a, b) {
        return CARDS[a].name.localeCompare(CARDS[b].name, 'ar');
      });
      if (!ids.length) mainList.innerHTML = '<p class="muted">لا بطاقات بعد.</p>';
      ids.forEach(function (id) { mainList.appendChild(row(id)); });

      var extraList = $('#db-extra-list');
      extraList.innerHTML = '';
      var exIds = Object.keys(count(api.extra)).sort(function (a, b) {
        return CARDS[a].name.localeCompare(CARDS[b].name, 'ar');
      });
      if (!exIds.length) extraList.innerHTML = '<p class="muted">لا بطاقات بعد.</p>';
      exIds.forEach(function (id) { extraList.appendChild(row(id)); });

      $('#db-main-n').textContent = api.deck.length + '/' + MAIN_SIZE;
      $('#db-extra-n').textContent = api.extra.length + '/' + EXTRA_SIZE;
    }

    function paint() {
      paintPool();
      paintLists();
      infoPanel();

      var main = $('#db-main-count');
      main.textContent = api.deck.length + '/' + MAIN_SIZE;
      main.classList.toggle('bad', api.deck.length !== MAIN_SIZE);
      var ex = $('#db-extra-count');
      ex.textContent = api.extra.length + '/' + EXTRA_SIZE;
      ex.classList.toggle('bad', api.extra.length !== EXTRA_SIZE);

      paintError();
    }

    var search = $('#db-search');
    search.addEventListener('input', function () {
      api.search = search.value;
      paintPool();
    });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { search.value = ''; api.search = ''; paintPool(); e.stopPropagation(); }
    });

    $('#db-reset').addEventListener('click', function () {
      api.deck = STARTER.slice();
      api.extra = EXTRA.slice();
      paint();
    });
    $('#db-cancel').addEventListener('click', close);
    $('#db-save').addEventListener('click', function () {
      var v = validate(api.deck, api.extra);
      if (!v.ok) return;
      saved = true;
      close();
      if (opts.onSave) opts.onSave(v.deck, v.extra);
    });
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    root.document.addEventListener('keydown', onKey);

    root.document.body.appendChild(back);
    paintTabs();
    api.focus = POOL[0] || null;
    paint();
    return { close: close, state: api };
  }

  root.RimalDeckBuilder = {
    open: open,
    validate: validate,
    MAIN_SIZE: MAIN_SIZE,
    EXTRA_SIZE: EXTRA_SIZE,
    MAX_COPIES: MAX_COPIES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RimalDeckBuilder;
})(typeof window !== 'undefined' ? window : globalThis);
