/* Al-Rimal Duel — perspective board layout (pure math, no DOM).
 *
 * Design units: a 680 x 520 board seen at a tilt, with the opponent far
 * (small) and the player near (large). Every renderer reads this module, so a
 * zone position, a lane gap or a dock can be tuned in one place.
 *
 * The projection is the trapezoid projection from the board design: each row
 * has a width that grows with y, columns keep their order and their extra gap
 * between the pile columns and the five play lanes. Nothing here knows about
 * cards, phases or rules — it only answers "where is this cell?".
 */
(function (root) {
  'use strict';

  var REF = { w: 680, h: 520, cx: 340, panelW: 160 };
  var D = 7 + 4 * 0.18 + 2 * 0.85;      /* width of one row in cell units */

  /* Five rows. The four bands are the design's y ranges; the player's support
   * slot is inset (see slotQuad) so a tray stays shorter than a monster lane. */
  var ROWS = [
    { key: 'oppSupport', side: 'ai', kind: 'support', top: 84, bottom: 112 },
    { key: 'oppMonster', side: 'ai', kind: 'monster', top: 118, bottom: 152 },
    { key: 'center', side: null, kind: 'center', top: 156, bottom: 206 },
    { key: 'playerMonster', side: 'player', kind: 'monster', top: 210, bottom: 258 },
    { key: 'playerSupport', side: 'player', kind: 'support', top: 270, bottom: 326 }
  ];

  var COLS = { count: 7, pileLeft: 0, pileRight: 6, playFirst: 1, playLast: 5, lanes: 5 };

  /* Pile placement follows the design table: the player's Deck and Archive sit
   * on the right, the Extra Deck on the left; the opponent's docks are the 180
   * degree mirror of that. The top half of the left dock (the design's Field
   * slot) is the Extra Monster Zone, drawn as a monster lane. */
  var DOCKS = {
    player: {
      left: { top: null, bottom: 'extra' },
      right: { top: 'archive', bottom: 'deck' }
    },
    ai: {
      left: { top: 'deck', bottom: 'archive' },
      right: { top: 'extra', bottom: null }
    }
  };

  var PILE_INFO = {
    deck: { label: 'الرف', color: 'deck', stack: true },
    archive: { label: 'الأرشيف', color: 'archive', stack: false },
    extra: { label: 'إضافي', color: 'extra', stack: true }
  };

  function rowWidth(y) { return 330 + (y - 84) * 0.95; }
  function cellWidth(y) { return 0.94 * rowWidth(y) / D; }
  function gapNormal(y) { return 0.18 * cellWidth(y); }
  function gapSplit(y) { return 0.85 * cellWidth(y); }

  function leftEdge(y, c) {
    return x0(y) + offset(y, c);
  }
  function rightEdge(y, c) {
    return leftEdge(y, c) + cellWidth(y);
  }
  function x0(y) { return REF.cx - rowWidth(y) / 2 + 0.03 * rowWidth(y); }
  function offset(y, c) {
    var cw = cellWidth(y), gN = gapNormal(y), gS = gapSplit(y);
    switch (c) {
      case 0: return 0;
      case 1: return cw + gS;
      case 2: return 2 * cw + gS + gN;
      case 3: return 3 * cw + gS + 2 * gN;
      case 4: return 4 * cw + gS + 3 * gN;
      case 5: return 5 * cw + gS + 4 * gN;
      case 6: return 6 * cw + 2 * gS + 4 * gN;
    }
    return 0;
  }

  function row(key) {
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].key === key) return ROWS[i];
    return ROWS[0];
  }
  function rowIndex(key) {
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].key === key) return i;
    return -1;
  }

  /* Any cell between two y values, given as the four projected corners. */
  function quadAt(col, top, bottom) {
    return {
      topL: { x: leftEdge(top, col), y: top },
      topR: { x: rightEdge(top, col), y: top },
      botR: { x: rightEdge(bottom, col), y: bottom },
      botL: { x: leftEdge(bottom, col), y: bottom }
    };
  }

  function quadBetween(col, top, bottom, f0, f1) {
    /* A fraction slice of one row: f0..f1 across the play span. */
    var lt = leftEdge(top, 1), rt = rightEdge(top, 5);
    var lb = leftEdge(bottom, 1), rb = rightEdge(bottom, 5);
    function x(l, r, f) { return l + (r - l) * f; }
    return {
      topL: { x: x(lt, rt, f0), y: top },
      topR: { x: x(lt, rt, f1), y: top },
      botR: { x: x(lb, rb, f1), y: bottom },
      botL: { x: x(lb, rb, f0), y: bottom }
    };
  }

  /* A fraction slice across the full seven-column width (the centre band sits
   * between the docks, so it may use the whole width). */
  function fullQuad(top, bottom, f0, f1) {
    var lt = leftEdge(top, 0), rt = rightEdge(top, 6);
    var lb = leftEdge(bottom, 0), rb = rightEdge(bottom, 6);
    function x(l, r, f) { return l + (r - l) * f; }
    return {
      topL: { x: x(lt, rt, f0), y: top },
      topR: { x: x(lt, rt, f1), y: top },
      botR: { x: x(lb, rb, f1), y: bottom },
      botL: { x: x(lb, rb, f0), y: bottom }
    };
  }

  /* A cell of a row: top and bottom edges computed separately. */
  function cellQuad(rowKey, col) {
    var r = row(rowKey);
    return quadAt(col, r.top, r.bottom);
  }

  /* The visible lane of a row. Support trays are inset so a lying card reads as
   * a tray rather than a second monster lane. */
  function slotQuad(rowKey, col) {
    var r = row(rowKey);
    if (r.kind !== 'support') return cellQuad(rowKey, col);
    var inset = (r.bottom - r.top) * (r.side === 'ai' ? 0.1 : 0.2);
    return quadAt(col, r.top + inset, r.bottom);
  }

  /* The whole band behind a side's five lanes (the lit arena). */
  function arenaQuad(side) {
    var r = side === 'ai' ? row('oppMonster') : row('playerMonster');
    var top = side === 'ai' ? row('oppSupport').top : r.top;
    var bottom = side === 'ai' ? r.bottom : row('playerSupport').bottom;
    return quadBetween(1, top, bottom, 0, 1);
  }

  /* The mat is slightly larger than the lanes on every side. */
  function matQuad() {
    var top = 66, bottom = 344;
    var pad = 18;
    var lt = leftEdge(top, 0) - pad, rt = rightEdge(top, 6) + pad;
    var lb = leftEdge(bottom, 0) - pad, rb = rightEdge(bottom, 6) + pad;
    return {
      topL: { x: lt, y: top }, topR: { x: rt, y: top },
      botR: { x: rb, y: bottom }, botL: { x: lb, y: bottom }
    };
  }

  function dockBand(side) {
    return side === 'ai'
      ? { top: row('oppSupport').top, bottom: row('oppMonster').bottom }
      : { top: row('playerMonster').top, bottom: row('playerSupport').bottom };
  }
  function dockColumn(side, dock) {
    /* Docks are named by screen side. The 180 degree mirror lives in DOCKS:
     * the player's Deck/Archive dock is on the right, the opponent's on the left. */
    return dock === 'left' ? COLS.pileLeft : COLS.pileRight;
  }
  function dockQuad(side, dock) {
    var b = dockBand(side);
    return quadAt(dockColumn(side, dock), b.top, b.bottom);
  }
  function pileQuad(side, pileKey) {
    var docks = DOCKS[side];
    for (var d in docks) {
      for (var slot in docks[d]) {
        if (docks[d][slot] === pileKey) {
          var band = dockBand(side);
          var col = dockColumn(side, d);
          var half = (band.bottom - band.top) / 2;
          var top = slot === 'top' ? band.top : band.top + half;
          return quadAt(col, top, top + half);
        }
      }
    }
    return null;
  }
  function pileAt(side, dock, slot) {
    return DOCKS[side][dock][slot];
  }

  /* Center seam between the two sides. */
  function bandQuad() {
    return fullQuad(row('center').top, row('center').bottom, 0.01, 0.99);
  }

  /* The two Extra Monster Zones sit between the sides, on the centre band: one
   * to the left of the centre line for the opponent, one to the right for the
   * player. Each side owns exactly one of them. */
  var BAND = {
    extra: { start: 0.285, end: 0.465 },
    extraPlayer: { start: 0.535, end: 0.715 }
  };
  function extraQuad(side) {
    var f = side === 'ai' ? BAND.extra : BAND.extraPlayer;
    return fullQuad(row('center').top + 1, row('center').bottom - 1, f.start, f.end);
  }


  /* Hand bands above and below the mat. */
  var HANDS = {
    ai: { top: 16, bottom: 70, x0: 200, x1: 480, cardW: 40 },
    player: { top: 400, bottom: 500, x0: 160, x1: 520, cardW: 74 }
  };

  /* ---- geometry helpers used by the renderer and the tests ---- */

  function bounds(q) {
    var xs = [q.topL.x, q.topR.x, q.botR.x, q.botL.x];
    var ys = [q.topL.y, q.topR.y, q.botR.y, q.botL.y];
    return {
      x: Math.min.apply(null, xs), y: Math.min.apply(null, ys),
      w: Math.max.apply(null, xs) - Math.min.apply(null, xs),
      h: Math.max.apply(null, ys) - Math.min.apply(null, ys)
    };
  }
  function rectPercent(q) {
    var b = bounds(q);
    return {
      left: b.x / REF.w * 100, top: b.y / REF.h * 100,
      width: b.w / REF.w * 100, height: b.h / REF.h * 100
    };
  }
  function clipPercent(q) {
    var b = bounds(q);
    function p(pt) {
      return ((pt.x - b.x) / (b.w || 1) * 100).toFixed(3) + '% ' +
             ((pt.y - b.y) / (b.h || 1) * 100).toFixed(3) + '%';
    }
    return 'polygon(' + p(q.topL) + ', ' + p(q.topR) + ', ' + p(q.botR) + ', ' + p(q.botL) + ')';
  }
  function polygonPoints(q) {
    return [q.topL, q.topR, q.botR, q.botL].map(function (pt) {
      return pt.x.toFixed(2) + ',' + pt.y.toFixed(2);
    }).join(' ');
  }
  function centerOf(q) {
    return {
      x: (q.topL.x + q.topR.x + q.botR.x + q.botL.x) / 4,
      y: (q.topL.y + q.topR.y + q.botR.y + q.botL.y) / 4
    };
  }
  function mirrorX(x) { return REF.w - x; }

  /* Every design invariant in one place: the renderer refuses to build a board
   * that does not pass, and tests/board.js checks the same list. */
  function problems() {
    var out = [];
    var i, j;
    for (i = 1; i < ROWS.length; i++) {
      if (!(ROWS[i].top > ROWS[i - 1].bottom)) out.push('row ' + i + ' overlaps the row above');
      if (!(ROWS[i].bottom > ROWS[i].top)) out.push('row ' + i + ' has no height');
    }
    ROWS.forEach(function (r) {
      for (j = 1; j < COLS.count; j++) {
        if (!(leftEdge(r.top, j) > rightEdge(r.top, j - 1))) out.push(r.key + ': columns overlap at the top');
        if (!(leftEdge(r.bottom, j) > rightEdge(r.bottom, j - 1))) out.push(r.key + ': columns overlap at the bottom');
        var gN = gapNormal(r.bottom);
        var gap = leftEdge(r.bottom, j) - rightEdge(r.bottom, j - 1);
        if (!(Math.abs(gap - (j === 6 ? gapSplit(r.bottom) : (j === 1 ? gapSplit(r.bottom) : gN))) < 1e-6)) {
          out.push(r.key + ': gap between columns ' + (j - 1) + '/' + j + ' is wrong');
        }
      }
      if (!(gapSplit(r.bottom) > gapNormal(r.bottom))) out.push('split gap is not larger than the normal gap');
    });
    var top = ROWS[0], near = ROWS[4];
    if (!(rowWidth(near.bottom) > rowWidth(top.top) * 1.3)) out.push('the near side is not visibly wider');
    for (i = 0; i < COLS.count; i++) {
      if (Math.abs(leftEdge(100, i) + rightEdge(100, COLS.count - 1 - i) - 2 * REF.cx) > 1e-6) {
        out.push('column ' + i + ' is not symmetric about the board centre');
      }
      if (!(rightEdge(100, i) - leftEdge(100, i) > 1)) out.push('column ' + i + ' has no width');
    }
    var m = matQuad();
    if (!(m.topL.x > 0 && m.topR.x < REF.w && m.botL.x > 0 && m.botR.x < REF.w)) {
      out.push('the mat does not fit the reference canvas');
    }
    ['ai', 'player'].forEach(function (side) {
      var q = extraQuad(side);
      var r = row('center');
      if (!(q.topR.x > q.topL.x && q.botR.x > q.botL.x)) out.push(side + ' Extra Zone has no width');
      if (!(q.topL.y >= r.top && q.botL.y <= r.bottom)) {
        out.push(side + ' Extra Zone leaves the centre band');
      }
      if (bounds(q).w < 30) out.push(side + ' Extra Zone is too narrow');
      ['deck', 'archive', 'extra'].forEach(function (k) {
        if (!pileQuad(side, k)) out.push(side + ' is missing the ' + k + ' pile');
      });
    });
    var ea = extraQuad('ai'), ep = extraQuad('player');
    if (!(bounds(ea).x + bounds(ea).w <= bounds(ep).x + 1)) out.push('the Extra Zones overlap');
    if (!(bounds(ea).x < REF.cx && bounds(ep).x > REF.cx)) {
      out.push('the Extra Zones are not one either side of the centre');
    }
    if (Math.abs((bounds(ea).x + bounds(ea).w / 2) + (bounds(ep).x + bounds(ep).w / 2) - 2 * REF.cx) > 1e-6) {
      out.push('the Extra Zones do not mirror about the centre');
    }
    return out;
  }

  var api = {
    REF: REF, ROWS: ROWS, COLS: COLS, DOCKS: DOCKS, PILE_INFO: PILE_INFO, BAND: BAND, HANDS: HANDS,
    rowWidth: rowWidth, cellWidth: cellWidth, gapNormal: gapNormal, gapSplit: gapSplit,
    leftEdge: leftEdge, rightEdge: rightEdge, offset: offset,
    row: row, rowIndex: rowIndex,
    cellQuad: cellQuad, slotQuad: slotQuad, quadBetween: quadBetween, fullQuad: fullQuad,
    arenaQuad: arenaQuad, matQuad: matQuad,
    dockBand: dockBand, dockColumn: dockColumn, dockQuad: dockQuad,
    pileQuad: pileQuad, pileAt: pileAt,
    bandQuad: bandQuad, extraQuad: extraQuad,
    bounds: bounds, rectPercent: rectPercent, clipPercent: clipPercent,
    polygonPoints: polygonPoints, centerOf: centerOf, mirrorX: mirrorX,
    problems: problems
  };

  root.RimalBoardLayout = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
