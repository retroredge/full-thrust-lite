import { admiralById } from '../../src/ai/admiral';
import { designKey, type Scenario } from '../../src/data/loader';
import { fireVolley, finishShip, pass, startFirePhase, weaponBearings } from '../../src/game/fire';
import { seededRandom } from '../../src/game/random';
import { createGame, endTurn, findShip, lockInOrders, resolveMovement, setOrder, type GameState } from '../../src/game/state';
import { viewFor } from '../../src/game/visibility';
import { hullBoxes } from '../../src/rules/fire';
import type { ShipDesign } from '../../src/rules/ship';
import { computerSides, type SideChoices } from '../../src/ui/playersModel';

/** How a game ended. */
export type Ending = 'destroyed' | 'withdrew' | 'turnLimit';

/** One side at the end of a game. */
export interface SideResult {
  playerId: string;
  /** The side's fleet, e.g. "green". */
  fleet: string;
  /** The name it played under, e.g. "Admiral Alpha (Green)". */
  name: string;
  shipsAtStart: number;
  /** Ships still in the battle at the end. */
  shipsLeft: number;
  shipsDestroyed: number;
  shipsWithdrawn: number;
  /** Hull boxes left on its ships still in the battle. */
  hullLeft: number;
  hullAtStart: number;
}

export interface GameResult {
  seed: number;
  /** The winning fleet, e.g. "green", or null for a draw. */
  winner: string | null;
  ending: Ending;
  /** The turn the game ended on. */
  turns: number;
  sides: SideResult[];
}

export interface GameSetup {
  scenario: Scenario;
  designs: ReadonlyMap<string, ShipDesign>;
  /** Who plays each side, by player id: an admiral's id. Every side must be a computer. */
  choices: SideChoices;
  /** Seeds the dice, so the same seed plays the same game. */
  seed: number;
  /** The game is a draw if it is still going at the end of this turn. */
  maxTurns: number;
}

/** Steps through a turn's moves and volleys at most this many times, so a bug can't hang the harness. */
const STEP_LIMIT = 100_000;

/**
 * Plays a whole game with computer admirals on every side, with no screen:
 * the same rules and admirals as the real game, driven as `runComputer` in
 * `src/main.ts` drives them, but with every popup skipped. Each volley fires
 * every weapon that bears, as the targeting view does for an admiral.
 */
export function playGame(setup: GameSetup): GameResult {
  const { scenario, designs, choices, seed, maxTurns } = setup;
  for (const player of scenario.players) {
    if ((choices[player.id] ?? null) === null) {
      throw new Error(`${player.name} has no admiral: the harness plays computer against computer only.`);
    }
  }
  const rng = seededRandom(seed);
  let state: GameState = createGame(scenario, designs, computerSides(scenario.players, choices));
  let ending: Ending | null = null;

  for (let step = 0; ending === null; step++) {
    if (step > STEP_LIMIT) {
      throw new Error(`The game with seed ${seed} didn't finish within ${STEP_LIMIT} steps.`);
    }
    const phase = state.phase;
    switch (phase.kind) {
      case 'plotting': {
        const admiral = admiralById(choices[phase.playerId]!);
        const orders = admiral.plotOrders(viewFor(state, phase.playerId), phase.playerId);
        for (const [shipId, order] of Object.entries(orders)) {
          state = setOrder(state, shipId, order);
        }
        state = lockInOrders(state, phase.playerId);
        break;
      }
      case 'moving':
        state = resolveMovement(state).next;
        if (state.phase.kind === 'gameOver') {
          ending = 'withdrew';
        }
        break;
      case 'movementComplete':
        state = startFirePhase(state, rng);
        break;
      case 'firing': {
        const admiral = admiralById(choices[phase.playerId]!);
        const choice = admiral.chooseVolley(viewFor(state, phase.playerId), phase.playerId);
        if (choice === null) {
          state = phase.activeShipId === null ? pass(state, phase.playerId) : finishShip(state, phase.playerId);
          break;
        }
        const shooter = findShip(state, choice.shooterId)!;
        const target = findShip(state, choice.targetId)!;
        const weapons =
          choice.weapons ??
          weaponBearings(state, shooter, target).flatMap((bearing, index) => (bearing.kind === 'ok' ? [index] : []));
        state = fireVolley(state, choice.shooterId, choice.targetId, weapons, rng).next;
        if (state.phase.kind === 'gameOver') {
          ending = 'destroyed';
        }
        break;
      }
      case 'fireComplete':
        if (state.turn >= maxTurns) {
          ending = 'turnLimit';
        } else {
          state = endTurn(state);
        }
        break;
      case 'gameOver':
        ending = 'destroyed';
        break;
    }
  }

  const final = state.phase;
  const winnerId = final.kind === 'gameOver' ? final.winnerId : null;
  return {
    seed,
    winner: scenario.players.find((player) => player.id === winnerId)?.fleet ?? null,
    ending,
    turns: state.turn,
    sides: scenario.players.map((player) => sideResult(state, scenario, player.id)),
  };
}

function sideResult(state: GameState, scenario: Scenario, playerId: string): SideResult {
  const player = scenario.players.find((candidate) => candidate.id === playerId)!;
  const boxes = (designId: string) => hullBoxes(state.designs.get(designId)!);
  const left = state.ships.filter((ship) => ship.playerId === playerId);
  const withdrawn = state.withdrawn.filter((entry) => entry.ship.playerId === playerId).length;
  const hullAtStart = player.ships.reduce((total, ship) => total + boxes(designKey(player.fleet, ship.design)), 0);
  return {
    playerId,
    fleet: player.fleet,
    name: state.players.find((candidate) => candidate.id === playerId)?.name ?? player.name,
    shipsAtStart: player.ships.length,
    shipsLeft: left.length,
    shipsDestroyed: player.ships.length - left.length - withdrawn,
    shipsWithdrawn: withdrawn,
    hullLeft: left.reduce((total, ship) => total + boxes(ship.designId) - ship.hullDamage, 0),
    hullAtStart,
  };
}
