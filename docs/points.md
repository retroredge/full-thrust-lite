# Ship points: NPV and CPV

Each ship's points value under *Full Thrust*'s two points systems, worked out
with the design costs in *Fleet Book 1* (GZG, 1998), pages 10–11. They are
in each design's JSON as `points`, and each scenario side's total is in its
scenario JSON; the scenario list shows the totals. `src/rules/points.ts` does
the sums, and `tests/rules/points.test.ts` checks the JSON against it.

## The two systems

- **NPV** (*Normal Points Value*) is the *Fleet Book*'s own system. A ship
  costs 1 point per unit of mass (its *total mass factor*, TMF), plus the cost
  of every system on it.
- **CPV** (*Combat Point Value*) is an alternative from the *Star Combat News*
  fan community. It differs in only one way: the basic hull costs
  **TMF² ÷ 100**, rounded, instead of TMF. Everything else costs the same.

  So **CPV = NPV − TMF + TMF² ÷ 100**. For example, the ESU *Warsaw*
  destroyer is mass 28, NPV 93, and CPV 93 − 28 + 8 = 73.

**Which is more balanced?** CPV, for fleets that mix big and small ships. A
big ship carries more weapons and hull for its points than several small ones,
so under NPV one 400-point ship tends to beat four 100-point ships. CPV corrects
this by making the hull cost grow with the square of the mass: ships under mass
100 get cheaper, and ships over 100 dearer. It's a fan system, though; NPV is
the official one, and the CPV page itself presents CPV as a work in progress.

Every ship in this game is under mass 100, so CPV makes all of them cheaper,
the smallest most of all (a frigate loses about a quarter of its NPV, a
battlecruiser under a tenth).

## The costs

These are the *Fleet Book 1* costs for the systems this game uses. The book's
full table also covers missiles, fighters, screens and more.

| System | Mass | Points |
|---|---|---|
| Basic hull | the ship's total mass | 1 per mass (CPV: mass² ÷ 100) |
| Hull boxes | 10%, 20%, 30%, 40% or 50% of the mass (fragile to super), 1 per box | 2 per mass |
| Main drive | 5% of the mass per point of thrust, at least 1 | 2 per mass |
| Fire control | 1 | 4 |
| Class-1 beam | 1 (always all-round) | 3 |
| Class-2 beam | 2 for up to three arcs, 3 for more | 3 per mass |
| Class-3 beam | 4 for one arc, +1 per extra arc | 3 per mass |
| Pulse torpedo | 4 for one arc, +1 per extra arc (three at most) | 3 per mass |
| Cargo space | 1 per space | free |

Fractions of mass round to the nearest whole number, .5 rounding up, and no
system rounds down to 0. Warships in the book also have an FTL drive (10% of
the mass, 2 points per mass); *Full Thrust Light* has none, so it is left out.

**Checked against the book.** These costs give exactly the published values
for the FSE ships on page 27–28, all thrust 6:

- *Mistral* scout, mass 8: hull 2 (4 points), FTL 1 (2), drive 2.4 → 2 (4),
  two class-1 beams (6), fire control (4), plus 8 for the hull = **28**.
- *Athena* corvette, mass 14: hull 4 (8), FTL 1 (2), drive 4.2 → 4 (8), two
  class-1 beams (6), a submunition pack (3), a point-defence system (3), fire
  control (4), plus 14 = **48**.
- *Ibiza* frigate, mass 18: hull 5 (10), FTL 2 (4), drive 5.4 → 5 (10), two
  class-1 beams (6), two submunition packs (6), a point-defence system (3),
  fire control (4), plus 18 = **61**.

## How the ships were costed

The designs here give hull boxes, thrust, fire controls and weapons (with
their arcs), but not mass. So each ship's mass is the smallest that holds all
of its systems, where its hull boxes are also one of the book's hull grades
for that mass. Any mass left over is cargo space, which is free.

## The ships

*Weapons*: B1, B2 and B3 are class-1, -2 and -3 beams, PT a pulse torpedo,
with the number of arcs each covers (6 is all round). *Hull* is the number of
hull boxes, with the grade it makes. *Spare* is the cargo space left over.

### Green fleet (FSE)

| Ship | Thrust | Hull | Fire controls | Weapons | Mass | Spare | NPV | CPV |
|---|---|---|---|---|---|---|---|---|
| Frigate (FF) | 6 | 7 (30%) | 1 | B3 (3), 2×B1 | 23 | 0 | 79 | 61 |
| Destroyer (DD) | 4 | 11 (50%) | 1 | 2×B2 (3), B1 | 21 | 0 | 70 | 53 |
| Light cruiser (CL) | 4 | 15 (50%) | 2 | 3×B2 (3), B1 | 30 | 0 | 101 | 80 |
| Heavy cruiser (CH) | 4 | 22 (40%) | 2 | 2×B3 (3), B2 (3), 2×B1 | 54 | 3 | 176 | 151 |
| Battlecruiser (BC) | 4 | 30 (40%) | 3 | PT (3), 2×B3 (3), B2 (6), 2×B1 | 74 | 3 | 245 | 226 |

### Red fleet (ScanFed)

| Ship | Thrust | Hull | Fire controls | Weapons | Mass | Spare | NPV | CPV |
|---|---|---|---|---|---|---|---|---|
| Frigate (FF) | 8 | 6 (30%) | 1 | B2 (3), 2×B1 | 19 | 0 | 63 | 48 |
| Destroyer (DD) | 6 | 9 (40%) | 1 | 2×B2 (3), 2×B1 | 23 | 0 | 77 | 59 |
| Light cruiser (CL) | 6 | 12 (40%) | 2 | 3×B2 (3), 2×B1 | 31 | 0 | 105 | 84 |
| Heavy cruiser (CH) | 6 | 18 (30%) | 2 | PT (1), B3 (3), 2×B2 (3), 2×B1 | 59 | 5 | 187 | 163 |
| Battlecruiser (BC) | 6 | 26 (30%) | 3 | 2×PT (2), 2×B3 (3), B2 (6), 2×B1 | 85 | 3 | 282 | 269 |

Red ships are faster, with weaker hulls. The red frigate is much the cheaper
of the two frigates, since green's carries a class-3 beam. From destroyer up
red's ships are dearer: by 4–10% for the destroyer and cruisers, and 15% for
the battlecruiser, which has a second torpedo and a much bigger drive.

## The scenarios

| Scenario | Green (Player One) | Red (Player Two) | NPV | CPV |
|---|---|---|---|---|
| Introductory | 2 FF, DD | 2 CL | 228 v 210 | 175 v 168 |
| They Have a Battle Cruiser | 2 DD, CL, CH | 2 DD, BC | 417 v 436 | 337 v 387 |
| Full Tilt | CH | CH | 176 v 187 | 151 v 163 |
| Big Fleet Battle | 2 FF, 2 DD, 2 CL, CH, BC | the same | 921 v 959 | 765 v 814 |
| Ambush! | 2 CL, DD | 6 FF | 272 v 378 | 213 v 288 |
| Mop Up | BC | 4 FF | 245 v 252 | 226 v 192 |
| Ogre Battle | 3 BC, 2 CH | 4 BC | 1087 v 1128 | 980 v 1076 |
| Help Is on the Way | BC (drives out), CL, DD, FF | CH, CL, DD, FF | 495 v 432 | 420 v 354 |
| Attack Ships on Fire off the Shoulder of Orion | 2 BC, CH, 3 CL, 2 DD, 2 FF | 2 BC, CH, 3 CL, 4 FF | 1267 v 1318 | 1071 v 1145 |
| It's a Trap! | CH, 2 CL, 2 DD | CH, 8 FF | 518 v 691 | 417 v 547 |

*They Have a Battle Cruiser* shows the difference between the systems: by NPV
red is 19 points ahead, but CPV, which charges more for red's one big ship,
puts red 50 ahead.

## Sources

- *Fleet Book 1*, Ground Zero Games, 1998: *Ship Design* and the *Mass and
  Points Cost Table*, pages 10–11; the FSE designs, pages 27–28. (The book is
  GZG's copyright and is not kept in this repo.)
- [Full Thrust – CPV](https://fullthrust.star-ranger.com/CPV.htm), Star
  Combat News: the CPV hull formula and example ships with mass, NPV and CPV.
- [Mad Tin Hatter: Full Thrust, Needle in a Nebula AAR 1](https://themadtinhatter.blogspot.com/2015/03/full-thrust-needle-in-nebula-aar-1.html):
  how standard points favour big ships.
- [Full Thrust Fleet Tool](https://fullthrust-tools.vercel.app/): a ship
  builder that works out NPV and CPV.
- [Full Thrust](https://en.wikipedia.org/wiki/Full_Thrust) on Wikipedia.
