# Al-Rimal Duel — new ways to call monsters

Design notes. **Status:** **all seven systems are implemented** in the build (engine, UI, AI,
LAN actions and tests). The rollout order below is kept as the record of how they
went in, not as a to-do list. The current build has **no summoning cost at all**: any monster in hand
is one deployment (or one face-down set) per turn, and the sacrifice/tribute
mechanic has been removed completely.

These seven systems add depth back **without ever asking a player to give up a
monster**: every one of them either uses a board *condition*, or keeps the
materials on the table, or gives them back. They borrow the *feel* of
Synchro/XYZ (level math, stacked materials, extra-deck bosses) while staying
inside the curation rules: no gods, no shirk, no magic, no gambling, no
sacrifice, no "soul" or "ritual" framing.

Terminology used here: **call** = bring a monster to the field, **materials** =
the cards a call is built from, **marks** = counters, **stack** = cards kept
under a monster.

---

## 1. Caravan Line — call by matching the board

**Feel:** Synchro's "you need the right materials on the field", but nothing
leaves the field.

> **Rule.** Once per turn, if you control **two or more monsters that share an
> Attribute** (EARTH, WIND, FIRE, WATER, LIGHT), you may call one monster from
> your hand whose Attribute matches, into a free monster zone. This call is
> **in addition** to your normal deployment.
>
> The two matching monsters stay exactly where they are. They simply cannot
> attack during the turn you use the line (they are "on the caravan").

**Why it works:** it rewards the thing players already do (building a board of
one Attribute) and creates a real decision — attack with both small monsters, or
bring out a big one and skip those attacks.

**Card hooks:** 7–10 boss monsters with a printed Attribute line, plus two or
three "line" monsters that gain an effect when called this way.

**Engine work:** one new action `callByLine(side, handIndex, zone)` that checks
`countAttribute(side, attr) >= 2`, sets `hasCalledLine`, and marks the two
material monsters `cannotAttackTurn = turn`. No new state beyond a per-turn flag.

**Curation check:** "caravan" is trade and travel; no cost, no offering.

**Balance:** strongest of the six, so it costs two attacks. If it proves too
strong, require *exactly* two matching monsters and forbid calling a level 7+
this way on the first two turns.

---

## 2. Load Stack — the XYZ idea, materials kept

**Feel:** XYZ's "materials go under the card", except they are **not destroyed** —
they are cargo.

> **Rule.** Two monsters you control with the **same Level** may be stacked into
> one zone: place one on top of the other. The top card keeps its stats and gains
> the **Load** keyword; the card underneath is its **cargo**.
>
> - Stacking is a free action, once per turn, in a Main Phase.
> - The stacked monster may spend its cargo for an effect (for example: *"spend
>   the cargo: destroy 1 Defense Position monster"*).
> - When a stacked monster leaves the field, the **cargo is not destroyed** — it
>   is redeployed in Defense Position in a free zone, or returned to your hand if
>   there is no room.
> - A stacked monster may be unstacked in a Main Phase (split into two monsters
>   again), as long as there is a free zone.

**Why it works:** it gives the "combo into a bigger monster" fantasy with no
permanent loss, so a bad stack never ruins a board. It also makes deck slots
matter: a stack needs two copies of the same Level.

**Card hooks:** 4–6 monsters with a *spend cargo* effect. Level 4 is the natural
sweet spot (the starter deck already runs pairs of level-4 monsters).

**Engine work:** the monster object gains `cargo: [monster]` and `stacked: true`.
`destroyMonster` checks `cargo` and redeploys it. UI needs a small stack badge
("×2") and a "Spend cargo / Split stack" entry in the option menu.

**Curation check:** physical bundling of a load; nothing is offered or destroyed.

**Balance:** spend-cargo effects should be once per stack, and stacks cannot
attack the turn they are formed.

---

## 3. Balance Call — level arithmetic without losing the pieces

**Feel:** Synchro's arithmetic (2 + 3 = 5), with the materials left standing.

> **Rule.** Once per turn, in a Main Phase, if the **sum of the Levels of two of
> your monsters equals the Level of a monster in your hand**, you may call that
> monster into a free zone.
>
> Both partners stay on the field but become **balanced**: they cannot attack or
> change position until your next turn. You may not use the same pair twice in a
> turn.

**Why it works:** it makes the Levels printed on every card matter, and it is a
genuine puzzle each turn: which pair adds up to the boss I am holding?

**Card hooks:** high-Level monsters become the payoff, and a couple of
"balancer" monsters that may count as Level 1 or 2 for the call.

**Engine work:** `callByBalance(side, handIndex, zone, a, b)` validating the sum
against `CARDS[hand].level`; the two partners get `balancedTurn = turn`.

**Curation check:** pure arithmetic, no symbolism.

**Balance:** the "cannot attack" penalty keeps it honest. If it still outclasses
the Caravan Line, restrict it to Level 5–6 bosses.

---

## 4. Beacon Call — earn it by playing well

**Feel:** the modern "counter" summon, but counters come from survival, not from
sending cards away.

> **Rule.** Your side collects **beacon marks** (max 3):
> - +1 when one of your monsters survives being attacked,
> - +1 when a monster you control destroys a monster by battle,
> - +1 when a Technique you activate resolves.
>
> Spend **3 marks** to call one **Beacon monster** from your hand for free, at
> any time on your turn — including the Battle Phase.

**Why it works:** it rewards good play instead of deck luck, it gives a comeback
route after a bad board, and it makes Techniques worth holding.

**Card hooks:** 3–4 Beacon monsters with slightly pushed stats (they cost marks
plus a card). Marks are also a natural place to hang "if you have 2+ marks"
passive effects.

**Engine work:** `state.marks = { player: 0, ai: 0 }`, incremented inside
`attack()` resolution and `applyTechnique()`; new action `callBeacon(...)` that
requires `marks >= 3` and does **not** use the normal deployment slot.

**Curation check:** "beacon" is a light on a road; no oaths, no invocation.

**Balance:** cap at 3, and only one Beacon call per turn. Marks do not reset on
your opponent's turn, only when spent.

---

## 5. Lane Route — positional calling

**Feel:** field-position strategy, closer to a board game than a card combo.

> **Rule.** Each monster zone is a **lane**. When a monster you control attacks
> down its lane and the attack resolves, that lane gains **+1 route**. If the
> attacked monster is destroyed, +2 instead.
>
> A lane with **3 route points** may call one monster from your hand into that
> lane during your next Main Phase, free, in addition to your deployment. Route
> points then reset that lane to 0. Route lives on the lane, not the monster, so
> losing the monster keeps the progress.

**Why it works:** it turns the three zones into three separate projects and makes
attacking a strategic choice rather than a pure damage race.

**Card hooks:** "route" monsters with bonuses in their own lane ("+400 ATK while
in a lane with 2+ route").

**Engine work:** `state.routes = { player: [0,0,0], ai: [0,0,0] }`, updated inside
`attack()`; new action `callByRoute(side, handIndex, zone)`.

**Curation check:** roads and travel; no symbolism.

**Balance:** needs a visible lane progress bar (three pips under each zone), or
players will not track it.

---

## 6. Growth — upgrade a monster you already have

**Feel:** the "level-up" summon from the anime games.

> **Rule.** A monster you control that has **survived one full turn** (it was on
> the field at the start of this turn) may be **upgraded**: call the evolution
> named in its text from your hand into the same zone. The base monster slides
> **under** the new card as cargo (same stack rule as system 2), so it is kept,
> not lost.
>
> The upgrade cannot attack the turn it appears.

**Why it works:** it gives every mid-size monster a long-term plan, and it makes
"surviving a turn" meaningful without adding counters.

**Card hooks:** 5–6 evolution pairs, e.g. *Desert Scout → Saber Captain*,
*Sand Golem → Mountain Titan*. Each base card gets a single line:
*"Upgrade: call Mountain Titan from your hand over this card."*

**Engine work:** reuse the `cargo` field from system 2 plus a `deployedTurn`
check; new action `upgradeMonster(side, zone, handIndex)`.

**Curation check:** growth and training, no metamorphosis or soul themes.

**Balance:** the hand cost is already the cost; do not allow it during the Battle
Phase.

---

## 7. Exchange (optional, replaces "fusion" thinking)

> **Rule.** In a Main Phase, put **two cards from your hand** on the **bottom of
> your deck** to call one monster from your hand whose Level equals their
> combined Level. Uses your deployment for the turn.

This gives a "combine two cards into one" craft without a Fusion deck and
without touching the board. It is deliberately the *weakest* of the seven: the
cards are not lost (they cycle back), but the tempo cost is real.

**Curation check:** trade and barter.

---

## How they fit together

| System | Cost to the player | Material fate | Best for |
|---|---|---|---|
| Caravan Line | two monsters cannot attack | stay on field | mid-game board payoffs |
| Load Stack | two monsters share a zone | kept as cargo | combo monsters, level pairs |
| Balance Call | two monsters cannot attack/switch | stay on field | level math, boss calls |
| Beacon Call | 3 marks + the card | none | comebacks, Technique play |
| Lane Route | lane progress resets | none | positional play |
| Growth | the card + one turn of survival | base becomes cargo | long games, evolutions |
| Exchange | two hand cards + deployment | return to deck bottom | flexible consistency |

**Recommended rollout order:** Load Stack first (biggest novelty per line of
code, uses existing level pairs), then Caravan Line (one rule, instantly
readable), then Beacon Call, then Growth, then Lane Route and Exchange.

Do **not** ship all seven at once — with 3 zones and 6000 LP, two systems at a
time is plenty. Every system above is a *condition*, never a payment in
monsters, so nothing in the game asks the player to give a card up.

---

## Implementation notes (shared)

- All of these are engine-side rules, so the LAN server stays authoritative for
  free: add one action type per system in `server.js` (`applyAction`) and one UI
  branch in `js/ui.js` (`renderActionBar` shows the new option when it is legal).
- Reuse the existing pattern: `validateX(...)` returns an error string,
  `x(...)` returns `{ ok: true }` and emits an event; the UI plays the event.
- Add one line to the phase gate in each validator: calls belong to a Main
  Phase, except the Beacon call.
- Tests: extend `tests/sim.js` with one positive and one negative case per
  system, and keep the 300-game simulation passing — the AI needs a `choose*`
  branch per system, otherwise it will simply ignore them.
- Card text must stay inside the banned-term audit in `tests/sim.js` (no
  "sacrifice", "tribute", "release", "ritual", "soul", "spell", "trap").

## Naming and curation

- No deities, no invocation, no "soul"/"spirit" language: a called monster is
  cargo, a partner, or a beacon — never an offering.
- No chance-based costs (coin flips, dice): every system above is decided by
  board state.
- Arabic-flavoured names that stay neutral: *Caravan Line*, *Load Stack*,
  *Balance Call*, *Beacon Call*, *Lane Route*, *Growth*, *Exchange*.
- If you want card names for future bosses: *Sandwright*, *Caravan Master*,
  *Lane Warden*, *Dune Surveyor*, *Cargo Hauler*, *Roadkeeper*, *Mizan Herald* —
  all trade, travel and craft imagery, no religious claims.
