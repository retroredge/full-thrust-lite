import { canFire, shipsAbleToFire, validTargets } from '../game/fire';
import { designOf, findShip, type GameState } from '../game/state';
import { DEGREES_PER_POINT, courseVector, type Vec2 } from '../rules/course';
import { hullBoxes, relativeBearing } from '../rules/fire';
import { resolveMove, type MoveResult } from '../rules/movement';
import { isValidOrder, thrustUsed, type Order, type TurnDirection } from '../rules/orders';
import { weaponMass } from '../rules/points';
import { availableThrust, maxTurnPoints, type Ship, type ShipDesign } from '../rules/ship';
import type { VolleyChoice } from './admiral';

/**
 * Building blocks shared by the computer admirals: where the enemy will be,
 * how dangerous each enemy ship is, searching every legal order for the best
 * one, and choosing a volley. Pure, like the rules, and only ever given an
 * admiral's own view of the game.
 */

/** Straight-line distance between two points, in mu. */
export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Rounded so that floating-point noise can't split a tie. */
export function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** An enemy ship, and where it will be after the next move. */
export interface ProjectedEnemy {
  ship: Ship;
  /** Where it will be after the next move, at its present course and velocity (which everyone can see). */
  position: Vec2;
  /** Hull boxes it has left. */
  remaining: number;
}

/** Every enemy ship, each moved on one turn at its present course and velocity. */
export function projectedEnemies(view: GameState, playerId: string): ProjectedEnemy[] {
  return view.ships
    .filter((ship) => ship.playerId !== playerId)
    .map((ship) => {
      const heading = courseVector(ship.course);
      return {
        ship,
        position: { x: ship.position.x + heading.x * ship.velocity, y: ship.position.y + heading.y * ship.velocity },
        remaining: Math.max(1, hullBoxes(designOf(view, ship)) - ship.hullDamage),
      };
    });
}

/**
 * Where the bulk of the enemy fleet will be after the next move: the enemy
 * ships' projected positions, weighted by the hull boxes each has left. Null
 * if there are no enemy ships.
 */
export function enemyBulk(view: GameState, playerId: string): Vec2 | null {
  const enemies = projectedEnemies(view, playerId);
  const weight = enemies.reduce((total, enemy) => total + enemy.remaining, 0);
  if (weight === 0) {
    return null;
  }
  const sum = (axis: 'x' | 'y') => enemies.reduce((total, enemy) => total + enemy.position[axis] * enemy.remaining, 0);
  return { x: sum('x') / weight, y: sum('y') / weight };
}

/** Where the enemy ship nearest `from` will be after the next move, or null if there are no enemy ships. */
export function nearestEnemy(view: GameState, playerId: string, from: Vec2): Vec2 | null {
  let nearest: Vec2 | null = null;
  for (const { position } of projectedEnemies(view, playerId)) {
    if (nearest === null || distance(from, position) < distance(from, nearest)) {
      nearest = position;
    }
  }
  return nearest;
}

/** A frigate or destroyer: size class 1 or 2. Cruisers and battlecruisers (3 to 5) are large. */
export function isSmall(design: Pick<ShipDesign, 'ssd'>): boolean {
  return design.ssd.size <= 2;
}

/** A design's full thrust, with every drive working. */
export function designThrust(design: Pick<ShipDesign, 'drives'>): number {
  return design.drives.reduce((total, drive) => total + drive.thrust, 0);
}

/**
 * How dangerous a ship is: the points cost of its working weapons (3 per
 * mass, from the Fleet Book costs), so a class-3 beam counts for more than a
 * class-1. A ship with no working fire control can't aim anything, so it is
 * no threat at all, however many weapons it still has.
 */
export function firepower(view: GameState, ship: Ship): number {
  const design = designOf(view, ship);
  if (ship.fireControlsLost.length >= design.fireControls) {
    return 0;
  }
  return design.weapons.reduce(
    (total, weapon, index) => total + (ship.weaponsLost.includes(index) ? 0 : 3 * weaponMass(weapon)),
    0,
  );
}

/**
 * Orders ships largest first: by size class (the SSD size, 1 for a frigate up
 * to 5 for a battlecruiser), then by points value within a class.
 */
export function largestFirst(view: GameState): (a: Ship, b: Ship) => number {
  return (a, b) => {
    const first = designOf(view, a);
    const second = designOf(view, b);
    return second.ssd.size - first.ssd.size || second.points.npv - first.points.npv;
  };
}

/**
 * The most dangerous enemy ship (see `firepower`), and where it will be after
 * the next move. Ties go to the one nearest `from`. If no enemy can fire at
 * all, the largest. Null if there are no enemy ships.
 */
export function biggestThreat(view: GameState, playerId: string, from: Vec2): ProjectedEnemy | null {
  const largest = largestFirst(view);
  const enemies = projectedEnemies(view, playerId).sort(
    (a, b) =>
      firepower(view, b.ship) - firepower(view, a.ship) ||
      largest(a.ship, b.ship) ||
      distance(from, a.position) - distance(from, b.position),
  );
  return enemies[0] ?? null;
}

/** Every legal order for a ship: each thrust change with each turn to port or starboard. */
export function legalOrders(ship: Ship): Order[] {
  const thrust = availableThrust(ship);
  const orders: Order[] = [];
  for (let turnPoints = 0; turnPoints <= maxTurnPoints(thrust); turnPoints++) {
    const directions: TurnDirection[] = turnPoints === 0 ? ['P'] : ['P', 'S'];
    for (const turnDirection of directions) {
      for (let thrustChange = -thrust; thrustChange <= thrust; thrustChange++) {
        const order: Order = { thrustChange, turnDirection, turnPoints };
        if (isValidOrder(ship, order)) {
          orders.push(order);
        }
      }
    }
  }
  return orders;
}

/**
 * How far a pose's bow points from a point, in whole course points (30°
 * each), 0 to 6. Whole points, since a ship can only turn by whole points:
 * finer differences would let a slower move that happens to point a degree
 * closer win over a faster one.
 */
export function facingError(pose: Pick<Ship, 'position' | 'course'>, point: Vec2): number {
  const relative = relativeBearing(pose, point);
  return Math.round(rounded(Math.min(relative, 360 - relative)) / DEGREES_PER_POINT);
}

/** Compares two keys number by number, the first difference deciding. Negative if `a` comes first. */
export function compareKeys(a: readonly number[], b: readonly number[]): number {
  for (let index = 0; index < a.length; index++) {
    const difference = a[index]! - b[index]!;
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/**
 * The legal order with the lowest key: `key` scores each order from the move
 * it makes, a list of numbers compared in turn, the first difference
 * deciding. Holding course and speed if the ship has no legal order but that.
 */
export function bestOrder(ship: Ship, key: (move: MoveResult, order: Order) => number[]): Order {
  let best: { order: Order; key: number[] } | null = null;
  for (const order of legalOrders(ship)) {
    const score = key(resolveMove(ship, order), order);
    if (best === null || compareKeys(score, best.key) < 0) {
      best = { order, key: score };
    }
  }
  return best?.order ?? { thrustChange: 0, turnDirection: 'P', turnPoints: 0 };
}

/** How far a move leaves a ship over its own thrust: above that it can't stop in one turn. */
export function overspeed(ship: Ship, move: MoveResult): number {
  return Math.max(0, move.velocity - availableThrust(ship));
}

/**
 * Close on a point, then stop and face another.
 *
 * - **Closing in**, while `closeOn` is more than `range` away: get inside that
 *   circle as quickly as possible, but never faster than the ship's thrust,
 *   so it can always stop in one turn once inside. Of every legal order: the
 *   one that leaves it least over that speed; then the one that ends least
 *   far outside the circle (every order ending inside counts the same); then
 *   the one pointing most nearly at `closeOn`; then the one using the least
 *   thrust.
 * - **In range**: stop, then face `face`. The order that leaves the ship
 *   slowest; then the one pointing most nearly at `face`; then the one using
 *   the least thrust.
 */
export function closeThenHold(ship: Ship, plan: { range: number; closeOn: Vec2; face: Vec2 }): Order {
  const { range, closeOn, face } = plan;
  const closing = distance(ship.position, closeOn) > range;
  return bestOrder(ship, (move, order) =>
    closing
      ? [
          overspeed(ship, move),
          // Anywhere inside the circle is as good as anywhere else.
          rounded(Math.max(0, distance(move.end.position, closeOn) - range)),
          facingError(move.end, closeOn),
          thrustUsed(order),
        ]
      : [move.velocity, facingError(move.end, face), thrustUsed(order)],
  );
}

/** Hull boxes a ship has left. */
export function hullLeft(view: GameState, ship: Ship): number {
  return hullBoxes(designOf(view, ship)) - ship.hullDamage;
}

/**
 * The next volley on a player's go: the ship part-way through firing, or
 * otherwise his largest ship that can fire, at the target it ranks first.
 * `rankTargets` gives, for a shooter, how to order its valid targets, best
 * first. Null when it isn't his go or nothing can fire.
 */
export function chooseVolleyBy(
  view: GameState,
  playerId: string,
  rankTargets: (shooter: Ship) => (a: Ship, b: Ship) => number,
): VolleyChoice | null {
  const phase = view.phase;
  if (phase.kind !== 'firing' || phase.playerId !== playerId) {
    return null;
  }
  let shooter: Ship | undefined;
  if (phase.activeShipId !== null) {
    shooter = canFire(view, phase.activeShipId) ? findShip(view, phase.activeShipId) : undefined;
  } else {
    shooter = [...shipsAbleToFire(view, playerId)].sort(largestFirst(view))[0];
  }
  if (shooter === undefined) {
    return null;
  }
  const target = [...validTargets(view, shooter)].sort(rankTargets(shooter))[0];
  return target === undefined ? null : { shooterId: shooter.id, targetId: target.id };
}
