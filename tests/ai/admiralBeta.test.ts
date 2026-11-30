import { describe, expect, it } from 'vitest';
import {
  ASTERN_DISTANCE,
  DANGER_RANGE,
  FLANK_SPEED_FACTOR,
  HOLD_RANGE,
  GUARD_DISTANCE,
  SCREEN_DISTANCE,
  STATION_SPACING,
  admiralBeta,
  betaRole,
  escortStations,
  stationOrder,
  betaVolley,
  dangerAt,
  flankGoal,
  flankOrder,
  flankTarget,
  flankersCommitted,
  isFlanker,
} from '../../src/ai/admiralBeta';
import { projectedEnemies } from '../../src/ai/tactics';
import { emptyFireState } from '../../src/game/fire';
import type { GameState } from '../../src/game/state';
import { resolveMove } from '../../src/rules/movement';
import { isValidOrder } from '../../src/rules/orders';
import type { Ship, ShipDesign } from '../../src/rules/ship';
import { CRUISER, ESCORT, PLAYERS, ship } from '../support/fireFixtures';
import { gameState } from '../support/gameState';

const sized = (base: ShipDesign, id: string, size: 1 | 2 | 3 | 4 | 5, thrust: number, npv: number): ShipDesign => ({
  ...base,
  id,
  ssd: { ...base.ssd, size },
  drives: [{ thrust }],
  points: { npv, cpv: npv },
});

/** A fast frigate (thrust 8), a slow destroyer (4), a slow frigate (4), a cruiser (6) and a battlecruiser (4). */
const DESIGNS = new Map([
  ['ff', sized(ESCORT, 'ff', 1, 8, 60)],
  ['dd', sized(ESCORT, 'dd', 2, 4, 70)],
  ['sf', sized(ESCORT, 'sf', 1, 4, 55)],
  ['cl', sized(CRUISER, 'cl', 3, 6, 100)],
  ['bc', sized(CRUISER, 'bc', 5, 4, 250)],
]);

/** A ship with its drives as its design has them. */
const vessel = (id: string, playerId: string, designId: string, x: number, y: number, course = 12, velocity = 0): Ship => ({
  ...ship(id, playerId, designId, x, y, course),
  velocity,
  drives: DESIGNS.get(designId)!.drives.map((drive) => ({ thrust: drive.thrust, functional: true })),
});

const plotting = (ships: Ship[], orders: GameState['orders'] = {}): GameState =>
  gameState({ players: PLAYERS, designs: DESIGNS, ships, orders, phase: { kind: 'plotting', playerId: 'red' } });

const firing = (ships: Ship[]): GameState =>
  gameState({
    players: PLAYERS,
    designs: DESIGNS,
    ships,
    phase: { kind: 'firing', playerId: 'red', activeShipId: null },
    fire: emptyFireState(),
  });

const enemy = (view: GameState, id: string) => projectedEnemies(view, 'red').find((entry) => entry.ship.id === id)!;

describe('who flanks', () => {
  it("is a frigate or destroyer faster than the enemy's fastest cruiser or battlecruiser", () => {
    const view = plotting([
      vessel('FF', 'red', 'ff', 0, 0),
      vessel('DD', 'red', 'dd', 5, 0),
      vessel('CL', 'red', 'cl', 10, 0),
      vessel('B1', 'blue', 'cl', 0, -60),
      vessel('B2', 'blue', 'bc', 10, -60),
    ]);
    const ships = view.ships;
    expect(isFlanker(view, 'red', ships[0]!)).toBe(true); // thrust 8, faster than the cruiser
    expect(isFlanker(view, 'red', ships[1]!)).toBe(false); // thrust 4, slower: it fights with the main force
    expect(isFlanker(view, 'red', ships[2]!)).toBe(false); // not a small ship
  });

  it('is nobody once the enemy has no cruisers or battlecruisers', () => {
    const view = plotting([vessel('FF', 'red', 'ff', 0, 0), vessel('B1', 'blue', 'dd', 0, -60)]);
    expect(isFlanker(view, 'red', view.ships[0]!)).toBe(false);
  });
});

describe('flankTarget', () => {
  it("is the enemy's largest big ship, then the next once it's gone", () => {
    const ships = [
      vessel('FF', 'red', 'ff', 0, 0),
      vessel('B1', 'blue', 'cl', 0, -60),
      vessel('B2', 'blue', 'bc', 10, -60),
      vessel('B3', 'blue', 'dd', 20, -60),
    ];
    expect(flankTarget(plotting(ships), 'red')!.ship.id).toBe('B2');
    expect(flankTarget(plotting(ships.filter((entry) => entry.id !== 'B2')), 'red')!.ship.id).toBe('B1');
  });
});

describe('dangerAt', () => {
  // A cruiser at the origin, facing north (course 12).
  const view = plotting([vessel('FF', 'red', 'ff', 0, 60), vessel('B', 'blue', 'cl', 0, 0)]);

  it("counts points in a big ship's front 180° within DANGER_RANGE", () => {
    expect(dangerAt(view, 'red', { x: 0, y: -20 })).toBe(1);
    expect(dangerAt(view, 'red', { x: 30, y: 0 })).toBe(1); // abeam is still in the forward arcs
  });

  it('leaves out points behind it, or out of range', () => {
    expect(dangerAt(view, 'red', { x: 0, y: 20 })).toBe(0);
    expect(dangerAt(view, 'red', { x: 0, y: -(DANGER_RANGE + 1) })).toBe(0);
  });
});

describe('flankGoal', () => {
  it('is astern of the target once the flanker is behind it', () => {
    const view = plotting([vessel('FF', 'red', 'ff', 0, 40), vessel('B', 'blue', 'cl', 0, 0)]);
    const goal = flankGoal(view, 'red', view.ships[0]!, enemy(view, 'B'));
    expect(goal.x).toBeCloseTo(0);
    expect(goal.y).toBeCloseTo(ASTERN_DISTANCE);
  });

  it("is a point off the target's quarter on the flanker's side, clear of its forward arcs, while ahead of it", () => {
    const view = plotting([vessel('FF', 'red', 'ff', 20, -50), vessel('B', 'blue', 'cl', 0, 0)]);
    const goal = flankGoal(view, 'red', view.ships[0]!, enemy(view, 'B'));
    expect(goal.x).toBeGreaterThan(0); // the starboard side, where the flanker is
    expect(goal.y).toBeGreaterThan(0); // abaft the beam
    expect(dangerAt(view, 'red', goal)).toBe(0);
  });
});

describe('flankOrder', () => {
  it('may go up to FLANK_SPEED_FACTOR times its thrust, and no faster', () => {
    // Far off, behind the target, just under its top speed: it builds up speed, but no further.
    const ships = [vessel('FF', 'red', 'ff', 0, 400, 12, FLANK_SPEED_FACTOR * 8 - 2), vessel('B', 'blue', 'cl', 0, 0)];
    const view = plotting(ships);
    const flanker = view.ships[0]!;
    const move = resolveMove(flanker, flankOrder(view, 'red', flanker, enemy(view, 'B')));
    expect(move.velocity).toBe(FLANK_SPEED_FACTOR * 8);
  });

  // Just outside the cruiser's range, off its starboard bow, heading west towards it;
  // red's own cruiser, the main force, is far off.
  const approach = (target: Ship) =>
    plotting([vessel('FF', 'red', 'ff', 40, -5, 9, 4), vessel('CL', 'red', 'cl', 200, 200), target]);

  it("keeps out of the target's forward arcs when it can", () => {
    const view = approach(vessel('B', 'blue', 'cl', 0, 0));
    const flanker = view.ships[0]!;
    const order = flankOrder(view, 'red', flanker, enemy(view, 'B'));
    expect(isValidOrder(flanker, order)).toBe(true);
    expect(dangerAt(view, 'red', resolveMove(flanker, order).end.position)).toBe(0);
  });

  it('goes straight in, arcs or not, once the target is down to half its hull', () => {
    // The cruiser has 4 hull boxes (the fixture's [2, 2]); 2 hits leave it at half.
    const view = approach({ ...vessel('B', 'blue', 'cl', 0, 0), hullDamage: 2 });
    const target = enemy(view, 'B');
    expect(flankersCommitted(view, 'red', target)).toBe(true);
    const flanker = view.ships[0]!;
    const end = resolveMove(flanker, flankOrder(view, 'red', flanker, target)).end.position;
    expect(Math.hypot(end.x, end.y - ASTERN_DISTANCE)).toBeLessThan(Math.hypot(40, -5 - ASTERN_DISTANCE));
  });

  it('commits once the main force is gone, but not before', () => {
    const withMainForce = approach(vessel('B', 'blue', 'cl', 0, 0));
    expect(flankersCommitted(withMainForce, 'red', enemy(withMainForce, 'B'))).toBe(false);
    const alone = plotting([vessel('FF', 'red', 'ff', 40, -5, 9, 4), vessel('B', 'blue', 'cl', 0, 0)]);
    expect(flankersCommitted(alone, 'red', enemy(alone, 'B'))).toBe(true);
  });

  it('closes on the point astern once behind the target', () => {
    const view = plotting([vessel('FF', 'red', 'ff', 0, 40), vessel('B', 'blue', 'cl', 0, 0)]);
    const flanker = view.ships[0]!;
    const end = resolveMove(flanker, flankOrder(view, 'red', flanker, enemy(view, 'B'))).end.position;
    expect(Math.hypot(end.x, end.y - ASTERN_DISTANCE)).toBeLessThan(40 - ASTERN_DISTANCE);
  });
});

describe('plotOrders', () => {
  it('gives every one of his ships a legal order, and none to the enemy', () => {
    const view = plotting([
      vessel('FF', 'red', 'ff', 40, 0, 9, 6),
      vessel('CL', 'red', 'cl', 50, 10, 9, 6),
      vessel('B1', 'blue', 'cl', 0, 0, 3, 4),
      vessel('B2', 'blue', 'bc', -5, 10, 3, 4),
    ]);
    const orders = admiralBeta.plotOrders(view, 'red');
    expect(Object.keys(orders).sort()).toEqual(['CL', 'FF']);
    for (const [shipId, order] of Object.entries(orders)) {
      expect(
        isValidOrder(
          view.ships.find((candidate) => candidate.id === shipId)!,
          order,
        ),
      ).toBe(true);
    }
  });

  it('closes the main force on the biggest threat, then holds within HOLD_RANGE', () => {
    const far = plotting([vessel('CL', 'red', 'cl', 0, 0), vessel('B', 'blue', 'cl', 0, -40)]);
    expect(admiralBeta.plotOrders(far, 'red')['CL']).toEqual({ thrustChange: 6, turnDirection: 'P', turnPoints: 0 });
    const near = plotting([vessel('CL', 'red', 'cl', 0, 0, 12, 3), vessel('B', 'blue', 'cl', 0, -(HOLD_RANGE - 2))]);
    expect(admiralBeta.plotOrders(near, 'red')['CL']).toMatchObject({ thrustChange: -3 });
  });

  it("isn't swayed by the enemy's plotted orders", () => {
    const ships = [vessel('FF', 'red', 'ff', 40, 0, 9, 6), vessel('B', 'blue', 'cl', 0, 0, 3, 4)];
    const secret = plotting(ships, { B: { thrustChange: 2, turnDirection: 'S', turnPoints: 2 } });
    expect(admiralBeta.plotOrders(secret, 'red')).toEqual(admiralBeta.plotOrders(plotting(ships), 'red'));
  });
});

describe('betaVolley', () => {
  it('has the main force shoot the biggest threat first, ignoring a ship that can no longer aim', () => {
    const view = firing([
      vessel('CL', 'red', 'cl', 0, 0),
      { ...vessel('B1', 'blue', 'bc', 0, -8), fireControlsLost: [0, 1] },
      vessel('B2', 'blue', 'dd', 3, -8),
    ]);
    expect(betaVolley(view, 'red')).toEqual({ shooterId: 'CL', targetId: 'B2' });
  });

  it('has a flanker shoot its flank target first', () => {
    const view = firing([vessel('FF', 'red', 'ff', 0, 0), vessel('B1', 'blue', 'cl', 0, -8), vessel('B2', 'blue', 'bc', 3, -8)]);
    // The cruiser has the same firepower; the flank target is the battlecruiser, the largest.
    expect(betaVolley(view, 'red')).toEqual({ shooterId: 'FF', targetId: 'B2' });
  });
});

describe('betaRole', () => {
  it('flanks with fast small ships, screens with slow destroyers and guards the flank with slow frigates', () => {
    const view = plotting([
      vessel('FF', 'red', 'ff', 0, 0),
      vessel('DD', 'red', 'dd', 5, 0),
      vessel('SF', 'red', 'sf', 10, 0),
      vessel('CL', 'red', 'cl', 15, 0),
      vessel('B', 'blue', 'cl', 0, -60),
    ]);
    expect(view.ships.slice(0, 4).map((own) => betaRole(view, 'red', own))).toEqual(['flanker', 'screen', 'guard', 'main']);
  });

  it('makes slow small ships the main force when he has no cruiser or battlecruiser', () => {
    const view = plotting([vessel('DD', 'red', 'dd', 0, 0), vessel('SF', 'red', 'sf', 5, 0), vessel('B', 'blue', 'cl', 0, -60)]);
    expect(view.ships.slice(0, 2).map((own) => betaRole(view, 'red', own))).toEqual(['main', 'main']);
  });
});

describe('escortStations', () => {
  // The main force will end at the origin; the biggest threat is due north.
  const main = { x: 0, y: 0 };

  it('puts the destroyers SCREEN_DISTANCE ahead, towards the threat, spread sideways', () => {
    const view = plotting([
      vessel('DD1', 'red', 'dd', 0, 5),
      vessel('DD2', 'red', 'dd', 5, 5),
      vessel('CL', 'red', 'cl', 0, 0),
      vessel('B', 'blue', 'cl', 0, -40),
    ]);
    const stations = escortStations(view, 'red', main);
    const one = stations['DD1']!.station;
    const two = stations['DD2']!.station;
    expect(one.y).toBeCloseTo(-SCREEN_DISTANCE);
    expect(two.y).toBeCloseTo(-SCREEN_DISTANCE);
    expect(Math.abs(one.x - two.x)).toBeCloseTo(STATION_SPACING);
    expect(stations['DD1']!.face).toEqual({ x: 0, y: -40 });
  });

  it("puts the frigates GUARD_DISTANCE off the side the enemy's small ships are on, facing them", () => {
    const view = plotting([
      vessel('SF', 'red', 'sf', 0, 5),
      vessel('CL', 'red', 'cl', 0, 0),
      vessel('B', 'blue', 'cl', 0, -40),
      vessel('E', 'blue', 'dd', 25, -20),
    ]);
    const guard = escortStations(view, 'red', main)['SF']!;
    expect(guard.station.x).toBeCloseTo(GUARD_DISTANCE);
    expect(guard.station.y).toBeCloseTo(0);
    expect(guard.face).toEqual({ x: 25, y: -20 });
  });

  it('gives the frigates a side each when the enemy has no small ships', () => {
    const view = plotting([
      vessel('SF1', 'red', 'sf', 0, 5),
      vessel('SF2', 'red', 'sf', 5, 5),
      vessel('CL', 'red', 'cl', 0, 0),
      vessel('B', 'blue', 'cl', 0, -40),
    ]);
    const stations = escortStations(view, 'red', main);
    expect(stations['SF1']!.station.x).toBeCloseTo(-stations['SF2']!.station.x);
    expect(Math.abs(stations['SF1']!.station.x)).toBeCloseTo(GUARD_DISTANCE);
  });
});

describe('stationOrder', () => {
  it('heads for the station, no faster than its thrust', () => {
    const escort = vessel('DD', 'red', 'dd', 0, 0);
    expect(stationOrder(escort, { x: 0, y: -3 }, { x: 0, y: -40 })).toEqual({
      thrustChange: 3,
      turnDirection: 'P',
      turnPoints: 0,
    });
    expect(resolveMove(escort, stationOrder(escort, { x: 0, y: -30 }, { x: 0, y: -40 })).velocity).toBe(4);
  });
});

describe('Beta with escorts', () => {
  it('gives the screen and the flank guard legal orders', () => {
    const view = plotting([
      vessel('DD', 'red', 'dd', 0, 10, 12, 4),
      vessel('SF', 'red', 'sf', 10, 10, 12, 4),
      vessel('CL', 'red', 'cl', 5, 5, 12, 6),
      vessel('B', 'blue', 'cl', 0, -60, 6, 4),
    ]);
    const orders = admiralBeta.plotOrders(view, 'red');
    expect(Object.keys(orders).sort()).toEqual(['CL', 'DD', 'SF']);
    for (const [shipId, order] of Object.entries(orders)) {
      expect(
        isValidOrder(
          view.ships.find((candidate) => candidate.id === shipId)!,
          order,
        ),
      ).toBe(true);
    }
  });

  it('has a flank guard frigate shoot enemy small ships first', () => {
    const view = firing([
      vessel('SF', 'red', 'sf', 0, 0),
      vessel('CL', 'red', 'cl', 40, 40),
      vessel('B1', 'blue', 'cl', 0, -8),
      vessel('B2', 'blue', 'dd', 3, -8),
    ]);
    // The cruiser fires first (largest); move it out of reach so the guard's choice shows.
    expect(betaVolley(view, 'red')).toEqual({ shooterId: 'SF', targetId: 'B2' });
  });
});
