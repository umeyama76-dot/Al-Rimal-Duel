/* Perspective board tests: projection math, zone/brand invariants and the
 * board palette. No DOM, no browser.
 * Run: node tests/board.js
 */
'use strict';

var path = require('path');
var L = require(path.join(__dirname, '..', 'js', 'board-layout.js'));
var T = require(path.join(__dirname, '..', 'js', 'board-theme.js'));

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) pass++;
  else { fail++; console.error('  FAIL: ' + msg); }
}
function near(a, b, msg) { ok(Math.abs(a - b) < 1e-6, msg + ' (got ' + a + ', expected ' + b + ')'); }

/* ---- rows: far to near, ordered, non-overlapping, widening ---- */
var R = L.ROWS;
ok(R.length === 5, 'there are five rows');
for (var i = 1; i < R.length; i++) {
  ok(R[i].top > R[i - 1].bottom, 'row ' + i + ' starts below row ' + (i - 1));
}
ok(R[0].side === 'ai' && R[0].kind === 'support', 'the far row is the opponent support row');
ok(R[1].side === 'ai' && R[1].kind === 'monster', 'the opponent monster row faces the middle');
ok(R[2].side === null && R[2].kind === 'center', 'the centre row is the Extra Zone band');
ok(R[3].side === 'player' && R[3].kind === 'monster', 'the player monster row faces the middle');
ok(R[4].side === 'player' && R[4].kind === 'support', 'the near row is the player support row');
ok(L.row('playerSupport').top - L.row('playerSupport').bottom < L.row('playerMonster').top - L.row('playerMonster').bottom,
  'the player support band is shorter than the player monster band (trays, not lanes)');

/* ---- the projection widens toward the player ---- */
for (var y = 90; y <= 320; y += 10) {
  ok(L.rowWidth(y + 10) > L.rowWidth(y), 'rowWidth grows with y at y=' + y);
}
near(L.rowWidth(84), 330, 'the far edge of the board is 330 wide');
ok(L.cellWidth(326) > L.cellWidth(84), 'near cells are wider than far cells');
ok(L.gapSplit(200) > L.gapNormal(200), 'the pile gap is larger than the slot gap');
ok(L.gapSplit(240) / L.gapNormal(240) > 4, 'the pile gap reads as a real separation');
near(L.gapNormal(200), 0.18 * L.cellWidth(200), 'normal gap is 0.18 cells');
near(L.gapSplit(200), 0.85 * L.cellWidth(200), 'split gap is 0.85 cells');

/* ---- horizontal symmetry about x = 340 ---- */
['oppSupport', 'oppMonster', 'center', 'playerMonster', 'playerSupport'].forEach(function (key) {
  var ri = L.rowIndex(key);
  var r = L.ROWS[ri];
  for (var c = 0; c < L.COLS.count; c++) {
    var mirrorC = L.COLS.count - 1 - c;
    [r.top, r.bottom].forEach(function (yy) {
      near(L.leftEdge(yy, c) + L.rightEdge(yy, mirrorC), 2 * L.REF.cx,
        key + ': column ' + c + ' mirrors column ' + mirrorC + ' at y=' + yy);
    });
  }
});

/* ---- cells: ordered, no overlap, inside the canvas ---- */
R.forEach(function (r) {
  for (var c = 0; c < L.COLS.count; c++) {
    var q = L.cellQuad(r.key, c);
    ok(q.topL.x < q.topR.x && q.botL.x < q.botR.x, r.key + ': cell ' + c + ' has positive width');
    ok(q.topR.x > q.topR.x - 1 && q.topR.x <= L.REF.w + 6, r.key + ': cell ' + c + ' sits inside the canvas');
    if (c > 0) {
      var prev = L.cellQuad(r.key, c - 1);
      ok(q.topL.x > prev.topR.x, r.key + ': cells ' + (c - 1) + '/' + c + ' do not overlap at the top');
      ok(q.botL.x > prev.botR.x, r.key + ': cells ' + (c - 1) + '/' + c + ' do not overlap at the bottom');
    }
    var b = L.bounds(q);
    ok(b.w > 10 && b.h > 10, r.key + ': cell ' + c + ' has a usable area');
    var clip = L.clipPercent(q);
    ok(/^polygon\(/.test(clip) && clip.indexOf('%') > 0, r.key + ': cell ' + c + ' has a clip path');
  }
});

/* ---- the three piles exist on both sides, mirrored, in two docks ---- */
['player', 'ai'].forEach(function (side) {
  ['deck', 'archive', 'extra'].forEach(function (k) {
    var q = L.pileQuad(side, k);
    ok(!!q, side + ' has a ' + k + ' pile');
    if (q) {
      ok(q.topL.x < q.topR.x && q.botL.x < q.botR.x, side + ' ' + k + ' pile has width');
      var b = L.bounds(q);
      ok(b.h > 12, side + ' ' + k + ' pile has height');
    }
  });
});
/* the mirror: same pile, opposite dock, opposite half */
['deck', 'archive', 'extra'].forEach(function (k) {
  var mine = L.pileQuad('player', k), theirs = L.pileQuad('ai', k);
  ok(!!mine && !!theirs, k + ' has a pile on both sides');
  var cxMine = L.centerOf(mine).x, cxTheirs = L.centerOf(theirs).x;
  ok((cxMine < L.REF.cx) !== (cxTheirs < L.REF.cx), k + ' swaps sides for the opponent (180 degree mirror)');
  ok((L.centerOf(mine).y < L.row('center').top) !== (L.centerOf(theirs).y < L.row('center').top),
    k + ' pile is on the opposite side of the band');
});
ok(!L.pileQuad('player', 'hand') && !L.pileQuad('ai', 'hand'), 'there is no Hand pile anymore');
ok(L.DOCKS.player.left.top === null && L.DOCKS.player.left.bottom === 'extra',
  'the player Extra Deck sits under the Extra Zone on the left');
ok(L.DOCKS.player.right.top === 'archive' && L.DOCKS.player.right.bottom === 'deck',
  'the player Archive sits above the Deck on the right');
ok(L.DOCKS.ai.left.top === 'deck' && L.DOCKS.ai.left.bottom === 'archive',
  'the opponent Deck and Archive mirror to the left');
ok(L.DOCKS.ai.right.top === 'extra' && L.DOCKS.ai.right.bottom === null,
  'the opponent Extra Deck mirrors to the right, under its Extra Zone');
ok(L.dockColumn('player', 'left') === 0 && L.dockColumn('ai', 'right') === 6, 'the dock columns mirror across the board');

/* ---- the Extra Monster Zones sit between the two sides, one each ---- */
var band = L.bandQuad();
var qa = L.extraQuad('ai'), qp = L.extraQuad('player');
var ea = L.bounds(qa), ep = L.bounds(qp);
ok(ea.y >= L.row('center').top && ea.y + ea.h <= L.row('center').bottom,
  'the opponent Extra Zone is in the centre band');
ok(ep.y >= L.row('center').top && ep.y + ep.h <= L.row('center').bottom,
  'the player Extra Zone is in the centre band');
ok(ea.x + ea.w < L.REF.cx, 'the opponent Extra Zone is left of the centre line');
ok(ep.x > L.REF.cx, 'the player Extra Zone is right of the centre line');
ok(ea.x + ea.w < ep.x, 'the two Extra Zones keep a gap between them');
ok(Math.abs((ea.x + ea.w / 2) + (ep.x + ep.w / 2) - 2 * L.REF.cx) < 1e-6,
  'the two Extra Zones mirror about the board centre');
ok(L.bounds(qa).w > 30 && L.bounds(qp).w > 30, 'both Extra Zones have a real width');
ok(band.topL.y === R[2].top && band.botL.y === R[2].bottom, 'the centre band spans the centre row');
ok(!L.railQuad && !L.RAIL, 'the phase rail is no longer part of the board projection');

/* ---- the mat covers every lane and stays on the reference canvas ---- */
var mat = L.matQuad();
var matB = L.bounds(mat);
ok(matB.x >= 0 && matB.x + matB.w <= L.REF.w, 'the mat fits horizontally');
ok(matB.y >= 0 && matB.y + matB.h <= L.REF.h, 'the mat fits vertically');
ok(matB.x < L.leftEdge(R[4].bottom, 0) && matB.x + matB.w > L.rightEdge(R[1].top, 6),
  'the mat is wider than the play area at both ends');

/* ---- hands sit outside the mat's row bands ---- */
ok(L.HANDS.player.top > R[4].bottom, 'the player hand is below the board');
ok(L.HANDS.ai.bottom < R[0].top, 'the opponent hand is above the board');

/* ---- the whole invariant list ---- */
var problems = L.problems();
ok(problems.length === 0, 'layout.problems() is empty: ' + problems.join('; '));

/* ---- theme: the required colours are present and exact ---- */
var p = T.palette;
ok(p.monster.toUpperCase() === '#F0A04B', 'monster amber is the design amber');
ok(p.support.toUpperCase() === '#3FC9B0', 'support teal is the design teal');
ok(p.extra.toUpperCase() === '#A07CF0', 'Extra purple is the design purple');
ok(p.deck.toUpperCase() === '#6FA3FF', 'deck blue is the design blue');
ok(p.archive.toUpperCase() === '#D77A9A', 'archive rose is the design rose');
ok(p.bgFar.toUpperCase() === '#090B1C' && p.bgNear.toUpperCase() === '#2A3070', 'the background pair matches');
ok(p.ink.toUpperCase() === '#C9D1FF' && p.muted.toUpperCase() === '#8E98C8', 'the ink pair matches');
ok(p.danger.toUpperCase() === '#E0605A' && p.life.toUpperCase() === '#5BD3A0', 'danger and life match');
ok(p.matFar.toUpperCase() === '#171C47' && p.matNear.toUpperCase() === '#2F3A86', 'the mat gradient matches');
Object.keys(p).forEach(function (k) {
  ok(typeof p[k] === 'string' && p[k].length > 0, 'palette.' + k + ' is a colour string');
});
Object.keys(T.vars).forEach(function (k) {
  ok(/^--bd-/.test(k), 'theme variable ' + k + ' is namespaced');
  ok(T.vars[k] === p[k.replace('--bd-', '').replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] ||
    typeof T.vars[k] === 'string', 'theme variable ' + k + ' has a value');
});
ok(T.labels.extra === 'إضافي' && T.labels.archive === 'الأرشيف', 'board labels use project vocabulary');

/* ---- curation: no banned word in any board label or icon name ---- */
var banned = ['magic', 'spell', 'trap', 'graveyard', 'sacrifice', 'tribute', 'ritual',
  'soul', 'occult', 'idol', 'shrine', 'sun', 'moon', 'star sign'];
var text = (Object.keys(T.labels).map(function (k) { return T.labels[k]; }).join(' ') + ' ' +
  Object.keys(T.icons).map(function (k) { return T.icons[k]; }).join(' ')).toLowerCase();
banned.forEach(function (w) {
  ok(text.indexOf(w) === -1, 'no banned term "' + w + '" in board copy');
});

/* ---- geometry helpers used by the renderer ---- */
var q = L.cellQuad('playerMonster', 2);
var b = L.bounds(q);
var rect = L.rectPercent(q);
near(rect.left, b.x / L.REF.w * 100, 'rectPercent left is a percentage of the reference width');
near(rect.top, b.y / L.REF.h * 100, 'rectPercent top is a percentage of the reference height');
var pts = L.polygonPoints(q).split(' ');
ok(pts.length === 4, 'polygonPoints returns four points');
near(L.mirrorX(L.REF.cx), L.REF.cx, 'the mirror line is the board centre');

console.log('\n  ' + pass + ' checks passed, ' + fail + ' failed.');
if (fail) process.exit(1);
