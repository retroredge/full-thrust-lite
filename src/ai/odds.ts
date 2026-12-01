import type { Vec2 } from '../rules/course';
import { beamDice, fireRange, inWeaponArc, torpedoToHit } from '../rules/fire';
import type { Ship, WeaponDesign } from '../rules/ship';
import { thresholdFor } from '../rules/threshold';

/**
 * The odds of the dice, for the computer admirals: what a volley is likely to
 * do, worked out exactly from the same numbers as the rules in
 * `rules/fire.ts`. Pure, like the rules.
 */

/** A beam die's damage: 1–3 miss (0), 4–5 one point, 6 two (see `damageForDie`). */
const BEAM_DIE: readonly number[] = [3 / 6, 2 / 6, 1 / 6];

/** Expected damage from one beam die. */
export const BEAM_DIE_DAMAGE = 2 / 3;

/** Expected damage from a pulse torpedo that hits: one die, 1 to 6. */
export const TORPEDO_HIT_DAMAGE = 3.5;

/** The chance of a die scoring `toHit` or more. */
export function hitChance(toHit: number): number {
  return Math.min(1, Math.max(0, (7 - toHit) / 6));
}

/** The odds of the sum of two independent totals, each given as chances by total. */
function convolve(a: readonly number[], b: readonly number[]): number[] {
  return Array.from({ length: a.length + b.length - 1 }, (_, total) =>
    a.reduce((sum, pa, i) => sum + pa * (b[total - i] ?? 0), 0),
  );
}

/** One weapon's part in a volley, as `weaponBearing` gives it: a beam's dice, or a torpedo's score to hit. */
export interface Shot {
  dice: number;
  toHit?: number;
}

/**
 * The exact chance of each total damage from a volley: entry `d` is the
 * chance of `d` points. Each beam die is 0, 1 or 2; each torpedo hits on
 * `toHit` or more, then does 1 to 6.
 */
export function damageOdds(shots: readonly Shot[]): number[] {
  let odds = [1];
  for (const shot of shots) {
    if (shot.toHit === undefined) {
      for (let die = 0; die < shot.dice; die++) {
        odds = convolve(odds, BEAM_DIE);
      }
    } else {
      const hit = hitChance(shot.toHit);
      odds = convolve(odds, [1 - hit, ...Array.from({ length: 6 }, () => hit / 6)]);
    }
  }
  return odds;
}

/** Expected damage from one weapon's part in a volley. */
export function expectedShot(shot: Shot): number {
  return shot.toHit === undefined ? shot.dice * BEAM_DIE_DAMAGE : hitChance(shot.toHit) * TORPEDO_HIT_DAMAGE;
}

/** What a volley is likely to do to its target. */
export interface ShotOdds {
  /** Expected hull boxes crossed off, no more than the target has left. */
  boxes: number;
  /** The chance of destroying the target. */
  kill: number;
  /** The expected share of the target's systems lost to a threshold check: the chance of each failing score, out of 6. */
  systemsLost: number;
}

/** What a volley with these damage odds (`damageOdds`) does to a target with these hull rows and damage. */
export function shotOdds(odds: readonly number[], hullRows: readonly number[], hullDamage: number): ShotOdds {
  const left = hullRows.reduce((total, count) => total + count, 0) - hullDamage;
  let boxes = 0;
  let kill = 0;
  let systemsLost = 0;
  odds.forEach((chance, damage) => {
    boxes += chance * Math.min(damage, left);
    if (damage >= left) {
      kill += chance;
    } else if (damage > 0) {
      const threshold = thresholdFor(hullRows, hullDamage, hullDamage + damage);
      systemsLost += threshold === null ? 0 : (chance * Math.min(6, threshold.failOn)) / 6;
    }
  });
  return { boxes, kill, systemsLost };
}

/** A weapon's part in a volley from a pose at a point, or null if it can't reach it. Like `weaponBearing`, ignoring what has fired. */
export function shotAt(weapon: WeaponDesign, pose: Pick<Ship, 'position' | 'course'>, point: Vec2): Shot | null {
  if (!inWeaponArc(weapon, pose, point)) {
    return null;
  }
  const range = fireRange(pose.position, point);
  if (weapon.type === 'pulseTorpedo') {
    const toHit = torpedoToHit(range);
    return toHit === null ? null : { dice: 1, toHit };
  }
  const dice = beamDice(weapon.class ?? 0, range);
  return dice > 0 ? { dice } : null;
}

/** Expected damage from one weapon fired from a pose at a point: 0 if it can't reach it. */
export function expectedWeaponDamage(weapon: WeaponDesign, pose: Pick<Ship, 'position' | 'course'>, point: Vec2): number {
  const shot = shotAt(weapon, pose, point);
  return shot === null ? 0 : expectedShot(shot);
}
