import { describe, expect, it } from 'vitest';
import type { ScenarioPlayer } from '../../src/data/loader';
import { HUMAN, computerSides, defaultChoices, sideBlurb, sideLabel, sideOptions } from '../../src/ui/playersModel';

const side = (id: string, name: string, fleet: string): ScenarioPlayer => ({
  id,
  name,
  colour: '#fff',
  fleet,
  points: { npv: 0, cpv: 0 },
  ships: [],
});
const PLAYERS = [side('p1', 'Player One', 'green'), side('p2', 'Player Two', 'red')];

describe('the player setup', () => {
  it('offers Human, then each admiral with his grade', () => {
    expect(sideOptions()).toEqual([
      { value: HUMAN, label: 'Human' },
      { value: 'alpha', label: 'Admiral Alpha – EASY' },
      { value: 'beta', label: 'Admiral Beta – MEDIUM' },
      { value: 'gamma', label: 'Admiral Gamma – HARD' },
    ]);
  });

  it('describes each choice: an admiral by his grade and a line in character, a human with no grade', () => {
    expect(sideBlurb(HUMAN)).toEqual({ grade: null, description: 'You give the orders.' });
    for (const [id, grade] of [
      ['alpha', 'EASY'],
      ['beta', 'MEDIUM'],
      ['gamma', 'HARD'],
    ] as const) {
      const blurb = sideBlurb(id);
      expect(blurb.grade).toBe(grade);
      expect(blurb.description.length).toBeGreaterThan(20);
    }
  });

  it('starts with a human for green and Admiral Alpha for red', () => {
    expect(defaultChoices(PLAYERS)).toEqual({ p1: null, p2: 'alpha' });
  });

  it('labels each side with its fleet and name', () => {
    expect(sideLabel(PLAYERS[0]!)).toBe('Green – Player One');
  });

  it('has no computer sides when both are human', () => {
    expect(computerSides(PLAYERS, { p1: null, p2: null })).toEqual({});
  });

  it('names a computer side after its admiral', () => {
    expect(computerSides(PLAYERS, { p1: null, p2: 'alpha' })).toEqual({ p2: { admiral: 'alpha', name: 'Admiral Alpha' } });
    expect(computerSides(PLAYERS, { p1: 'alpha', p2: null })).toEqual({ p1: { admiral: 'alpha', name: 'Admiral Alpha' } });
  });

  it('adds the fleet when both sides have the same admiral', () => {
    expect(computerSides(PLAYERS, { p1: 'alpha', p2: 'alpha' })).toEqual({
      p1: { admiral: 'alpha', name: 'Admiral Alpha (Green)' },
      p2: { admiral: 'alpha', name: 'Admiral Alpha (Red)' },
    });
  });
});
