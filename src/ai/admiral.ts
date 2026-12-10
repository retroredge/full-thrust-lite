import type { GameState } from '../game/state';
import type { Order } from '../rules/orders';
import { admiralAlpha } from './admiralAlpha';
import { admiralBeta } from './admiralBeta';
import { admiralGamma } from './admiralGamma';

/** One ship firing at one target. */
export interface VolleyChoice {
  shooterId: string;
  targetId: string;
  /** The weapons to fire, by index. Left out, every weapon that bears fires. */
  weapons?: number[];
}

/**
 * A computer player. Admirals are pure: they never touch the page, and they
 * are only ever given `viewFor(state, playerId)` (see `game/visibility.ts`),
 * so they can't see the other side's secret orders.
 */
/** How hard an admiral is to beat. */
export type Grade = 'EASY' | 'MEDIUM' | 'HARD';

export interface Admiral {
  /** Stored in `Player.admiral`, e.g. "alpha". */
  id: string;
  /** Shown to the players, e.g. "Admiral Alpha". */
  name: string;
  /** How hard he is to beat, shown in the player setup. */
  grade: Grade;
  /** A line or two in character, shown in the player setup. */
  description: string;
  /** Orders for every one of the player's ships this turn, by ship id. Ships left out hold course and speed. */
  plotOrders(view: GameState, playerId: string): Record<string, Order>;
  /**
   * The next volley on the player's go in the fire phase, or null to stop:
   * pass the go, or finish the ship part-way through firing.
   */
  chooseVolley(view: GameState, playerId: string): VolleyChoice | null;
}

/** Every computer admiral, in the order the player setup lists them. */
export const ADMIRALS: readonly Admiral[] = [admiralAlpha, admiralBeta, admiralGamma];

/** The admiral with this id. Throws for an unknown one, which means the game state is broken. */
export function admiralById(id: string): Admiral {
  const admiral = ADMIRALS.find((candidate) => candidate.id === id);
  if (admiral === undefined) {
    throw new Error(`There is no admiral "${id}".`);
  }
  return admiral;
}
