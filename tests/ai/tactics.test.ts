import { describe, expect, it } from 'vitest';
import { bestOrder, biggestThreat, closeThenHold, designThrust, firepower, isSmall } from '../../src/ai/tactics';
import type { GameState } from '../../src/game/state';
import { isValidOrder } from '../../src/rules/orders';
import type { Ship, ShipDesign } from '../../src/rules/ship';
import { CRUISER, ESCORT, PLAYERS, ship } from '../support/fireFixtures';
import { gameState } from '../support/gameState';

const BIG: ShipDesign = { ...CRUISER, id: 'big', ssd: { ...CRUISER.ssd, size: 4 }, drives: [{ thrust: 3 }, { thrust: 3 }] };
const SMALL: ShipDesign = { ...ESCORT, id: 'small' };
const DESIGNS = new Map([
  ['big', BIG],
  ['small', SMALL],
]);

const state = (ships: Ship[]): GameState =>
  gameState({ players: PLAYERS, designs: DESIGNS, ships, phase: { kind: 'plotting', playerId: 'red' } });

describe('firepower', () => {
  // The cruiser: a 3-arc class 3 (6 mass), a 3-arc class 2 (2), an all-round class 1 (1)
  // and a 1-arc torpedo (4): 13 mass of weapons, at 3 points a mass.
  const cruiser = ship('B', 'blue', 'big', 0, 0);

  it('is the points cost of the working weapons', () => {
    expect(firepower(state([cruiser]), cruiser)).toBe(39);
    expect(firepower(state([{ ...cruiser, weaponsLost: [0] }]), { ...cruiser, weaponsLost: [0] })).toBe(21);
  });

  it('is nothing with no working fire control, however many weapons are left', () => {
    const blind = { ...cruiser, fireControlsLost: [0, 1] };
    expect(firepower(state([blind]), blind)).toBe(0);
    const oneLeft = { ...cruiser, fireControlsLost: [0] };
    expect(firepower(state([oneLeft]), oneLeft)).toBe(39);
  });
});

describe('biggestThreat', () => {
  it('is the enemy with the most firepower, where it will be after its move', () => {
    const view = state([
      ship('R', 'red', 'small', 0, 0),
      ship('B1', 'blue', 'small', 0, -10),
      { ...ship('B2', 'blue', 'big', 0, -30), velocity: 4 },
    ]);
    const threat = biggestThreat(view, 'red', { x: 0, y: 0 })!;
    expect(threat.ship.id).toBe('B2');
    expect(threat.position.y).toBeCloseTo(-34);
  });

  it('passes over a ship with no working fire control', () => {
    const view = state([
      ship('R', 'red', 'small', 0, 0),
      ship('B1', 'blue', 'small', 0, -10),
      { ...ship('B2', 'blue', 'big', 0, -30), fireControlsLost: [0, 1] },
    ]);
    expect(biggestThreat(view, 'red', { x: 0, y: 0 })!.ship.id).toBe('B1');
  });

  it('is null with no enemy ships', () => {
    expect(biggestThreat(state([ship('R', 'red', 'small', 0, 0)]), 'red', { x: 0, y: 0 })).toBeNull();
  });
});

describe('isSmall and designThrust', () => {
  it('counts size classes 1 and 2 as small', () => {
    expect(isSmall({ ssd: { size: 1, weaponRows: [] } })).toBe(true);
    expect(isSmall({ ssd: { size: 2, weaponRows: [] } })).toBe(true);
    expect(isSmall({ ssd: { size: 3, weaponRows: [] } })).toBe(false);
  });

  it('adds up every drive', () => {
    expect(designThrust(BIG)).toBe(6);
  });
});

describe('bestOrder', () => {
  it('returns the legal order with the lowest key', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    // Fastest first: the highest velocity has the lowest key.
    expect(bestOrder(stopped, (move, order) => [-move.velocity, order.turnPoints])).toEqual({
      thrustChange: 4,
      turnDirection: 'P',
      turnPoints: 0,
    });
  });
});

describe('closeThenHold', () => {
  it('closes at full speed while outside the range, and every order is legal', () => {
    const stopped = ship('R', 'red', 'small', 0, 0);
    const order = closeThenHold(stopped, { range: 12, closeOn: { x: 0, y: -30 }, face: { x: 0, y: -30 } });
    expect(order).toEqual({ thrustChange: 4, turnDirection: 'P', turnPoints: 0 });
    expect(isValidOrder(stopped, order)).toBe(true);
  });

  it('stops and faces once inside the range', () => {
    const moving = { ...ship('R', 'red', 'small', 0, 0), velocity: 2 };
    expect(closeThenHold(moving, { range: 12, closeOn: { x: 0, y: -10 }, face: { x: 50, y: 0 } })).toEqual({
      thrustChange: -2,
      turnDirection: 'S',
      turnPoints: 2,
    });
  });
});
