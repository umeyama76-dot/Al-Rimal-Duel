# instructions.md: Build the Perspective Duel Board

**Audience:** an AI coding agent working inside this project.
**Goal:** reproduce the duel board design described below in this project's own stack, while obeying every rule in `Readme.md`.

---

## 0. Precedence rules (read first)

1. `Readme.md` is the highest authority. If anything in this file conflicts with it, follow `Readme.md` and record the deviation in `docs/board-decisions.md`.
2. Do not guess project rules. If `Readme.md` is silent or ambiguous on something that affects the board (engine, language, asset policy, folder layout, naming, testing), ask the owner or choose the most conservative option and note it.
3. Use original art only. No ripped screenshots, card art, characters, logos or trademarked names from existing games. Placeholder shapes (as described here) are the default unless `Readme.md` says otherwise.

---

## 1. Step 1: Extract the project constraints

Before writing code, read `Readme.md` fully and fill in this table in `docs/board-decisions.md`. Every row must be answered from the Readme or marked "not specified (default: ...)".

| Topic | What the Readme says | Decision |
|---|---|---|
| Language / runtime / version | | |
| Framework or engine (web, Unity, Godot, Pygame, native, etc.) | | |
| Rendering method (canvas, SVG, DOM/CSS, sprites, shaders) | | |
| Allowed dependencies / banned dependencies | | |
| Folder structure and file naming | | |
| Code style, linting, formatting | | |
| Game rules that affect zones (card limits, zone counts, phases) | | |
| Asset rules (licenses, formats, size limits) | | |
| Target platforms and screen sizes | | |
| Performance limits (fps, memory, bundle size) | | |
| Accessibility / localization rules | | |
| Testing requirements | | |
| Commit / PR conventions | | |
| Anything marked MUST, NEVER or ALWAYS | | |

Then inspect the codebase (entry point, existing scenes or components, state management, how rendering is done today) and note where the board will plug in. Reuse existing patterns instead of introducing new ones.

---

## 2. Step 2: Map the design to the project's stack

The design is **engine-agnostic**. Implement it with whatever the project already uses.

- Keep a clean split between **layout/projection** (pure math), **rendering** (draws what the layout says) and **game state** (the source of truth). The board never owns game rules; it only displays state and emits input events.
- Drive everything from one config object (see section 3) so zone positions, colors and gaps can be tuned without touching render code.
- If the stack is 2D without real perspective, use the trapezoid projection in section 3. If it is a 3D engine, use a tilted plane with the same row and column proportions and skip the manual projection.
- Respect the existing coordinate system, units and scaling approach of the project. Scale the whole board from one reference size (see section 3) so it fits any screen.

---

## 3. Board specification

### 3.1 Reference canvas
- Reference size: **860 × 520** units. Board region is **680 wide** and sits on the right; the info panel (160 wide) sits on the **left**.
- Treat these as design units. Scale uniformly to the real viewport and keep the aspect ratio.

### 3.2 Grid
Five rows, seven columns, seen in perspective (far side = opponent, near side = player).

| Row | Meaning | y range (ref) |
|---|---|---|
| 0 | Opponent Spell/Trap | 84–112 |
| 1 | Opponent Monster | 118–152 |
| 2 | Center (Extra Monster zones) | 160–200 |
| 3 | Player Monster | 210–258 |
| 4 | Player Spell/Trap | 270–326 |

Columns: **0 and 6 are pile columns**, **1–5 are play slots**. The two Extra Monster zones are in row 2, columns **2 and 4**.

Projection:
```
rowWidth(y) = 330 + (y - 84) * 0.95        // board center x = 340
cw   = 0.94 * rowWidth / (7 + 4*0.18 + 2*0.85)   // cell width at that y
gapN = 0.18 * cw                            // normal gap between slots
gapS = 0.85 * cw                            // extra gap between piles and field
x0   = 340 - rowWidth/2 + 0.03 * rowWidth
offset(c) = [0, cw+gapS, 2cw+gapS+gapN, 3cw+gapS+2gapN, 4cw+gapS+3gapN, 5cw+gapS+4gapN, 6cw+2gapS+4gapN][c]
cell(r,c) = quad from (x0+offset, rowTop) to (x0+offset+cw, rowTop) and the same at rowBottom
```
Compute the top and bottom edges separately so each cell is a trapezoid. Keep `gapS` clearly larger than `gapN`: the piles must read as separate from the playing field.

### 3.3 Pile placement (mirrored for the opponent)

| Pile | Opponent | Player |
|---|---|---|
| Deck | row 0, col 0 | row 4, col 6 |
| Extra Deck | row 0, col 6 | row 4, col 0 |
| Graveyard | row 1, col 0 | row 3, col 6 |
| Field zone | row 1, col 6 | row 3, col 0 |

Adapt the mapping if `Readme.md` defines different zone rules or counts.

### 3.4 Two visual languages (must be clearly different)

**Play slots (Monster and Spell/Trap, cols 1–5)**
- Sit inside a lit "arena" panel behind cols 1–5 (soft blue fill, thin border).
- Each slot: translucent tinted fill, **bright corner brackets**, a **dashed inner card outline**, and a small faint icon (sword for monster, diamond for spell/trap, 4-point star for Extra Monster).
- Colors: Monster amber `#F0A04B`, Spell/Trap teal `#3FC9B0`, Extra Monster purple `#A07CF0`.

**Piles (cols 0 and 6)**
- Sit in dark "docks" (near-black fill, light gray border) separated from the arena by the extra gap.
- Each pile: solid thick border in its own color, a count badge in the top-right corner, and on the player's side a text label under the stack.
  - Deck: blue `#6FA3FF`, 4-card stack with thickness, diamond emblem.
  - Extra Deck: purple `#A07CF0`, stack with a star emblem.
  - Graveyard: rose `#D77A9A`, face-up top card with a ring mark.
  - Field zone: green `#6CCB5F`, hills and a sun icon.
- Labels: DECK, EXTRA, GRAVE, FIELD (player side only; opponent zones are too small in perspective).

### 3.5 Other elements
- **Mat:** trapezoid with a vertical gradient (`#171c47` far to `#2f3a86` near), glowing blue border, inner border line, glowing corner dots.
- **Hands:** player hand is a fanned row of 5 face-up generic cards (rotation about -16° to +16°, center card on top). Opponent hand is a small row of card backs at the top.
- **Face-down set cards:** a shrunken trapezoid in purple with a diamond mark. A face-up spell shows a teal glow and a chain marker (red circle with the chain number).
- **Defense position:** a face-up card drawn wider than tall inside the slot.
- **Center row:** magic-circle ellipses between the Extra Monster zones. Attack beam runs through the center column.
- **HUD:** top-left opponent avatar, name, life bar and number; bottom-right player avatar, name, life bar and number; top-center banner "Turn N · Phase".
- **Phase stepper (bottom left):** four steps (Draw, Main, Battle, End) joined by a line. Finished steps are teal with a checkmark; the active step is amber with a pulsing ring and a play arrow; remaining steps are dimmed. A small "3 / 4" counter sits above it. The step list must come from the project's real phase list; use all of its phases if it has more than four.
- **Info panel (left side):** card inspector (name, level stars, art window, type line, description lines, ATK/DEF), battle log (3 recent entries), circular turn timer, and an End Turn button.

### 3.6 Motion (optional, skip if `Readme.md` limits performance or motion)
Floating bob on creatures, orbiting shards, rising motes, flowing beam, pulsing impact, floating damage number, hit flash, and a draining timer ring. Provide a reduced-motion switch that disables all of it.

### 3.7 Palette
Background `#090b1c` to `#2a3070`, ink `#C9D1FF`, muted `#8E98C8`, danger `#E0605A`, life `#5BD3A0`. Put all colors in one theme file.

---

## 4. Data model the board expects

Define these in the project's own language and naming style.

```
BoardState {
  turn, activePlayer, phase, phaseList[],
  players[2]: { name, life, maxLife, hand[], deckCount, extraCount, graveyard[], fieldZone?,
                monsterZones[5], spellTrapZones[5] }
  extraMonsterZones[2]
  selectedCard?, chain[], log[]
}
CardView { id, kind(monster|spell|trap), faceUp, position(attack|defense), art?, atk?, def?, level? }
```
Events the board emits (never mutate state directly): `slotClicked`, `cardSelected`, `pileOpened`, `phaseAdvanceRequested`, `endTurnRequested`.

---

## 5. Build order

1. Theme file and layout config (section 3.2 constants, palette).
2. Projection functions plus unit tests that check: row ordering, symmetry around x = 340, `gapS > gapN`, no overlapping cells.
3. Static board: mat, arena, docks, empty slots.
4. Piles with counts and labels.
5. Cards on the field (face-down, face-up, defense), hands, set cards, chain marker.
6. HUD, banner, phase stepper.
7. Left info panel.
8. Bind to real game state and wire the events.
9. Animations and reduced-motion switch.
10. Responsive scaling, then visual comparison against the reference image.

Commit after each step using the commit format required by `Readme.md`.

---

## 6. Acceptance checklist

- [ ] Every row of the section 1 table is answered and stored in `docs/board-decisions.md`.
- [ ] Nothing in the Readme's MUST / NEVER / ALWAYS list is violated.
- [ ] Piles are visibly separate from the playing field and styled differently.
- [ ] Opponent side is a 180° mirror of the player side.
- [ ] Phase stepper reflects the real phase list and highlights the active phase.
- [ ] Info panel is on the left, board on the right.
- [ ] Board scales cleanly across the target screen sizes in the Readme.
- [ ] No third-party art, names or trademarks; only original or licensed assets.
- [ ] Reduced-motion option works.
- [ ] Tests pass and lint is clean using the project's own commands.

---

## 7. Do not

- Do not add dependencies the Readme forbids or does not mention without asking.
- Do not move or rename existing files unless the Readme's structure rules call for it.
- Do not put game rules inside rendering code.
- Do not hard-code positions or colors outside the layout config and theme file.
- Do not copy art or UI from existing commercial games.
