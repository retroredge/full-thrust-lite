import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { designKey, parseDesign, parseScenario, parseScenarioIndex } from '../../src/data/loader';
import { cpvHullCost, designPoints, driveMass, hasHullGrade, sumPoints, weaponMass } from '../../src/rules/points';
import type { Arc, ShipDesign, WeaponDesign } from '../../src/rules/ship';

const readJson = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));

const ALL_ROUND: Arc[] = ['FP', 'F', 'FS', 'AS', 'AP'];
const beam = (beamClass: number, arcs: Arc[]): WeaponDesign => ({ type: 'beam', class: beamClass, arcs });
const torpedo = (arcs: Arc[]): WeaponDesign => ({ type: 'pulseTorpedo', arcs });

describe('weaponMass', () => {
  it('follows the Fleet Book: class 1 is 1, class 2 is 2 for three arcs and 3 all round', () => {
    expect(weaponMass(beam(1, ['F']))).toBe(1);
    expect(weaponMass(beam(1, ALL_ROUND))).toBe(1);
    expect(weaponMass(beam(2, ['FP', 'F', 'FS']))).toBe(2);
    expect(weaponMass(beam(2, ALL_ROUND))).toBe(3);
  });

  it('gives class-3 beams and pulse torpedoes 4 for one arc and 1 more per extra arc', () => {
    expect(weaponMass(beam(3, ['F']))).toBe(4);
    expect(weaponMass(beam(3, ['FP', 'F', 'FS']))).toBe(6);
    expect(weaponMass(torpedo(['F']))).toBe(4);
    expect(weaponMass(torpedo(['F', 'FS']))).toBe(5);
    expect(weaponMass(torpedo(['FP', 'F', 'FS']))).toBe(6);
  });
});

describe('driveMass', () => {
  it("is 5% of the ship's mass per thrust, rounded, as in the Fleet Book's examples", () => {
    expect(driveMass(4, 85)).toBe(17);
    expect(driveMass(4, 64)).toBe(13); // 12.8
    // The FSE Mistral (mass 8), Athena (14) and Ibiza (18), all thrust 6.
    expect(driveMass(6, 8)).toBe(2); // 2.4
    expect(driveMass(6, 14)).toBe(4); // 4.2
    expect(driveMass(6, 18)).toBe(5); // 5.4
  });

  it('is never less than 1', () => {
    expect(driveMass(1, 3)).toBe(1);
  });
});

describe('hasHullGrade', () => {
  it('accepts 10% to 50% of the mass, rounded', () => {
    // The Fleet Book's mass-60 examples: 6, 12, 18, 24 and 30 boxes.
    for (const hull of [6, 12, 18, 24, 30]) {
      expect(hasHullGrade(hull, 60)).toBe(true);
    }
    expect(hasHullGrade(26, 85)).toBe(true); // average: 25.5 rounds up
    expect(hasHullGrade(20, 60)).toBe(false);
  });
});

describe('cpvHullCost', () => {
  it('is mass squared over 100, rounded', () => {
    expect(cpvHullCost(28)).toBe(8); // the ESU Warsaw: 7.84
    expect(cpvHullCost(100)).toBe(100);
    expect(cpvHullCost(5)).toBe(0);
  });
});

describe('designPoints', () => {
  const ship = (overrides: Partial<ShipDesign>): ShipDesign =>
    ({ drives: [{ thrust: 6 }], hullRows: [2], fireControls: 1, weapons: [], ...overrides }) as ShipDesign;

  it('matches the Fleet Book Mistral scout, less its FTL drive', () => {
    // Mass 8: hull 2, FTL 1, drive 2, two class-1 beams, one fire control; NPV 28.
    // Without the FTL drive (1 mass, 2 points) it fits in mass 7 for 26 - 1 = 25.
    const mistral = ship({ hullRows: [2], weapons: [beam(1, ALL_ROUND), beam(1, ALL_ROUND)] });
    const points = designPoints(mistral);
    expect(points.mass).toBe(7);
    // 7 hull + 4 hull boxes + 4 drive (2 mass) + 4 fire control + 6 beams.
    expect(points.npv).toBe(25);
    expect(points.cpv).toBe(18);
  });

  it('takes the smallest mass that holds every system with a Fleet Book hull grade', () => {
    // 7 hull boxes, 8 weapon mass, 1 fire control and thrust 6: mass 23, drive 7.
    const frigate = ship({
      hullRows: [2, 2, 2, 1],
      weapons: [beam(3, ['FP', 'F', 'FS']), beam(1, ALL_ROUND), beam(1, ALL_ROUND)],
    });
    expect(designPoints(frigate)).toEqual({ mass: 23, npv: 79, cpv: 61 });
  });

  it('adds spare mass when the hull boxes need it to make a grade', () => {
    // 18 boxes, 2 fire controls, 13 weapon mass and thrust 6 fit in 52, but 18 is
    // no grade of 52 to 58 (34.6% to 31.0%); at 59 it is average (17.7).
    const cruiser = ship({
      drives: [{ thrust: 3 }, { thrust: 3 }],
      hullRows: [5, 5, 4, 4],
      fireControls: 2,
      weapons: [
        torpedo(['F']),
        beam(3, ['FP', 'F', 'FS']),
        beam(2, ['FP', 'F', 'AP']),
        beam(2, ['F', 'FS', 'AS']),
        beam(1, ALL_ROUND),
        beam(1, ALL_ROUND),
      ],
    });
    expect(designPoints(cruiser).mass).toBe(59);
  });
});

describe('sumPoints', () => {
  it('adds up each system separately', () => {
    expect(sumPoints([])).toEqual({ npv: 0, cpv: 0 });
    expect(
      sumPoints([
        { npv: 79, cpv: 61 },
        { npv: 70, cpv: 53 },
      ]),
    ).toEqual({ npv: 149, cpv: 114 });
  });
});

describe('the points in the data files', () => {
  const designs = new Map<string, ShipDesign>();
  for (const fleet of ['green', 'red']) {
    for (const id of ['frigate', 'destroyer', 'light-cruiser', 'heavy-cruiser', 'battlecruiser']) {
      const design = parseDesign(readJson(`designs/${fleet}/${id}.json`), `${fleet}/${id}`);
      designs.set(designKey(fleet, id), design);
    }
  }

  for (const [key, design] of designs) {
    it(`${key} has the points designPoints works out`, () => {
      const { npv, cpv } = designPoints(design);
      expect(design.points).toEqual({ npv, cpv });
    });
  }

  for (const id of parseScenarioIndex(readJson('scenarios/index.json'))) {
    it(`each side in ${id} has its ships' total points`, () => {
      const scenario = parseScenario(readJson(`scenarios/${id}.json`), designs);
      for (const player of scenario.players) {
        const total = sumPoints(player.ships.map((ship) => designs.get(designKey(player.fleet, ship.design))!.points));
        expect(player.points).toEqual(total);
      }
    });
  }
});
