/* Al-Rimal Duel — the perspective board's colour theme (one file, one source).
 *
 * Nothing else may hard-code a board colour: the SVG background, the lane
 * languages, the docks and the pile emblems all read `palette` through the
 * `--bd-*` custom properties set by `apply()`.
 */
(function (root) {
  'use strict';

  var palette = {
    /* table and ink */
    bgFar: '#090b1c',
    bgNear: '#2a3070',
    ink: '#c9d1ff',
    muted: '#8e98c8',
    danger: '#e0605a',
    life: '#5bd3a0',

    /* the mat */
    matFar: '#171c47',
    matNear: '#2f3a86',
    matEdge: 'rgba(122, 168, 255, 0.85)',
    matInner: 'rgba(170, 198, 255, 0.26)',
    matDot: '#a9c4ff',

    /* the two visual languages */
    arenaFill: 'rgba(88, 128, 220, 0.16)',
    arenaEdge: 'rgba(140, 175, 245, 0.32)',
    laneFill: 'rgba(12, 18, 48, 0.34)',
    laneEdge: 'rgba(190, 210, 255, 0.18)',
    bracket: '#dfe8ff',
    dash: 'rgba(205, 220, 255, 0.34)',
    icon: 'rgba(200, 216, 255, 0.22)',

    monster: '#f0a04b',
    support: '#3fc9b0',
    extra: '#a07cf0',

    /* piles */
    deck: '#6fa3ff',
    archive: '#d77a9a',
    hand: '#f0c463',
    field: '#6ccb5f',
    dockFill: 'rgba(4, 6, 18, 0.9)',
    dockEdge: 'rgba(200, 210, 235, 0.34)',
    pileInk: '#e6ecff',
    pileMuted: 'rgba(214, 224, 255, 0.62)',

    /* HUD bits inside the board */
    banner: 'rgba(8, 12, 34, 0.86)',
    stepDone: '#3fc9b0',
    stepActive: '#f0a04b',
    stepIdle: 'rgba(142, 152, 200, 0.55)',
    beam: 'rgba(130, 180, 255, 0.55)'
  };

  /* Copy used on the board. Project vocabulary only: Technique, Response,
   * Archive, Extra — never the banned duel-game words. */
  var labels = {
    deck: 'الرف',
    archive: 'الأرشيف',
    hand: 'اليد',
    extra: 'إضافي',
    extraZone: 'المنطقة الإضافية',
    opponent: 'الخصم',
    player: 'أنت'
  };

  var icons = {
    monster: 'sword',
    support: 'diamond',
    extra: 'star',
    deck: 'diamond',
    archive: 'ring',
    hand: 'fan',
    field: 'hills'
  };

  var vars = {
    '--bd-bg-far': palette.bgFar,
    '--bd-bg-near': palette.bgNear,
    '--bd-ink': palette.ink,
    '--bd-muted': palette.muted,
    '--bd-danger': palette.danger,
    '--bd-life': palette.life,
    '--bd-mat-far': palette.matFar,
    '--bd-mat-near': palette.matNear,
    '--bd-mat-edge': palette.matEdge,
    '--bd-mat-inner': palette.matInner,
    '--bd-mat-dot': palette.matDot,
    '--bd-arena-fill': palette.arenaFill,
    '--bd-arena-edge': palette.arenaEdge,
    '--bd-lane-fill': palette.laneFill,
    '--bd-lane-edge': palette.laneEdge,
    '--bd-bracket': palette.bracket,
    '--bd-dash': palette.dash,
    '--bd-icon': palette.icon,
    '--bd-monster': palette.monster,
    '--bd-support': palette.support,
    '--bd-extra': palette.extra,
    '--bd-deck': palette.deck,
    '--bd-archive': palette.archive,
    '--bd-hand': palette.hand,
    '--bd-field': palette.field,
    '--bd-dock-fill': palette.dockFill,
    '--bd-dock-edge': palette.dockEdge,
    '--bd-pile-ink': palette.pileInk,
    '--bd-pile-muted': palette.pileMuted,
    '--bd-banner': palette.banner,
    '--bd-step-done': palette.stepDone,
    '--bd-step-active': palette.stepActive,
    '--bd-step-idle': palette.stepIdle,
    '--bd-beam': palette.beam
  };

  function apply(target) {
    var host = target || (typeof document !== 'undefined' ? document.documentElement : null);
    if (!host) return;
    Object.keys(vars).forEach(function (k) { host.style.setProperty(k, vars[k]); });
  }

  var api = { palette: palette, labels: labels, icons: icons, vars: vars, apply: apply };
  root.RimalBoardTheme = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
