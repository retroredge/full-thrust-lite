import { describe, expect, it } from 'vitest';
import { damageOdds, expectedShot, expectedWeaponDamage, hitChance, shotOdds } from '../../src/ai/odds';
import { beam } from '../support/fireFixtures';

const closeTo = (actual: number[], expected: number[]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 10));
};

describe('damageOdds', () => {
  it('is certain to do nothing with no shots', () => {
    expect(damageOdds([])).toEqual([1]);
  });

  it('gives a beam die 0, 1 or 2 points with chances a half, a third and a sixth', () => {
    closeTo(damageOdds([{ dice: 1 }]), [1 / 2, 1 / 3, 1 / 6]);
  });

  it('adds dice together exactly', () => {
    closeTo(damageOdds([{ dice: 2 }]), [9 / 36, 12 / 36, 10 / 36, 4 / 36, 1 / 36]);
  });

  it('gives a torpedo its chance to hit, then 1 to 6 points', () => {
    closeTo(damageOdds([{ dice: 1, toHit: 4 }]), [1 / 2, 1 / 12, 1 / 12, 1 / 12, 1 / 12, 1 / 12, 1 / 12]);
    expect(hitChance(2)).toBeCloseTo(5 / 6);
    expect(hitChance(6)).toBeCloseTo(1 / 6);
  });
});

describe('expectedShot', () => {
  it('is two thirds of a point a beam die, and 3.5 a torpedo hit', () => {
    expect(expectedShot({ dice: 3 })).toBeCloseTo(2);
    expect(expectedShot({ dice: 1, toHit: 4 })).toBeCloseTo(1.75);
  });
});

describe('shotOdds', () => {
  it('gives the expected boxes, the kill chance and the systems a threshold check is likely to knock out', () => {
    const odds = shotOdds(damageOdds([{ dice: 2 }]), [2, 2], 0);
    expect(odds.kill).toBeCloseTo(1 / 36);
    expect(odds.boxes).toBeCloseTo(4 / 3);
    // 2 or 3 points complete the first row, where a system is lost on a 1.
    expect(odds.systemsLost).toBeCloseTo((10 / 36 + 4 / 36) / 6);
  });

  it('counts no more boxes than the target has left', () => {
    const odds = shotOdds(damageOdds([{ dice: 2 }]), [2, 2], 3);
    expect(odds.kill).toBeCloseTo(27 / 36);
    expect(odds.boxes).toBeCloseTo(27 / 36);
    expect(odds.systemsLost).toBe(0);
  });
});

describe('expectedWeaponDamage', () => {
  const pose = { position: { x: 0, y: 0 }, course: 0 };

  it('loses a die for each further 12 mu, and nothing out of range', () => {
    const classThree = beam(3, ['F']);
    expect(expectedWeaponDamage(classThree, pose, { x: 0, y: -10 })).toBeCloseTo(2);
    expect(expectedWeaponDamage(classThree, pose, { x: 0, y: -30 })).toBeCloseTo(2 / 3);
    expect(expectedWeaponDamage(classThree, pose, { x: 0, y: -40 })).toBe(0);
  });

  it('is nothing outside the weapon’s arcs', () => {
    expect(expectedWeaponDamage(beam(3, ['F']), pose, { x: 0, y: 10 })).toBe(0);
  });
});
