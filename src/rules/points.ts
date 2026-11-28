import type { ShipDesign, WeaponDesign } from './ship';

/** A ship's or fleet's points value under both Full Thrust points systems. */
export interface Points {
  /** Normal Points Value: the Fleet Book's own system. */
  npv: number;
  /** Combat Point Value: the fan system whose basic hull costs mass² ÷ 100, so big ships cost more. */
  cpv: number;
}

/** A design's estimated mass and its points. */
export interface DesignPoints extends Points {
  mass: number;
}

/** Rounds .5 and above up, as the Fleet Book does. */
function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

/** How many arcs a weapon covers, counting all-round (5 or more) as 6. */
function arcCount(weapon: WeaponDesign): number {
  return weapon.arcs.length >= 5 ? 6 : weapon.arcs.length;
}

/**
 * A weapon's mass, from the Fleet Book's cost table:
 * - class-1 beam: 1, always all-round;
 * - class-2 beam: 2 for up to three arcs, 3 for more;
 * - class-3 beam and pulse torpedo: 4 for one arc, plus 1 per extra arc.
 */
export function weaponMass(weapon: WeaponDesign): number {
  const arcs = arcCount(weapon);
  if (weapon.type === 'pulseTorpedo' || weapon.class === 3) {
    return 4 + (arcs - 1);
  }
  if (weapon.class === 2) {
    return arcs <= 3 ? 2 : 3;
  }
  return 1;
}

/** The mass of a main drive of the given thrust in a ship of the given mass: 5% of the mass per thrust, at least 1. */
export function driveMass(thrust: number, mass: number): number {
  return Math.max(1, roundHalfUp((thrust * mass) / 20));
}

/** The Fleet Book's basic hull cost under CPV: mass² ÷ 100, rounded. */
export function cpvHullCost(mass: number): number {
  return roundHalfUp((mass * mass) / 100);
}

/**
 * Whether a ship of this mass can have this many hull boxes: the Fleet Book's
 * hull grades, fragile to super, are 10%, 20%, 30%, 40% or 50% of the mass, rounded.
 */
export function hasHullGrade(hull: number, mass: number): boolean {
  return [1, 2, 3, 4, 5].some((tenths) => roundHalfUp((tenths * mass) / 10) === hull);
}

/**
 * Estimates a design's mass and works out its points with the *Fleet Book 1*
 * design costs. The designs give hull boxes, thrust, fire controls and
 * weapons but no mass, so the mass is taken as the smallest that holds them
 * all: each hull box is 1 mass, the main drive 5% of the mass per thrust
 * point, each fire control 1, and each weapon as in `weaponMass`. The hull
 * boxes must also be one of the Fleet Book's hull grades for that mass (see
 * `hasHullGrade`); any mass left over is cargo space, which costs nothing.
 * There is no FTL drive, since Full Thrust Light has none.
 *
 * Points are 1 per mass for the basic hull (mass² ÷ 100 for CPV), 2 per mass
 * for hull boxes and drive, 4 per fire control, and 3 per mass of weapons
 * (a class-1 beam is 3).
 */
export function designPoints(design: ShipDesign): DesignPoints {
  const thrust = design.drives.reduce((total, drive) => total + drive.thrust, 0);
  const hull = design.hullRows.reduce((total, row) => total + row, 0);
  const weapons = design.weapons.reduce((total, weapon) => total + weaponMass(weapon), 0);
  const fixed = hull + weapons + design.fireControls;

  let mass = fixed + 1;
  while (fixed + driveMass(thrust, mass) > mass || !hasHullGrade(hull, mass)) {
    mass += 1;
  }

  const systems = 2 * hull + 2 * driveMass(thrust, mass) + 4 * design.fireControls + 3 * weapons;
  return { mass, npv: mass + systems, cpv: cpvHullCost(mass) + systems };
}

/** Adds up points values. */
export function sumPoints(values: readonly Points[]): Points {
  return values.reduce((total, value) => ({ npv: total.npv + value.npv, cpv: total.cpv + value.cpv }), { npv: 0, cpv: 0 });
}
