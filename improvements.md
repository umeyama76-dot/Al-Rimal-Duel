# Al-Rimal Duel — improvement backlog

Every improvement I can see worth making, grouped so they can be built in
independent slices. Nothing here breaks the earlier conditions: no gods or
shirk, no magic/occult, no gambling or loot boxes, no alcohol/pork/dogs, no
faces or religious symbols in art, no "sacrifice/tribute/release/ritual/soul"
framing — and **no music at all**, only short sound effects.

## 0. The owner's conditions (hard constraints)

These come before every item in this document. The game **must not contain any
haram, any shirk, or any polytheism, and must not contain anything that
contradicts monotheism (tawhid), Islamic rules, or Islamic sharia.**

If a proposed feature conflicts with any line below, **the feature is removed, not
the rule.** No exception for "it looks cool" or "other games do it".

### 0.1 Creed and belief

- No gods, demigods, divine beings, "god cards", avatars of the divine, or any
  created thing presented as sharing divinity or having absolute power.
- No polytheism of any kind: no multiple deities, no worship of the sun, moon,
  stars, sea, fire, animals or ancestors, no "spirits of the land" that are
  invoked or honoured.
- No shirk: no idols, statues of worship, shrines, altars, offerings, talismans,
  amulets, "blessed" objects that grant power, and no invoking the dead, saints,
  prophets or angels for help.
- No claim to knowledge of the unseen (ghayb): no prophecy, no "revealed" card,
  no future-reading, no destiny or fate systems.
- No mockery of Islam or of any prophet, no depiction of prophets, angels, jinn,
  or of Allah — in art, names, flavour text or mechanics.
- No Qur'anic verses, hadith text, divine names, or Arabic religious formulas
  printed on cards, used as art, or used as sound.

### 0.2 What is haram in content

- No magic, sorcery, witchcraft, curses, hexes, spells, charms or occult symbols.
- No fortune-telling, astrology, horoscopes, omens, "luck" meters or fate.
- No gambling: no betting, wagering, stakes, loot boxes, card packs, slot-style
  reveals, or "ranked points" that behave like chips.
- No riba / interest mechanics, no loans, no money-like currencies at all.
- No alcohol, wine, beer, drugs, pork, dogs, or impure animals as playable or
  positive imagery.
- No sexual content, no sexualised art, no depiction of women, no romantic or
  suggestive themes.
- No gore, torture, mutilation, execution or graphic killing. Combat stays
  abstract: cards are emblems, not bodies.
- No music, no chanting, no recitation, no devotional sound used as a sound
  effect, and no sounds associated with worship (bells, calls to prayer,
  religious chants).
- No mockery, no sarcasm about religion, no "sin" as a reward.

### 0.3 Imagery and naming

- Silhouette/emblem art only: **no faces, no detailed living beings**.
- No crosses, pentagrams, six-pointed religious stars, trinity motifs, om signs,
  crescent-and-symbol combinations used as decoration, no religious buildings.
- No deities, prophets, angels, jinn, devils, demons or undead.
- Arabic words carrying religious weight (divine names, acts of worship,
  "shahada", "jihad", "iman", "barakah" and similar) are **not** used casually
  as card names or effect names. Place names, trade, weather, animals, tools and
  crafts are fine.
- "Sacrifice", "tribute", "release", "ritual", "soul", "offering" and similar
  framing appears nowhere — no mechanic asks the player to give something up in
  a worship-shaped way.

### 0.4 How these are enforced in this project

| Constraint | Enforced by |
|---|---|
| Banned words in card names and rules text | the audit in `tests/sim.js` (it already fails the build on gods, magic, gambling, alcohol, religious symbols and similar) |
| No faces / no detailed beings in art | one shared SVG emblem set in `js/cards.js`; every new emblem is reviewed against §0.3 before it ships |
| No sacrifice-style mechanics | engine has no cost that consumes a monster; the suggestion file only proposes condition-based calling |
| No gambling shapes | no packs, no currencies, no random rewards, no stakes — see §14.3 |
| No music | sound design in §7 is wet/dry effects only: 30–600 ms, no loops, no melody, no chant |
| Sound and image assets | only original or CC0/OFL, audited against §0 before being vendored (§13) |
| Anything new | review gate below |

### 0.5 Review gate for any new content

Before a card, art piece, sound, name, mechanic, profile badge or theme is added,
it must pass all four questions:

1. Does it claim, imply or depict divinity, worship, the unseen, or any partner
   with Allah? If yes — rejected.
2. Does it use magic, fortune-telling, gambling, riba, alcohol, impure animals,
   sexual content, gore, music or worship sounds? If yes — rejected.
3. Does it ask the player to give something up in a sacrifice/offering shape, or
   to rely on luck? If yes — redesigned or rejected.
4. Does its art or name stay within silhouette emblems and neutral vocabulary?
   If not — redrawn or renamed.

When a new banned term or theme is discovered, **add it to the audit in
`tests/sim.js`** so it can never come back silently. The audit is the memory of
this section.

This section is the owner's good-faith implementation of Islamic limits, not a
fatwa. Anything genuinely unclear should be put to a knowledgeable person before
it ships; while it is unclear, it does not ship.

### 0.6 Shipped in this pass (so the backlog stays honest)

These items are in the build now, not just described here:

| Item | Where |
|---|---|
| **Five monster + five support zones per side** (§1.6) | `js/engine.js` `MAX_MONSTERS`/`MAX_SUPPORTS` = 5, empty-board helper, `server.js` bounds `0..4`, `js/ai.js` scans by array length, `css/style.css` five-column rows and the width-aware `--zone-w`, tests for zone 4 valid / zone 5 refused |
| **Phases as real turns** | `main` / `battle` / `main2`, gates on deploy, Technique, Response, position change, attack; ribbon `#phase-steps`; five-zone layout |
| **Five-beat attack choreography** (§4) | `playEvents` case `attack`: lean-in, beam, impact, jolt, then destroy/damage beats; `lungeZone`, `beamTo`, `impactAt` |
| **Phase stamp** (§5) | `#phase-stamp`, `stampPhase()`, `stampIn` keyframes |
| **Draw animation** (§6) | `drawFx()` — a card back flies from the deck pile to the hand, then the hand reflows |
| **Sound effects, no music** (§7) | `js/sfx.js`: 18 synthesised effects, master compressor, voice cap, quiet mode, mute and volume; wired through every event and to UI clicks |
| **Settings panel** (§12, §9, §2) | name, 8 geometric emblems, 3 themes, sound on/off + volume, duel speed Normal/Fast/Calm/Minimal, attack foresight |
| **Three themes + contrast fix** (§9) | Dune, Night Caravan, Manuscript; `--muted` lifted to `#b0ad92` so it passes 4.5:1 |
| **Inspector with legality + foresight** (§3) | `playHint()` puts one plain-language line under the card («Ready to deploy — pick a monster zone», «Deployed this turn — it attacks next turn»); enemy zones show `break -600`, `both fall`, `lose 400 LP`, `face-down` while an attacker is selected; touch opens a bottom sheet on phones |
| **Card face redesign** (§8) | `cardEl()` rebuilt: attribute gem, level pips, type line, art inset, stat strip, boss plate with a BOSS banner; face-down card back; hover-only holo sheen; rotated Defense Position with a DEF chip |
| **Board skin** (§8) | layered felt, gold hairline frame, lane chips 1–5, dashed empty lanes, short support trays, two-tier score plates with emblems, glass action bar |
| **Profile, record and badges** (§2) | top-right profile chip (emblem, name, record); Settings opens with the profile header and six badges; wins/losses/badges stored in `alrimal.prefs`, AI duels only, resettable |
| **Bigger cards** (§8) | cards grew from 95 px to 118 px at 1440×1000 by making support trays short (5:2.7) and re-solving `--zone-w`; verified no page scroll at 1440/1366/1280 |
| **Reduced motion** | `prefers-reduced-motion` is detected in JS as well as CSS: animation delays collapse to 8% and the FX layer is hidden |
| **Extra Deck + Extra Zone** (§10, partly) | 4 heavy monsters in their own 4-card pile, called into a gold EXTRA zone when a condition is true; nothing is paid for a call; `js/cards.js` `EXTRA_DECK`, `extraReady/canCallExtra/callExtra` |
| **Responses are chosen, never automatic** (§1.1) | trigger windows: `windowOptions`, `openWindow`, `activateWindow`, `passWindow`; a prompt appears and the owner decides; the other side waits; hidden from the opponent in LAN |
| **Card action menu** (§3) | tapping a hand card or a board card opens a menu anchored to it — deploy in Attack, set in Defense, declare attack, attack directly, switch position, flip, activate. The old strip between hand and board is gone |
| **Phase rail between the fields** (§5) | `renderPhaseRail()` — Main 1 / Battle / Main 2 in the divider band, next step clickable |
| **Duel Generation board** (§8) | two duelist plates with hexagonal portraits, name, LP bar and pile chips; five lanes with numbered slots; support row the same size as the monster row; EXTRA zone; sidebar inspector and duel log |
| **Fight effects that actually render** (§4) | the FX layer was `position: relative; height: 0` with `overflow: hidden` after the layout rewrite, so no effect was visible; it is now an absolute full-board layer above the table. Added: the striker card itself flies to the target with an afterimage, a slash, a shockwave ring, embers, seven tumbling shards on destruction, a red damage vignette |
| **Defense Position shown horizontally** (§8) | the card rotates 90° at **full size** into its square lane (no scaling), with a DEF chip; a monster set face-down from the hand is drawn on its side too |
| **Field layout from `ill.svg`** (§8) | opponent hand bar on top, your hand at the bottom, five lanes per row, pile docks in side columns (Deck + Archive / Hand + Extra), back row on the outside, monster row against the middle band, and **both Extra Zones in the middle band**. Superseded by the v5 row below, which keeps the same lane positions and counts |
| **Square lanes + true rotation** (user request) | a lane is **1.4 ×** the card width, so it is one card-height square; a Defense Position card rotates 90° with **no scaling** (bounding box exactly card-height × card-width). Set face-down monsters from the hand get the same rotation. Fields follow `ill.svg` lane positions and counts unchanged |
| **v5 playmat layout** (§8) | pile docks stand away from the card rows with a clear gap and their own plate, and each dock is aligned row-for-row with the cards; the phase control is a four-step stepper (**Draw · Main · Battle · Main 2**, check marks, an `n / 4` counter) that stays **between the two sides** in the middle band, flanked by the two Extra Zones; the opponent’s plate, the turn/phase pill and the tool buttons sit in the top bar, your plate plus **End Turn**/**Restart** in the bottom bar, and card info plus log in the right panel. Reference: `board-v5.svg` |
| **Duel Generation look** (§9) | near-black blue board, cyan seam between the fields, red lanes on the far side and blue lanes on yours, segmented LP bar beside each portrait, DG-style duelist plates, the `EXTRA` tile moved next to the monster row with a stacked-pile icon, and the gear + speaker as a corner cluster at the bottom left |
| **Deck builder** (§10.1) | gear → *Edit deck*: pool with type filters, live counts, minus buttons, 40 / 4 / 3-copy rules enforced before saving, **Use the starter deck** reset, saved in `alrimal.prefs`, applied to the next duel. No packs, no points, no currency, nothing random |
| **Tempo balance** (§1.2) | the second duelist draws 6 and may deploy twice on their opening turn; a monster cannot be attacked on the turn it was deployed; one direct attack per turn. Simulated first-player win rate fell from 82% to ~69% and games got longer (median 9 → 13 turns) |

Still open from this document: event delegation and FLIP rendering (§11), the
full accessibility audit (§12), and the optional calling systems in
`suggestion-style.md`.

Status legend: **now** = exists in the build · **gap** = missing entirely ·
**weak** = exists but needs work.

| # | Area | Impact | Effort | State |
|---|---|---|---|---|
| 1 | Duel flow, phases, AI, LAN | high | M | now / weak |
| 1b | **Field size: 5 monster + 5 support zones per side** (was 3 + 3) | very high | M | **done** |
| 2 | Player profiles (name, emblem, record, 6 badges) | medium | S | **done** |
| 3 | Card info & readability (legality line + attack hints + bigger cards) | high | M | now / partial |
| 4 | Battle choreography (strike, cut, wave, shards, damage vignette) | very high | L | **done** |
| 5 | Phase-progress animation | medium | S | **done** |
| 6 | Draw animation | medium | S | **done** |
| 7 | Sound effects (no music; layered mix, room, panning) | high | M | **done** |
| 8 | Card face, frame, art, holo | high | L | **done** (kind + race identity, seals) |
| 9 | Colour, themes, contrast | high | M | **done** |
| 10 | Main deck + extra deck + deck builder | high | L | **done** (builder, 40/4 rules, saved to ) |
| 11 | Performance & animation architecture | high | M | weak |
| 12 | Accessibility & settings (settings panel done; audit open) | high | S | now / partial |
| 13 | Open-source help + licensing | medium | S | gap |
| 14 | Roadmap, acceptance tests, what not to add | — | — | — |

Effort: S ≈ up to half a day, M ≈ one to three days, L ≈ four days or more for
one developer working in this codebase.

---

## 1. The duel itself

### 1.1 Phases (now, needs finish)
- Phase track exists (Main 1 → Battle → Main 2) and is enforced by the engine.
- **gap:** the Draw Phase and End Phase are invisible. They exist logically
  (turn start draws; end turn resets) but never announce themselves. Add a
  4-step ribbon: **Draw · Main 1 · Battle · Main 2** and play a short "End
  Phase" beat before the hand-off.
- **gap:** no way to see what is legal *now*. Grey out hand cards that cannot be
  played in the Battle Phase (with a tooltip "Main Phase only"), instead of
  accepting the click and toasting an error.
- **gap:** the opponent's phase is only text. Show their phase in the same
  ribbon with a muted style, so both players always know where the turn is.

### 1.2 Battle phase quality
- **gap:** one attack per monster, but nothing stops the player from clicking a
  spent monster. Make spent monsters physically muted (desaturated, 60 %
  opacity, no glow) and non-interactive.
- **gap:** no "end battle" confirmation. After the last legal attack, offer
  **Main Phase 2 ▸** with a pulse instead of leaving the player guessing.
- **weak:** the AI attacks in a simple best-score order. Better: attack with the
  *weakest sufficient* monster first (preserves big monsters), and hold back if
  a set Response could punish it (probability by how many cards are set).

### 1.3 AI
- **weak:** single-ply greedy. Improvements worth doing, cheapest first:
  1. Value hand economy (cards in hand are worth ~120 points each).
  2. Prefer lethal: if total ATK ≥ opponent LP and no monster blocks, attack
     directly with everything (already close, make it explicit).
  3. Respect face-down backs: assume one is *Counter Strike* when the AI would
     lose its best monster; attack with a throwaway first.
  4. Mulligan-free opening: deploy a set monster when the AI is going second and
     holds a low-ATK hand.
- **gap:** no difficulty levels. Offer **Easy / Normal / Hard** = 0.6 / 1.0 / 1.3
  multiplier on the score thresholds plus a chance to pass on a good attack.

### 1.4 LAN quality of life
- **gap:** no reconnect grace. If the socket/long poll dies, the player must
  reload. Add: keep retrying every 2 s for 60 s and show "reconnecting…".
- **gap:** no rematch. Add **Rematch** in the game-over modal (same room, new
  shuffle, alternate who starts).
- **gap:** no "opponent left" state. If the other seat stops polling for 30 s,
  show it, then offer to finish the duel or return to the menu.
- **gap:** no chat or emotes — and none should be added. A fixed set of
  pre-written, non-verbal reactions (a wave, a bow, a "good duel") is optional
  and must stay cosmetic.
- **weak:** the lobby gives a 4-char code plus a URL. Add a QR code rendered
  locally (pure SVG, no dependency) so the second phone joins by camera.

### 1.5 Match structure
- **gap:** best-of-three with a side swap (each player has their own device, so
  a side swap is just the seat token changing sides). Show a small score strip
  `1 – 0`.
- **gap:** no saved history. Store the last 20 results in `localStorage`
  (mode, opponent name, your LP, turns, duration) and show it in the profile.
- **gap:** no turn timer. A soft 60 s indicator in the turn badge (no auto-loss,
  just visual pressure) fits the pace without creating a stall-out rule.


### 1.6 Field size: **five** monster zones and **five** support zones per side

Currently the engine allows 3 + 3 (`MAX_MONSTERS`, `MAX_SUPPORTS`). The target is
**5 monster zones and 5 support zones per player**, which is the field size people
expect from a duel game and makes attacking a real choice (left / centre / right
lanes, and room to rebuild after a board wipe).

This is a breaking change in five places, in this order:

| Layer | Change |
|---|---|
| `js/engine.js` | `MAX_MONSTERS = 5`, `MAX_SUPPORTS = 5`; every `for (i = 0; i < 3; i++)` loop becomes `MAX_MONSTERS`; `newPlayer()` builds 5-long arrays |
| `server.js` | every `isInt(a.zone, 0, 2)` / `isInt(a.az, 0, 2)` / `isInt(a.tz, 0, 2)` becomes `0, 4`; `viewFor()` redaction already maps over the arrays, so it needs no logic change, only the tests |
| `js/ai.js` | `choosePosition` and the enemy-scan loops use `i < 3`; replace with `MAX_MONSTERS`; scoring should prefer lanes adjacent to the strongest enemy monster (a lane is now a weaker wall) |
| `js/ui.js` | zone rendering already loops the arrays, but `onMonsterClick` bounds checks and `.zone[data-zone="n"]` tests must allow 0–4 |
| `tests/*` | assertions that name "3 zones" and zone index 2 as the last free slot must be updated, plus a new negative test that zone 5 is rejected |

#### Layout maths (the real constraint)

Zone width is `--zone-w` (currently `clamp(64px, (100vh - 310px)/7, 104px)`), so the
row width is `5w + 4·gap`:

| Viewport | Zones | Row width | Verdict |
|---|---|---|---|
| 1440×900 | 5 × 104 px, 12 px gap | 568 px | fits beside the 320 px sidebar |
| 1366×768 | 5 × 88 px | 488 px | fits |
| 1024×768 | 5 × 84 px | 468 px | fits, cards small but legible via inspect |
| 390×844 (phone) | 5 × 62 px, 6 px gap | 334 px | fits in one row, titles only |

So `--zone-w` needs a **width** term as well as the height term:

```css
--zone-w: min(
  calc((100vw - 420px) / 5 - 12px),   /* beside the sidebar on desktop */
  calc((100vh - 310px) / 7),          /* playfield height */
  104px                                /* never larger than today */
);
```

On phones the sidebar stacks below the board, so the width term must use
`calc((100vw - 40px) / 5 - 6px)` inside the existing `max-width: 720px` query.
Hand cards stay at `0.885 × --zone-w`, so they shrink to ~55 px on a phone — which
is exactly why the inspect panel (section 3) is a prerequisite, not a nice-to-have.

#### What 5 zones does to balance

- A full board now holds 5 monsters, so **damage per turn can rise ~60 %**. The cap
  of one deployment per turn means it takes five turns to fill, so the early game is
  unchanged; the mid-game swings harder.
- Board wipes (*Storm Roc*, *Break Formation*) and lane-wide buffs get stronger.
- Extra deck / calling systems (section 10.2) become more valuable, because there is
  room to keep materials **and** the called monster.
- **Do not also raise the deck size** in the same step. Change one variable, then run
  the 300-game simulation and compare the median turn count: today it is ~13. A
  target band is 11–16; if the median drops below 9, either raise LP to 8000 or keep
  the 6000 and accept faster games — decide with numbers, not feel.

#### Interactions to fix at the same time

- **Five attack targets**: the highlight ring must stay readable; number the enemy
  zones 1–5 in the option strip ("Attack zone 3") and keep keyboard arrows moving
  left/right across lanes, otherwise clicking a small card at 1366 px is fiddly.
- **Animations**: the impact travel distance now depends on the lane; use measured
  rects (already the case via `getBoundingClientRect()`), never fixed pixel offsets.
- **DEF rotation** (section 8.4): a rotated card in a 62 px zone will clip; check
  the bounding box after rotation on a phone.
- **Session resume**: a LAN room created before the upgrade holds 3-element arrays.
  The server is in-memory, so a restart clears it — but the browser can hold a stale
  `alrimal.session`; validate the restored state (`monsters.length === 5`) and reset
  it if not.

#### Acceptance

- A monster can be deployed into zone 5 (index 4); index 5 is refused by the engine
  **and** by the server with a malformed-action error.
- The LAN view still redacts exactly 5 hand placeholders and 5 support placeholders.
- Five enemy monsters all become valid, highlighted targets in the Battle Phase.
- No horizontal page scroll at 1440×900, 1366×768, 1024×768 and 390×844, and the hand
  stays fully visible at all four sizes.
- `tests/sim.js` 300 games still end with a winner, median turns 11–16, and
  `tests/lan.js` passes with the new bounds.

Effort: roughly one day for the code and tests, plus one pass over the mobile layout.
Do it **before** the choreography work (section 4), because every animation is tuned
against the field geometry.

---

## 2. Player profiles

Local-only, no accounts, no network identity.

- **Name entry** in the start modal; sanitised to 16 printable characters,
  stored in `localStorage` under `alrimal.profile`. Default "Duelist".
- **Avatar**: not a face. Choose from 8 geometric emblems (dune, falcon wing,
  palm, compass rose, kiln, wave, star polygon, gate) rendered as the same SVG
  style as the card art. No portraits, no people, no symbols with religious
  meaning — a compass rose and a star polygon are decorative geometry, keep them
  plain (no pentagram-like five-point star).
- **Profile card** replaces the plain side name in the scoreboard:
  `[emblem] Name · 12W–7L` with LP and piles underneath. In LAN, the other
  seat's name comes from the profile and is shown as "Player 2 · Faisal".
- **Titles/badges** earned silently, never purchased:
  *First Duel*, *First Win*, *No-Damage Win*, *Comeback* (win from ≤1000 LP),
  *Full Board* (3 monsters), *Patient* (10 turns without an attack),
  *Clean Sweep* (win without losing a monster).
  Stored as a bitmask; the profile shows at most 3, chosen by recency.
- **No progression currencies, no unlockable packs, no streaks** — those pull
  toward gambling-like loops. Badges are cosmetic and permanent.
- **gap:** profile never reaches the duel screen today; `render()` sets
  `#player-name` from `sideLabel()`. Add `profileLabel(side)` and keep the LAN
  redaction identical (names are public, hands are not).

Implementation sketch:

```js
// js/profile.js
var P = {
  name: 'Duelist', emblem: 'dune', games: 0, wins: 0, badges: 0
};
function load() { try { P = Object.assign(P, JSON.parse(localStorage.getItem('alrimal.profile') || '{}')); } catch (e) {} }
function save() { localStorage.setItem('alrimal.profile', JSON.stringify(P)); }
function record(result) { /* games++, wins += result.win, badges |= ... */ }
```

---

## 3. Card information while playing

The single biggest usability problem in the current build: on a large screen you
must hover a card to read it, and on a laptop the hand cards are ~92 px wide, so
the rules text is unreadable at rest.

### 3.1 Inspect (desktop + touch)
- **now:** hover fills the sidebar preview.
- **gap:** no pinned inspect. Click-and-hold (or right-click / a small ⓘ badge)
  pins the large card in the preview panel until dismissed. Hover keeps the
  temporary preview.
- **gap:** no touch path. `long-press 350 ms` on a hand or field card opens the
  same pinned inspect; a tap elsewhere dismisses. Must not trigger the play
  action (suppress the click that follows a long press).
- **gap:** the preview is 156 px wide. Make it **210 px** with rules text at
  12 px/1.45 and a keyword glossary strip underneath.

### 3.2 The inspect panel content
1. Big card (art, frame, ATK/DEF, level, attribute).
2. Rules text, plus an **expanded plain-language line**: e.g. *"Piercing: extra
   damage from attacking a Defense monster goes to the opponent's LP."*
3. Keyword glossary (see 3.3).
4. **Legality line**, live: *"Can be deployed now"*, *"Main Phase only"*,
   *"Already attacked this turn"*, *"Needs a free monster zone"*.
5. For face-down cards: what is publicly known only (that a Response is set),
   never the identity.

### 3.3 Keyword glossary
A single source of truth used by cards, tooltips and the inspect panel:
`Piercing`, `Deploy`, `Set`, `Response`, `Technique`, `Archive`, `Cargo`
(if the Load Stack system ships), `Direct attack`. Each entry is one sentence.
Add a **Glossary** button in the sidebar opening a modal list — cheap and it
removes 90 % of "what does this word mean" questions.

### 3.4 Attack preview ("foresight")
Optional toggle (default **off** for a clean look, **on** for learning):
when a target is highlighted during the Battle Phase, show a small line under
the enemy monster:

```
1700 vs 1300 → destroys it, 400 damage
1700 vs 2000 (DEF) → blocked, no damage
```

This is the single best teaching aid for new players and costs nothing at
runtime. Keep it off by default so the game still feels like a duel.

### 3.5 Readability rules
- Never rely on the card's printed text at hand size. Card titles must be legible
  at 60 % zoom; rules text may be replaced by the inspect panel at small sizes.
- Minimum type sizes: title 11 px, ATK/DEF 13 px bold, rules text 8.5 px on the
  card (it is a teaser) — **never** below 8 px.
- Set a per-element minimum with `clamp()` rather than fixed px, so the
  card scales with `--zone-w`.

---

## 4. Battle choreography

Today one effect plays per event, each ~300–430 ms, from a shared `#fx-layer`
(`chargeZone`, `launchSlash`, `burstZone`, `summonFx`, `flipFx`, `floatOnScore`,
`shakeTable`, `flashScreen`). That reads as "stuff blinking". What is missing is
**cause → travel → impact → consequence**, in that order, every time.

### 4.1 The five beats

Every attack resolves as five beats. Total ~900 ms, which feels deliberate
without feeling slow (Yu-Gi-Oh! games run 1.2–2 s for a full attack; 900 ms is
right for a 6000 LP game with 3 attack-capable monsters).

| Beat | Time | What happens | Implementation |
|---|---|---|---|
| 1. Declare | 0–180 ms | attacker lifts 6 px, tilts −2°, gold ring closes; a thin line draws toward the target | CSS transform on the card + `stroke-dashoffset` on an SVG line inside `#fx-layer` |
| 2. Charge | 180–420 ms | 3–5 sparks orbit the attacker, laser line brightens, table dims to 85 % except the two cards | sprite/`box-shadow` particles + `#table.fx-focus .zone:not(...) { filter: brightness(.55) }` |
| 3. Impact | 420–520 ms | attacker **travels** 40 % toward the target and snaps back (WAAPI, `easing: cubic-bezier(.2,.9,.1,1)`); a white flash frame 60 ms; hard shake 1.2 px | WAAPI `element.animate([...])`, plus a 1-frame `.fx-impact-frame` overlay |
| 4. Resolve | 520–760 ms | loser card cracks (3 shards slide out), winner recoils 4 px; damage number floats up and fades | 3 absolutely positioned divs, `clip-path` polygon shards |
| 5. Settle | 760–900 ms | the destroyed zone collapses (scale .92 → 1), table undims, next action unlocked | transition on `.zone` |

**Direct attack:** beats 1–3 same, then the line continues past the enemy
monsters into the opponent's LP panel, which jolts and flashes (existing
`floatOnScore` + `lp-loss`), with a thicker impact.

**Attack into Defense:** impact frame **ring** instead of a shard burst, a
"BLOCKED" stamp at 8° for 300 ms, and the attacker slides back 12 px.

**Tie / mutual destruction:** both cards shatter, symmetric, and the shake is
hard (existing `shakeTable('hard')`).

**Piercing:** after the block stamp, a second, thinner line continues to the LP
panel — it makes the keyword visible instead of only textual.

### 4.2 Non-battle moments

| Moment | Improvement |
|---|---|
| Deploy | card drops from the hand **while the hand reflows** (FLIP), lands in the zone, dust ring at the base, +ATK/DEF count-up |
| Set | card rotates face-down with a 3D flip (`rotateY 180°`), then lies flat |
| Flip / reveal | flip at 240 ms with a light sweep across the face, then a 2 px gold outline pulse |
| Technique | a **path**: source leaves the hand, arcs to the target zone, bursts there (today it bursts at zone 1 regardless) |
| Buff | the buffed card's stat number counts up and pulses green/gold; the aura ring stays 500 ms |
| Heal | LP bar fills with a rising sparkle column; number counts up |
| Direct damage | LP bar drains with a "tear" flash and the scoreboard jolts |
| Summon | currently a ring; better: the emblem on the card draws itself (SVG `stroke-dashoffset`) while the card scales in |
| Win | slow zoom on the winning board, 6 shards of gold dust, then the modal |

### 4.3 Choreography engine (small, ~120 lines)

Right now each `case` in `playEvents()` awaits its own fixed delay. Replace with
a queue of `steps` that carry their own duration:

```js
function steps(ev) {
  switch (ev.type) {
    case 'attack': return [
      { ms: 180, run: () => liftAttacker(ev) },
      { ms: 240, run: () => chargeFX(ev) },
      { ms: 100, run: () => impactFX(ev) },
      { ms: 240, run: () => resolveFX(ev) },
      { ms: 140, run: () => settleFX(ev) }
    ];
    default: return [{ ms: 240, run: () => render() }];
  }
}
async function play(ev) { for (const s of steps(ev)) { s.run(); await delay(scale(s.ms)); } }
```

`scale(ms)` multiplies by 0 for `prefers-reduced-motion` (or 0.6 for "faster
animations"), so the whole game gets a speed setting for free.

### 4.4 What to avoid
- No full-screen flashes more than 60 ms (photosensitivity).
- No more than 2 shakes per second.
- No motion of the whole page; the table may shift ≤ 4 px.
- `will-change: transform` only while animating (remove after) or the GPU
  memory stays allocated for 20+ cards.

---

## 5. Phase-progress animation

The phase ribbon currently just changes a label. Make the transition a **beat**,
because it tells both players the rules are moving.

- **Ribbon motion:** the gold "on" pill slides to the next chip with a 220 ms
  spring; the previous chip fades to 40 %.
- **Phase stamp:** on entering Battle, a large word "BATTLE" (letterspaced,
  6 % opacity) sweeps across the table centre for 500 ms. Main Phase 2 gets a
  quieter stamp. Draw gets a quick "DRAW" wipe from the deck side.
- **Board cue:** in Main 1, zones glow faint gold on hover; in Battle, your
  attack-position monsters get the ready pulse and your hand dims to 55 % (cards
  cannot be played); in Main 2, the hand un-dims and the LP panels get a subtle
  "closing" outline.
- **Hand-off:** when the turn changes, the table rotates 180° illusion — instead
  of literally rotating (which would show you the opponent's hand), dim the
  board, slide everything 8 px vertically, then un-dim with the new orientation
  and the existing turn banner.
- **Opponent's phase:** the same ribbon, but chips are muted and the label reads
  "Faisal's Battle Phase" so it never looks like your turn.
- **Reduced motion:** stamps become a 120 ms opacity fade, ribbon jumps.

Cost: one CSS keyframe set + ~20 lines in `renderPhaseSteps()`.

---

## 6. Draw animation

Currently a hand card gets `deal-in` (a small rise) and the opponent's draw is
invisible except in the log.

### 6.1 Your draw
1. **Deck pile beat:** the deck counter ticks down with a small scale bounce,
   and a card back lifts 6 px out of the pile.
2. **Flight:** card back travels from the deck pile to the hand slot along a
   40 % arc, rotating 8°, scaling 60 % → 100 %, 420 ms.
3. **Flip reveal:** at the end of the flight it flips to its face (160 ms) —
   only for **your** cards.
4. **Hand reflow (FLIP):** the other hand cards slide apart to make room
   (measure → transform → play), staggered 35 ms.
5. **Draw 2+:** flight staggered by 90 ms, and the log line is written once at
   the end (already the case).

### 6.2 Opponent draws
- Only a card back flies from their deck to their hand row, plus the deck counter
  ticking. **Never** reveal the identity — this is also a hidden-information
  requirement, not just a nicety.
- When the draw is the *last* card of their deck, the pile pulses red.

### 6.3 Deck-out pressure
- Deck ≤ 5: the deck pile gets a persistent amber outline.
- Deck = 0 and a draw is required (the loss condition): a red pulse on both
  piles before the game-over modal.

Implementation: a `drawFx(from, to)` using `getBoundingClientRect()` on the deck
pile and the hand row, one absolutely positioned node, WAAPI, then remove. The
hand's own reflow needs no library — FLIP by measuring children before/after the
render and animating `transform` from the delta.

---

## 7. Sound effects — no music, ever

Constraint from the brief: **sound effects only, no music**. So: short,
percussive, noise-based sounds (hits, whooshes, clicks, chimes of ≤ 400 ms). No
loops, no melodies, no pads, no background bed. This also keeps the game free of
anything that resembles musical entertainment.

### 7.1 Why synthesise rather than ship files
- Zero assets, zero download, no licensing questions.
- Every sound can be tuned per event and varied slightly (random pitch ±4 %) so
  repeated attacks do not sound mechanical.
- Works offline and inside a single HTML file.
- Add `js/sfx.js` (~150 lines) with a tiny WebAudio graph:
  `oscillator/noise → gain envelope → biquad filter → master gain`.

Fallback if synthesis proves thin: **Howler.js (MIT)** or plain `<audio>` with
3–5 small OGG/WebM files. Keep it optional; never required for the game to run.

### 7.2 Event map

| Event | Sound design | Length |
|---|---|---|
| Card pick / menu click | filtered noise tick, 2 kHz, 30 ms | 30 ms |
| Deploy | low thud (sine 90 Hz down to 60) + dust noise | 180 ms |
| Set face-down | paper flap: noise burst with a 1.2 kHz bandpass | 160 ms |
| Flip / reveal | short bright noise sweep up | 140 ms |
| Draw | card slide: 3 kHz noise, fast attack, 90 ms | 90 ms |
| Technique | airy whoosh into one soft bell (660 Hz, 200 ms decay) | 320 ms |
| Buff | rising two-tone chime (440 → 660), 120 ms | 160 ms |
| Heal | ascending shimmer, three short tones | 260 ms |
| Attack declare | quick rising whoosh | 160 ms |
| Impact | low punch: noise + 70 Hz sine, hard attack | 120 ms |
| Block | metallic clank: filtered square 240 Hz + noise | 120 ms |
| Destroy | shatter: noise with a fast lowpass sweep down | 300 ms |
| Damage | dull thud + brief sub sine (55 Hz) | 180 ms |
| Win | three rising percussive notes | 500 ms |
| Loss | two descending soft thuds | 420 ms |
| Illegal move | short muted double tick | 120 ms |
| Phase change | single soft gong-ish tone (220 Hz + noise) | 260 ms |
| Turn start | two-note percussive marker | 260 ms |

Never a sustained note longer than 600 ms; never more than three voices at once.

### 7.3 Rules of implementation
- **Autoplay policy:** create the AudioContext lazily on the first click or
  keypress; before that show the speaker button as off with a tooltip.
- **Mute toggle** in the topbar, persisted in `localStorage`, plus a volume
  slider (0–100 %), default 60 %.
- **Quiet mode** (on by default for the first mobile session) keeps only UI
  clicks and impacts.
- **Never** voice information the player must not have. A set card flipping is
  public; a card entering the opponent's hand stays silent.
- A `DynamicsCompressorNode` on the master bus so three simultaneous impacts
  cannot clip.
- If files are used at all: original or CC0 only, and audited — no music, no
  chants, no voices, no religious content.

### 7.4 Volume balance
UI 0.25, board actions 0.5, damage 0.7, win/loss 0.6, behind one master gain.

---

## 8. Card face, frame, art and effects

### 8.0 What is in the build now (kind + race)
The face carries three independent readings, all in `css/card-identity.css` and
all sized in `cqw` so the 54 px lane card and the 166 px reader card are the
same drawing:

| Axis | What it changes | Where |
|---|---|---|
| **Kind** | frame family, rim, art treatment, caption band, arrival | `.card.monster` / `.technique` / `.response` / `.extra` |
| **Race** | whole-face body + border, nameplate colour and ink, art-window band, art texture, corner seal, arrival motion | `.card.race-<slug>` (10 races) |
| **Attribute** | the spine down the leading edge, the gem, the art's key light | `.card.attr-<attribute>` |

- Races are `warrior, beast, machine, plant, rock, aqua, winged-beast, reptile,
  insect, pyro`. The slug comes from `raceSlug()` in `js/ui.js`; the engine keeps
  the English key (`Winged Beast`) untouched.
- The ten frames borrow the classic game's colour language, one material per
  race: orange (Effect), yellow (Normal), dark blue (Link), green, silver, blue
  (Ritual), ivory white (Synchro), purple (Fusion), pink, black (Xyz). They are
  ten distinct frame colours, and no two read the same at lane size; the closest
  pair is about 21 CIEDE2000 apart, and every race also differs in texture and
  seal. White and black frames carry a hairline edge (`--r-edge`) so they keep
  their shape on parchment and on the dark table.
- The frame is the **whole face**, not just a rim: the race colour fills the card
  body and a 2 px race border, a parchment text box is inset at the foot, and the
  art sits in a window with a band of the frame colour around it. The nameplate
  carries the **bare** race colour — an earlier 50 % white veil washed every race
  toward the same pastel — and the name ink flips per race: dark on the light
  frames, light on the deep ones (machine, reptile, pyro). Name contrast stays at
  least 4.98:1, and bosses keep the race body while adding a gold rim, a gold art
  inset and a gold nameplate underline.
- Each race owns a seal: an original abstract path in `RACE_CREST` (`js/ui.js`),
  drawn once and reused for the corner stamp and for the arrival burst. No emoji,
  no letters, no third-party marks, no faces.
- A face-down set has no `data-card-id`, so `summonFx` cannot read its race: the
  seal and the race entrance are skipped, and a hidden card never leaks what it
  is.
- **Bug fixed while doing this:** `summonFx` was declared `(row, zone)` but every
  caller passes `(row, 'monsters', ev.zone)`, so `elForZone` was asked for
  `data-zone="monsters"` and returned null. The summon arrival FX — the attribute
  flash, the ring, the whole entrance — had been silently dead. The signature is
  now `(row, kind, zone)`.

### 8.1 Frame
- **now:** a rounded rectangle, gold border, name bar, art block, ATK/DEF.
- **gap:** the frame carries no information hierarchy. Fix it:
  - **Attribute gem** top-right: EARTH amber, WIND jade, FIRE ember, WATER
    teal-blue, LIGHT pale gold. Colour + a 1-letter tag (`E W F A L`) so it never
    relies on colour alone.
  - **Level pips** instead of "+4": `● ● ● ●` (max 8, two rows for 7–8), drawn
    as CSS dots, not text.
  - **ATK / DEF** as two aligned badges bottom-left/bottom-right, 13 px bold,
    monospace numerals so numbers do not jitter while counting up.
  - **Type line** (Warrior / Beast / Machine …) at 8 px above the text box.
  - **Text box** gets its own inset panel with a 40 % darker background for
    contrast — the current text sits directly on the art tint.
- **Boss treatment** (level 7+): a second, inner gold hairline and a slightly
  warmer art tint, so a boss reads at a glance without extra text.
- **Card back:** currently a generic pattern. Give it the compass-rose emblem and
  a "AL-RIMAL" microtext band — it appears in the opponent's hand, the deck pile
  and every face-down card, so it is the most-seen image in the game.

### 8.2 Art emblems
There are 13 emblem shapes reused across 51 cards, which is why cards blur
together. Improvements, cheapest first:
1. **Two-tone shading** per emblem (a darker shape behind the silhouette) — 13
   SVGs, big perceived gain.
2. **Per-card accent**: the emblem's stroke colour follows the Attribute gem, so
   two Rock monsters still differ by their accent.
3. **Add 5 new emblems** (tower, scorpion, fish, sail, loom) and remap so no
   emblem is used by more than 5 cards.
4. **No faces, no living beings with detail** — keep silhouettes; this is both a
   curation rule and a style choice.

### 8.3 Holo / foil
CSS-only, opt-in per rarity (`rare`, `boss`):
- `rare`: a slow diagonal sheen on hover only.
- `boss`: a static 12 % conic-gradient overlay plus a 2 px inner glow.
Keep it out of the way during battle: pause sheen while the table is animating
(`body.animating .card { animation-play-state: paused }`).

### 8.4 States that must be visible at a glance
| State | Treatment |
|---|---|
| Ready to attack | gold outline pulse (now) |
| Spent / cannot attack | 55 % opacity + grayscale(0.4), no pulse |
| Defence position | card rotated 90° (true to duel games) **or** a corner `DEF` tab; rotating is clearer |
| Face-down | card back, no stats, a small `?` tab |
| Buffed this turn | green upward arrow + number colour |
| Debuffed | amber downward arrow |
| Just deployed | thin dashed outline for the turn |

If cards rotate for Defence Position, the zone must keep the card's bounding box
centred — measure with `getBoundingClientRect()` in tests to avoid clipping.

---

## 9. Colour, contrast, themes

### 9.1 Current palette and its problems
Deep teal `#071a18`, panel `#0a201d`, gold `#c9a227` / `#e7c85a`, sand text
`#e9e0c8`, muted `#9c9a7a`. It is handsome but:
- `--muted` on the panel is ~3.9:1 — below 4.5:1 for 12 px text (the action-bar
  notes use it).
- Gold on gold-tinted panels loses its edge at 9–10 px (phase chips).
- Damage red `#e05a3a` and heal green are the only semantic colours; buffs,
  currency-like values and "selected" all borrow gold, so meaning blurs.

### 9.2 Fixes
- Raise `--muted` to `#b3ad92` (≈5.2:1) and use `--muted-2: #8f8a72` only for
  10 px uppercase labels.
- One colour per meaning, used nowhere else:
  `--action` gold (buttons/selection), `--info` teal `#4fb3a6`,
  `--damage` `#e05a3a`, `--heal` `#4fa36f`, `--warn` `#d8a13a`,
  `--ready` `#f0d982`.
- Never colour-only: pair every semantic colour with an icon or a glyph
  (▲ buff, ✕ destroyed, ⚔ ready) for colour-blind players.

### 9.3 Themes (three, switchable, persisted)
| Theme | Background | Panel | Accent | Text | Feel |
|---|---|---|---|---|---|
| **Dune** (default) | `#071a18` | `#0a201d` | `#c9a227` | `#e9e0c8` | current, night desert |
| **Night Caravan** | `#0a1020` | `#111a2e` | `#7fb2d9` | `#e6ecf5` | cooler, more "digital" |
| **Manuscript** | `#f4ecd8` | `#fbf5e6` | `#8a6a1f` | `#2a2419` | parchment, daylight play |

Implement with `data-theme` on `<html>` and CSS custom properties only — no
duplicated rules. Contrast-check every theme's text pairs (target ≥ 4.5:1, large
text ≥ 3:1). The manuscript theme needs a muted-art filter (`opacity .9`) because
gold-on-parchment is the weakest pairing.

### 9.4 Motion and glow budget
Gold glow is used for selection, readiness, buttons and the divider. Cap it:
selection = solid 2 px ring (no blur), readiness = pulse, focus = 1 px offset
outline. That makes "selected" and "can attack" distinguishable at a glance.
---

## 10. Decks: main, extra, and building them

### 10.1 Main deck (shipped)
The deck builder is in the build: `js/deckbuilder.js`, opened from gear → *Edit deck*.
Shipped rules are 40 main cards, 4 Extra Deck cards and at most 3 copies of one
card; the deck saves to `alrimal.prefs` and is dealt on the next duel, and the AI
keeps the starter deck. The wider paragraph below stays as the backlog.

Both sides used to play the same 40-card starter deck. Further improvements:
- **Deck builder** (modal, no page reload): left column = all 51 cards with a
  filter row (type, attribute, level, text search), right column = the current
  deck as a sorted list with counts and a small curve chart (levels 1–8).
- **Rules enforced live:** exactly 40 cards, max 3 copies of a card, at least 14
  monsters, at most 12 Techniques, at most 8 Responses. Show the count as a
  ring that fills.
- **Save/load locally** (`localStorage`: `alrimal.decks`), 5 slots, plus a
  **Share code**: the deck as a short base64 string of ids, paste-to-import.
  No server, no accounts, nothing to leak.
- **Pile UI:** clicking your deck in the scoreboard opens a read-only list of
  what is left; the Archive opens the same list for the discard pile. Both are
  information the player is entitled to.
- **Shuffle animation:** the pile lifts, fans, and settles (400 ms) on turn 1 and
  after Restock. It reads as "the deck really was shuffled" and costs ~15 lines.

### 10.2 Extra deck (where the new systems live)
The suggestion document defines seven alternative calling systems; the ones that
need cards you do not draw (Load Stack bosses, Balance/Caravan calls) belong in
an **extra deck**:

- 5–8 cards, kept face-down beside the main deck, always visible as a pile with
  a count. Both players can see the count, never the contents (this is public
  information in duel games and it is also a nice tension tool).
- **Extra-deck calls are conditions, never payments** — the condition lives in
  the card text (`Caravan: 2 EARTH monsters`, `Balance: levels 2+3`,
  `Stack: 2 level 4`). Because nothing is sent away, the extra deck cannot be
  abused to "spend" a board.
- Extra deck calls do **not** use the turn's deployment, so the turn still has a
  normal deployment — that is the reward for meeting the condition.
- UI: clicking the extra pile opens the cards; legal ones get a "Call" button in
  the option strip, illegal ones are greyed with the reason ("needs 2 EARTH
  monsters you control").
- If no extra-deck system ships yet, **do not** create the pile — an empty
  mechanic is worse than none.

### 10.3 Side deck (optional, best-of-three only)
5 cards swappable between games. Requires match structure (1.4); do not build
before that.

---

## 11. Performance and animation architecture

The current `render()` rebuilds hands and zones on every event, which kills
in-flight CSS animations and re-attaches dozens of listeners.

1. **Event delegation.** Attach one click listener to `.table` and read
   `data-side` / `data-zone` from the closest `.zone` or `.card`. Removes ~60
   listeners per render and the leak risk when nodes are discarded.
2. **Render in two passes.** Structural changes (a card appeared/disappeared)
   rebuild; stat changes (LP, ATK after a buff, phase label, disabled buttons)
   update text nodes in place. Keep a `Map` of `uid → element`.
3. **FLIP for the hand.** Measure card rects before and after a structural
   render, then animate `transform` from the old delta. 20 lines, makes draws,
   deploys and discards feel physical.
4. **One animation clock.** A single `requestAnimationFrame` loop owns the
   choreography queue (see 4.3); CSS animations stay for ambient pulses only.
5. **Budget:** first paint < 200 ms, < 60 KB of JS total (currently ~68 KB raw,
   ~20 KB gzipped), no more than 12 simultaneously animating nodes, no
   `will-change` left behind.
6. **Leak checks:** `#fx-layer` children must be removed on `animationend` *and*
   after a timeout; modals must remove their listeners on close.
7. **Battery:** stop the ready-pulse and holo sheen when
   `document.visibilityState !== 'visible'`.

---

## 12. Accessibility and settings

A single **Settings** modal (gear icon in the topbar), persisted locally:

| Setting | Options | Default |
|---|---|---|
| Theme | Dune / Night Caravan / Manuscript | Dune |
| Animation speed | Normal / Fast / Off (Off = `prefers-reduced-motion` behaviour) | Normal |
| Sound | On / Quiet / Off + volume | Quiet on first mobile run |
| Attack foresight | On / Off | Off |
| Text size | 100 % / 115 % / 130 % (scales `--zone-w`-independent type) | 100 % |
| Foresight glossary hints | On / Off | On |

Beyond settings:
- **Keyboard:** Tab moves through hand → zones → strip; Enter/Space selects;
  Esc cancels; arrow keys move between zones. A visible focus ring on all
  interactive elements (currently there is none on cards).
- **Screen readers:** the log is a `role="log" aria-live="polite"` region and
  already contains full sentences; add `aria-label` to every zone
  ("Your monster zone 1, empty" / "Bronze Ox, 1700 attack"), and mark decorative
  art `aria-hidden`.
- **Focus trap** in modals, restore focus on close.
- **Contrast:** every text pair ≥ 4.5:1 (≥ 3:1 for ≥ 18 px), verified per theme.
- **No timing pressure:** the optional turn indicator must never cause a loss.

---

## 13. Open-source help (optional, licence-checked)

Everything below is MIT/OFL/Apache and can be **vendored as one file** — no build
step, so the project keeps working by double-clicking `index.html`.

| Need | Project | Licence | Fit |
|---|---|---|---|
| Audio fallback (files instead of synthesis) | Howler.js | MIT | drop-in, 30 KB |
| WAAPI helpers / sequencing | Motion One | MIT | small, tree-shakable; optional |
| Complex timeline orchestration | anime.js | MIT | only if 4.3 outgrows 120 lines |
| Palette/contrast tokens | Open Props | MIT | tokens only, easy to copy by hand |
| Arabic-flavoured type | Amiri (OFL), Rubik (OFL), Noto Naskh Arabic (OFL) | OFL | one display face is enough; self-host the subset |
| SVG art reference | OpenMoji (CC-BY-SA) | check | reference only, redraw in the project style |

Rules for anything vendored:
- One file under `vendor/`, its `LICENSE` copied next to it, and the version
  pinned in the README.
- No library may be required for the game to run — every integration needs a
  graceful vanilla fallback (`if (!window.Motion) …`).
- Audit the asset, not just the licence against §0: no music loops, no chants,
  no recitation, no faces, no religious iconography, no gambling imagery, nothing
  whose licence is unclear.
- Never rip art, sounds or fonts from commercial duel games. That is both a
  licensing and a curation problem.

Explicitly **not** recommended: GSAP with paid plugins (licence traps), physics
engines (weightless for a card game), React/Vue rewrites (a 5 k-line vanilla app
does not need a framework), icon-font packs (font loading for 6 glyphs).

---

## 14. Roadmap, acceptance tests, and what not to add

### 14.1 Build order (highest value per hour first)

**Phase A0 — field expansion (≈ 1 day, do this first)**
0. Five monster and five support zones per side (1.6), with the layout, AI,
   server bounds and tests that go with it — every animation after this is tuned
   against the new geometry.

**Phase A — readability and trust (≈ 2 days)**
1. Inspect panel with pinned/long-press + keyword glossary (3).
2. Attack foresight line, off by default (3.4).
3. Settings modal + theme switch + animation speed (12).
4. Profile name/emblem/badges (2).
5. Phase ribbon polish + "battle phase only" cue in the hand (5).
6. Draw flight + hand FLIP (6).

**Phase B — feel (≈ 3 days)**
7. Choreography queue and the five beats (4).
8. Sound effects module (7) behind the mute/settings UI.
9. Defence-position rotation + spent/ready states (8.4).
10. Win/loss sequence (4.2).

**Phase C — identity (≈ 3 days)**
11. Card frame rebuild (attribute gem, level pips, type line, text inset) (8.1).
12. Two-tone emblems + 5 new shapes (8.2).
13. Card back redesign (8.1).
14. Boss holo (8.3).

**Phase D — depth (≈ 4+ days)**
15. Deck builder with saved slots and share codes (10.1).
16. Extra deck + **one** calling system from `suggestion-style.md` (10.2).
17. Rematch / best-of-three (1.4, 1.5).

### 14.2 Acceptance tests (verifiable, not vibes)

- **Phases:** a summon is refused in Battle, an attack is refused in Main 1, and
  Shield Wall moves the game to Main 2 (`tests/sim.js` covers all three).
- **Hidden info:** with two tabs, the guest never receives `id` values for the
  host's hand, deck or set cards (`tests/lan.js` covers this; re-run after any
  profile change, since names are public but cards are not).
- **Animation budget:** a full attack from click to unlocked UI is at most
  1000 ms at normal speed, 500 ms at fast, and 0 ms when animations are off.
- **No motion:** with `prefers-reduced-motion: reduce` nothing moves further
  than 2 px and no animation runs longer than 120 ms.
- **Contrast:** a small script asserts every text/background pair is at least
  4.5:1 across all three themes.
- **Sound:** no audio node lives past 600 ms, master gain stays at or below 1.0,
  and muting silences every voice within 100 ms.
- **Performance:** 60 fps during an attack on a mid-range phone, JS at most
  70 KB gzipped, and no listener growth after 20 renders.
- **Curation:** the banned-term audit keeps passing and every new card's art is
  silhouette-only.

### 14.3 What not to add

- **No music, no chant, no ambient bed.** Sound effects only, per the brief.
- **No loot boxes, card packs, currencies, energy timers or "open a pack"
  animations** — those are gambling-shaped mechanics.
- **No betting, wagering or stakes**, including "ranked points".
- **No divination aesthetics:** no crystal balls, tarot, horoscope wheels,
  talismans, "luck" meters or "fate" systems.
- **No chance-based costs** (no "flip a coin to call a monster").
- **No accounts, cloud sync or public leaderboards.** The LAN server stays
  in-memory.
- **No spectator mode** during a live duel: it would hand a third device the
  unredacted state.
- **No faces, deities, prophets, angels, jinn or religious symbols** in art or
  naming, and no "sacrifice / tribute / release / ritual / soul" framing in any
  new mechanic.
- **No chat.** Cosmetic emotes only.
- **Nothing that fails the §0 checklist**, however small — a button label, a
  sound, a badge name or a decoration counts as content.

---

## 15. Where each change lands in the code

| Area | Files |
|---|---|
| Profiles, settings, deck builder | new `js/profile.js`, `js/settings.js`, `js/decks.js`; hooks in `js/ui.js` |
| Inspect panel, glossary, foresight | `js/ui.js` (`renderContext`, `renderActionBar`, new `renderPreview`), `css/style.css` |
| Choreography + draw FX | `js/ui.js` (`playEvents`, `#fx-layer`), `css/style.css` keyframes |
| Sound | new `js/sfx.js`, one line in `index.html` |
| Frames, art, themes | `js/cards.js` (art map), `css/style.css` (tokens), `index.html` (`data-theme`) |
| Phases / extra deck rules | `js/engine.js`, `js/ai.js`, `server.js` (one action per system), `tests/*` |
| Deck/extra piles in the scoreboard | `index.html`, `js/ui.js` (`render`, `updateSide`) |

Keep the order of the `<script>` tags: cards → engine → ai → net → sfx →
profile/settings → ui. Anything the UI needs at boot must load before `ui.js`.

---

## 16. The five changes with the biggest payoff

If only five things get done, do these:

1. **Attack choreography** (4.1) — the game's whole "duel" feeling lives here.
2. **Inspect panel + foresight** (3) — removes the "I cannot read my own cards"
   wall, especially in the hand.
3. **Phase ribbon polish + legal/illegal cues** (1.1, 5) — the rules stop being
   a surprise.
4. **Sound effects** (7) — 150 lines of synthesis changes the perceived quality
   more than any other single change.
5. **Draw flight + hand FLIP** (6) — makes the cards feel like objects.
