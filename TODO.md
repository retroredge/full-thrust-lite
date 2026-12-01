# To do

## Touch screens

Built 2026-11-25 for tablets in landscape (portrait isn't wanted), after a
tester's iPad reports: 44 px controls and 16 px dropdown text under
`@media (pointer: coarse)`, a wider tap margin for ships on touch, the page
sized to Safari's visible height (`100dvh`), and focus that never scrolls the
page. Checked by the end-to-end tests in WebKit as an iPad, which found that
Safari ignores `min-height` on dropdowns (they now have a fixed 44 px height).
Still open:

1. **Try it on a real iPad.** Pinch-zoom, pan, the dropdowns and the fire
   phase haven't been played on one since these fixes.
2. **Hover tooltips don't exist on touch.** SSD icon tooltips (weapon arcs)
   and button hints won't show. Minor: players read the SSD itself.

## Game flow

Ships out of reach of every enemy now leave the battle (built 2026-11-18;
see *Winning* in `docs/guide.md`). Still open:

1. **Running away gives a draw, not a defeat.** In a two-player game, if
   one side's whole remaining fleet gets more than 144 mu from every enemy,
   every ship on the other side is out of reach too. Both are warned
   together and leave together, so the game is a draw. The rules count a
   player who withdraws their surviving ships as defeated. Ideas: in that
   case the side with more hull boxes left in the battle wins; or the side
   whose own moves opened the distance loses.
2. **Stalemate.** Crippled ships that can't hurt each other but stay within
   144 mu never end the game. Idea: a draw once neither side has a ship
   that can fire (a working weapon and fire control).

## Computer players

Admiral Alpha was built on 2026-11-28, Admiral Beta, who flanks with his
fast small ships, on 2026-11-30, and Admiral Gamma, who weighs the odds of
every move and shot, also on 2026-11-30 (see *Playing a computer admiral* in
`docs/guide.md`). Still open:

1. **More admirals.** Each new one goes in `src/ai/` and the `ADMIRALS`
   list, built from `src/ai/tactics.ts`. Ideas: one that closes to its best
   range, one that concentrates fire on the most damaged ship.
2. **Alpha doesn't chase.** He closes to 24 mu of the nearest enemy, then
   stops. A fast enemy that keeps backing off is followed only while it is
   more than 24 mu away, so he never runs it down.
3. **Beta's flankers are slow to get round.** Going round the forward arcs
   of a line of big ships takes them many turns, so his main force often
   fights the whole enemy fleet alone first. (Since 2026-11-30 they commit
   to the attack once the main force is gone or their target is down to
   half its hull, which stopped most games ending at the turn limit.) Idea:
   plan a route over several turns rather than one move at a time.
4. **Gamma's lost games end as draws.** His ships that can no longer fire
   keep clear of the enemy but stay in the battle, so a side he is losing
   often survives to the turn limit. Idea: count points destroyed at the
   turn limit to decide such games.
5. **Gamma's split fire rarely matters.** Holding weapons back needs a 90%
   chance of a kill with fewer than all of them, which seldom happens: the
   sims barely change with it off.

## Small issues

Found in a play-through of scenario 1 on 2026-11-17.

1. **Game buttons look live behind the scenario list.** Lock in orders (and
   now Resign) look active before a game has started.
2. **Phase popups cover the action.** The plotting, movement and fire
   popups sit in the middle of the map, over the ships and their labels.
3. **Movement-phase wording.** The empty Movement orders panel says "Select
   a ship to see or plot its orders" while ships move, when nothing can be
   plotted.
4. **Lost system out of sight.** After a threshold check the 3-line list
   ends scrolled to the last group (the drives), so the line for a system
   that was knocked out can be out of view, and the outcome line ("1 system
   knocked out.") doesn't name it.
5. **"Has already fired this turn" doesn't say which ship.** On the target
   card it means the target has fired; "CL1 has already fired this turn"
   would be clearer.
6. **"Begin" on every popup.** "Weapons fire complete: End the turn when
   ready" and "Player One to fire" also say Begin, where there's nothing to
   begin; OK or Continue would fit.
7. **Map labels overlap ships.** The range-ring labels ("12 mu") and the
   yellow range pill on the targeting line ("6.0 mu") can sit on a ship or
   its name.
8. **Next target sits where Fire! appears.** A quick double-click on Next
   target fires at the new target before you've looked at it.
9. **Held-back weapons are faint.** Weapons clicked off before Fire! only
    get a faint dashed ring and a dimmed tag, hard to tell from selected
    ones at a glance.
10. **Range circles on a ship that can't fire.** A ship with no working fire
    control still shows its range circles and arcs when selected.
11. **Plotting with nothing to plot.** A player with no ship that has a
    working drive still gets the plotting popup, Lock in and a confirm every
    turn. Plotting could be skipped for them, with a note.
12. **Bare victory screen.** It has no summary (turns played, ships lost and
    surviving on each side), no way to stay and look at the final board, and
    the map behind it is empty because the camera doesn't frame the
    survivors (`fitAllShips()` in `src/main.ts` may be all that needs).
