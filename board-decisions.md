# Perspective board — decisions and deviations

This file records what `instructions.md` asked for, what `README.md` actually
requires, and how the two were reconciled. `README.md` wins every conflict; the
deviations are logged at the bottom.

The board lives in:

| File | Job |
|---|---|
| `js/board-theme.js` | the only source of board colours and board copy (`--bd-*` variables) |
| `js/board-layout.js` | pure projection maths: rows, cells, docks, band, piles, hands |
| `js/board.js` | renderer: SVG mat / arena / docks / lanes / centre band + DOM slots |
| `css/board.css` | the board skin, scoped to `.table.bd` |
| `tests/board.js` | projection invariants, theme audit, no-DOM checks |

`js/ui.js` is unchanged in behaviour: it still fills `#player-monsters`,
`#ai-supports`, `#player-extra-zone`, `#phase-steps`, `#player-tile-deck` and so
on. The board never owns rules; it renders engine state and forwards clicks to
the engine through the existing UI handlers.

## 1. Project constraints (from `README.md`)

| Topic | What the Readme says | Decision |
|---|---|---|
| Language / runtime / version | "Pure HTML/CSS/JavaScript … No build step"; `node server.js`; tests run with `node`. No versions given. | ES5-style IIFE modules in the browser, modern DOM/CSS (custom properties, grid, flex, clip-path, container queries); Node is used only for the zero-dependency server and the tests. No transpiler. |
| Framework or engine | No framework, engine or build step named. | None. Plain DOM + CSS + SVG on top of the existing files; no new dependency. |
| Rendering method | References `ill.svg` and `board-v5.svg`; the current UI is DOM/CSS with SVG art emblems. | One static SVG layer (mat, arenas, docks, lane brackets, centre band) plus DOM slots/cards positioned as percentages of a 680×520 design canvas. Cards remain real DOM so menus, hover, preview and animation keep working. |
| Allowed / banned dependencies | "No build step, no dependencies"; `server.js` is zero-dependency. | No packages added. The board uses nothing outside the repo. |
| Folder structure and file naming | The `Files` list in the Readme (`js/cards.js`, `js/engine.js`, `js/ui.js`, `css/style.css`, `tests/*.js`, …). Lower-case module files, one concern per file. | New files follow the same pattern: `js/board-theme.js`, `js/board-layout.js`, `js/board.js`, `css/board.css`, `tests/board.js`, `docs/board-decisions.md`. Existing files were not moved or renamed. |
| Code style, linting, formatting | Not specified (default: match the existing code). | Two-space indent, semicolons, `'use strict'`, `(function (root) { … })(window)` modules, `var`-style ES5 in the browser modules, no linter (the repo has none). |
| Game rules that affect zones | 5 monster zones and 5 support zones per side; **1 Extra Zone per side** in the middle band; 1 deployment or set per turn (the second duelist gets one extra on the opening turn); every monster is free to deploy (no tribute/release); phases Draw → Main 1 → Battle → Main 2 → End Turn; 6000 LP; 40-card deck, 4-card Extra Deck; 3-copy deck-builder limit. | The board draws 5 play lanes per side, 5 support lanes, one Extra Zone per side in the centre band (design columns 2 and 4), and a four-step rail (Draw · Main · Battle · Main 2) with an `n / 4` counter in the board's lower-left corner. It renders state only. |
| Asset rules | Original names, original rules text, abstract silhouette art; **no Konami assets, card images or trademarks**; no faces or detailed living beings; no music (short synthesised effects only). | Only original inline SVG generated from code: sword, diamond, star and ring emblems, plus the palette. No image files were added. No audio was added or changed. |
| Target platforms and screen sizes | Desktop/laptop and two phones on the same LAN; "Bigger cards" note verified at 1440/1366/1280 without page scroll. | ≥ 760 px wide: the projected table, sized from both viewport width and height. < 760 px: the same DOM laid flat with the existing `--zone-w` scale so cards stay tappable on a phone. |
| Performance limits | No fps target given. | The SVG is built once at load. Layout is CSS percentages (no resize JS, no per-frame work). All motion is CSS/Web Animations, already governed by the existing speed setting. |
| Accessibility / localisation | Not specified (default: keep the existing accessible controls). | Decorative SVG is `aria-hidden`; pile tiles carry `role="img"` and `aria-label`; the phase rail keeps `role="group"`, `aria-current` and keyboard activation from `ui.js`; English only, as before. |
| Testing requirements | `node tests/sim.js` (rules + card audit + 300 games, 5,162 checks), `node tests/stress.js 1000`, `node tests/lan.js` (47 checks). | `tests/board.js` added: projection ordering, symmetry about x = 340, `gapS > gapN`, no overlapping cells, dock mirroring, palette values, banned-term audit of board copy. All test suites must pass. |
| Commit / PR conventions | Not specified; the working copy is **not a git repository**. | No commits were made (nothing to commit to). The change set is listed in this file and in `README.md` → `Files`. |
| Anything marked MUST / NEVER / ALWAYS | MUST: original art/names; no deps/build. NEVER: Konami assets, trademarks, haram/shirk content, music, self-firing Responses. ALWAYS: 5 zones + 1 Extra Zone, one deployment/set per turn, server is the LAN authority, no sacrifice/tribute framing. | All kept. The board adds no rules, no assets, no audio, and no new vocabulary outside the project's own (Technique / Response / Archive / Extra / Deploy). |

## 2. How the design maps onto this stack

- **Rows** (far to near): opponent support → opponent monster → centre band →
  player monster → player support. This is the Readme's "back row outside, monster
  row faces the middle" rule.
- **Columns**: 0 and 6 are pile docks; 1–5 are play lanes. The extra gap between
  a dock and the field is what makes the piles read as separate from the arena.
- **Projection**: `rowWidth(y) = 330 + (y-84)·0.95`, cell width
  `0.94·rowWidth / 9.42`, `gapN = 0.18·cw`, `gapS = 0.85·cw`, board centre
  `x = 340`. Top and bottom edges are computed separately, so every cell is a
  real trapezoid.
- **Two visual languages**: play lanes sit on a lit blue arena with bright corner
  brackets, a dashed inner outline and a faint emblem (amber sword = monster,
  teal diamond = support, purple 4-point star = Extra). Piles sit in near-black
  docks with their own colour, a count badge and an emblem; the player's side
  also shows DECK / ARCHIVE / HAND / EXTRA labels.
- **Piles**: Deck (blue, stacked), Archive (rose, ring), Hand (gold, fan), Extra
  (purple, stacked, star). The player's Archive and Deck sit on the right,
  Hand and Extra on the left; the opponent's docks are the 180° mirror.
- **Phase rail**: the four steps stack vertically in a narrow column inside the
  board frame, to the left of the playing field, with the `n / 4` counter above
  them. Below 1000 px it becomes a horizontal strip at the top of the frame.
- **Data**: the existing engine state is the source of truth — `turn`, `active`,
  `phase`, `players[side].lp / hand / deck / extraDeck / monsters[5] /
  supports[5] / archive`, `window`, events. `BoardState.extraMonsterZones[2]`
  becomes the single `EXTRA_ZONE` per side that the rules actually define.
- **Input**: zone/card clicks keep the existing `ui.js` handlers
  (`onHand`, `onZoneClick`, `onMonsterClick`, `openCardMenu`), which call the
  engine. No rendering code mutates state.

## 3. Deviations from `instructions.md` (README wins)

| # | `instructions.md` asked for | What was built | Why |
|---|---|---|---|
| 1 | Info panel on the **left** (160 wide) | Card inspector and hint line sit **inside the board frame**, in a 285 px column on its right; the duel log folds behind an **Events** button in that column's header | Readme puts the inspector and log in the right-hand panel; the latest revision asks for them inside the blue box. The mat keeps its 680×520 canvas and the panel is a column of the board panel, not a page sidebar. |
| 2 | Four piles: Deck, Extra Deck, Graveyard, Field zone | Deck, Archive (graveyard) and Extra Deck piles; the hand is a fanned strip with no pile square | The Readme defines those piles and has no Field Zone. "Graveyard" is renamed Archive by the project's own terminology rule; the hand pile square was removed on request, the fan carries the hand. |
| 3 | Extra Monster zones at row 2, columns 2 and 4 | Each side's Extra Zone is a full monster lane at the outer end of its own monster row: the opponent's at row 2 / column 6, the player's at row 4 / column 0 (the 180° mirror) | The latest revision asked for it on the same lines as the monster rows and with monster-zone styling. The rules allow one Extra Zone per side, so each side owns one lane; the diagonal placement keeps the two sides mirrored. |
| 4 | Phase stepper in the bottom-left HUD | A **boxed phase panel set in parallel with the field**: a slanted parallelogram drawn in the field's SVG, a few units clear of the mat's left edge and running down it at the same angle, with the counter at its head and four steps that staircase along its length | It reads as a panel alongside the board, clearly its own box, and it matches the field in length and direction. It shows the project's real phases: Draw · Main · Battle · Main 2 plus the `n / 4` counter. End Turn stays a button in the bottom bar; below 1000 px the drawn box is hidden and the steps become a horizontal strip at the top of the stage. |
| 5 | Labels SPELL/TRAP/GRAVE | Technique, Response, Archive | Project vocabulary is mandatory; the card audit in `tests/sim.js` rejects "spell", "trap" and "graveyard" framing. |
| 6 | Magic-circle ellipses in the centre | Neutral concentric focus rings and tick marks | "Magic" is banned by `improvements.md` §0; the rings carry no occult symbols. |
| 7 | Field zone green with hills and a sun | Not built | No Field Zone exists. A sun motif is also avoided under the no-worship rule; the hills emblem is unused. |
| 8 | Piles labelled on the player side only | Player dock labels; both sides show counts, emblems and an `aria-label` | Follows the instruction for visual labels while keeping the opponent's counts readable and accessible. |
| 9 | Pile mapping Deck row0col0 ↔ row4col6 (180° mirror) | The design table's mapping: the player's Deck is bottom-right and the Archive above it, the Extra Deck bottom-left under the Extra Zone; the opponent's docks are the 180° mirror | Matches the design exactly. The Readme's dock pairs (Deck + Archive together, Extra alone) are kept. |
| 10 | Square lanes; defense card "wider than tall at full size" | Lanes are square on the mat plane; perspective foreshortens the far rows (34–48 units tall). Defense rotates the full card 90° inside the lane | The projection is the design's; the Readme's square rule is preserved in mat space. Support slots are inset 20 % so trays stay shorter than monster lanes (Readme: short support trays). |
| 11 | Board is 860 × 520 with the panel inside that canvas | The stage is still a 680 × 520 projection, but the inspector is a column inside the board panel, and the page grid gives the board the rest of the width | The stage keeps the 680×520 design canvas; the inspector is inside the blue frame as asked, without shrinking the mat. |
| 12 | `BoardState` / `CardView` objects and `slotClicked` … events | Existing engine state and existing UI handlers are reused; a new state wrapper/event bus was not added | The instruction also says to reuse existing patterns; the engine already is the source of truth and the board emits input through the existing click handlers. |
| 13 | Commit after each build step, using the Readme's commit format | No commits | The working copy is not a git repository and the Readme defines no commit format. |
| 14 | Reduced-motion switch | Existing `prefers-reduced-motion` + the Minimal speed setting extend to the board's pulse/target animations; floating bob and orbiting shards were not added | Readme already ships the switch; no new UI was needed. |
| 15 | Hands: player fan of 5, opponent row of backs | Player's hand fans from −16° to +16° with the centre card on top; the opponent's backs fan the same way | Matches the design and the Readme's hand rules. |
| 16 | Centred card "arena" panel behind cols 1–5 | One lit arena panel per side spanning that side's monster + support lanes | The instruction says both monster and support slots sit in the arena; the panel follows the projected side band. |
| 17 | Opponent bar at the top of the page, player plate at the bottom | Both duelist plates are inside the board frame, zig-zagged (opponent **top-left**, player **bottom-right**, the latter clear of the fan); the header keeps the brand, turn pill and tools, the bottom bar only the actions | Latest feedback: the profiles belong in the blue box on opposite corners, opponent top-left and you bottom-right. The layout moved without changing any id, so the LP updates are untouched. |

## 4. Verification

```
node tests/board.js     # projection + theme + curation invariants
node tests/sim.js       # rules, card audit, 300 AI games
node tests/stress.js 1000
node tests/lan.js       # server, rooms, redaction, long poll
```

The board passes `RimalBoardLayout.problems()` before it renders; a broken
layout fails loudly in the console instead of drawing a wrong table.

Checked in a headless browser at 1440×900, 1366×768 and 1280×800 (no page
scroll; the projected mat fits its panel, the hand and End Turn stay visible,
the phase band runs the field's whole left rim with every step inside it and no
step over a pile, the field and info column are centred with equal margins, and
both duelist plates sit inside the frame clear of the hands, the mat and of each
other)
and at 430 px wide (the flat fallback: all five lanes, the four-step rail, both
Extra Zones, the three pile docks and the fanned hand stay on screen; the page
scrolls, because the flat stack is taller than a phone). On a 1920×1080 window
the stage grows to 1054×806; it is always capped by the viewport height so
nothing is cropped.

## 5. Revision history

- **Revision 1** — first projected build. Piles mirrored with Deck/Archive on
  the left, both Extra Zones at the band's outer ends, the phase rail between
  them, and the stage capped at `100vh − 232px`.
- **Revision 2** (layout feedback) — the docks now follow the design table's
  sides (player: Archive above Deck on the right, Hand above Extra on the left;
  the opponent is the 180° mirror); both Extra Zones moved into the centre band
  at design columns 2 and 4, mirror images about the centre; the phase rail
  moved out of the band into a vertical panel in the board's lower-left corner;
  and the page chrome was trimmed so the stage grows to `100vh − 180px`, about
  10 % larger in each direction than revision 1.
- **Revision 3** (second layout feedback) — the Extra Monster Zones moved onto
  the monster rows themselves (opponent: row 2 / col 6; player: row 4 / col 0)
  and use the monster lanes' amber styling; the Hand pile square was removed
  (the fan is the hand); the phase panel left the board and is now its own
  sticky column **alongside** the board; the card inspector and duel log moved
  **inside the board's blue frame**; the page lost its 300 px sidebar, so the
  board panel is 1.2× wider and, on screens taller than ~1000 px, the stage is
  1.3–1.6× larger than revision 2. The stage keeps a viewport-height cap so the
  hand and the End Turn bar are never pushed below the fold.
- **Revision 4** (profile feedback) — both duelist plates left the page chrome
  and now sit **inside the board frame**, zig-zagged on opposite corners:
  opponent top-right, player bottom-left. The header keeps the brand (left), the
  turn pill (centre) and the tools (right); the bottom bar is now only the
  action buttons. With the plates out of the header/footer the chrome shrank, so
  the stage cap went from `100vh − 179px` to `100vh − 128px`: the board is now
  885×677 at 1440×900 and 755×577 at 1280×800, still with no page scroll.
- **Revision 5** (placement and legibility feedback) — the zig-zag is reversed:
  the player's profile is now the top-right plate and the opponent's the
  bottom-left one. The player's plate doubles (257×76 at 1440×900) while the
  opponent keeps the compact 142×44 plate, because a 2× plate on the bottom-left
  would cover the first hand card. The phase panel is now **a tab of the field box**: `js/board.js` draws it as a
  polygon folded out of the mat's left edge (same gradient, same stroked border,
  its fill tucked under the mat so the seam disappears), and the four phase
  pills are positioned on that tab, stepping inward along its slanted edge. It is
  no longer a separate card floating beside the field. Below 1000 px the drawn
  tab is hidden and the steps become a horizontal strip at the top of the stage. The Extra Monster Zones returned to the **centre band
  between the two sides** — one just left of the centre line for the opponent and
  one just right for the player, each usable by its owner only — because two
  lanes on the monster rows read as ordinary monster zones. Hand cards grew to
  1.4× (14.8 % of the hand row), every pile dock now prints its count next to
  its label (`DECK 35`, `EXTRA 4`, `ARCHIVE 0`), and set cards on your own side
  carry their card id so hovering a face-down response shows its text without
  flipping it. The field itself is unchanged in size: 1.3× would need ~880 px of
  height, and the 1440×900 window only has 677 after the chrome, so the
  viewport-height cap still wins over the literal scale factor.
- **Revision 5c** (rim alignment and page balance feedback) — the phase band now
  matches the field in **length and direction**: it starts at the mat's
  top-left corner, ends at its bottom-left corner, keeps a constant 50-unit
  offset from the edge (so the field's outline stays symmetric and the seam
  stays hidden), and the four steps staircase down it at 68 % → 18 % left as
  they go from 4 % to 71 % of its height. The field and the card-info column
  now sit as **one centred group** inside the frame, so the spare width is split
  between the frame's two ends (57 px on each side at 1440×900, 107 px at
  1366×768) instead of pooling at the right edge. The player's plate is capped
  at 24.2 % of the stage, which lands its left edge just past the mat's
  top-right corner at every size, so it no longer sits on the mat.
- **Revision 6** (space and placement feedback) — the **duel log folds behind an
  Events button**: `#log-toggle` sits in the card-info header, the log is hidden
  by default, and the button grows an amber dot when new lines arrive while it
  is closed. With the log out of the way the card-info column narrows to **0.75
  of its width** (380 → 285 px), and the field + column still sit as one centred
  group, so the spare width is shared by both frame margins. The phase panel is
  no longer part of the mat: `phaseTabSvg()` now draws a **separate slanted box**
  10 units clear of the field's left edge, 48 units wide, with its own gradient
  and border, and the steps staircase inside it as before (state marks are
  dropped there — colour and the `n / 4` counter carry the state). The two plates
  swap corners: the opponent's compact plate is **top-left** and yours is
  **bottom-right**; your fanned hand moved left (band `left:2%; width:70%`) so
  the big plate has that corner to itself, and on phones the plate now sits just
  above the hand instead of after it.
- **Revision 7** (size and polish feedback) — the field is no longer capped by
  the viewport height: the stage grows to **1.3 × the old height cap** and is
  then limited only by the frame width, so the board is 1062×812 at 1440×900
  (1.20× the 885×677 of revision 6), 927×709 at 1366×768 (1.30×) and 1347×1030
  at 1920×1080 (1.20×). The page now scrolls on short windows; the earlier
  "hand and End Turn never leave the fold" rule is deliberately traded away for
  the requested size (revert is one factor in `js/board.js`). The phase panel
  got a badge counter, a bright stripe on finished phases, a dashed rim on the
  next phase and a hover lift, and its four steps were re-spread (6/30/54/78 %) so
  the box no longer ends in a long empty tail. The Extra Zones got a dashed rim
  while empty, a short "in deck" caption under the count instead of the
  two-line "in Extra Deck" label, and a slow amber pulse plus a **CALL** caption
  when a summon is available (both animations bow out under reduced motion).
- **Revision 8** (panel and header housekeeping, then two new call systems) —
  **End Turn** moved out of the page footer and into the phase panel as its last
  entry (absolute, `left 9% / top 86% / width 33%`, inside the slanted edge at
  every tested width; below 1000 px the phase strip carries it as an orange
  pill). **Restart** left the footer too and sits beside **Events** in the
  card-info header; the footer is now empty and hides itself
  (`.bottombar:not(:has(.duelist))`), and phones get a single floating Restart
  because the sidebar is folded away there. That removed the last reason for
  `.phone-actions` to stay hidden, so the rule now re-enables it at <= 760 px.
  Then `suggestion-style.md` was implemented in its recommended order — **Load
  Stack** first (two same-Level monsters share a zone, cargo kept under the top
  card, spend/split, cargo redeployed or returned when the top card falls, ×2
  badge) and **Caravan Line** second (two monsters sharing an Attribute carry a
  hand monster of that Attribute in for free once per turn; the pair cannot
  attack). Both are engine rules with LAN actions (`stack`, `unstack`, `cargo`,
  `caravan`), UI entries and AI branches. The remaining five systems in that
  document stay unshipped, as it asks.
- **Revision 9** (Beacon Call) — the third system from `suggestion-style.md`,
  again in its recommended order. `state.marks` caps at 3 and is fed by three
  events only: a monster destroyed in battle (the attacker's side), a defender
  that survives an attack (the defender's side), and a Technique that resolves.
  Three marks call one *Beacon* monster from the hand — in addition to the
  deployment, in any phase including Battle, once per turn, and never resetting
  on a turn change. Three Beacon monsters joined the pool (Lamp Keeper 1900/1400,
  Signal Tower 2200/1700, Road Marshal 2300/1600); two copies of Lamp Keeper
  replaced Steppe Rider in the starter deck so both sides can actually use the
  marks. The UI shows three pips in each duelist plate's corner (gold when lit,
  hollow sockets otherwise, gold glow when a call is ready), a hand-menu entry
  and the `beacon` LAN action; the AI takes the biggest Beacon it can afford.
  Marks and cargo both travel in the synced state, so the second device sees
  them without extra plumbing.
- **Revision 10** (Growth) — the fourth of the seven systems, again in the
  document's order. Six base monsters name an evolution in their text
  (`upgrade` on the card) and the base card gets the "Upgrade: call X from your
  hand over this card" line; a Main Phase may swap the survivor for the
  evolution **in the same zone**, with the base sliding under it as the same
  `cargo` array a Load Stack uses, so one destruction rule covers both systems.
  The upgrade is refused in the Battle Phase, on a monster deployed this turn,
  on a face-down monster and when the named card is not in hand; it does not
  use the deployment, cannot attack the turn it appears, and the AI takes the
  trade whenever the evolution is not smaller than what it replaces. The board
  menu shows the entry live (or the reason it is greyed out), and the LAN server
  accepts `upgrade` with bounds checks.
- **Revision 11** (Balance Call) — the fifth of the seven systems. Two face-up
  monsters whose Levels add up to a monster in hand call it into a free zone;
  the partners are stamped `balancedTurn` and lose their attack *and* their
  position change for the turn, one call per turn, Main Phase only. The flow is
  three clicks (hand card → two partners → free zone) with a toast when the sum
  misses, because picking the pair *is* the decision the system is about.
  *Clarification logged here:* the document does not say whether a Balance call
  spends the deployment; it says the price is the partners sitting out, which
  only makes sense if the call is extra — so, like the Caravan Line and the
  Beacon Call, it does **not** consume the deployment. The partners keep their
  cargo and position, and the AI values the trade at the called monster's stats
  plus 250 before it spends the pair's attacks.
- **Revision 12** (Lane Route) — the sixth of the seven systems, and the only one
  that needed the board as well as the engine. `state.routes` holds five counters
  per side, keyed to the lane a zone sits in; an attack whose target zone index
  matches the attacker's (a lane attack) gains +1 route when it resolves and +2
  when the defender is destroyed, capped at 3, with route kept on the lane so a
  loss does not erase the work. Three points let that lane call a monster from
  hand, once per turn, in Main Phases, in addition to deployment, and the lane
  resets to zero. The board side of it: every monster slot now carries a
  three-pip meter hanging off its lower border, cyan while filling and gold with
  a soft pulse when the lane is ready, plus a flash on the lane that just gained.
  *Deviation logged here:* the document draws routes as [0,0,0] (three zones);
  this build has five monsters per side, so a lane is one of the five columns and
  the meter is five short bars, not three.
- **Revision 13** (Exchange) — the seventh and last system. Two monsters from
  hand go to the *bottom of the deck as ids* (the deck stores ids, the hand
  stores `{ id }` — mixing the two wiped the AI out during the first stress run),
  and a monster whose Level equals their sum is called; `hasSummoned` is set, so
  it uses the deployment. The hand flow only asks for two taps when more than one
  pair adds up — with a single legal pair the menu item goes straight to the zone
  pick, with the two cards named in the toast. Traded cards are highlighted
  (dashed = tradeable, amber = picked, cyan = the monster being called), a wrong
  sum clears the picks and keeps the mode, and Escape leaves it. The AI only
  trades when the called monster beats the best plain deployment by 150 points.
  *Deviation logged here:* the document says "two cards from your hand"; this
  build requires them to be monsters, because a Technique has no Level to add.
- **Revision 14** (card info reachable everywhere) — the panel was only filled by
  *hover*, so a tap left the empty-state line in place, and below 1000 px the
  whole column sat under a 1040 px-tall board (off-screen), while under 760 px
  the sidebar was `display: none` and the info could not be reached at all.
  Now `onHand`, `onMonsterClick` and `onSupportClick` call `showPreview`, so a
  tap is enough; the floating info sheet, previously only ≤900 px, covers ≤999 px
  (the band where the column stops sitting beside the board), docked to the right
  between 760 and 999 px so it does not bury the hand; and the phone layout keeps
  the sidebar box alive with only `.preview` inside it, since a fixed child of a
  `display: none` parent can never show. Verified from 390 px to 1440 px: the
  panel is populated and inside the viewport at every width.
- **Revision 15** (card info copy is white, on a plate that stays dark) — in the
  **Manuscript** theme `--sand` turns to `#2b2417` while the card-info plate is a
  hard-coded dark navy, so the description sat dark-on-dark and looked invisible.
  The sidebar copy is now pinned to white (`#fff` at 0.94, the play hint to warm
  gold `#ffdd8f`) and the three sidebar plates — the preview, the context hint and
  the log — keep `rgba(13,27,50,0.94)` in every theme, including the floating info
  sheet on narrow windows. The mini card inside the panel keeps its own dark ink
  on its cream face. Checked by computed colour in Dune, Night Caravan and
  Manuscript, and by screenshot in Manuscript.
- **Revision 16** (main menu and one-device duels) — the boot screen was two
  bare mode cards; it is now the game's **main menu**: Play solo, Local
  multiplayer, Deck building and Settings, with the record, badge count and deck
  size in a footer strip, and it is re-reachable from the header button now
  labelled **Menu**. Local multiplayer opens a sub-menu with *One device* and
  *Two devices* (the existing LAN lobby). One device works through three small
  switches rather than a new engine: `isHuman` answers "who is to move" in
  `local` mode so only that hand is face-up, `canActSide` refuses input while a
  **Pass the device** cover is up, and `render` opens that cover whenever the
  active side changes. The board keeps one orientation (Player 1 bottom, Player 2
  top) instead of flipping every turn. The deck builder gained a `fromMenu` path
  so it no longer flashes the settings dialog when opened from the menu, and the
  result screen gains **Main menu** next to **Play again**.
- **Revision 17** (Arabic interface) — the whole game now reads in Arabic: card
  names and texts in `js/cards.js`, engine log lines and error strings, board
  labels in `js/board-theme.js` and `js/board-layout.js`, the deck builder, the
  settings dialog, the lobby and every menu. The title stays Latin.
  - Engine strings are translated at the source, not filtered at display, so the
    duel log is Arabic from the first draw.
  - `Duel.prototype.who()` was added because the old verb helper only worked for
    "You"/"Opponent". Arabic needs a third-person subject, so logs never print
    the second-person plate label.
  - Internal keys (attributes, races, card types, action names on the wire) stay
    English; `RACE_AR` / `ATTR_AR` translate at the point of printing.
  - `dir="rtl"` is on `<html>`, but `.table.bd` is pinned to `direction: ltr` so
    the board keeps the designed column order (field, then the info panel on the
    right); the text inside it flips back to RTL.
  - Letter-spacing and `text-transform: uppercase` are removed under
    `html[lang="ar"]`: tracking breaks the connected script. The brand keeps its
    own serif and tracking.
  - Digits stay Western by choice; Arabic-Indic digits were rejected as too
    cramped inside the card corners and next to "LP".
  - Tests: the ten name assertions now read `NC.CARDS[id].name` and the board
    vocabulary check expects the Arabic labels, so the checks follow the pool
    instead of spelling.
- **Revision 18** (four board fixes from play) — pile records, the phase strip,
  the silent Extra Zone, sideways Defense cards.
  - **Archive and Extra Deck are inspectable.** Clicking either dock opens a
    dialog listing its cards as real card faces (tap one to read it in the
    sidebar). Both sides work; the Deck dock deliberately does nothing, because
    its order is the only hidden information left on the table.
  - **The phase panel no longer drifts onto the mat.** The old rows were
    hand-written percentages inside a rectangle that was wider than the drawn
    tab, so the lower pills walked off it. The strip is now 78 units wide, and
    `js/board.js` emits the box *and* every row position from the same slant
    function that draws the tab (`railCss`), using the row's lower edge — the
    narrowest point it occupies. `css/board.css` keeps only the look.
  - **Nothing is written inside the Extra Zone.** The amber caption, the deck
    count and the CALL word are gone; the dashed rim and the pulse carry the
    meaning, and the Extra Deck dock states the number.
  - **Defense Position is sideways again.** Field cards used to be stretched to
    fill the (landscape) lane, so rotating one produced a portrait shape that
    read as a bug. Cards now keep their 5:7 shape standing in the lane's centre,
    so a 90° turn is unambiguously landscape, face-up or hidden. Support slots
    are wide bands and still fill them.

- **Revision 19** (five requests from play) — the opponent's record, a rules
  screen, a binder-style deck builder, stats on Extra Deck cards, and free choice
  of lane for an Extra Deck call.
  - **The opponent's Archive and Extra Deck open again.** The rows wrapper
    (`.bd-rows`) covers the whole stage so its percentage cells have a reference,
    and it sat *above* the far side's docks in paint order. It swallowed every
    tap meant for them — the near side worked only because its docks are painted
    later. The wrapper and the extra-zone cells now declare
    `pointer-events: none`, and the zones opt back in themselves. The binding also
    moved from per-element listeners to one delegated listener, so a board that
    rebuilds itself cannot leave a dock deaf, and the affordances (role, tabindex,
    label, title) are re-applied on each render.
  - **A rules screen lives in the menu.** *How to play* is a fifth card, full
    width under the four, opening a scrolling dialog: goal, turn, table, how a
    card reaches it, combat, the two decks, the seven systems in one line each,
    and the Archive. It reads the real constants (40/4/6000) and never touches
    the engine.
  - **The deck builder is a binder.** The old version was a wall of chips: you
    could not read a card without hovering, could not search, and the deck sat in
    a 260 px column. It now has the whole collection as scrolling **card faces**
    (art, name, level, ATK/DEF), a **name search** that folds Arabic spelling
    variants, filters including a dedicated **Extra Deck** tab, a **reading
    panel** with the full text and add/remove buttons, plus **+** on every tile and
    **double-click** to add. Removal is on the tile's row and on the reading
    panel. Refusals are words, not silence: a full deck says it is full. The
    dialog grew to 1120 px because `.modal` had capped it at 660.
  - **Extra Deck cards carry ATK and DEF.** The root cause was the data: those
    four cards have `type: 'extra'`, so every renderer took its non-monster
    branch and printed a "T" pip and no stats. Extra cards are now monsters that
    happen to live in a second deck — `isMonsterCard()` in `js/ui.js` and `isMon()`
    in `js/deckbuilder.js` — so the face, the reading panel, the builder rows and
    the pile viewer all show level and ATK/DEF. Internal `type` is untouched, so
    rules and validation still know them apart.
  - **An Extra Deck monster may be called into any empty monster zone.** The
    sixth lane was the only legal home; it is now a *spare seat*, offered first
    but never required. Engine: `callZones`, `defaultCallZone`, and an optional
    `zone` on `canCallExtra` / `validateExtraCall` / `callExtra` (no zone keeps
    the old behaviour, so the tests and the AI's fallback still hold). UI: picking
    a card arms the board instead of calling blind, every empty monster zone
    lights up, and the tap decides the lane. AI prefers a normal lane so the spare
    seat stays open; the LAN protocol accepts an optional `zone` (0–5).

- **Revision 20** (a pass over what the screen still wasted) — the info column,
  the wide-window wrap, phone reach, and two affordances.
  - **The card-info column is no longer half empty.** With the log folded away
    it held a card reader and a hint in ~150 px of an 812 px column. It now also
    carries a **table summary** (both sides' monsters, set Responses, hand, deck,
    Extra Deck and Archive, plus chips for the moves this turn still has) and the
    **last 40 log lines**, which flex to fill whatever height is left and end
    with a quiet *end of log* rule so the surface reads as finished rather than
    half-drawn. The reading panel's empty state stopped repeating the phase hint
    that `#context` already prints — each panel now says one thing.
  - **The field leaves room for the column.** The stage took `min(100%, height
    cap)`, so between 1000 and ~1200 px the column could not fit beside it, the
    row wrapped, and the page grew to 1217 px on a 768 px window. A
    `min-width: 1000px` rule now caps the stage at `100% - 295px` as well, so the
    frame stays one row; on a short window `#app` is a full-height flex column
    and the frame is centred instead of pinned to the top.
  - **Phones get their two missing pieces.** The sidebar is folded away below
    760 px, which used to take the phase hint and the whole log with it. The hint
    strip now sits **above the board** (the table becomes a flex column and the
    aside is ordered first), and **السجل** in the floating button pair opens the
    full log in a sheet. The sidebar also became a two-column grid from 621–999 px
    (single column under 621) so the tablet sheet is 251 px instead of 910.
  - **The Deck dock answers.** Tapping it used to do nothing at all; it now says
    "الرف مغلق: ترتيب بطاقاته هو ما لا يجوز كشفه" and carries a `help` cursor, a
    role, a tabindex and a title, so the silence reads as a rule rather than a bug.
  - **The Extra Zone explains itself on hover** (`title`), still with nothing
    printed inside it — the Rev 18 rule holds.
  - Verified by measurement at 1920/1440/1280/1060/1024/820/492 px: no element
    crosses the viewport, the frame fits the window from 1060 px up, the column
    tail is 17 px, and the tablet sheet is 251 px. Battle and local-duel
    playthroughs (summon → phase → attack → end turn → pass gate) ran with no
    console errors, and the local-mode summary follows the side to move.

- **Revision 21** (a hunt through the edges) — seven defects found by exercising
  states the usual playthrough never reaches.
  - **A big hand used to walk off the table.** The fan gave every card a fixed
    14.8 % of the row with a −2.4 % pull; past seven cards the row grew wider
    than the stage (twelve cards reached 192 px off the left edge and off screen,
    and about 85 px past both edges on a phone). `js/ui.js` now sets
    `--bd-hand-n` on the row and the card width is `min(14.8%, 92% / n)` (phones
    `min(var(--zone-w), 94% / n)`), while the arc amplitude fades past seven
    cards so the outer cards stop swinging below the band. Checked at 3, 5, 7, 8,
    10, 14 and 20 cards on desktop and phone: everything stays inside the stage.
  - **The Response prompt covered your hand.** It was a fixed bar at
    `bottom: 24px`, i.e. on top of the fan. A window pauses the table, so the
    prompt now sits over the middle of the field (`top: 50%`, centred); on phones
    it stays a bottom bar, where it was already clear of the hand.
  - **The phone card sheet had no card.** A leftover `@media (max-width: 720px)
    { .preview .card { display: none } }` beat the sheet's own 52 px thumbnail, so
    inspecting a card on a phone showed only text. The rule is gone and the sheet
    is a row: small face, text, hint.
  - **A card menu could open below the fold.** `placeMenu` clamped to the table,
    and the table is taller than a phone window, so the menu landed off screen
    (measured `y 749..862` in a 749 px viewport). It now clamps to the window as
    the outer bound and to the table as the inner one, and stays above a fixed
    preview sheet.
  - **A Response owned by the second seat could deadlock a one-device duel.**
    The prompt rendered "اللاعب 2 يقرّر…" with no buttons and `windowActivate` /
    `windowHold` always sent `ui.mySide`, so the seat that actually owned the
    window could never answer it. The prompt now shows its buttons whenever the
    holder is human for that seat (`ui.mode === 'local'`), and both actions send
    `state.window.side`. `canActSide` also refuses everything while a window is
    open, so no lane lights up behind the question.
  - **The deck builder fired `onClose` more than once.** Its Escape listener was
    only removed when Escape itself closed the builder, so cancel → Escape ran the
    close callback again (re-showing the screen behind it) and every open added a
    listener. One `closed` flag, one named listener, one door out.
  - **Smaller repairs.** Escape now closes the phone log sheet; the recent-events
    feed rebuilds only when a new line arrives (so reading an older line no longer
    jumps to the bottom); the two "tap a card" empty states were unified; hand
    cards and lanes are `role=button` with names and Enter/Space, with a visible
    focus ring.
  - Tests: `sim` 5549, `board` 489, `lan` 62 all pass; a 600-action AI-driven
    soak of the renderer at 1440 and 492 px produced no console errors, and
    keyboard play (Enter on a hand card → Space on a lane) summons correctly.

- **Revision 22** (the field moved while playing) — the info column was pushing
  the board around.
  - **Cause.** The frame is a flex row with `align-items: stretch`: the field
    (fixed 680:520 width) and the info column share a row, so the row's height is
    the taller of the two. When a card was inspected the reader grew from ~80 px
    to ~360 px, the column became taller than the field, the row grew, `stretch`
    stretched the field, and — with the frame centred in the window — the whole
    board slid down. Measured at 1060×768: the stage jumped from 533 px tall at
    the top of the turn to **737 px** the moment a card was selected (and its top
    from 89 to 53); at 1280 it went 690 → 755.
  - **Fix.** `js/ui.js` gained `fitSidebar()`, which caps the column at the
    field's own measured height (re-run on `resize`), so the field is always the
    thing that decides the row. Inside the cap, the reader scales its card with
    the column (`--bd-pvc`) and, once a card is shown, turns into a **row** (card
    beside its text, hint wrapping under) instead of a tall stack, so it fits
    without an inner scrollbar: the 1060 column is now 211 px with
    `scroll 209/209`.
  - Verified stable at 1920/1440/1280/1060 across select-card, open-log,
    close-log, a twelve-card hand and a reset: the stage keeps the same top and
    height through every step (`stable=true`).

- **Revision 23** (a face per kind, and an arrival that says which kind) — the
  card design language and the summon animation.
  - **One drawing, four kinds.** `css/card-identity.css` gives each kind its own
    frame, rim, caption band and art texture, all sized in `cqw` so a 54 px lane
    card and a 166 px reader card are the same design. Monsters keep parchment
    but gain an **attribute spine** (colour from `--a1`), a name plate, brighter
    level pips and art lit from the attribute. Techniques are emerald with a
    double rim, a woven diagonal texture and a green band. Responses are bronze
    with a **dashed set rim** and a brown band. Extra Deck monsters are
    gold-and-steel: iridescent double rim, foil conic art, a **✦ corner star** and
    a *الرف الإضافي* chip — at lane size the star and rim are what identify them,
    because the chip is only a few pixels tall there.
  - **The attribute gem stopped being a letter.** It printed `E`, `W`, `F`… in an
    Arabic interface. It now carries a plain geometric mark (▲ wind ≈ water ▼
    fire ✶ light ✧ dark ●), with the Arabic attribute name as its `title` and
    `aria-label`.
  - **Arrival animations are per kind:** `arriveMonster` (rise in attribute
    light), `arriveTechnique` (sweep + light band), `arriveResponse` (drop and
    flip, bronze), `arriveExtra` (hard landing, gold, two rings). `summonFx` reads
    the card that actually landed from the DOM and sets `--fx-color` from its
    attribute or kind, so a FIRE monster flashes orange and a WATER one blue.
  - **Two traps avoided.** (1) The keyframes animate the individual `translate` /
    `scale` / `rotate` properties, never `transform`: a Defense card's sideways
    rotation lives in its base `transform`, and an animation on `transform` with
    `fill-mode: both` was erasing it permanently — verified that a Defense card
    is still `matrix(0,1,-1,0,…)` after an arrival. (2) The effect is a moment,
    not a state: `markArrival()` clears its classes after 900 ms, so a later
    render of the same lane cannot replay or freeze the entrance, and
    `animation-fill-mode` is `backwards` so a suppressed animation rests on the
    card's normal look.
  - Setting a Response uses the same machinery in bronze (`markArrival` on the
    support slot), so the two ways a card reaches the table look like siblings.
  - Verified: gallery of all four kinds at 170 px, a full lane card row at 54 px,
    extra deck identification at lane size, and `sim` 5549 / `board` 489 /
    `lan` 62 unchanged.

- **Revision 24** (race colour across the whole face, and a plate that is not
  washed out) — the race frames were still too close to each other at lane size.
  - **The whole face is the frame.** A monster is no longer parchment with a
    coloured rim: the race colour fills the card body and a 2 px race border, a
    parchment text box is inset at the foot, and the art sits in a window with a
    band of the frame colour around it. The body reads at 54 px even when the art
    is dark.
  - **The nameplate lost the white veil.** At 50 % white every race drifted
    toward the same pastel, which is what made neighbours look alike. The plate
    now carries the bare race colour, with a small top sheen, and the ink flips
    per race: dark on the light frames, light on the deep ones (machine,
    reptile, pyro). Name contrast is ≥ 4.98:1; the closest palette pair is still
    ~21 CIEDE2000.
  - **A vivid palette.** The ten `--r1` values were raised in chroma
    (warrior `#e06a12`, beast `#e8c33a`, machine `#2447a8`, plant `#1f9a52`,
    rock `#a9b3c0`, aqua `#0f93d6`, winged `#f7f2df`, reptile `#9b3fd0`, insect
    `#e0509a`, pyro `#1d1d24`).
  - **Bosses keep the race.** The gold rim, gold art inset and a gold nameplate
    underline mark the rank, but the body and plate stay the race colour, so a
    boss never stops reading as its race.
  - Verified: ten-race gallery at 118 px and 54 px, computed plate ink and
    border per race, no console errors, and the existing test suites unchanged.
