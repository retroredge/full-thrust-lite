# Full Thrust Lite: guide

How to play, and notes on the code. See the [README](../README.md) for how to
build and run the game.

## How to play

The game opens on the scenario list, which shows three and a half
scenarios at a time and scrolls, with its scroll bar always showing, when
there are more. The first scenario is selected, and the
box below the list shows its title, a short description, its forces and
how many points each side is worth (see [Ship points](points.md)); choose another with a click or the
arrow keys, then press **Play** (or Enter). **Menu** in the toolbar leaves
the game, after asking, and returns to the list.

**Who is playing?** After Play, a popup sets who plays each side: a
**Human** or a computer admiral. It starts with a human for green and
**Admiral Beta** for red; any pairing works, including human against human
(hot seat) and Alpha against Alpha. Each admiral has a grade, shown in the
dropdown and in a coloured tag under it with a line in character: Alpha is
**EASY**, Beta **MEDIUM** and Gamma **HARD**, as the computer v computer
sims rank them. **Back** returns to the scenario list.
A computer side goes by its admiral's name, with its fleet added if both
sides have the same admiral, e.g. *Admiral Alpha (Green)*.

**Playing a computer admiral.** It plots its orders at once, with no
popup. On its go in the fire phase its ships fire by themselves, in the
same targeting view a player uses, with a pause before each volley and
after the dice, so you can follow them. Meanwhile the main button reads
e.g. *Admiral Alpha firing…* and is greyed out, and its targeting can't be
changed. The rest still waits for a press: Movement complete, each go's
popup, and End turn. In computer against computer that lets you set the
pace.

**Admiral Alpha** closes in, then stops and faces the enemy. He judges
enemy ships by where they will be after their next move, at their present
course and speed. Each of his ships:
- **closes in** while its nearest enemy is more than **24 mu** away: it
  heads for that ship to get within 24 mu as quickly as it can, but never
  goes faster than its own thrust, so it can always stop in one turn once
  inside;
- **stops and turns** once within 24 mu: the order that leaves it slowest,
  then the one that points it most nearly at the bulk of the enemy (the
  enemy ships' positions weighted by the hull boxes each has left).

In the fire phase he fires his
largest ship first at the largest enemy it can hit, by size class (frigate
to battlecruiser) and then points, with every weapon that bears. Ties go to
the enemy with the fewest hull boxes left, then the nearest. He never
passes while a ship can fire.

**Admiral Beta** flanks. He gives each ship a role:
- **Flankers:** each of his frigates and destroyers that is faster (by full
  thrust) than the fastest of the enemy's cruisers and battlecruisers. They
  sweep round behind the enemy's largest big ship and hunt it until it's
  destroyed, then the next. Each turn a flanker first keeps out of every
  enemy big ship's forward arcs (the front 180°, out to 36 mu), then heads
  for a point off its target's quarter, clear of those arcs, and once
  behind it, for a point 8 mu astern. Flankers may go up to twice their
  thrust while getting into position, since they needn't stop dead. They shoot their target first.
  They stop keeping out of the arcs and go straight in for the point astern
  once Beta's main force is gone, or once their target is down to half its
  hull boxes or fewer.
- **The main force:** his cruisers and battlecruisers close on the enemy's **biggest
  threat**, the ship with the most working weapons (by their points cost),
  counting a ship with no working fire control as no threat at all. Once
  within 12 mu of it they stop and turn to face it, never going faster than
  their thrust on the way in, as Alpha does. They shoot at the biggest
  threat first, then the ship with the fewest hull boxes left, then the
  nearest.

- **The screen:** his slower destroyers keep station 12 mu ahead of the
  main force, between it and the biggest threat, 6 mu apart, facing the
  threat.
- **The flank guard:** his slower frigates keep station 10 mu off the main
  force's side, on the side the enemy's frigates and destroyers are on (the
  side they would flank round), facing the nearest of them. With no enemy
  small ships, they take a side each. They shoot enemy frigates and
  destroyers first.

The screen and guard never go faster than their thrust, so they can stop
with the main force. If Beta has no cruiser or battlecruiser left, his small
ships fight as the main force; and if the enemy has no big ships left,
nobody flanks.

**Admiral Gamma** weighs the odds. At the start of each turn he sizes up
both fleets (each ship's firepower times the share of its hull left) and
takes a stance: **press** when he is well ahead, **careful** when well
behind, otherwise **trade**. Then, for each ship, he tries every legal order
and works out, where it would end:
- **what it could deal** next fire phase: the expected damage from the dice
  its weapons get at that range and arc (and the torpedoes' to-hit scores),
  one target per fire control, with damage to dangerous or battered ships
  counting for more;
- **what it risks**: the expected damage every enemy could do to it,
  allowing each enemy to turn as far as its thrust lets it.

He takes the order with the best balance, minding the risk more the more
careful his stance, with a small pull towards the enemy's biggest threat so
he never just waits. So he closes in with ships that hit hardest up close,
and stands off with ships that out-range the enemy. Like Alpha, he never
goes faster than a ship's thrust while the enemy is in reach, so it can
always stop. But a ship is chasing when every enemy is either more than
48 mu away or running from it faster than its thrust: it may go as fast as
the fastest enemy plus its thrust, so a ship running away can't simply
outpace him, and he keeps up the chase once he has closed in. He keeps every ship well inside the battle
area. A ship that can no longer fire (no working fire control, or no
weapons) gets clear of the enemy's guns but stays in the battle, so his
side isn't beaten while it survives.

In the fire phase he fires the most valuable shot first, of every ship that
can fire and every target it can hit: the expected hull boxes, the chance of
a kill and the chance of a threshold check, weighed by how dangerous the
target is. A ship with two or more fire controls left and a second target
splits its fire: it fires only the weapons that give a 90% chance of a kill,
and holds the rest (shown unringed in the targeting view) for another
target.

The scenario list shows the game's version (e.g. *V0.0.4*) at the bottom
left, opposite Play.

**Rules** in the toolbar opens the *Full Thrust Light* rules PDF from Ground
Zero Games in a new tab. **About** shows the game's version (e.g. *V0.0.2*): ask
a tester for it to know which build they are playing. It says this is an
unofficial fan-made game of Jon Tuffley's *Full Thrust Light*, with links to
Ground Zero Games, the Star Ranger Full Thrust site and this game on GitHub,
each opening in a new tab. During a game it also
has **Copy game state**, which puts the game on the clipboard as JSON to paste
into a bug report (the same dump as the Debug popup's).

**Winning.** A side loses when it has no ships left in the battle, whether
destroyed or gone. The map has no edges, so the rules' "a ship that leaves
the table is out of the game" works from distance instead: the battle area
moves with the fight.
- A ship that ends a move more than **144 mu** from every enemy ship is out
  of reach. It is marked *Leaving* under its name on the map and in its
  Movement orders panel, and the Movement complete popup says so.
- If it is still out of reach after the next move, it **leaves the battle**
  and may not return. If it ends that move within 144 mu of an enemy, the
  warning is lifted. This is how to disengage: plot away and keep going.
- Every ship is judged from where all the ships ended, before any leave, so
  ships on both sides can leave in the same move. If the last ships on both
  sides leave together, the game is a **draw**.
- The victory popup says whether the losing side's ships were all
  destroyed, or some left the battle.

The game is hot seat: both players share one screen (or one person plays both
sides). Each turn goes:

1. **Order plotting, Player One.** A dialog announces the phase, with a line
   saying what to do. Player One plots orders for their ships and presses
   **Lock in orders**, then confirms.
2. **Order plotting, Player Two.** The same for Player Two.
3. **Movement.** The view zooms out to show every ship, from where it starts
   to where it will end up, and a dialog announces the phase. The selected
   ship is deselected, then all ships move at once.
4. **Movement complete.** The ships stay where they finished and a popup
   offers **Replay movement** (watch it again; the popup comes back when it
   ends) or **Go to fire phase**. Escape closes the popup and leaves the
   toolbar's **Fire phase** button. Once the fire phase starts the move can't
   be replayed, as that would show destroyed ships back in play.
5. **Weapons fire.** If no ship can reach an enemy, a dialog says so and
   the button changes to **End turn**. If only one side can reach an enemy,
   that side fires with no initiative roll, and the dialog says why.
   Otherwise each player rolls a die for initiative, ties rolling again, and
   the highest roll fires first. Players then
   take turns, one ship per go (see *Firing* below). Every go starts with a
   dialog saying whose go it is and, in brief, how to fire (under the
   initiative result on the first go). When firing is over,
   the map zooms out to show every ship;
   press **End turn** to start the next turn.

Orders are secret until the ships move. Ship positions, facings and ship
systems displays are open book: anyone can examine any ship.

Player One flies the green fleet and Player Two the red, from the two
record sheets in the rules. The same class differs between them: green ships
have more hull boxes but less thrust, and different weapons. For example,
the green frigate carries a class 3 beam where the red has a class 2.

Every ship's systems display uses the same hull outline, drawn a size
bigger for each larger class: frigate, destroyer, light cruiser, heavy
cruiser, then battlecruiser. The systems are the same size on all of them,
so the battlecruiser's display is the biggest. On a short screen every display
shrinks by the same amount.

- **Plot orders** in the Movement orders panel, under the ship systems
  display on the right. It works on the selected ship: select a ship on the
  map, or with `Prev ship` / `Next ship` at the bottom of the panel, which
  step through every ship, enemy ships too, so you can look at one hidden
  under your own. Each player starts their plotting with one of their own
  ships selected.
- For one of your own ships the panel shows its current velocity (V) and
  course (C), then the inputs: a thrust change, and a turn of **P** (port,
  anticlockwise), **–** (no turn) or **S** (starboard, clockwise) with a
  number of course points.
  Below them are the resulting V and C and the thrust used. Only legal values
  are offered: at most half a ship's thrust, rounded up, can go on turning,
  and the total cannot exceed its thrust. A ship with no order keeps its
  course and velocity.
- For an enemy ship the panel shows its current V and C and what it did last
  turn, but its orders for this turn only as *locked in* or *not plotted
  yet*. Locked-in orders can't be changed.
- Once everyone has locked in, the panel shows each ship's order for the turn
  and its result.
- **Map**: drag to pan, scroll or pinch to zoom, click a ship to select it.
  Where ships overlap, clicking the same spot again picks the next ship
  under it, round and round. While targeting, a click on a pile of ships
  goes to the ones you can fire at.
  While plotting, selecting a ship by any means (a click, `Prev ship` /
  `Next ship`, or the game picking one) fits every ship on the map, as
  `Fit all` does, so the enemy stays in sight. The fit is around the ships
  themselves, not their range circles. At the start of each player's
  plotting the map fits every ship too.
  While firing, selecting a ship centres the map on it and fits its range
  circles: its whole reach, fired or not, so the zoom holds steady. Ships
  running away far off don't pull the map out of the action. Showing a
  target fits just the firing ship and the target. Closing the targeting
  view goes back to the firing ship's reach.
  At other times `Prev ship` / `Next ship` centre the map on the ship they
  select.
- Selecting any ship, your own or the enemy's, shows its **ship systems
  display** (weapons with fire arcs, fire control, hull boxes and drives) on a
  background tinted with its owner's colour. The selected ship has a pulsing
  blue dashed ring round its base.
- **Strength bar**: a yellow bar above every ship shows its hull: 1 px
  high for frigates and destroyers, 3 px for cruisers and 5 px for the
  battlecruiser. It is as long as the ship's sprite when undamaged and shortens from the right as
  hull boxes are crossed out, dropping as hits are rolled.
- Courses are clock-face headings fixed to the map: 12 is up, 3 is right.
  While plotting, the course clock in the top-right corner of the Movement
  orders panel shows which way each course points.
- **Range circles**: the selected ship, yours or the enemy's, always shows
  how far its beams reach: dashed rings every 12 mu, labelled, with the arcs
  its beams cover in each band shaded light blue and dotted lines between the
  six fire arcs. Unfired pulse torpedoes add an orange dash-dot arc at
  30 mu across their own arcs. The ship's base ring keeps its owner's colour.
  They follow the ship while it moves.
- **Scale**: the bar in the bottom right corner of the map shows 12 mu, the
  width of a range band, unless that would be too short or too long to read
  at the current zoom, when it shows another round distance.
- **Backdrop**: stars range from white through blue to red, with a few faint
  galaxies and soft blue nebulae. It is generated from fixed seeds, so it
  looks the same every game.

### Firing

- On your go, select one of your ships (on the map, or with `Prev ship` /
  `Next ship`, which step through every ship). The map centres on it and
  fits its range circles, and shows the ship's **reach** (see *Range circles* above), counting only
  the beams it hasn't fired yet. Enemy ships it can hit get a
  pulsing yellow ring; everything else is dimmed.
- Click a ringed enemy on the map to **target** it. There is no popup: the targeting view keeps the map
  in sight:
  - the target's systems display opens in a new column beside your ship's,
    tinted in its owner's colour, with a note if it has already fired this
    turn;
  - the map narrows to make room and fits your ship and the target, with a
    bright yellow line between them labelled with the range;
  - only the target keeps its pulsing yellow ring, so it stands out on a
    crowded map. The other ships you could fire at lose theirs but aren't
    dimmed, and you can still click one, or use Prev / Next, to switch.
- On your ship's display the beams that can hit the target are ringed in
  yellow, with a tag showing the dice each rolls at this range, and all start
  chosen. Click a beam (or Tab to it and press Space) to hold it back for
  another target; its ring turns dashed. Weapons that can't fire are faded,
  with the reason in their tooltip and summed up below.
- Under your ship's display are the range, arc and fire controls left, the
  **dice pool** (how many dice will be rolled), **◀ Prev** and **Next ▶** to
  step through the other ships you could fire at (or click one on the map),
  and **Cancel** and **Fire!**. Fire! has focus whenever a target is shown,
  so Enter or Space fires. Escape, a click on anything else on the map, or
  the toolbar's main button (which reads **Cancel targeting**) also cancels.
  These buttons stay pinned to the bottom of the panel, so they are in view
  however short the screen. Once you fire, the pools disappear, the line reads e.g.
  *Fired · 1 fire control left*, and the weapons that fired fade as fired
  when the dice are done.
- The dice roll under the target's display: grey misses (1–3), amber 1
  damage (4–5), red 2 damage (6). The damage is then crossed off the target's
  hull boxes one at a time, each with a small explosion, and the map catches
  up. A destroyed ship is stamped *Destroyed* and explodes on the map.
- **Threshold checks.** If a volley completes a row of the target's hull
  boxes (but doesn't destroy it), the ship's alarm sounds and every system
  still working is checked, as the rules describe:
  - one die per weapon, fire control and drive. A system is lost on a 1 at
    the first row, 1–2 at the second and 1–3 at the third;
  - if one volley completes more than one row, only the worst row is rolled
    for, with 1 added (e.g. rows 1 and 2 together: lost on 1–3);
  - to keep play moving, the systems are checked a group at a time: all
    the weapons, then all the fire controls, then all the drives. Every
    system in the group gets a pulsing dotted yellow ring on the target's
    display, and its own die rolls under the dice beside its name, all at
    once. Any that fail then explode one after another and are crossed
    out in red. (Faded weapons are
    ones fired this turn, not lost ones.)
  Lost systems never work again. A lost weapon can't fire (it is *knocked
  out* in the Weapons fire panel and left out of the range circles), a lost
  fire control means one fewer target a turn (with none left the ship can't
  fire), and a lost drive takes its thrust away from the orders panel.
- If the ship still has a fire control and beams that can reach another
  ship, the volley ends with **Close** and **Next target ▶**: Next target
  (or ◀ Prev / Next ▶, or a click on a highlighted ship) shows another
  target with **Fire!**, and **Close** stays on hand to stop, keeping what
  was fired. Otherwise press **Continue**. The toolbar's main button reads
  **Continue** too after a volley (greyed out only while the dice roll), so
  there is always a way on. Either way the target column closes and the map
  widens again.
- The Weapons fire panel lists each weapon's state: *ready*, *fired*,
  *nothing in reach*, *no fire control left* (an enemy is in reach but every
  fire control has been used), *target already fired at* (it only reaches
  ships this ship has already engaged) or *not fired* (the ship has finished,
  or the phase is over).
- Each fire control lets a ship engage one target per turn, and each weapon
  fires once. Once a ship has fired it keeps your go until it has nothing
  left it can fire at (it then finishes by itself and play passes on), or
  until you press **Finish** (the main button reads e.g. *Finish BC1*). That
  asks first, saying what the ship could still fire at; the ship then fires
  no more this turn.
- Firing is optional: the rules say ships *may* fire. When no ship is
  part-way through firing, the main button is **Pass**: you fire nothing
  this go and play passes to the other side. Passing locks no ship out: if
  the other side then fires a ship, it's your go again. Pass always asks
  first, listing your ships that could still fire and explaining that if
  the other side passes too (or already has, or has nothing left to fire),
  weapons fire ends and those ships won't fire this turn.
- As in the rules, players alternate ship by ship "until all desired firing
  is completed": the phase ends when both sides pass one after the other,
  or when no ship on either side can fire. A side with nothing left to fire
  is told so in the popup at the start of the next go, and is skipped, so
  the other side fires its remaining ships in a row.
- So a stray Enter can't pass or finish a ship, those popups have **Cancel**
  selected, and the main button never takes the keyboard focus during the
  fire phase.
- Beams roll their class in dice up to 12 mu and one fewer per further
  12 mu, so a class 3 reaches 36 mu. Range is centre to centre, rounded to
  0.1 mu. No weapon fires through a ship's aft arc.
- **Pulse torpedoes** (the launchers marked with an asterisk) reach 30 mu
  through their own arcs. They are chosen on the SSD like beams, with a tag
  showing the score they need to hit, and sit in their own **Torpedoes** pool
  beside the beam dice pool. Beams and torpedoes fired at one ship share one
  fire control, as the rules allow.
  - Each torpedo rolls one die to hit: 2+ up to 6 mu, 3+ to 12, 4+ to 18,
    5+ to 24 and 6 to 30. All of a ship's torpedoes are rolled together.
  - Each hit then rolls a damage die, and does the number rolled.
  - The beams are rolled and their damage crossed off first; then the
    torpedoes launch, roll to hit (amber hits, grey misses) and roll damage
    (red). Any threshold check comes once both are done.
  - Torpedoes aimed at a ship the beams destroy are launched and wasted:
    they count as fired.
  - On the map, unfired torpedoes show as an orange dash-dot arc at 30 mu,
    labelled "30 mu torpedoes".
- The map has no edges: ships can fly as far as they like and are never
  removed for leaving the table. Positions are in mu, with 0,0 between the
  two fleets at the start.

### Tablets

The game plays on a tablet held in landscape (portrait isn't supported).
Drag to pan, pinch to zoom and tap to select. On a touch screen every button
and dropdown is at least 44 px, and a tap picks a ship a little further from
its base ring than a mouse click does. Hover hints don't show on touch.

### Sound

Most sound effects are generated in the browser with the Web Audio API
(`src/audio/sound.ts`). The hull hits, ship explosions and engines are
recorded clips (see *Credits* in the README). Browsers only allow sound after the first
click or key press, so the game is silent until then. There are sounds for:

- button presses, and choosing or holding back a weapon while targeting;
- a chime when a phase dialog appears;
- thrusters while ships move (recorded, looped);
- dice rattling as they tumble, and a clack as each one lands;
- beams firing: all the beams in a volley fire together, each a buzzing,
  swirling phaser-style whine that fades into a reverb; higher classes are
  deeper, louder and longer. The dice are thrown while the beams are still
  sounding;
- a short explosive crunch as each hull box is crossed off, and as a system
  is knocked out by a threshold check (recorded);
- a single deep "whah" of a klaxon when a threshold check starts, and a
  bright rising ping for each system that passes;
- a long explosive crunch, played half as loud again, when a ship is
  destroyed (recorded);
- a pulse torpedo launching: Laser 2 from Kenney's *Digital SFX Set*
  (recorded).

**Sound effects**, in the Debug popup (see [Debugging](#debugging)), opens
a window with each sound on a button:
- **In use:** the sounds the game plays now;
- **Beam candidates:** lasers, phasers and zaps from Kenney's *Digital SFX
  Set*, as possible replacements for the generated beams.

There is no mute or volume control yet.

## Debugging

A **Debug** button in the toolbar, shown only when the game runs on
localhost, opens a popup for development:
- **Sound effects:** the temporary sound board, above.
- **Copy state:** puts the whole game state on the clipboard as JSON,
  ready to paste into a bug report or a chat.
- **Save state:** saves the same JSON to the downloads folder, named
  for the scenario, turn and phase, e.g.
  `ft-state-introductory-t3-firing-2026-11-17-1405.json`.

The JSON holds every ship, the orders plotted so far, the fire phase, the
log and the designs in play, plus what the interface was doing: the
selected ship, the ship being targeted from, whether ships were moving or
dice rolling, and where the map was looking (camera and map size). Its
`gameVersion` (e.g. *V0.0.2*) says which build of the game it came from. On
a published copy, where Debug is hidden, the About popup's **Copy game
state** copies the same JSON.

## Testing

`npm test` runs the unit tests (Vitest, in Node): the rules, game state,
the computer admirals and the pure `*Model.ts` modules. `npm run test:e2e` runs the end-to-end tests
(Playwright), which play the real game in two browsers: desktop Chromium,
and a landscape iPad in WebKit, Safari's engine, with touch. They cover:
- a whole turn of the Introductory Scenario, from plotting to End turn;
- the toolbar button while targeting: Cancel targeting, greyed out while
  the dice roll, then Continue;
- the player setup, a human against Admiral Alpha for a turn, and Alpha
  against Alpha for a turn;
- on the iPad: every control at least 44 px, the Turn row on one line,
  Fire! and the toolbar on screen while targeting, the page never scrolling
  (even when it is taller than the window, as iPad Safari made it), and the
  version in About.

Run them before every publish to GitHub Pages. They start their own dev server on
port 5174, so they don't clash with `npm run dev`. In development builds the
page takes `?seed=N` for repeatable dice (`src/game/random.ts`), and
`window.game.shipScreenPoint(id)` says where a ship is drawn, so the tests
click or tap the map like a player. A failing test leaves a trace in
`test-results/`; open it with `npx playwright show-trace <trace.zip>`.

Playwright's WebKit is close to iPad Safari but not the same: it doesn't
have Safari's toolbars. A real iPad is still the final check.

### Computer v computer harness

`npm run sim` plays a scenario computer against computer many times with no
screen, and prints each game's result and a summary: wins, draws, average
length, and ships and hull boxes left on each side. It uses the same rules
and admirals as the game (`playGame` in `tests/sim/playGame.ts`), with
seeded dice, so the same seed always plays the same game. It has its own
Vitest config (`vitest.sim.config.ts`), so it isn't part of `npm test` or
the e2e tests. Set it up with environment variables:

| Variable | What | Default |
|---|---|---|
| `SIM_SCENARIO` | The scenario's number or id | 1 |
| `SIM_GREEN`, `SIM_RED` | Each side's admiral | alpha |
| `SIM_GAMES` | How many games | 10 |
| `SIM_SEED` | The first game's seed; each game after adds 1 | 1 |
| `SIM_TURNS` | A game still going after this turn is a draw | 30 |

For example, `SIM_SCENARIO=3 SIM_GAMES=50 npm run sim`.

## Deploying

`npm run build` writes the site to `dist/`. It is entirely client-side static
files, built with relative paths so it works from any folder on any web
server. It must be served over HTTP: opening `dist/index.html` straight from
disk does not work, because browsers block module scripts and data requests
from `file://`.

`npm run preview` serves the build locally, or use any static server, for
example `python3 -m http.server -d dist 8080`.

The build works as a GitHub Pages project site
(`https://<user>.github.io/<repo>/`) with no changes. Publish the contents of
`dist/`, either:

- from a GitHub Actions workflow using `actions/upload-pages-artifact` with
  `path: dist` and `actions/deploy-pages` (set *Settings → Pages → Source* to
  *GitHub Actions*), or
- by pushing the contents of `dist/` to a `gh-pages` branch and choosing that
  branch under *Settings → Pages*.

The build's script gets a new file name each time, but the data files in
`data/` keep theirs, and GitHub Pages lets browsers (and its own servers)
reuse a copy for up to 10 minutes. So the game asks for each data file with
its version on the address, e.g. `frigate.json?v=V0.0.4` (`versioned` in
`src/data/loader.ts`): a new version never gets an old version's data. This
is another reason to raise the version before every publish.

Visits to the published game are counted by
[GoatCounter](https://www.goatcounter.com), which uses no cookies and
records nothing personal; the dashboard is at
<https://full-thrust-lite.goatcounter.com>. `src/analytics.ts` adds its script only
to a production build served from `retroredge.github.io`, so development,
`npm run preview` and the end-to-end tests are never counted.

`dist/` includes an empty `.nojekyll` file so GitHub Pages serves the files
as they are rather than running them through Jekyll.

This repo uses the `gh-pages` branch, served at
<https://retroredge.github.io/full-thrust-lite/>. The branch holds only the
built files. To publish a new build, first raise the version, which the
About popup shows. It is set only in `package.json`; `npm version` updates it
and the lock file (use `minor` or `major` for bigger steps), then commit it:

```sh
npm version patch --no-git-tag-version
git commit -am "Version 0.0.3"
```

Then run the end-to-end tests, and publish only if they all pass:

```sh
npm run test:e2e
```

Then build and publish:

```sh
npm run build
git worktree add ../ftl-pages gh-pages
rm -rf ../ftl-pages/* && cp -R dist/. ../ftl-pages/
git -C ../ftl-pages add -A && git -C ../ftl-pages commit -m "Publish game build"
git -C ../ftl-pages push
git worktree remove ../ftl-pages
```

## Project layout

| Path | Contents |
|---|---|
| `public/data/designs/` | Ship designs (JSON) in a folder per fleet (`red/`, `green/`): drives, hull, weapons, SSD size and weapon rows |
| `public/data/scenarios/` | Scenarios (JSON): number, title, players, ships, start positions, velocities and courses; `index.json` lists them |
| `public/assets/` | Ship sprites for the map |
| `src/rules/` | Game rules with no browser dependencies: courses, orders, movement, the battle area (`battleArea.ts`), beam fire and hull damage |
| `src/data/` | Loading and validating designs and scenarios |
| `src/ai/` | Computer admirals, pure like the rules: the `Admiral` interface and registry (`admiral.ts`), shared tactics (`tactics.ts`), Admiral Alpha (`admiralAlpha.ts`), Admiral Beta (`admiralBeta.ts`), Admiral Gamma (`admiralGamma.ts`) and the dice odds he uses (`odds.ts`) |
| `src/game/` | Game state and turn flow (per-player plotting, lock-in, movement, weapons fire in `fire.ts`), what each player may see (`visibility.ts`), phase announcements and the movement log |
| `src/audio/` | Generated sound effects |
| `src/view/` | Scene, camera and the camera controller (fitting, gliding and zooming the view), projection, animation, starfield, fire envelopes (weapon reach) and the canvas renderer |
| `src/ui/` | Movement orders and weapons fire panels for the selected ship, the toolbar's status and main button (`toolbarModel.ts`), map input (`mapInput.ts`), ship systems display, phase dialogs, the targeting view (`targeting.ts`), dice and course clock |
| `src/text.ts` | Helpers for the English shown to players: lists ("A, B and C") and plurals |
| `src/main.ts` | The `Game` class, which runs turns and ties the rules, view and panels together |
| `tests/` | Vitest suites, mirroring `src/`; `tests/support/` has shared fixtures, including a `gameState()` builder |
| `e2e/` | Playwright end-to-end tests (see *Testing*), with `helpers.ts` for playing like a player |

The game plane is flat 2D, measured in mu. The view goes through a
`Projection` and a `BoardRenderer` interface (`src/view/`), so an isometric or
3D renderer can be added without changing the rules or game state.

### Turn flow and computer players

`src/game/state.ts` is the authority on whose turn it is: `phase` is either
`{ kind: 'plotting', playerId }`, `{ kind: 'moving' }` or
`{ kind: 'movementComplete' }`. `setOrder` only accepts orders for the
plotting player's ships, `lockInOrders` hands plotting to the next player or
starts movement once everyone has locked in, `resolveMovement` moves the ships
and checks the battle area (ships out of reach are warned, then leave, which
can end the game),
`startFirePhase`, `fireVolley`, `pass` and `finishShip`
(`src/game/fire.ts`) run the fire phase (`firing`, then `fireComplete`, or
`gameOver` when one side is wiped out), and `endTurn` starts the next turn.
Dice come from a random source passed in, so tests can script every roll.

The interface draws everything from `viewFor(state, viewerId)`
(`src/game/visibility.ts`), which strips out orders the viewer may not see.
Computer players plug in at the same points. Each `Player` has an
`admiral`: null for a human, or an admiral's id. The admirals live in
`src/ai/`, pure like `src/rules/`, and share their building blocks in
`src/ai/tactics.ts`: where the enemy will be next turn, each enemy's
`firepower`, the search through every legal order for the best one
(`bestOrder`), Alpha's close-then-hold rule (`closeThenHold`) and choosing a
volley (`chooseVolleyBy`). `src/ai/odds.ts` works out the exact odds of a
volley's damage, kills and threshold checks. An `Admiral` (`src/ai/admiral.ts`) has
`plotOrders` and `chooseVolley`, and is only ever given
`viewFor(state, itsId)`, so it can neither see nor change the other side's
orders. `runComputer` in `src/main.ts` runs at the end of each `enter`: it
applies the orders with `setOrder` and `lockInOrders`, or opens the
targeting view in its automatic mode and fires each volley the admiral
picks, with only the weapons it chose if it holds some back
(`VolleyChoice.weapons`). To add an admiral, write it in `src/ai/` and add it to `ADMIRALS`;
the player setup lists it from there.

### Adding ships and scenarios

Designs live in a folder per fleet: `public/data/designs/red/` and
`public/data/designs/green/`, one file per class, e.g. `green/frigate.json`.
Each design's `fleet` and `id` must match its folder and file name. Each
design has a `code`, its naval shorthand (e.g. `FF`), which the scenario list
uses to describe the forces.

A design's `ssd` sets how its ship systems display is drawn: a `size` from
1 (smallest, the frigates) to 5 (the battlecruisers), and `weaponRows`, how
many weapons sit side by side in each row from the bow, 1 or 2, taking the
weapons in order. Sizes 1 and 2 have room for two rows of weapons, 3 and 4
for three, and 5 for four. For example,
`"ssd": { "size": 5, "weaponRows": [2, 2, 1, 2] }` gives the
red battlecruiser its two torpedoes, then two class 3s, a class 2 and two
class 1s. Everything else is placed automatically: the fire controls below
the weapons, then the hull boxes, with the drives in the tail. The tests in
`tests/ui/ssdModel.test.ts` check that every shipped design fits inside the
outline with nothing overlapping.

Each design also has `points`, its value under both points systems, e.g.
`"points": { "npv": 79, "cpv": 61 }`, worked out from its systems by
`designPoints` in `src/rules/points.ts` (see [Ship points](points.md)).

In a scenario in `public/data/scenarios/`, each player names their `fleet`
(e.g. `"fleet": "green"`), and each ship's `design` names a class in that
fleet (e.g. `"design": "frigate"`). Each player's `points` is the total of
their ships' points; the Points line on the scenario list shows it.

A ship can start the scenario damaged with `drivesLost`, the drives already
knocked out, numbered from 0 in the design's order: e.g. `"drivesLost": [0, 1]`
leaves a two-drive ship drifting, unable to turn or change speed. Points are
still those of the undamaged design.

When you add or change a design or a scenario, update its `points`:
`tests/rules/points.test.ts` fails, giving the right numbers, until they
match.

A scenario has a `number` (its place in the list), a `name` (the title shown
in the list) and a `description` (a short paragraph shown when it is
selected; a long one scrolls within the box). To add one, create its file and add its `id` to
`public/data/scenarios/index.json`. The Forces line on the scenario list is
worked out from the ships, largest class first.

Files are validated when loaded, and any problems are shown on screen.

### Ship art

Each ship on the map is a top-down photo of a painted miniature, one per class
in each fleet: `public/assets/ships/<code>-<fleet>.png`, e.g. `FF-green.png`.
They are cut out from the table with a transparent background, keep any of
the black hex base that shows, and point bow up, straightened along the hull.
A design's `sprite` names its image. The image is drawn as long as the
design's `length` in mu, so `length` sets how big a class looks, separately
for each fleet.

The ship systems displays are drawn in code (`src/ui/ssdModel.ts`): one hull
outline, a simplified version of the record sheet's battlecruiser, shared by
every ship.
