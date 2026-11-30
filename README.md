# Al-Rimal Duel

A small, self-contained card duel in the spirit of Yu-Gi-Oh!, built with a
curated card pool that avoids **shirk**, **haram** themes, and anything that
conflicts with **tawhid** (the oneness of Allah). *Rimal* means the balance —
the duel is about trading attack against defence, and keeping both sides honest.

- Pure HTML/CSS/JavaScript for the game. No build step, no dependencies.
- Original rules text, original names, and abstract silhouette art.
- No Konami assets, card images, or trademarks are used.
- Three ways to play from one main menu: **Play solo** against a heuristic AI,
  **local multiplayer** (two players passing one device, or two devices on your
  local network), plus **Deck building** and **Settings**. The original mode
  list was: play offline against a heuristic AI, or **two players, each on
  their own device, over your local network**.
- A board laid out like a playmat (references `ill.svg` and `board-v5.svg`):
  opponent bar at the top, your hand at the bottom, **five lanes per row**, and
  **pile docks standing away from
  the card rows** with a clear gap (Deck and Archive on one side, Extra on the
  other; the hand is the fan along the near edge, with no pile square of its
  own). Each side's back row sits on the outside and its monster row faces the
  middle. On a laptop the mat is drawn in perspective (the far rows
  are narrower and the near rows wider); on a phone it folds flat. The layout
  maths live in `js/board-layout.js` and the board skin in `css/board.css`;
  `docs/board-decisions.md` records the constraints and every deviation.
- The two **Extra Monster Zones** sit **between the two sides**, on the centre
  band: one just left of the centre line for the opponent, one just right of it
  for you, each in amber monster-lane styling and each usable by its owner
  only. The **phase stepper** has a **box of its own, set in parallel with the
  field**: a slanted panel drawn in the field's SVG, a few pixels clear of the
  mat's left edge and running down it at the same angle, so it reads as a panel
  alongside the board. The four steps — **Draw · Main · Battle · Main 2** — sit
  inside it in a diagonal staircase that tracks the edge, with a badge counter at
  its head, a bright stripe on the phases already behind you and a dashed rim on
  the one you can advance to. The strip is drawn as wide as the left gutter
  allows, and **the position of every row is computed from the strip's own slant**
  in `js/board.js`, so a pill can never creep out of the panel and onto the mat.
  Below 1000 px the steps become a strip above the field. The pile docks follow the mat's own design: the player's
  Archive and Deck on the right, the Extra Deck beside the Extra Zone (the
  opponent's are the 180° mirror), and every dock prints its card count next to
  its name. An empty Extra Zone keeps a dashed amber rim and **carries no writing
  of its own** — not a label, not a count: the Extra Deck dock beside the field
  states the number, and the rim pulses when you can call from it.
- **On a phone** the board folds flat and the column folds away, but the two
  things a small screen needs most stay in reach: the **"what to do now" strip
  sits directly above the board**, and **السجل** in the floating button pair opens
  the same duel log as a scrolling sheet. The card reader still appears as a
  bottom sheet when a card is tapped.
- **Cards keep their own 5:7 shape on the field.** A lane is wider than it is
  tall, so a card stands upright in the middle of it, and a card in **Defense
  Position lies on its side** inside that same lane — face-up or still hidden.
  The turn is the only thing that marks the position, and that is the reading a
  duel needs at a glance.
- **Each kind of card has its own face.** The design lives in
  `css/card-identity.css` and everything is sized in `cqw`, so a 54 px lane card
  and a 166 px reader card are the same drawing:
  - **Monsters** wear their race's frame across the **whole face** — the race
    colour runs around the nameplate and the art, closed by a 2 px race border —
    with an **attribute spine** down the leading edge (the spine takes the
    attribute's colour), a coloured gem with a simple shape rather than a Latin
    letter, level pips, and art lit from the attribute. A **parchment text box**
    is inset at the foot so the numbers keep their dark ink on every frame colour.
  - **Techniques** are emerald with a **double rim**, a woven art texture and a
    green caption band.
  - **Responses** are bronze with a **dashed set rim** and a brown caption band.
  - **Extra Deck monsters** are gold-and-steel with an **iridescent double rim**,
    foil art, a **✦ corner star** and a *الرف الإضافي* chip, so they never read as
    a main-deck monster.
  Names sit on a plate, the foot has its own hairline, and the type is legible
  before the text because the frame, rim and band carry it.
- **Each race wears its own frame.** Kind says what a card does; race says what
  it is. Ten races, ten frame materials borrowed from the classic game's colour
  language, all in `css/card-identity.css` and all sized in `cqw`:
  - **Warrior** orange (Effect frame) with plate lines and a shield seal;
    **Beast** yellow (Normal frame) with fur grain and a triple claw;
    **Machine** dark blue (Link frame) with a circuit lattice and a hex housing;
    **Plant** green with spore light and a sprout; **Rock** silver with brushed
    strata and a cut gem; **Aqua** blue (Ritual frame) with concentric ripples
    and a wave; **Winged Beast** ivory white (Synchro frame) with a broad sheen
    and a swept wing; **Reptile** purple (Fusion frame) with a scale vortex;
    **Insect** pink with chitin dots and a carapace; **Pyro** black (Xyz frame)
    with a diamond grain over a buried ember.
  - The ten are ten distinct frame colours — orange, yellow, dark blue, green,
    silver, blue, ivory, purple, pink, black — and no two read the same at lane
    size. The closest pair in the palette is still about 21 CIEDE2000 apart, and
    every race also differs in art texture and seal.
  - The race shows across the whole face: the **card body and its 2 px border**,
    the **nameplate** (the bare race colour, not a white veil, with the ink
    flipped per race — dark on the light frames, light on the deep ones), a
    **band of the frame colour around the art window**, and a **stamped seal** in
    the corner of the art. The art backdrop is tinted and textured per race; the
    **attribute spine and gem are untouched**, so kind, race and attribute stay
    three separate readings. White and black frames get a hairline edge so they
    keep their shape against parchment and table. Bosses add a gold rim, a gold
    art inset and a gold underline to the nameplate while keeping the race body.
  - Seals are original abstract paths, not emoji, letters or borrowed marks, and
    the seal is framed as a seal so it never reads as a second creature.
- **A card's arrival is its kind and its race.** A called monster **rises in its
  attribute's light**; a Technique **sweeps in** with a band of light crossing
  it; a card set face-down **drops and flips** in bronze; an Extra Deck call
  **lands hard** with a gold burst and a second ring. On top of that, each race
  lands the way it moves, in three beats — anticipation, arrival, settle — so
  the entrance reads even at lane size: the warrior **charges** in, the beast
  **pounces**, the machine **drops and locks**, the plant **grows**, the rock
  **falls and rebounds**, the water **rises**, the wing **swoops**, the reptile
  **slithers**, the insect **skitters**, the flame **ignites** — and the race's
  seal blooms behind it in the race's ink, and the race-coloured rim lights up
  for a beat (`frameIgnite`) as the card settles. Each entrance also flashes the
  lane in the attribute's colour (`--fx-color`), and the effect is a moment — the
  class clears itself after 900 ms so a later render cannot replay or freeze it.
  Every
  entrance is built on `translate`/`scale`/`rotate` rather than `transform`, so a
  Defense card keeps its sideways rotation when the animation ends, and all of it
  bows out under reduced motion. A face-down set never shows its race: the seal
  and the race entrance are skipped when the card has no face.
- Dark-blue board with a cyan seam between the fields, red-tinted lanes on the
  far side and blue-tinted lanes on yours, a segmented LP bar beside each
  duelist. Both duelist plates sit **inside the board's own frame**, zig-zagged
  on opposite corners: the smaller opponent plate **top-left**, your larger
  plate **bottom-right**, clear of the mat and of your fanned hand. The card
  inspector is **inside the same frame** on the right, at ¾ of its earlier
  width so the board gets the room. That column is never a mostly-empty slot:
  under the card reader sits a **table summary** (what each side still holds —
  monsters, set Responses, hand, deck, Extra Deck, Archive — plus the moves you
  still have this turn: deploy, set, stack, extra call, Beacon), and under that
  the **last lines of the duel log** stay in view, ending with a quiet *end of
  log* rule. The full log, with its colours, folds behind an **Events** button in
  that panel's header, and the button grows a dot when something new happens.
  The field and that column sit as one centred group so the spare width is
  shared between the frame's two ends; **the column is capped to the field's own
  height**, so inspecting a card can never push the board down mid-duel, and
  **the field leaves room for the column** — at 1000–1200 px the frame used to
  wrap the column underneath and grow taller than the window; it stays one row
  and the whole duel fits. On a
  short window the frame is centred vertically rather than pinned under the
  header. Your hand cards are large enough to read at a glance. The field
  itself is sized to fill the frame — about **1.2–1.3×** the earlier size,
  depending on the window's shape — so on a short window the page scrolls to
  reach your hand and the End Turn bar rather than shrinking the board. Set
  monsters and set Responses can be hovered to check their text without
  flipping them.
- Tap a card and its options open next to it: deploy in Attack, set in Defense,
  declare an attack, attack directly, switch position, or activate.
- Tap the **Archive** or **Extra Deck** dock to look through it, on **either
  side** of the table — your opponent's record is as open as your own. The Deck
  dock stays shut: its order is the one thing a player must not be able to read.
- Set Responses never fire on their own. They raise a window and you decide.

## Run it

```powershell
cd Rimal-duel
node server.js
```

The server prints the addresses it is listening on:

```
  Al-Rimal Duel server

    this device : http://localhost:8123/
    other device: http://192.168.1.138:8123/   <- open this on the second device
```

Open the "other device" address on both phones/laptops (they must be on the
same Wi-Fi). `node server.js 9000` or `PORT=9000` changes the port.

You can still open `index.html` directly for single-device play against the AI.
Two-device play needs the server, because that is what carries the game between
the two browsers.

## Modes

When the page loads you get the **main menu**: five cards, with your record,
badge count and deck size along the bottom. **Settings** (themes, sound,
effects, profile), **Deck building** and **How to play** open straight from it,
and a duel's own header button — now labelled **Menu** — brings you back.

**How to play** is a scroll of the whole rule set — the goal, the four phases,
the table and its zones, the three ways a card reaches it, combat, the two decks,
a one-line summary of each of the seven systems, and what the Archive is. It is
reading only: nothing is bought or unlocked, and it opens before a single card is
dealt.

- **Play solo** — you (bottom) against the built-in opponent (top). Your hand
  stays visible, the opponent's hand stays hidden.
- **Local multiplayer → One device** — two players share the device. The board
  keeps one orientation and the plates read **Player 1** / **Player 2**; at every
  turn change a **Pass the device** screen covers the table until the new player
  taps **Ready**, and only the player to move has a face-up hand.
- **Local multiplayer → Two devices** — one device creates a room and shows a
  four-character code; the other device enters that code. Player 1 plays from
  the bottom of their screen, Player 2 from the bottom of theirs, and each
  device only ever holds its own hand.

### How two-device play stays fair

`server.js` runs the same rules engine as the browser and is the only authority:

- A new room waits until the second device joins, then the server deals.
- Every action is a request. The server validates it against the real state
  (turn ownership, summon limits, targets) and rejects anything illegal.
- Each browser receives a **state redacted for its own seat**: its own hand is
  real, the opponent's hand, deck order and face-down Responses are replaced by
  placeholders of the same size. Neither browser can see the other player's
  hidden cards, not even in devtools.
- The opponent's state arrives by long poll, so each side sees the other's
  moves animate as they happen.
- A reload rejoins the same seat (the room and seat token live in
  `sessionStorage`), so a dropped tab does not end the game.
- The server keeps rooms in memory and drops them after six idle hours.

Room codes and seating are per room, so several matches can run at once.

## How to play

- Both duelists start at **6000 LP** with a 40-card deck. The first duelist
  draws a 5-card hand; the second draws **6** and may deploy **twice** on their
  opening turn, because going second is otherwise a real disadvantage.
- Each turn has phases, exactly like a duel game:
  **Draw → Main Phase 1 → Battle Phase → Main Phase 2 → End Turn.**
  You deploy and play cards in the Main Phases, attack only in the Battle
  Phase, and finish with **End Turn**.
- **One deployment or set per turn** (a face-down set counts as your one).
  The second duelist gets the one extra deployment described above.
- **5 monster zones**, an optional **Extra Zone** and **5 support zones** per
  side, so a full board is a real decision: five lanes to fill, a sixth seat in
  the middle band, and five spaces for set Responses. A called Extra Deck
  monster may go into **any empty monster zone** — the Extra Zone is a spare
  seat the game offers first, never a requirement.
- Every monster is deployed for free by its own condition — there is **no
  sacrifice, release or tribute cost** for any card. High-level monsters are
  simply one deployment, balanced by their size and by the deck's card count.
- A monster cannot attack the turn it is deployed, and **cannot be attacked on
  that turn either** — a fresh call survives at least one turn, so a single big
  monster cannot lock the board.
- **Load Stack.** Two face-up monsters you control with the **same Level** may
  share one zone, once per turn in a Main Phase: the card you keep on top holds
  the other as **cargo** (×2 badge). Nothing is given up — a stack cannot
  attack the turn it is formed, four monsters can *spend the cargo* for a printed
  effect, a stack can be split again, and when the top card leaves the field the
  cargo is redeployed in Defense Position (or returned to your hand if the board
  is full).
- **Exchange.** In a Main Phase, **two monsters from your hand** can be put on
  the **bottom of your deck** to call a monster from hand whose Level equals
  their combined Levels. The traded cards are not lost — they cycle back — but
  the exchange **uses your deployment** for the turn, so it is a tempo trade,
  not a free call.
- **Lane Route.** Each monster zone is a **lane** with its own route meter (three
  pips under the lane). Attacking **down your own lane** adds **+1 route**, or
  **+2** when that attack destroys the monster in it. Three points let that lane
  call a monster from your hand for free, once per turn, in addition to your
  deployment — and the lane resets to zero. The route belongs to the lane, so
  losing the monster in it keeps the progress.
- **Balance Call.** Once per turn, in a Main Phase, **two of your face-up
  monsters whose Levels add up to a monster in your hand** may call that monster
  into a free zone. Both partners stay exactly where they are, but they cannot
  attack or change position until your next turn — the price is their turn, not
  their lives. Like a Caravan call, it does not spend your deployment.
- **Growth.** Six monsters name an **evolution** in their text (*Desert Scout →
  Saber Captain*, *Sand Golem → Mountain Titan*, *Copper Falcon → Storm Roc*,
  *Iron Sentry → Steel Colossus*, *Canyon Ram → Grand Dune Wyrm*, *Palm Guardian →
  Cedar Giant*). If the base monster **survived a full turn**, a Main Phase can
  call that evolution from your hand into the **same zone** — the base card slides
  under it as cargo, so it is kept, not lost. The upgrade cannot attack the turn
  it appears, and the hand card is the whole cost.
- **Beacon marks.** You earn one mark (max **3**) when a monster you control
  **destroys one in battle**, when one of your monsters **survives being
  attacked**, and when a **Technique you activate resolves**. Three marks call
  one **Beacon monster** from your hand for free — in addition to your
  deployment and at any point of your own turn, the Battle Phase included. The
  marks are shown as three pips on each duelist plate and are only spent by a
  call.
- **Caravan Line.** Once per turn, if **two of your monsters share an Attribute**,
  you may call a monster from your hand with that Attribute into a free zone —
  **in addition to** your deployment. The matching monsters stay on the field but
  cannot attack that turn: they are on the caravan.
- If your opponent controls a monster, you must attack a monster, unless a card
  says otherwise (*Open Road*). **Only one monster may attack directly each
  turn**, so an empty field costs LP steadily rather than in one blow.
- **Battle:** ATK vs ATK — the lower monster is destroyed and the difference is
  dealt as damage. ATK vs DEF — if ATK is higher, the defender is destroyed (no
  damage unless the attacker has *Piercing*); if ATK is lower, the attacker's
  controller takes the difference.
- **Win** by reducing your opponent to 0 LP or making them unable to draw.

### Controls

Everything is played by clicking or tapping. **Tap a card and its options open
right next to it** — a small menu anchored to that card, so nothing sits between
your hand and the board, and the menu is clamped to the window so it never opens
off the edge of a phone. The phase tracker sits in **a box parallel to the field's left
edge** and reads **Draw · Main · Battle · Main 2**; the next step is clickable.

It is playable from the keyboard too: hand cards, lanes, pile docks and the phase
steps take focus, carry a spoken name, and answer **Enter** or **Space** exactly
like a tap. **Escape** closes a card menu, a pile record, the log sheet or your
current selection.

A pending Response is a decision, not a free move: the prompt sits over the
middle of the field — clear of your hand — and nothing else on the table can be
played until you answer it. In a one-device duel the player holding the device
answers for whichever seat owns the window.

| Want to… | Do this |
|---|---|
| Read a card | Tap any card in hand or on the field — the **Card info** panel shows its text and whether you can play it right now. Where the window is too narrow for that column it appears as a sheet (docked right on a tablet, along the bottom on a phone); tap the sheet to dismiss it. |
| Check the state of the table | The **table summary** under the card reader lists both sides' monsters, set Responses, hand, deck, Extra Deck and Archive, and the **available now** chips say which moves this turn still has (deploy, set a Response, stack, extra call, Beacon). |
| Deploy a monster | Tap it in your hand, choose **⚔ Deploy in Attack Position** or **▣ Set in Defense (face-down)**, then tap a glowing monster zone. |
| Set a Response | Tap it in your hand, then tap a glowing support zone. |
| Activate a Technique | Tap it in your hand and choose **Activate**. If it needs a target, the legal cards glow red — tap one, or **Cancel**. |
| Attack | In the Battle Phase, tap your monster and choose **Declare Attack**, then tap a red target. |
| Attack directly | Tap your monster, then **Attack Directly** (only when the opponent has no monsters or a card allows it, and only one per turn). |
| Change battle position | Tap your monster, then **Switch to Defense / Attack Position** (or **Flip Face-up** for a set card). |
| Go to the next phase | The next step in the **phase box** that runs down beside the field (Draw / Main / Battle / Main 2). |
| End the turn | **End Turn**, the last button inside that same phase box. |
| Build a stack | Tap a monster, choose **Load another monster onto this…**, then tap a face-up partner of the same Level. |
| Spend or split a stack | Tap the stacked monster (marked **×2**), then **Spend the cargo** or **Split the stack**. |
| Call along the Caravan Line | Tap a monster in hand and choose **Call along the Caravan Line (free)** — offered when two of your monsters already share its Attribute. |
| Call a Beacon monster | With three gold pips under your life points, tap a Beacon monster in hand and choose **Call as a Beacon (3 marks)**, then pick a free zone. |
| Exchange a hand | Tap a monster in hand, choose **Exchange: trade two cards for it**, tap the two monsters whose Levels add up (or take the only legal pair), then pick a zone. |
| Use a lane | Fill a lane's three pips by attacking down it, then tap a monster in hand and choose **Call down Lane N** — the free call lands in that lane and resets it. |
| Call by Balance | Tap a monster in hand that **two of your monsters' Levels add up to**, choose **Call by Balance**, then click the two partners and a free zone. |
| Upgrade a monster | Tap a monster that has lasted a turn while its named evolution is in hand, and choose **Upgrade into …** — the base card stays on the field as cargo. |
| Inspect a card | Hover it (or touch it on a phone). The board's info panel shows the card, its text, and a line telling you whether you can play it right now. |
| Read the duel log | The last few lines are always in the column; **Events** in the card-info header opens the whole record, and the button shows a dot when new lines arrive while it is closed. Phones reach the same record through **السجل** in the floating button pair. |
| Restart or leave | **Menu** beside **Events** in that header (phones get it as a floating button). |
| Look through the Archive or Extra Deck | Tap that dock, on either side of the table. The **Deck** dock is deliberately shut and says so when tapped: its order is the one thing a player must not read. |
| Check life points | Each duelist plate is on the board itself: the opponent's in the **top-left** corner, yours in the **bottom-right**. |
| Call an Extra Deck monster | Tap any empty monster zone (or the **EXTRA** seat); every card in the Extra Deck lists its condition and is only clickable when that condition is true. Pick the card, then the lane to call it into. |
| Answer a Response trigger | When one of your set cards can answer something, a prompt appears at the bottom: **Activate** or **Hold**. Nothing fires on its own. |
| See how an attack will end | With an attacker picked, every enemy monster shows its predicted result — `breaks it`, `break -600`, `both fall`, `lose 400 LP`, or `face-down`. |
| Change your name, emblem, theme, sound or speed | The **gear** button in the top-right tool row. |
| Choose your deck | **Gear → Edit deck.** Pick 40 cards and 4 Extra Deck calls. Saved on this device; it applies to your next duel. |

Selected cards are ringed in gold; legal targets pulse red with a crosshair
badge. A monster can only be clicked for its options — the menu tells you when
it was just deployed or already changed position.

### Card categories

| This game | Equivalent idea | Notes |
|---|---|---|
| Monster | Monster | Warriors, beasts, machines, plants, rocks, aquatics, birds, reptiles, insects, pyromorphs, thunder |
| Technique | Spell | Renamed to avoid "magic/sorcery" framing |
| Response | Trap | Face-down; it **offers** to answer when its condition occurs, and its owner decides |
| Phase | Phase | Main 1 → Battle → Main 2, as in a duel game |
| Archive | Graveyard | A discard pile, no necromancy themes |

Techniques resolve as soon as they are played. **Nothing activates on its own.**
A set Response opens a window when its trigger happens (attack declared, big
monster deployed, battle damage, your monster destroyed, an opposing Technique)
and its owner chooses **Activate** or **Hold** — holding keeps the card set for
later. While a window is open the other player waits, and no other action is
accepted. The AI never sees your face-down cards, and in two-device play neither
player receives the other's.

**All seven systems from `suggestion-style.md`** — Load Stack, Caravan Line,
Beacon Call, Balance Call, Lane Route, Growth and Exchange — are in the build. All three
are *conditions*, never payments in monsters: a stack keeps its cargo through
anything except being spent on purpose, a caravan call costs two attacks for one
turn, and marks are earned by playing well rather than by discarding anything.
Lamp Keeper, Signal Tower and Road Marshal are the Beacon monsters.

**Extra Deck.** Four heavy monsters live in a separate 4-card Extra Deck and are
called when their condition is true — two Earth monsters, outnumbered on the
field, five cards or fewer in hand, low LP, or an empty enemy field. Pick the
card and the board lights every empty monster zone, the middle **Extra Zone**
included: the call lands in the lane you choose. A call uses your deployment for
the turn. Nothing is paid for it: no sacrifice, no discard, no points. Extra deck
cards read like every other monster card, with level, **ATK and DEF** printed on
the face wherever they appear.

## Curation: what was excluded and why

The owner's conditions are absolute: the game **must not contain any haram, any
shirk, or any polytheism, and nothing that contradicts monotheism (tawhid),
Islamic rules, or Islamic sharia.** If a feature conflicts, the feature is
removed, not the rule. The full checklist is in `improvements.md` section 0.

The pool is a good-faith effort, not a religious verdict. The rules applied:

| Excluded | Reason |
|---|---|
| Gods, demigods, "god cards", divine monsters | Violates tawhid — no created thing shares divinity |
| Idols, altars, shrines, talismans, amulets, invocation of the dead/saints | Shirk |
| Magic, sorcery, witchcraft, curses, hexes | Sihr is haram |
| Fortune-telling, astrology, divination, "destiny" mechanics | Haram / shirk-adjacent |
| Demons, devils, jinn, genies, Satanic imagery | Shirk-adjacent and glorifies evil |
| Angels or prophets as playable cards | Not depicted or turned into game pieces |
| Undead, zombies, necromancy, soul-stealing | Disrespectful to the dead; occult framing |
| Alcohol, wine, gambling, dice, interest/riba themes | Explicitly haram |
| Pigs, dogs, and other impure animals | Avoided to be safe |
| Sexualized or suggestive art | Modesty |
| Crosses, pentagrams, trinity motifs, other religious symbols | Avoids misrepresenting or mocking religions |
| Human faces and detailed living beings in art | Silhouettes/emblems only, to sidestep the image debate |

Terminology was also adjusted: no "Spell", "Trap", "Graveyard", "Tribute",
"Release", "Ritual", "Fusion", or "Sacrifice". "Deploy" is used instead of
"Summon" to avoid any connotation of invoking a being, and no card ever asks
you to give up a monster to call another one.

### Full card list (54 cards)

**Normal monsters (17):** Desert Scout, Steppe Rider, Iron Sentry, Palm
Guardian, River Turtle, Sand Golem, Copper Falcon, Canyon Ram, Granite
Tortoise, Bronze Ox, Harbor Crane, Dune Lizard, Reed Warden, Beacon Beetle,
Spark Hare, Storm Kite, Kiln Golem.

**Beacon monsters (3):** Lamp Keeper, Signal Tower, Road Marshal — pushed stats,
called from the hand by spending three beacon marks.

**Effect monsters (9):** Caravan Guide (draw 1), Field Medic (gain 500 LP),
Saber Captain (+500 ATK when attacking), Silent Archer (piercing), Shield Bearer
(+300 DEF to others), Salvage Crane (draw when destroyed), Thorn Vines (weakens
attackers), Ember Smith (300 burn), Tidal Ram (turns a monster to Defense).

**Boss monsters (7):** Steel Colossus, Cedar Giant, Storm Roc (destroys a
defender), Sunforge Champion (team ATK boost), Mountain Titan (piercing),
Ironclad Fortress (cannot be destroyed by battle), Grand Dune Wyrm (500 burn).
They are one ordinary deployment, like every other monster.

**Techniques (11):** Swift Wind, Honed Blade, Iron Guard, Rally Cry, Supply
Caravan, Field Repair, Break Formation, Open Road, Restock, Sandstorm, Regroup
(returns a monster to your hand and draws 2 — nothing is sacrificed).

**Responses (7):** Shield Wall, Counter Strike, Warning Cry, Mirror Shield,
Supply Drop, Ambush, Rapid Response.

### Starter deck (40 cards, used by both sides)

```
2x Desert Scout        2x Lamp Keeper         2x Sand Golem
2x Bronze Ox           2x Copper Falcon       2x Caravan Guide
2x Canyon Ram          2x Field Medic         1x Granite Tortoise
1x Saber Captain       1x Silent Archer       1x Shield Bearer
1x Ember Smith         1x Tidal Ram           1x Steel Colossus
1x Cedar Giant         1x Mountain Titan      1x Swift Wind
1x Honed Blade         1x Iron Guard          1x Supply Caravan
1x Field Repair        1x Break Formation     1x Open Road
1x Sandstorm           1x Shield Wall         1x Counter Strike
1x Warning Cry         1x Mirror Shield       1x Supply Drop
1x Ambush              1x Rapid Response
```

## Deck builder

The main menu's **Deck building** card (or the gear button's **Edit deck**)
opens a binder rather than a list. The whole collection sits in a scrolling grid
of card faces — art, name, level and **ATK/DEF** — and the row above it carries
a **name search** (it folds Arabic alef forms, taa marbuta and diacritics, so
"صقر" finds "صقر النخيل" however it is typed) and filters for **all / monsters /
techniques / responses / Extra Deck**. A tile's **+** button adds one copy,
double-clicking does the same, and clicking the tile itself opens the **reading
panel**: full text, stats and buttons to add or remove. The other pane lists the
deck you are building, sorted, with ATK/DEF, a count and a **minus** button per
card, and the Extra Deck in its own dashed section.

The rules are checked as you go — exactly **40 cards**, at most **3 copies** of
one card, and exactly **4 Extra Deck** cards, each of which must be an Extra Deck
call. The **Save deck** button stays disabled until the deck is legal, and a full
deck answers with a plain sentence instead of silently swallowing the click.

Nothing is bought, opened, unlocked or randomised: there are no packs, no
points and no currency. You are choosing from cards you already have. The deck
is stored in `localStorage` (`alrimal.prefs`) and used the next time you start a
duel; **Use the starter deck** puts the original 40 back. The AI keeps playing
the starter deck, so a custom deck is your side only.

## One-device duels

**Local multiplayer → One device** runs both sides on one table with no AI in
the loop. The engine already treats both sides symmetrically, so the mode adds
only three things: which side counts as "human" (the side to move), a **Pass
the device** cover shown whenever the turn changes hands, and no automatic turn
for the opponent. Hands render from `isHuman(side)`, so the hidden information
really is hidden between turns, and the ready screen resets it. Both players
use the deck saved in the deck builder.

## Language

The interface is **Arabic**: `<html lang="ar" dir="rtl">`, every menu, hint,
toast, dialog, board label and every card name and text is Arabic, and the duel
log is written in Arabic by the rules engine itself rather than translated on
the way out. The game title **Al-Rimal Duel** is the one exception — it stays in
Latin script everywhere, including the browser tab.

Details worth knowing:

- **Digits stay Western** (1234, 40/40, 6000 LP). Arabic-Indic digits were
  rejected: they shrink awkwardly in the small card corners and read strangely
  beside `LP`.
- **Engine keys stay English.** `attribute`, `race`, `type` and the action names
  on the wire never changed, so the rules, the LAN protocol and the tests are
  untouched; only what is printed is Arabic (`RACE_AR` / `ATTR_AR` in `js/ui.js`).
- **Logs use a third-person narrator.** Arabic second person cannot take a
  third-person verb, so `Duel.prototype.who()` prints اللاعب / الخصم / اللاعب 1
  whatever the plate says. That keeps every log line grammatical.
- **The board is not mirrored.** The table is a fixed perspective drawing, so
  `.table.bd` keeps `direction: ltr` for its column order while the text inside
  it runs RTL. The sidebar therefore stays on the right.
- **No letter-spacing and no uppercasing** on Arabic text: tracking breaks a
  connected script. The Latin brand keeps both.

## Animations

The board is animated from the engine's event stream, so the same effects run
for both players in two-device play. Every effect is drawn into a dedicated
layer that covers the whole table.

- **Strike.** The attacking card itself lifts out of its lane, tilts and flies
  to its target with a fading afterimage behind it. Its home lane dims while it
  is away.
- **Cut.** A bright bar whips across the target, then a shockwave ring expands
  from the point of impact, embers drift up, the lane recoils and the table
  shakes.
- **Break.** A destroyed card bursts into seven shards that spin out of its
  lane and fall away.
- **Call.** A light pillar rises through the lane before the card lands, and a
  boss call gets a longer beat. The card then enters the way its race moves and
  the race seal blooms behind it, while the lane flashes in the card's
  attribute colour.
- **Damage.** The number floats off the score plate, the plate takes a punch,
  the bar drains, and a red vignette pulses when the hit is heavy.
- Cards are dealt into the opening hand one by one; a drawn card flies from the
  deck to the hand; a set card flips up; an activated Response flips out of its
  support zone; each turn announces itself in a banner.

All of it is CSS animation and the Web Animations API, driven by the same speed
setting (Normal / Fast / Calm / Minimal) and switched off by
`prefers-reduced-motion` or the Minimal setting.

## Sound

Short effects only, synthesised live with WebAudio — no audio files, no
licensing, and **no music of any kind**: no loops, no melodies, no chants, and
nothing over about half a second.

Each effect is layered rather than a single beep: a filtered noise body, a low
thump for weight, and a very short synthesised room (a decaying noise impulse,
no musical tail) behind the whole mix, with a compressor on the master so a
burst of hits never clips. Sounds are panned by side of the table, so your own
attacks are heard slightly to the right and the opponent's to the left.

Deploy, boss deploy, set, flip, draw, shuffle, attack, impact, block, destroy,
damage, heal, technique, buff, phase, turn, low-LP warning, win and lose each
have one dry sound of 30–600 ms. Sound starts off until you interact with the
page (browser rule), and can be muted with the speaker button or the volume
slider in Settings.


## Profile

The button at the top right of the board shows your emblem, your name and your
local record. Click it (or the gear) to open Settings, which starts with the
profile: emblem, name, wins and losses, and six badges — First Win, Five Wins,
Steady Hand, Comeback, Five Lanes, Patient Duelist. Badges are plain
achievements: no points, no currency, nothing to buy, nothing random. The
record counts duels against the computer only, is stored in this browser, and
can be reset from the same dialog.

## Tests

```powershell
cd Rimal-duel
node tests/sim.js          # rules + card audit + 300 AI-vs-AI games
node tests/stress.js 1000  # 1000 AI-vs-AI games, no UI
node tests/lan.js          # server: rooms, seat redaction, turns, long poll
node tests/board.js        # board projection, palette and copy audit
```

`tests/sim.js` checks:

- every deck entry exists and the deck is 40 cards;
- a banned-term audit over every card name and rules text, matching at word
  starts (idol, shirk, magic, ritual, fate, luck, gambling, riba, wine, blood,
  sacrifice and similar), plus a self-test proving the audit still catches them;
- battle math for attack/defense positions and face-down reveals;
- one-deployment-per-turn, the second duelist's extra opening deployment, the
  protection on a monster deployed this turn, one direct attack per turn, the
  the Load Stack (forming, one per turn, spending, splitting, cargo redeployed
  when the top card falls), the Caravan Line (matching Attributes, once per
  turn, the pair holding position) and beacon marks (earning, the cap of three,
  spending three, one call per turn, marks surviving the turn change) and
  Growth (lasting a turn, the evolution taking the zone, the base card kept as
  cargo and redeployed when the upgrade falls) and Balance Call (one pair adding
  up, once per turn, both partners sitting out the turn and freed on the next
  one, wrong sums and face-down partners refused), Lane Route (route outside the
  lane, +1 for a failed lane attack, +2 for a kill, progress surviving the
  monster, the call at three and the lane resetting, one lane per turn) and
  Exchange (two Levels adding up, the traded cards landing on the deck bottom,
  the deployment being spent, and the wrong sum, repeated card, self-trade and
  Battle-Phase refusals), plus
  phase gates (no summon outside a Main Phase, no attack outside the Battle
  Phase), and Shield Wall ending the Battle Phase;
- manual Response windows: an attack waits for the defender, holding keeps the
  card set and deals no damage, and the attacker cannot act while a window is
  open;
- the Extra Deck: conditions, the once-per-turn call, and the refusal to call
  into a normal lane;
- Warning Cry, Mirror Shield, Open Road, Ironclad Fortress, Thorn Vines,
  Salvage Crane, and Supply Drop interactions;
- the deck builder rules: 40 main cards, 4 extra deck cards, the three-copy
  limit, unknown ids and non-Extra cards in the Extra Deck, and a full duel
  played from a chosen deck;
- deck-out loss;
- 300 full AI-vs-AI games with no illegal actions and a winner every time;
- the sound module: volume clamps, the mute flag, quiet mode, safe playback with
  no AudioContext, 18 required effect names, and the guarantee that it ships no
  music (no effect name is a loop, melody or chant).

`tests/sim.js` currently runs **5,162 checks**, `tests/lan.js` **47**, and
`tests/board.js` **489**.

`tests/board.js` loads `js/board-layout.js` and `js/board-theme.js` in a bare
sandbox and checks the projection without a browser: row order from the far side
to the near side, rows widening toward the player, symmetry about the centre,
the pile gap being wider than a lane gap, no two cells overlapping, the three
pile docks mirroring each other, the two Extra Zones sitting between the sides
and mirroring about the centre without touching a pile, the hands sitting
outside the mat, the exact
palette values, and a copy audit that refuses banned vocabulary in every board
label.

`tests/lan.js` starts the server on a random port and checks that a room waits
for the second seat, that each seat sees only its own hand, that out-of-turn and
malformed actions are refused, that phase changes and the turn pass between
seats, and that a pending long poll wakes as soon as the other side acts, that an Extra
Deck call with an unmet condition is refused, and that a Response action with no
open window is refused.

## Files

```
Rimal-duel/
  ill.svg           first board layout reference
  board-v5.svg      the spaced-dock mat with the bottom phase stepper
  docs/board-decisions.md  board constraints and documented deviations
  index.html        markup
  css/style.css     theme, card frames, animations
  css/board.css     the perspective board skin, scoped to .table.bd
  js/cards.js       card pool, art emblems, starter deck
  js/engine.js      pure rules engine (emits events)
  js/ai.js          side-parameterised heuristic AI
  js/net.js         LAN transport (rooms, sync, actions)
  js/sfx.js         short synthesised sound effects (no music, no files)
  js/deckbuilder.js choosing the 40 cards and the 4 Extra Deck calls
  js/board-theme.js board palette, labels and icons
  js/board-layout.js perspective projection maths (pure, no DOM)
  js/board.js       draws the mat, arena, docks, monster lanes and Extra Zones
  js/ui.js          rendering, modes, lobby, animation layer, Arabic labels
  server.js         zero-dependency LAN server + authoritative duel host
  tests/sim.js      headless tests + 300-game simulation
  tests/stress.js   N-game stress simulation (default 1000)
  tests/lan.js      two-device server test
  tests/board.js    board projection, palette and copy tests
  suggestion-style.md  proposed new summoning systems (design notes)
```

## Removing or adding cards

Every card is one object in `js/cards.js`. To remove a card, delete its entry and
its id from `DECK`. To add one, copy an existing object and reuse an `art` key
(`warrior`, `beast`, `machine`, `plant`, `rock`, `aqua`, `bird`, `dino`,
`insect`, `thunder`, `pyro`, `reptile`). The audit in `tests/sim.js` will catch
accidentally introduced banned terms.

## Disclaimer

This is a fan-made game inspired by Yu-Gi-Oh! mechanics. It is **not** a fatwa
or a religious ruling. Card curation reflects a mainstream Sunni reading and
deliberately errs on the side of caution. If a scholar you trust objects to a
specific card or mechanic, delete it — the game is designed to be edited.
