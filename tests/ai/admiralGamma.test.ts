import { describe, expect, it } from 'vitest';
import {
  BATTLE_MARGIN,
  admiralGamma,
  assessBattle,
  evadeOrder,
  gammaVolley,
  openingSpeed,
  planShot,
  stanceFor,
  threatTo,
} from '../../src/ai/admiralGamma';
import { distance, projectedEnemies } from '../../src/ai/tactics';
import { emptyFireState } from '../../src/game/fire';
import type { GameState } from '../../src/game/state';
import { BATTLE_AREA_RANGE } from '../../src/rules/battleArea';
import { resolveMove } from '../../src/rules/movement';
import { isValidOrder } from '../../src/rules/orders';
import type { Ship, ShipDesign } from '../../src/rules/ship';
import { CRUISER, ESCORT, PLAYERS, beam, design, ship } from '../support/fireFixtures';
import { gameState } from '../support/gameState';

const ALL_ROUND = ['FP', 'F', 'FS', 'AS', 'AP'] as const;

/** A battlecruiser-sized ship with a single class-1 beam: big, but weak. */
const BIG_WEAK: ShipDesign = { ...ESCORT, id: 'bigweak', ssd: { ...ESCORT.ssd, size: 5 } };
/** Four all-round class-1 beams: deadly up close, nothing beyond 12 mu. */
const BRAWLER = design(
  'brawler',
  [1, 1, 1, 1].map(() => beam(1, [...ALL_ROUND])),
  1,
  [4, 4],
);
/** One forward class-3 beam: reaches 36 mu. */
const SNIPER = design('sniper', [beam(3, ['FP', 'F', 'FS'])], 1, [4, 4]);

const DESIGNS = new Map<string, ShipDesign>([
  ['cruiser', CRUISER],
  ['escort', ESCORT],
  ['bigweak', BIG_WEAK],
  ['brawler', BRAWLER],
  ['sniper', SNIPER],
]);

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

describe('stanceFor', () => {
  it('presses when well ahead, trades when level and is careful when well behind', () => {
    const cruiser = (id: string, playerId: string, x: number) => ship(id, playerId, 'cruiser', x, 0);
    expect(stanceFor(plotting([cruiser('R1', 'red', 0), cruiser('R2', 'red', 5), cruiser('B', 'blue', 50)]), 'red')).toBe(
      'press',
    );
    expect(stanceFor(plotting([cruiser('R', 'red', 0), cruiser('B', 'blue', 50)]), 'red')).toBe('trade');
    expect(stanceFor(plotting([cruiser('R', 'red', 0), cruiser('B1', 'blue', 50), cruiser('B2', 'blue', 55)]), 'red')).toBe(
      'careful',
    );
  });
});

describe('threatTo', () => {
  const enemyAt = (view: GameState) => projectedEnemies(view, 'red')[0]!;

  it('lets the enemy turn as far as its thrust allows to bring its guns to bear', () => {
    // The sniper (thrust 4) can turn 2 points, 60°: enough to reach a point abeam, not one astern.
    const view = plotting([ship('R', 'red', 'escort', 0, 50), ship('B', 'blue', 'sniper', 0, 0)]);
    expect(threatTo(view, enemyAt(view), { x: 20, y: 0 })).toBeCloseTo(4 / 3);
    expect(threatTo(view, enemyAt(view), { x: 0, y: 20 })).toBe(0);
  });

  it('is nothing from a ship with no working fire control', () => {
    const view = plotting([ship('R', 'red', 'escort', 0, 50), { ...ship('B', 'blue', 'sniper', 0, 0), fireControlsLost: [0] }]);
    expect(threatTo(view, enemyAt(view), { x: 0, y: -10 })).toBe(0);
  });
});

describe('Gamma moving', () => {
  it('gives every ship a legal order', () => {
    const view = plotting([
      { ...ship('R1', 'red', 'cruiser', 0, 0), velocity: 3 },
      ship('R2', 'red', 'escort', 10, 0, 3),
      { ...ship('B', 'blue', 'cruiser', 0, -40, 6), velocity: 2 },
    ]);
    const orders = admiralGamma.plotOrders(view, 'red');
    expect(Object.keys(orders).sort()).toEqual(['R1', 'R2']);
    for (const [id, order] of Object.entries(orders)) {
      expect(
        isValidOrder(
          view.ships.find((candidate) => candidate.id === id)!,
          order,
        ),
      ).toBe(true);
    }
  });

  it("doesn't depend on the enemy's secret orders", () => {
    const ships = [ship('R', 'red', 'cruiser', 0, 0), ship('B', 'blue', 'cruiser', 0, -40, 6)];
    const secret = plotting(ships, { B: { thrustChange: 2, turnDirection: 'S', turnPoints: 2 } });
    expect(admiralGamma.plotOrders(secret, 'red')).toEqual(admiralGamma.plotOrders(plotting(ships), 'red'));
  });

  it('closes in with a ship whose weapons only reach 12 mu', () => {
    const view = plotting([ship('R', 'red', 'brawler', 0, 0), ship('B', 'blue', 'sniper', 0, -16, 6)]);
    const move = resolveMove(view.ships[0]!, admiralGamma.plotOrders(view, 'red')['R']!);
    expect(distance(move.end.position, { x: 0, y: -16 })).toBeLessThanOrEqual(12);
  });

  it('when behind, keeps a long-ranged ship out of reach of an enemy that only reaches 12 mu', () => {
    // Half its hull gone, the sniper is well behind, so careful.
    const view = plotting([ship('R', 'red', 'sniper', 0, 0, 12, 4), ship('B', 'blue', 'brawler', 0, -16, 6)]);
    expect(stanceFor(view, 'red')).toBe('careful');
    const move = resolveMove(view.ships[0]!, admiralGamma.plotOrders(view, 'red')['R']!);
    const range = distance(move.end.position, { x: 0, y: -16 });
    expect(range).toBeGreaterThan(12);
    expect(range).toBeLessThanOrEqual(36);
  });

  it('chases a ship running away faster than its own thrust', () => {
    // The enemy is 60 mu ahead at velocity 10, running; the cruiser has thrust 4.
    const view = plotting([
      { ...ship('R', 'red', 'cruiser', 0, 0), velocity: 4 },
      { ...ship('B', 'blue', 'escort', 0, -60), velocity: 10 },
    ]);
    const move = resolveMove(view.ships[0]!, admiralGamma.plotOrders(view, 'red')['R']!);
    expect(move.velocity).toBe(8);
  });

  it('keeps up the chase once in reach of a ship still running away faster than its thrust', () => {
    // The enemy is 24 mu ahead at velocity 10, running; the cruiser (thrust 4) is already at 8.
    const view = plotting([
      { ...ship('R', 'red', 'cruiser', 0, 0), velocity: 8 },
      { ...ship('B', 'blue', 'escort', 0, -24), velocity: 10 },
    ]);
    const move = resolveMove(view.ships[0]!, admiralGamma.plotOrders(view, 'red')['R']!);
    expect(move.velocity).toBeGreaterThanOrEqual(8);
  });

  it('measures how fast an enemy opens the range', () => {
    const me = { position: { x: 0, y: 0 } };
    expect(openingSpeed(me, { position: { x: 0, y: -20 }, course: 12, velocity: 10 })).toBeCloseTo(10);
    expect(openingSpeed(me, { position: { x: 0, y: -20 }, course: 6, velocity: 10 })).toBeCloseTo(-10);
    expect(openingSpeed(me, { position: { x: 0, y: -20 }, course: 3, velocity: 10 })).toBeCloseTo(0);
  });

  it('gets a ship that can no longer fire away from the enemy, but keeps it in the battle', () => {
    const view = plotting([
      { ...ship('R', 'red', 'escort', 0, 0, 6), fireControlsLost: [0] },
      ship('B', 'blue', 'cruiser', 0, -10, 6),
    ]);
    const order = evadeOrder(view, view.ships[0]!, assessBattle(view, 'red'));
    const end = resolveMove(view.ships[0]!, order).end.position;
    expect(distance(end, { x: 0, y: -10 })).toBeGreaterThan(10);
    expect(distance(end, { x: 0, y: -10 })).toBeLessThanOrEqual(BATTLE_AREA_RANGE - BATTLE_MARGIN);
  });
});

describe('Gamma firing', () => {
  it('fires the heaviest shot first, not the largest ship', () => {
    const view = firing([
      ship('BIG', 'red', 'bigweak', 0, 0),
      ship('CR', 'red', 'cruiser', 5, 0),
      ship('B', 'blue', 'cruiser', 3, -10),
    ]);
    expect(gammaVolley(view, 'red')).toMatchObject({ shooterId: 'CR', targetId: 'B' });
  });

  it('holds weapons back for a second target once a kill is likely', () => {
    // B1 has a single hull box left; B2 is also in reach of every weapon but the forward ones.
    const view = firing([
      ship('CR', 'red', 'cruiser', 0, 0),
      ship('B1', 'blue', 'escort', 0, -4, 12, 3),
      ship('B2', 'blue', 'escort', 6, -6),
    ]);
    const shot = planShot(view, view.ships[0]!, view.ships[1]!);
    expect(shot.weapons.length).toBeGreaterThan(0);
    expect(shot.weapons.length).toBeLessThan(4);
  });

  it('fires every weapon that bears when there is no second target', () => {
    const view = firing([ship('CR', 'red', 'cruiser', 0, 0), ship('B1', 'blue', 'escort', 0, -4, 12, 3)]);
    expect(planShot(view, view.ships[0]!, view.ships[1]!).weapons).toEqual([0, 1, 2, 3]);
  });

  it('stops when nothing can fire', () => {
    expect(gammaVolley(firing([ship('R', 'red', 'escort', 0, 0), ship('B', 'blue', 'escort', 0, -80)]), 'red')).toBeNull();
  });
});
