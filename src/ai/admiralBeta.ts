import { designOf, type GameState } from '../game/state';
import { courseToDegrees, courseVector, headingVector, type Vec2 } from '../rules/course';
import { hullBoxes, relativeBearing } from '../rules/fire';
import { resolveMove } from '../rules/movement';
import { thrustUsed, type Order } from '../rules/orders';
import { availableThrust, type Ship } from '../rules/ship';
import type { Admiral, VolleyChoice } from './admiral';
import {
  bestOrder,
  biggestThreat,
  chooseVolleyBy,
  closeThenHold,
  designThrust,
  distance,
  facingError,
  firepower,
  hullLeft,
  isSmall,
  largestFirst,
  overspeed,
  projectedEnemies,
  rounded,
  type ProjectedEnemy,
} from './tactics';

/** How close Beta's main force closes to the enemy's biggest threat before holding there, in mu. */
export const HOLD_RANGE = 12;

/** How far ahead of an enemy cruiser or battlecruiser its forward arcs are dangerous to a flanker, in mu: class-3 beam range. */
export const DANGER_RANGE = 36;

/** How far astern of its target a flanker aims to end up, in mu: inside class-1 and class-2 beam range. */
export const ASTERN_DISTANCE = 8;

/** The enemy's large ships (cruisers and battlecruisers), with where each will be after the next move. */
function enemyLargeShips(view: GameState, playerId: string): ProjectedEnemy[] {
  return projectedEnemies(view, playerId).filter((enemy) => !isSmall(designOf(view, enemy.ship)));
}

/**
 * Whether a ship of Beta's flanks: a frigate or destroyer whose full thrust
 * beats the fastest of the enemy's large ships. A slower one couldn't get
 * round in time and fights with the main force instead. It's judged from the
 * designs, which never change, so the plan is the same every turn, as if
 * made at the start of the battle. With no enemy large ships left, nobody
 * flanks.
 */
export function isFlanker(view: GameState, playerId: string, ship: Ship): boolean {
  const design = designOf(view, ship);
  const large = enemyLargeShips(view, playerId);
  if (!isSmall(design) || large.length === 0) {
    return false;
  }
  const fastest = Math.max(...large.map((enemy) => designThrust(designOf(view, enemy.ship))));
  return designThrust(design) > fastest;
}

/** The flankers' target: the enemy's largest large ship, which they hunt until it's destroyed. */
export function flankTarget(view: GameState, playerId: string): ProjectedEnemy | null {
  const largest = largestFirst(view);
  return (
    [...enemyLargeShips(view, playerId)].sort((a, b) => largest(a.ship, b.ship) || a.ship.id.localeCompare(b.ship.id))[0] ?? null
  );
}

/**
 * How many enemy large ships would have a point in their forward arcs: within
 * `DANGER_RANGE` and in the front 180° (fore port, fore and fore starboard),
 * judged from where each will be after its move, on its present course.
 */
export function dangerAt(view: GameState, playerId: string, point: Vec2): number {
  return enemyLargeShips(view, playerId).filter((enemy) => {
    if (distance(enemy.position, point) > DANGER_RANGE) {
      return false;
    }
    const bearing = relativeBearing({ position: enemy.position, course: enemy.ship.course }, point);
    return Math.min(bearing, 360 - bearing) <= 90;
  }).length;
}

/** The point `ASTERN_DISTANCE` behind a ship, where it will be after its move. */
export function asternOf(enemy: ProjectedEnemy): Vec2 {
  const heading = courseVector(enemy.ship.course);
  return { x: enemy.position.x - heading.x * ASTERN_DISTANCE, y: enemy.position.y - heading.y * ASTERN_DISTANCE };
}

/** How many times its thrust a flanker may go: faster than the main force, which must be able to stop in one turn. */
export const FLANK_SPEED_FACTOR = 2;

/** Where a flanker heads round the side: off the target's quarter, 120° from its bow. */
const QUARTER_BEARING = 120;

/**
 * Where a flanker should head this turn. Once it is abaft its target's beam
 * (behind it), the point astern of the target (`asternOf`). Before that, a
 * waypoint off the target's quarter on the flanker's own side, 120° from its
 * bow, as close as it can be while clear of every enemy large ship's forward
 * arcs. Going for the point astern directly would mean crossing those arcs,
 * so a flanker choosing one move at a time would stop short instead; the
 * waypoint takes it the long way round.
 */
export function flankGoal(view: GameState, playerId: string, ship: Pick<Ship, 'position'>, target: ProjectedEnemy): Vec2 {
  const pose = { position: target.position, course: target.ship.course };
  const bearing = relativeBearing(pose, ship.position);
  if (bearing > 90 && bearing < 270) {
    return asternOf(target);
  }
  const side = bearing < 180 ? QUARTER_BEARING : 360 - QUARTER_BEARING;
  const heading = headingVector(courseToDegrees(target.ship.course) + side);
  let waypoint: Vec2 = target.position;
  for (let range = DANGER_RANGE + 2; range <= 3 * DANGER_RANGE; range += 2) {
    waypoint = { x: target.position.x + heading.x * range, y: target.position.y + heading.y * range };
    if (dangerAt(view, playerId, waypoint) === 0) {
      break;
    }
  }
  return waypoint;
}

/** A flank target with this share of its hull boxes left, or less, is worth a run in to finish, arcs or not. */
export const COMMIT_HULL_SHARE = 0.5;

/**
 * Whether the flankers stop keeping out of the enemy's forward arcs and go
 * straight in for the kill: once Beta's main force (his cruisers and
 * battlecruisers) is gone, since there's nothing left to wait for; or once
 * their target is down to `COMMIT_HULL_SHARE` of its hull boxes or fewer.
 * Without this, flankers left on their own dodge the arcs for the rest of
 * the game and never finish the fight.
 */
export function flankersCommitted(view: GameState, playerId: string, target: ProjectedEnemy): boolean {
  const mainForceGone = !view.ships.some((ship) => ship.playerId === playerId && !isSmall(designOf(view, ship)));
  const boxes = hullBoxes(designOf(view, target.ship));
  return mainForceGone || boxes - target.ship.hullDamage <= COMMIT_HULL_SHARE * boxes;
}

/**
 * A flanker's order. Of every legal order: the one that ends in the fewest
 * enemy forward arcs (see `dangerAt`), unless the flankers are committed
 * (`flankersCommitted`); then the one leaving it least over
 * `FLANK_SPEED_FACTOR` times its thrust; then the one ending nearest (to the
 * whole mu) its goal: `flankGoal`, or once committed straight for the point
 * astern of the target; then the one pointing most nearly at the target;
 * then the one using the least thrust.
 */
export function flankOrder(view: GameState, playerId: string, ship: Ship, target: ProjectedEnemy): Order {
  const committed = flankersCommitted(view, playerId, target);
  const goal = committed ? asternOf(target) : flankGoal(view, playerId, ship, target);
  return bestOrder(ship, (move, order) => [
    committed ? 0 : dangerAt(view, playerId, move.end.position),
    // Flankers needn't stop dead, so they may go up to twice their thrust.
    Math.max(0, move.velocity - FLANK_SPEED_FACTOR * availableThrust(ship)),
    Math.round(rounded(distance(move.end.position, goal))),
    facingError(move.end, target.position),
    thrustUsed(order),
  ]);
}

/** How far ahead of the main force the destroyers' screen keeps station, in mu. */
export const SCREEN_DISTANCE = 12;

/** How far off the main force's side the frigates' flank guard keeps station, in mu. */
export const GUARD_DISTANCE = 10;

/** How far apart ships sharing a screen or flank guard keep station, in mu. */
export const STATION_SPACING = 6;

/**
 * What a ship of Beta's does:
 * - `flanker`: a frigate or destroyer fast enough to go round (`isFlanker`);
 * - `screen`: a slower destroyer, keeping station ahead of the main force;
 * - `guard`: a slower frigate, keeping station off the main force's flank;
 * - `main`: a cruiser or battlecruiser, closing on the biggest threat. Small
 *   ships fight as the main force too when Beta has no large ship left.
 */
export type BetaRole = 'flanker' | 'screen' | 'guard' | 'main';

export function betaRole(view: GameState, playerId: string, ship: Ship): BetaRole {
  if (isFlanker(view, playerId, ship)) {
    return 'flanker';
  }
  const design = designOf(view, ship);
  const hasMainForce = view.ships.some((own) => own.playerId === playerId && !isSmall(designOf(view, own)));
  if (!isSmall(design) || !hasMainForce) {
    return 'main';
  }
  return design.ssd.size === 1 ? 'guard' : 'screen';
}

/** The middle of some points. */
function centre(points: readonly Vec2[]): Vec2 {
  return {
    x: points.reduce((total, point) => total + point.x, 0) / points.length,
    y: points.reduce((total, point) => total + point.y, 0) / points.length,
  };
}

/** A unit vector from one point towards another, or north if they coincide. */
function towards(from: Vec2, to: Vec2): Vec2 {
  const length = distance(from, to);
  return length === 0 ? { x: 0, y: -1 } : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/** Where the escorts (screen and flank guard) keep station this turn, by ship id, and what each faces. */
export interface Stations {
  [shipId: string]: { station: Vec2; face: Vec2 };
}

/**
 * The screen's and flank guard's stations, around where the main force will
 * be after its move (`mainEnd`, the centre of its ships' end positions) and
 * facing the enemy's biggest threat from there.
 *
 * - The destroyers' screen keeps station `SCREEN_DISTANCE` ahead, between the
 *   main force and the threat, spread sideways `STATION_SPACING` apart. They
 *   face the threat.
 * - The frigates' flank guard keeps station `GUARD_DISTANCE` off to the side
 *   the enemy's small ships are on (the side they would flank round), spread
 *   fore and aft `STATION_SPACING` apart. With no enemy small ships, the
 *   frigates take a side each, in turn. They face the nearest enemy small
 *   ship, or the threat if there are none.
 */
export function escortStations(view: GameState, playerId: string, mainEnd: Vec2): Stations {
  const stations: Stations = {};
  const threat = biggestThreat(view, playerId, mainEnd);
  if (threat === null) {
    return stations;
  }
  const ahead = towards(mainEnd, threat.position);
  const side = { x: -ahead.y, y: ahead.x };
  const own = view.ships.filter((ship) => ship.playerId === playerId).sort((a, b) => a.id.localeCompare(b.id));
  const at = (forward: number, across: number): Vec2 => ({
    x: mainEnd.x + ahead.x * forward + side.x * across,
    y: mainEnd.y + ahead.y * forward + side.y * across,
  });
  const spread = (index: number, count: number) => (index - (count - 1) / 2) * STATION_SPACING;

  const screen = own.filter((ship) => betaRole(view, playerId, ship) === 'screen');
  screen.forEach((ship, index) => {
    stations[ship.id] = { station: at(SCREEN_DISTANCE, spread(index, screen.length)), face: threat.position };
  });

  const guard = own.filter((ship) => betaRole(view, playerId, ship) === 'guard');
  const enemySmall = projectedEnemies(view, playerId).filter((enemy) => isSmall(designOf(view, enemy.ship)));
  const threatened =
    enemySmall.length === 0
      ? 0
      : Math.sign(
          (centre(enemySmall.map((enemy) => enemy.position)).x - mainEnd.x) * side.x +
            (centre(enemySmall.map((enemy) => enemy.position)).y - mainEnd.y) * side.y,
        ) || 1;
  guard.forEach((ship, index) => {
    const across = threatened !== 0 ? threatened : index % 2 === 0 ? 1 : -1;
    const along = threatened !== 0 ? spread(index, guard.length) : 0;
    const nearestSmall = [...enemySmall].sort(
      (a, b) => distance(a.position, ship.position) - distance(b.position, ship.position),
    )[0];
    stations[ship.id] = { station: at(along, across * GUARD_DISTANCE), face: nearestSmall?.position ?? threat.position };
  });
  return stations;
}

/**
 * An escort's order: the one leaving it least over its own thrust (so it can
 * always stop with the main force); then the one ending nearest (to the whole
 * mu) its station; then the one pointing most nearly at what it faces; then
 * the one using the least thrust.
 */
export function stationOrder(ship: Ship, station: Vec2, face: Vec2): Order {
  return bestOrder(ship, (move, order) => [
    overspeed(ship, move),
    Math.round(rounded(distance(move.end.position, station))),
    facingError(move.end, face),
    thrustUsed(order),
  ]);
}

/**
 * Beta's next volley. A flanker fires at the flank target first; a frigate of
 * the flank guard at enemy frigates and destroyers first; every other ship
 * (and a flanker or guard that can't reach its first choice) at the biggest
 * threat first (see `firepower`), then the ship with the fewest hull boxes
 * left, then the nearest.
 */
export function betaVolley(view: GameState, playerId: string): VolleyChoice | null {
  const target = flankTarget(view, playerId);
  return chooseVolleyBy(view, playerId, (shooter) => {
    const role = betaRole(view, playerId, shooter);
    const hunting = target !== null && role === 'flanker' ? target.ship.id : null;
    const first = (ship: Ship) => (ship.id === hunting || (role === 'guard' && isSmall(designOf(view, ship))) ? 1 : 0);
    return (a, b) =>
      first(b) - first(a) ||
      firepower(view, b) - firepower(view, a) ||
      hullLeft(view, a) - hullLeft(view, b) ||
      distance(shooter.position, a.position) - distance(shooter.position, b.position);
  });
}

/**
 * Admiral Beta, the second computer opponent, who flanks. His frigates and
 * destroyers that are faster than the enemy's cruisers and battlecruisers
 * sweep round behind them, keeping out of their forward arcs, at up to
 * `FLANK_SPEED_FACTOR` times their thrust, and hunt the largest until it's
 * destroyed. His cruisers and battlecruisers close to within `HOLD_RANGE`
 * of the enemy's biggest threat and hold there, facing it. Slower
 * destroyers screen ahead of them and slower frigates guard their flank
 * (see `escortStations`). He shoots at the biggest threat first.
 */
export const admiralBeta: Admiral = {
  id: 'beta',
  name: 'Admiral Beta',
  grade: 'MEDIUM',
  description:
    'A dashing raider. He throws his fast escorts round your flanks, fights at knife range and goes straight for your deadliest ship.',
  plotOrders(view, playerId) {
    const target = flankTarget(view, playerId);
    const orders: Record<string, Order> = {};
    const own = view.ships.filter((ship) => ship.playerId === playerId);
    // The main force and flankers first; the escorts then keep station on
    // where the main force will end its move.
    const mainEnds: Vec2[] = [];
    for (const ship of own) {
      const role = betaRole(view, playerId, ship);
      if (role === 'flanker' && target !== null) {
        orders[ship.id] = flankOrder(view, playerId, ship, target);
      } else if (role === 'main') {
        const threat = biggestThreat(view, playerId, ship.position);
        if (threat !== null) {
          orders[ship.id] = closeThenHold(ship, { range: HOLD_RANGE, closeOn: threat.position, face: threat.position });
          mainEnds.push(resolveMove(ship, orders[ship.id]!).end.position);
        }
      }
    }
    if (mainEnds.length > 0) {
      const stations = escortStations(view, playerId, centre(mainEnds));
      for (const ship of own) {
        const assigned = stations[ship.id];
        if (assigned !== undefined) {
          orders[ship.id] = stationOrder(ship, assigned.station, assigned.face);
        }
      }
    }
    return orders;
  },
  chooseVolley: betaVolley,
};
