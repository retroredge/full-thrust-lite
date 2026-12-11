import { ADMIRALS, admiralById, type Grade } from '../ai/admiral';
import { admiralBeta } from '../ai/admiralBeta';
import type { ScenarioPlayer } from '../data/loader';
import type { SideSetup } from '../game/state';
import { capitalise } from '../text';

/** Who plays each side, by player id: an admiral's id, or null for a human. */
export type SideChoices = Record<string, string | null>;

/** The value the player setup's dropdown uses for a human. */
export const HUMAN = 'human';

/** The dropdown's options: Human, then every admiral with his grade, e.g. "Admiral Alpha – EASY". */
export function sideOptions(): { value: string; label: string }[] {
  return [
    { value: HUMAN, label: 'Human' },
    ...ADMIRALS.map((admiral) => ({ value: admiral.id, label: `${admiral.name} – ${admiral.grade}` })),
  ];
}

/** What the player setup says under a side about its choice: the admiral's grade and description, or none for a human. */
export function sideBlurb(value: string): { grade: Grade | null; description: string } {
  if (value === HUMAN) {
    return { grade: null, description: 'You give the orders.' };
  }
  const admiral = admiralById(value);
  return { grade: admiral.grade, description: admiral.description };
}

/** What the player setup starts with: a human for the first side (green), and Admiral Beta for the rest. */
export function defaultChoices(players: readonly ScenarioPlayer[]): SideChoices {
  return Object.fromEntries(players.map((player, index) => [player.id, index === 0 ? null : admiralBeta.id]));
}

/** A side's label in the player setup, e.g. "Green – Player One". */
export function sideLabel(player: Pick<ScenarioPlayer, 'fleet' | 'name'>): string {
  return `${capitalise(player.fleet)} – ${player.name}`;
}

/**
 * The computer sides for `createGame`. Each takes its admiral's name, e.g.
 * "Admiral Alpha". If more than one side has the same admiral, each adds
 * its fleet, e.g. "Admiral Alpha (Green)", so the messages say which is which.
 */
export function computerSides(players: readonly ScenarioPlayer[], choices: SideChoices): Record<string, SideSetup> {
  const sides: Record<string, SideSetup> = {};
  for (const player of players) {
    const id = choices[player.id] ?? null;
    if (id === null) {
      continue;
    }
    const admiral = admiralById(id);
    const twin = players.some((other) => other.id !== player.id && choices[other.id] === id);
    sides[player.id] = { admiral: id, name: twin ? `${admiral.name} (${capitalise(player.fleet)})` : admiral.name };
  }
  return sides;
}
