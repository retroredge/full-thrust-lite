import { describe, expect, it } from 'vitest';
import { ADMIRALS, admiralById } from '../../src/ai/admiral';
import {
  STOP_RANGE,
  admiralAlpha,
  alphaOrder,
  alphaVolley,
  enemyBulk,
  legalOrders,
  nearestEnemy,
} from '../../src/ai/admiralAlpha';
import { emptyFireState } from '../../src/game/fire';
import type { GameState } from '../../src/game/state';
import { isValidOrder } from '../../src/rules/orders';
import type { Ship, ShipDesign } from '../../src/rules/ship';
import { CRUISER, ESCORT, PLAYERS, ship } from '../support/fireFixtures';
import { gameState } from '../support/gameState';

const BIG: ShipDesign = { ...CRUISER, id: 'big', points: { npv: 150, cpv: 130 }, ssd: { ...CRUISER.ssd, size: 4 } };
const SMALL: ShipDesign = { ...ESCORT, id: 'small', points: { npv: 50, cpv: 40 } };
/** A small ship worth more points than BIG: size class comes first. */
const DEAR: ShipDesign = { ...ESCORT, id: 'dear', points: { npv: 200, cpv: 180 } };
const DESIGNS = new Map([
  ['big', BIG],
  ['small', SMALL],
  ['dear', DEAR],
]);

const moving = (base: Ship, velocity: number, course = base.course): Ship => ({ ...base, velocity, course });

const plotting = (ships: Ship[], orders: GameState['orders'] = {}): GameState =>
  gameState({ players: PLAYERS, designs: DESIGNS, ships, orders, phase: { kind: 'plotting', playerId: 'red' } });

const firing = (ships: Ship[], activeShipId: string | null = null): GameState =>
  gameState({
    players: PLAYERS,
    designs: DESIGNS,
    ships,
    phase: { kind: 'firing', playerId: 'red', activeShipId },
    fire: emptyFireState(),
  });

describe('the admiral registry', () => {
  it('has Admiral Alpha, then Beta, then Gamma', () => {
    expect(ADMIRALS.map((admiral) => admiral.name)).toEqual(['Admiral Alpha', 'Admiral Beta', 'Admiral Gamma']);
    expect(admiralById('alpha')).toBe(admiralAlpha);
    expect(() => admiralById('omega')).toThrow(/no admiral/);
  });
});

describe('enemyBulk', () => {
  it('is where the enemy will be after the next move, at its present course and velocity', () => {
    const state = plotting([ship('R', 'red', 'small', 0, 0), moving(ship('B', 'blue', 'small', 0, 0), 6, 3)]);
    const bulk = enemyBulk(state, 'red')!;
    expect(bulk.x).toBeCloseTo(6);
    expect(bulk.y).toBeCloseTo(0);
  });

  it('weights each enemy by the hull boxes it has left', () => {
    // Four boxes left to the north, one to the south.
    const state = plotting([
      ship('R', 'red', 'small', 0, 0),
      ship('N', 'blue', 'small', 0, -30),
      ship('S', 'blue', 'small', 0, 30, 12, 3),
    ]);
    expect(enemyBulk(state, 'red')!.y).toBeCloseTo((-30 * 4 + 30 * 1) / 5);
  });

  it('is null with no enemy ships', () => {
    expect(enemyBulk(plotting([ship('R', 'red', 'small', 0, 0)]), 'red')).toBeNull();
  });
});

describe('alphaOrder within range of the nearest enemy', () => {
  // The nearest enemy is 10 mu away: stop, then face the aim point.
  const NEAR = { x: 0, y: -10 };

  it('slows a moving ship with all its thrust before turning', () => {
    const fast = moving(ship('R', 'red', 'small', 0, 0), 6);
    expect(alphaOrder(fast, { x: 50, y: 0 }, NEAR)).toEqual({ thrustChange: -4, turnDirection: 'P', turnPoints: 0 });
  });

  it('turns with the thrust left over once the ship can stop', () => {
    const slow = moving(ship('R', 'red', 'small', 0, 0), 2);
    expect(alphaOrder(slow, { x: 50, y: 0 }, NEAR)).toEqual({ thrustChange: -2, turnDirection: 'S', turnPoints: 2 });
  });

  it('turns a stopped ship as far as it can towards the aim point', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    expect(alphaOrder(stopped, { x: 50, y: 0 }, NEAR)).toEqual({ thrustChange: 0, turnDirection: 'S', turnPoints: 2 });
    expect(alphaOrder(stopped, { x: -50, y: 0 }, NEAR)).toEqual({ thrustChange: 0, turnDirection: 'P', turnPoints: 2 });
  });

  it('does nothing when the ship is stopped and already facing the aim point', () => {
    expect(alphaOrder(ship('R', 'red', 'small', 0, 0), { x: 0, y: -50 }, NEAR)).toEqual({
      thrustChange: 0,
      turnDirection: 'P',
      turnPoints: 0,
    });
  });

  it('counts exactly STOP_RANGE as in range', () => {
    const fast = moving(ship('R', 'red', 'small', 0, 0), 4);
    expect(alphaOrder(fast, { x: 0, y: -50 }, { x: 0, y: -STOP_RANGE }).thrustChange).toBe(-4);
  });
});

describe('alphaOrder closing in on the nearest enemy', () => {
  it('heads for a distant enemy at its thrust, no faster, so it can stop in one turn', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    const far = { x: 0, y: -60 };
    expect(alphaOrder(stopped, far, far)).toEqual({ thrustChange: 4, turnDirection: 'P', turnPoints: 0 });
  });

  it('slows a ship going faster than its thrust down to it', () => {
    const fast = moving(ship('R', 'red', 'small', 0, 0), 6);
    const far = { x: 0, y: -60 };
    expect(alphaOrder(fast, far, far)).toEqual({ thrustChange: -2, turnDirection: 'P', turnPoints: 0 });
  });

  it('gets inside the circle, pointing at the enemy, with the least thrust that does it', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    const near = { x: 0, y: -(STOP_RANGE + 2) };
    expect(alphaOrder(stopped, near, near)).toEqual({ thrustChange: 2, turnDirection: 'P', turnPoints: 0 });
  });

  it("goes straight in rather than veering away to stay on the circle's edge", () => {
    // Red's CL1 on turn 1 of the Introductory Scenario: 26.3 mu from where green's
    // nearest frigate will be. Straight on ends 20.4 mu away, inside the circle.
    const cruiser: Ship = {
      ...ship('R', 'red', 'small', 16, -6, 9),
      velocity: 6,
      drives: [
        { thrust: 3, functional: true },
        { thrust: 3, functional: true },
      ],
    };
    const frigate = { x: -10, y: -10 };
    expect(alphaOrder(cruiser, { x: -10, y: 0 }, frigate)).toEqual({ thrustChange: 0, turnDirection: 'P', turnPoints: 0 });
  });

  it('turns towards an enemy off to one side as it closes', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    const east = { x: 60, y: 0 };
    expect(alphaOrder(stopped, east, east)).toEqual({ thrustChange: 2, turnDirection: 'S', turnPoints: 2 });
  });
});

describe('nearestEnemy', () => {
  it('is where the nearest enemy will be after its next move', () => {
    const state = plotting([
      ship('R', 'red', 'small', 0, 0),
      ship('B1', 'blue', 'small', 0, -40),
      moving(ship('B2', 'blue', 'small', 0, -30), 6, 6),
    ]);
    // B2 heads south at 6, from 30 mu to 24 mu away; B1 stays at 40.
    const nearest = nearestEnemy(state, 'red', { x: 0, y: 0 })!;
    expect(nearest.x).toBeCloseTo(0);
    expect(nearest.y).toBeCloseTo(-24);
  });
});

describe('plotOrders', () => {
  it('gives every one of his ships a legal order, and none to the enemy', () => {
    const state = plotting([
      moving(ship('R1', 'red', 'big', 0, 0), 6),
      moving(ship('R2', 'red', 'small', 10, 0, 6), 3),
      ship('B1', 'blue', 'small', 40, -20),
    ]);
    const orders = admiralAlpha.plotOrders(state, 'red');
    expect(Object.keys(orders).sort()).toEqual(['R1', 'R2']);
    for (const [shipId, order] of Object.entries(orders)) {
      expect(
        isValidOrder(
          state.ships.find((candidate) => candidate.id === shipId)!,
          order,
        ),
      ).toBe(true);
    }
  });

  it('turns towards the side of the enemy with more hull left', () => {
    const state = plotting([
      ship('R', 'red', 'small', 0, 0, 3),
      ship('N', 'blue', 'small', 0, -20),
      ship('S', 'blue', 'small', 0, 20, 12, 3),
    ]);
    expect(admiralAlpha.plotOrders(state, 'red')['R']).toMatchObject({ turnDirection: 'P', turnPoints: 2 });
  });

  it("isn't swayed by the enemy's plotted orders", () => {
    const ships = [ship('R', 'red', 'small', 0, 0), ship('B', 'blue', 'small', 30, 0)];
    const secret = plotting(ships, { B: { thrustChange: 4, turnDirection: 'S', turnPoints: 0 } });
    expect(admiralAlpha.plotOrders(secret, 'red')).toEqual(admiralAlpha.plotOrders(plotting(ships), 'red'));
  });
});

describe('legalOrders', () => {
  it('lists only legal orders, including holding course and speed', () => {
    const fast = moving(ship('R', 'red', 'small', 0, 0), 2);
    const orders = legalOrders(fast);
    expect(orders.every((order) => isValidOrder(fast, order))).toBe(true);
    expect(orders).toContainEqual({ thrustChange: 0, turnDirection: 'P', turnPoints: 0 });
    // Velocity 2 can't drop by more than 2.
    expect(orders.some((order) => order.thrustChange < -2)).toBe(false);
  });
});

describe('alphaVolley', () => {
  it('fires his biggest ship at the biggest enemy in reach', () => {
    const state = firing([
      ship('R1', 'red', 'small', 0, 0),
      ship('R2', 'red', 'big', 5, 0),
      ship('B1', 'blue', 'small', 0, -6),
      ship('B2', 'blue', 'big', 5, -10),
    ]);
    expect(alphaVolley(state, 'red')).toEqual({ shooterId: 'R2', targetId: 'B2' });
  });

  it('goes by size class before points, then points within a class', () => {
    const state = firing([ship('R', 'red', 'big', 0, 0), ship('B1', 'blue', 'dear', 0, -6), ship('B2', 'blue', 'big', 0, -10)]);
    expect(alphaVolley(state, 'red')?.targetId).toBe('B2');
    const small = firing([ship('R', 'red', 'big', 0, 0), ship('B1', 'blue', 'small', 0, -6), ship('B2', 'blue', 'dear', 0, -10)]);
    expect(alphaVolley(small, 'red')?.targetId).toBe('B2');
  });

  it('breaks a tie on size with the fewest hull boxes left, then the nearest', () => {
    const damaged = firing([
      ship('R', 'red', 'big', 0, 0),
      ship('B1', 'blue', 'small', 0, -6),
      ship('B2', 'blue', 'small', 0, -10, 12, 2),
    ]);
    expect(alphaVolley(damaged, 'red')?.targetId).toBe('B2');
    const nearer = firing([
      ship('R', 'red', 'big', 0, 0),
      ship('B1', 'blue', 'small', 0, -10),
      ship('B2', 'blue', 'small', 0, -6),
    ]);
    expect(alphaVolley(nearer, 'red')?.targetId).toBe('B2');
  });

  it('keeps firing the ship part-way through its firing', () => {
    const state = firing(
      [ship('R1', 'red', 'small', 0, 0), ship('R2', 'red', 'big', 5, 0), ship('B', 'blue', 'big', 0, -8)],
      'R1',
    );
    expect(alphaVolley(state, 'red')).toEqual({ shooterId: 'R1', targetId: 'B' });
  });

  it('is null when nothing can fire, or when it is not his go', () => {
    const outOfReach = firing([ship('R', 'red', 'small', 0, 0), ship('B', 'blue', 'small', 0, -200)]);
    expect(alphaVolley(outOfReach, 'red')).toBeNull();
    const inReach = firing([ship('R', 'red', 'small', 0, 0), ship('B', 'blue', 'small', 0, -6)]);
    expect(alphaVolley(inReach, 'blue')).toBeNull();
    expect(alphaVolley(plotting(inReach.ships), 'red')).toBeNull();
  });
});
