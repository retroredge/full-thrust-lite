import type { GameState } from '../game/state';
import type { Vec2 } from '../rules/course';
import type { Order } from '../rules/orders';
import type { Ship } from '../rules/ship';
import type { Admiral, VolleyChoice } from './admiral';
import { chooseVolleyBy, closeThenHold, distance, enemyBulk, hullLeft, largestFirst, nearestEnemy } from './tactics';

export { enemyBulk, legalOrders, nearestEnemy } from './tactics';

/** How close Alpha's ships close to the nearest enemy before slowing to a stop, in mu. */
export const STOP_RANGE = 24;

/**
 * Alpha's order for one ship: close until the nearest enemy is within
 * `STOP_RANGE`, then stop and face the enemy's bulk (see `closeThenHold`).
 */
export function alphaOrder(ship: Ship, aim: Vec2, nearest: Vec2): Order {
  return closeThenHold(ship, { range: STOP_RANGE, closeOn: nearest, face: aim });
}

/**
 * Alpha's next volley: his largest ship that can fire (or the one already
 * part-way through firing) at the largest enemy it can hit, by size class
 * and then points (see `largestFirst`). Ties go to the target with the
 * fewest hull boxes left, then the nearest. He never passes
 * while a ship can fire.
 */
export function alphaVolley(view: GameState, playerId: string): VolleyChoice | null {
  const largest = largestFirst(view);
  return chooseVolleyBy(
    view,
    playerId,
    (shooter) => (a, b) =>
      largest(a, b) ||
      hullLeft(view, a) - hullLeft(view, b) ||
      distance(shooter.position, a.position) - distance(shooter.position, b.position),
  );
}

/**
 * Admiral Alpha, the first computer opponent. Each ship closes in on the
 * nearest enemy, slows to a stop within `STOP_RANGE` of it, and turns to face
 * the bulk of the enemy. He shoots at the biggest ships first.
 */
export const admiralAlpha: Admiral = {
  id: 'alpha',
  name: 'Admiral Alpha',
  grade: 'EASY',
  description:
    'A steady old hand of the line. He closes to medium range, heaves to facing the enemy and pounds away at the biggest hull in sight.',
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
