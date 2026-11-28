import { canFire, shipsAbleToFire, validTargets } from '../game/fire';
import { designOf, findShip, type GameState } from '../game/state';
import { DEGREES_PER_POINT, courseVector, type Vec2 } from '../rules/course';
import { hullBoxes, relativeBearing } from '../rules/fire';
import { resolveMove } from '../rules/movement';
import { isValidOrder, thrustUsed, type Order, type TurnDirection } from '../rules/orders';
import { availableThrust, maxTurnPoints, type Ship } from '../rules/ship';
import type { Admiral, VolleyChoice } from './admiral';

/** How close Alpha's ships close to the nearest enemy before slowing to a stop, in mu. */
export const STOP_RANGE = 24;

/**
 * Where each enemy ship will be after the next move, at its present course
 * and velocity (which everyone can see), with the hull boxes it has left.
 */
function projectedEnemies(view: GameState, playerId: string): { position: Vec2; remaining: number }[] {
  return view.ships
    .filter((ship) => ship.playerId !== playerId)
    .map((ship) => {
      const heading = courseVector(ship.course);
      return {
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

function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Rounded so that floating-point noise can't split a tie. */
function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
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
function facingError(pose: Pick<Ship, 'position' | 'course'>, point: Vec2): number {
  const relative = relativeBearing(pose, point);
  return Math.round(rounded(Math.min(relative, 360 - relative)) / DEGREES_PER_POINT);
}

/**
 * Alpha's order for one ship.
 *
 * - **Closing in**, while the nearest enemy (where it will be after its next
 *   move) is more than `STOP_RANGE` away: get inside that circle as quickly
 *   as possible, but never faster than the ship's thrust, so it can always
 *   stop in one turn once inside. Of every legal order: the one that leaves
 *   it least over that speed; then the one that ends least far outside the
 *   circle (every order ending inside counts the same); then the one
 *   pointing most nearly at the enemy; then the one using the least thrust.
 * - **In range**: stop, then face the aim point (the enemy's bulk). The order
 *   that leaves the ship slowest; then the one pointing most nearly at the
 *   aim point; then the one using the least thrust.
 */
export function alphaOrder(ship: Ship, aim: Vec2, nearest: Vec2): Order {
  const closing = distance(ship.position, nearest) > STOP_RANGE;
  const thrust = availableThrust(ship);
  let best: { order: Order; key: number[] } | null = null;
  for (const order of legalOrders(ship)) {
    const move = resolveMove(ship, order);
    const key = closing
      ? [
          Math.max(0, move.velocity - thrust),
          // Anywhere inside the circle is as good as anywhere else.
          rounded(Math.max(0, distance(move.end.position, nearest) - STOP_RANGE)),
          facingError(move.end, nearest),
          thrustUsed(order),
        ]
      : [move.velocity, facingError(move.end, aim), thrustUsed(order)];
    if (best === null || compareKeys(key, best.key) < 0) {
      best = { order, key };
    }
  }
  return best?.order ?? { thrustChange: 0, turnDirection: 'P', turnPoints: 0 };
}

function compareKeys(a: readonly number[], b: readonly number[]): number {
  for (let index = 0; index < a.length; index++) {
    const difference = a[index]! - b[index]!;
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/**
 * Orders ships largest first: by size class (the SSD size, 1 for a frigate up
 * to 5 for a battlecruiser), then by points value within a class.
 */
function largestFirst(view: GameState): (a: Ship, b: Ship) => number {
  return (a, b) => {
    const first = designOf(view, a);
    const second = designOf(view, b);
    return second.ssd.size - first.ssd.size || second.points.npv - first.points.npv;
  };
}

/**
 * Alpha's next volley: his largest ship that can fire (or the one already
 * part-way through firing) at the largest enemy it can hit, by size class
 * and then points (see `largestFirst`). Ties go to the target with the
 * fewest hull boxes left, then the nearest. He never passes
 * while a ship can fire.
 */
export function alphaVolley(view: GameState, playerId: string): VolleyChoice | null {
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
  const from = shooter.position;
  const distance = (ship: Ship) => Math.hypot(ship.position.x - from.x, ship.position.y - from.y);
  const remaining = (ship: Ship) => hullBoxes(designOf(view, ship)) - ship.hullDamage;
  const largest = largestFirst(view);
  const target = [...validTargets(view, shooter)].sort(
    (a, b) => largest(a, b) || remaining(a) - remaining(b) || distance(a) - distance(b),
  )[0];
  return target === undefined ? null : { shooterId: shooter.id, targetId: target.id };
}

/**
 * Admiral Alpha, the first computer opponent. Each ship closes in on the
 * nearest enemy, slows to a stop within `STOP_RANGE` of it, and turns to face
 * the bulk of the enemy. He shoots at the biggest ships first.
 */
export const admiralAlpha: Admiral = {
  id: 'alpha',
  name: 'Admiral Alpha',
  plotOrders(view, playerId) {
    const aim = enemyBulk(view, playerId);
    const orders: Record<string, Order> = {};
    if (aim === null) {
      return orders;
    }
    for (const ship of view.ships) {
      const nearest = nearestEnemy(view, playerId, ship.position);
      if (ship.playerId === playerId && nearest !== null) {
        orders[ship.id] = alphaOrder(ship, aim, nearest);
      }
    }
    return orders;
  },
  chooseVolley: alphaVolley,
};
