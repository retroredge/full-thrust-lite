import { fireControlsLeft, shipsAbleToFire, validTargets, weaponBearings } from '../game/fire';
import { designOf, findShip, type GameState } from '../game/state';
import { courseVector, turnCourse, type Vec2 } from '../rules/course';
import { BATTLE_AREA_RANGE } from '../rules/battleArea';
import { hullBoxes } from '../rules/fire';
import type { MoveResult } from '../rules/movement';
import { thrustUsed, type Order } from '../rules/orders';
import { availableThrust, maxTurnPoints, type Ship } from '../rules/ship';
import type { Admiral, VolleyChoice } from './admiral';
import { damageOdds, expectedShot, expectedWeaponDamage, shotOdds, type Shot } from './odds';
import {
  bestOrder,
  biggestThreat,
  distance,
  firepower,
  hullLeft,
  largestFirst,
  projectedEnemies,
  rounded,
  type ProjectedEnemy,
} from './tactics';

/**
 * Admiral Gamma weighs the odds. Each turn he sizes up both fleets, then
 * tries every legal order for every ship and takes the one that leaves the
 * best balance of the damage it can deal against the damage it risks. In the
 * fire phase he fires the most valuable shot first, and ships with fire
 * controls to spare split their fire, using only the weapons a kill needs.
 */

/** Whatever its firepower, every ship is worth this much to destroy: a side must lose every ship to be beaten. */
export const BASE_VALUE = 3;

/**
 * What one hull box of a ship is worth: its firepower (plus `BASE_VALUE`)
 * shared over the boxes it has left, so a battered ship that can still shoot
 * is worth more per box than a fresh one.
 */
export function valuePerBox(view: GameState, ship: Ship): number {
  return (firepower(view, ship) + BASE_VALUE) / Math.max(1, hullLeft(view, ship));
}

/** A side's fighting strength: each ship's firepower times the share of its hull it has left. */
export function fleetStrength(view: GameState, playerId: string, own: boolean): number {
  return view.ships
    .filter((ship) => (ship.playerId === playerId) === own)
    .reduce((total, ship) => total + (firepower(view, ship) * hullLeft(view, ship)) / hullBoxes(designOf(view, ship)), 0);
}

/** How Gamma fights this turn, from his strength against the enemy's. */
export type Stance = 'press' | 'trade' | 'careful';

/** Ahead by this ratio or more, he presses in. */
export const PRESS_RATIO = 1.25;
/** Behind by this ratio or more (strength below it), he is careful. */
export const CAREFUL_RATIO = 0.8;

/** How much he minds each point of value his ship risks, against each point it can deal, by stance. */
export const CAUTION: Record<Stance, number> = { press: 0.1, trade: 0.2, careful: 0.4 };

/** Gamma's stance: `press` when well ahead, `careful` when well behind, otherwise `trade`. */
export function stanceFor(view: GameState, playerId: string): Stance {
  const own = fleetStrength(view, playerId, true);
  const enemy = fleetStrength(view, playerId, false);
  if (enemy === 0 || own >= PRESS_RATIO * enemy) {
    return 'press';
  }
  return own < CAREFUL_RATIO * enemy ? 'careful' : 'trade';
}

/**
 * The expected damage an enemy ship could do to a point next fire phase,
 * from where it will be after its move, turned any way its thrust lets it.
 * Nothing if it has no working fire control.
 */
export function threatTo(view: GameState, enemy: ProjectedEnemy, point: Vec2): number {
  if (firepower(view, enemy.ship) === 0) {
    return 0;
  }
  const design = designOf(view, enemy.ship);
  const turns = maxTurnPoints(availableThrust(enemy.ship));
  let worst = 0;
  for (let turn = -turns; turn <= turns; turn++) {
    const pose = { position: enemy.position, course: turnCourse(enemy.ship.course, turn) };
    const damage = design.weapons.reduce(
      (total, weapon, index) => total + (enemy.ship.weaponsLost.includes(index) ? 0 : expectedWeaponDamage(weapon, pose, point)),
      0,
    );
    worst = Math.max(worst, damage);
  }
  return worst;
}

/**
 * The value a ship could deal from a pose next fire phase: one target per
 * working fire control, each taking the weapons that reach it, the most
 * valuable target first. Each target's expected damage counts for no more
 * than the hull boxes it has left.
 */
export function valueDealt(
  view: GameState,
  ship: Ship,
  pose: Pick<Ship, 'position' | 'course'>,
  enemies: readonly ProjectedEnemy[],
): number {
  const design = designOf(view, ship);
  let controls = design.fireControls - ship.fireControlsLost.length;
  const free = new Set(design.weapons.map((_, index) => index).filter((index) => !ship.weaponsLost.includes(index)));
  const left = [...enemies];
  let total = 0;
  while (controls > 0 && free.size > 0 && left.length > 0) {
    let best = { value: 0, index: -1, used: [] as number[] };
    left.forEach((enemy, index) => {
      const used: number[] = [];
      let damage = 0;
      for (const weaponIndex of free) {
        const expected = expectedWeaponDamage(design.weapons[weaponIndex]!, pose, enemy.position);
        if (expected > 0) {
          used.push(weaponIndex);
          damage += expected;
        }
      }
      const value = Math.min(damage, enemy.remaining) * valuePerBox(view, enemy.ship);
      if (value > best.value) {
        best = { value, index, used };
      }
    });
    if (best.index < 0) {
      break;
    }
    total += best.value;
    best.used.forEach((index) => free.delete(index));
    left.splice(best.index, 1);
    controls--;
  }
  return total;
}

/** How far inside the battle area Gamma keeps every ship, in mu, so none leaves it by accident. */
export const BATTLE_MARGIN = 24;

/** Whether a point is too far from every enemy ship's projected position: near the edge of the battle area. */
function nearEdge(point: Vec2, enemies: readonly ProjectedEnemy[]): boolean {
  return enemies.length > 0 && enemies.every((enemy) => distance(point, enemy.position) > BATTLE_AREA_RANGE - BATTLE_MARGIN);
}

/** How far a ship's goal ring is from the biggest threat, in mu: where it would like to be when there is nothing better. */
export const APPROACH_RANGE = 12;

/** How much each mu further from the goal ring costs, in the same units as value dealt and risked. */
export const APPROACH_WEIGHT = 0.05;

/** What Gamma knows at the start of a turn, worked out once for all his ships. */
export interface Assessment {
  stance: Stance;
  enemies: ProjectedEnemy[];
  /** The enemy he closes on when nothing is in reach. */
  threat: ProjectedEnemy | null;
}

export function assessBattle(view: GameState, playerId: string): Assessment {
  const own = view.ships.filter((ship) => ship.playerId === playerId);
  const middle =
    own.length === 0
      ? { x: 0, y: 0 }
      : {
          x: own.reduce((total, ship) => total + ship.position.x, 0) / own.length,
          y: own.reduce((total, ship) => total + ship.position.y, 0) / own.length,
        };
  return {
    stance: stanceFor(view, playerId),
    enemies: projectedEnemies(view, playerId),
    threat: biggestThreat(view, playerId, middle),
  };
}

/**
 * How good a move is for an armed ship: the value it could deal from where it
 * ends, less the value it risks there (its expected damage taken, times what
 * its own hull boxes are worth) weighted by the stance's caution, less a
 * little for each mu it ends beyond `APPROACH_RANGE` of the biggest threat.
 */
export function moveScore(view: GameState, ship: Ship, move: MoveResult, assessment: Assessment): number {
  const { enemies, stance, threat } = assessment;
  const dealt = valueDealt(view, ship, move.end, enemies);
  const taken = enemies.reduce((total, enemy) => total + threatTo(view, enemy, move.end.position), 0);
  const risked = Math.min(taken, hullLeft(view, ship)) * valuePerBox(view, ship);
  const approach = threat === null ? 0 : Math.max(0, distance(move.end.position, threat.position) - APPROACH_RANGE);
  return dealt - CAUTION[stance] * risked - APPROACH_WEIGHT * approach;
}

/**
 * Beyond this distance from every enemy, in mu, a ship is chasing: past a
 * class-3 beam's 36 mu reach, with a turn's move to spare.
 */
export const CHASE_RANGE = 48;

/**
 * How fast an enemy is opening the range from a ship, in mu a turn: its
 * velocity along the line from the ship to it, negative if it is closing.
 */
export function openingSpeed(ship: Pick<Ship, 'position'>, enemy: Pick<Ship, 'position' | 'course' | 'velocity'>): number {
  const range = distance(ship.position, enemy.position);
  if (range === 0) {
    return 0;
  }
  const heading = courseVector(enemy.course);
  const dx = enemy.position.x - ship.position.x;
  const dy = enemy.position.y - ship.position.y;
  return (enemy.velocity * (heading.x * dx + heading.y * dy)) / range;
}

/**
 * How fast a ship may go, in mu a turn. Normally its thrust, so it can always
 * stop in one turn. But it is chasing when every enemy is either beyond
 * `CHASE_RANGE` or running away from it faster than its thrust: then it may
 * go as fast as the fastest enemy plus its thrust, or an enemy running away
 * could never be caught. Counting the runners near at hand too keeps it from
 * braking as soon as it closes in, only to fall behind again.
 */
export function speedLimit(ship: Ship, enemies: readonly ProjectedEnemy[]): number {
  const thrust = availableThrust(ship);
  const chasing =
    enemies.length > 0 &&
    enemies.every((enemy) => distance(ship.position, enemy.position) > CHASE_RANGE || openingSpeed(ship, enemy.ship) > thrust);
  return chasing ? thrust + Math.max(...enemies.map((enemy) => enemy.ship.velocity)) : thrust;
}

/**
 * An armed ship's order. Of every legal order: one that keeps it inside the
 * battle area; then one leaving it no faster than its `speedLimit`; then the
 * best `moveScore`; then the least thrust.
 */
export function gammaOrder(view: GameState, ship: Ship, assessment: Assessment): Order {
  const limit = speedLimit(ship, assessment.enemies);
  return bestOrder(ship, (move, order) => [
    nearEdge(move.end.position, assessment.enemies) ? 1 : 0,
    Math.max(0, move.velocity - limit),
    -rounded(moveScore(view, ship, move, assessment)),
    thrustUsed(order),
  ]);
}

/** Furthest a ship that can't fire tries to get from the nearest enemy, in mu: well clear of every beam, but inside the battle area. */
export const EVADE_RANGE = 60;

/**
 * The order for a ship that can't fire: get clear of the enemy's guns but
 * stay in the battle, so the side isn't beaten while it survives. Of every
 * legal order: one that keeps it inside the battle area; then the least
 * expected damage it could take; then the furthest from the nearest enemy, up
 * to `EVADE_RANGE`; then the least thrust.
 */
export function evadeOrder(view: GameState, ship: Ship, assessment: Assessment): Order {
  const { enemies } = assessment;
  return bestOrder(ship, (move, order) => {
    const nearest = Math.min(...enemies.map((enemy) => distance(move.end.position, enemy.position)));
    return [
      nearEdge(move.end.position, enemies) ? 1 : 0,
      rounded(enemies.reduce((total, enemy) => total + threatTo(view, enemy, move.end.position), 0)),
      -Math.round(Math.min(nearest, EVADE_RANGE)),
      thrustUsed(order),
    ];
  });
}

/** With fire controls to spare, a ship holds weapons back once the ones it fires give this chance of a kill. */
export const KILL_ENOUGH = 0.9;

/** How much a kill is worth on top of the hull boxes it takes, as a share of the target's value. */
export const KILL_WEIGHT = 0.5;

/** How much the systems a threshold check is likely to knock out are worth, as a share of the target's firepower. */
export const THRESHOLD_WEIGHT = 0.5;

/** A shot Gamma could fire: who at whom, with which weapons, and what it's worth. */
export interface PlannedShot {
  shooter: Ship;
  target: Ship;
  weapons: number[];
  value: number;
}

/** What a volley with these weapons' shots is worth against a target. */
function shotValue(view: GameState, target: Ship, shots: readonly Shot[]): { value: number; kill: number } {
  const design = designOf(view, target);
  const odds = shotOdds(damageOdds(shots), design.hullRows, target.hullDamage);
  const worth = firepower(view, target) + BASE_VALUE;
  const value =
    odds.boxes * valuePerBox(view, target) +
    odds.kill * KILL_WEIGHT * worth +
    odds.systemsLost * THRESHOLD_WEIGHT * firepower(view, target);
  return { value, kill: odds.kill };
}

/**
 * The weapons a ship fires at a target, and what the volley is worth. It
 * fires every weapon that bears, unless it has two or more fire controls left
 * and another target it could fire at. Then it splits its fire: weapons that
 * can only reach this target fire anyway, and the others join one at a time,
 * the hardest-hitting first, until the volley's chance of a kill reaches
 * `KILL_ENOUGH`. The rest are held back for another target. If even every
 * weapon can't make a kill that likely, they all fire.
 */
export function planShot(view: GameState, shooter: Ship, target: Ship): PlannedShot {
  const bearings = weaponBearings(view, shooter, target);
  const ready = bearings.flatMap((bearing, index) =>
    bearing.kind === 'ok' ? [{ index, shot: { dice: bearing.dice, toHit: bearing.toHit } as Shot }] : [],
  );
  const all = { shooter, target, weapons: ready.map((weapon) => weapon.index) };
  const others = validTargets(view, shooter).filter((other) => other.id !== target.id);
  if (fireControlsLeft(view, shooter) < 2 || others.length === 0) {
    return {
      ...all,
      value: shotValue(
        view,
        target,
        ready.map((weapon) => weapon.shot),
      ).value,
    };
  }
  const reachesAnother = (index: number) => others.some((other) => weaponBearings(view, shooter, other)[index]?.kind === 'ok');
  const firing = ready.filter((weapon) => !reachesAnother(weapon.index));
  const holdable = ready
    .filter((weapon) => reachesAnother(weapon.index))
    .sort((a, b) => expectedShot(b.shot) - expectedShot(a.shot) || a.index - b.index);
  let planned = shotValue(
    view,
    target,
    firing.map((weapon) => weapon.shot),
  );
  while ((planned.kill < KILL_ENOUGH || firing.length === 0) && holdable.length > 0) {
    firing.push(holdable.shift()!);
    planned = shotValue(
      view,
      target,
      firing.map((weapon) => weapon.shot),
    );
  }
  if (planned.kill < KILL_ENOUGH) {
    // No kill likely: there's no point holding anything back.
    return { ...all, value: planned.value };
  }
  return {
    shooter,
    target,
    weapons: firing.map((weapon) => weapon.index).sort((a, b) => a - b),
    value: planned.value,
  };
}

/**
 * Gamma's next volley: of every ship that can fire (or only the one part-way
 * through firing) and every target it can hit, the shot worth the most
 * (`planShot`). Damage lands at once, so the heaviest blow goes first, to
 * cripple or destroy an enemy ship before it fires back. Ties go to the
 * larger shooter. Null when it isn't his go or nothing can fire.
 */
export function gammaVolley(view: GameState, playerId: string): VolleyChoice | null {
  const phase = view.phase;
  if (phase.kind !== 'firing' || phase.playerId !== playerId) {
    return null;
  }
  const shooters =
    phase.activeShipId !== null
      ? [findShip(view, phase.activeShipId)].filter((ship): ship is Ship => ship !== undefined)
      : shipsAbleToFire(view, playerId);
  const largest = largestFirst(view);
  let best: PlannedShot | null = null;
  for (const shooter of [...shooters].sort((a, b) => largest(a, b) || a.id.localeCompare(b.id))) {
    for (const target of validTargets(view, shooter)) {
      const shot = planShot(view, shooter, target);
      if (shot.weapons.length > 0 && (best === null || shot.value > best.value + 1e-9)) {
        best = shot;
      }
    }
  }
  return best === null ? null : { shooterId: best.shooter.id, targetId: best.target.id, weapons: best.weapons };
}

/**
 * Admiral Gamma, who weighs the odds. Each turn he sizes up both fleets
 * (`assessBattle`). Each armed ship takes the move with the best balance of
 * the damage it can deal against the damage it risks (`gammaOrder`), and
 * ships that can't fire keep clear but stay in the battle (`evadeOrder`). He
 * fires the most valuable shot first, splitting fire where he can
 * (`gammaVolley`).
 */
export const admiralGamma: Admiral = {
  id: 'gamma',
  name: 'Admiral Gamma',
  grade: 'HARD',
  description:
    'A cold-eyed tactician who works the odds on every shot. He picks his range, keeps out of your arcs and runs down anything that flees.',
  plotOrders(view, playerId) {
    const orders: Record<string, Order> = {};
    const assessment = assessBattle(view, playerId);
    if (assessment.enemies.length === 0) {
      return orders;
    }
    for (const ship of view.ships) {
      if (ship.playerId === playerId) {
        orders[ship.id] = firepower(view, ship) === 0 ? evadeOrder(view, ship, assessment) : gammaOrder(view, ship, assessment);
      }
    }
    return orders;
  },
  chooseVolley: gammaVolley,
};
