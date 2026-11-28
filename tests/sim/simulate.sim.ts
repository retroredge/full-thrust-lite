import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { ADMIRALS } from '../../src/ai/admiral';
import { designKey, parseDesign, parseScenario, parseScenarioIndex, type Scenario } from '../../src/data/loader';
import type { ShipDesign } from '../../src/rules/ship';
import type { SideChoices } from '../../src/ui/playersModel';
import { playGame, type GameResult } from './playGame';

/**
 * Plays a scenario computer against computer, a number of times, and prints
 * the results. Not part of `npm test`: run it with `npm run sim`, set up
 * with environment variables:
 *
 *   SIM_SCENARIO  the scenario's number or id (default 1)
 *   SIM_GREEN     green's admiral (default alpha)
 *   SIM_RED       red's admiral (default alpha)
 *   SIM_GAMES     how many games (default 10)
 *   SIM_SEED      the first game's seed; each game after adds 1 (default 1)
 *   SIM_TURNS     a game still going after this many turns is a draw (default 30)
 *
 * For example: SIM_SCENARIO=2 SIM_GAMES=50 npm run sim
 */

const readJson = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));

const env = (name: string, fallback: string): string => process.env[name]?.trim() || fallback;

function whole(name: string, fallback: number): number {
  const value = Number(env(name, String(fallback)));
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a whole number, 1 or more.`);
  }
  return value;
}

function loadScenario(wanted: string): { scenario: Scenario; designs: Map<string, ShipDesign> } {
  const raws = parseScenarioIndex(readJson('scenarios/index.json')).map(
    (id) =>
      readJson(`scenarios/${id}.json`) as {
        id: string;
        number: number;
        players: { fleet: string; ships: { design: string }[] }[];
      },
  );
  const raw = raws.find((candidate) => String(candidate.number) === wanted || candidate.id === wanted);
  if (raw === undefined) {
    throw new Error(
      `There is no scenario "${wanted}". Use its number (${raws.map((candidate) => candidate.number).join(', ')}) or id.`,
    );
  }
  const designs = new Map<string, ShipDesign>();
  for (const player of raw.players) {
    for (const ship of player.ships) {
      const key = designKey(player.fleet, ship.design);
      designs.set(key, parseDesign(readJson(`designs/${key}.json`), key));
    }
  }
  return { scenario: parseScenario(raw, designs, `scenarios/${raw.id}.json`), designs };
}

function admiral(name: string, fallback: string): string {
  const id = env(name, fallback).toLowerCase();
  if (!ADMIRALS.some((candidate) => candidate.id === id)) {
    throw new Error(`${name} must be an admiral: ${ADMIRALS.map((candidate) => candidate.id).join(', ')}.`);
  }
  return id;
}

const pad = (text: string | number, width: number) => String(text).padEnd(width);

function report(scenario: Scenario, results: GameResult[], maxTurns: number): string {
  const fleets = scenario.players.map((player) => player.fleet);
  const lines: string[] = [];
  const first = results[0]!;
  lines.push(
    `${scenario.name}: ${first.sides.map((side) => side.name).join(' v ')}, ${results.length} games (turn limit ${maxTurns})`,
  );
  lines.push('');
  lines.push(
    `${pad('Seed', 6)}${pad('Winner', 9)}${pad('How', 11)}${pad('Turns', 7)}` +
      fleets.map((fleet) => pad(`${fleet}: ships, hull`, 22)).join(''),
  );
  for (const result of results) {
    lines.push(
      `${pad(result.seed, 6)}${pad(result.winner ?? 'draw', 9)}${pad(result.ending, 11)}${pad(result.turns, 7)}` +
        result.sides
          .map((side) => pad(`${side.shipsLeft}/${side.shipsAtStart}, ${side.hullLeft}/${side.hullAtStart}`, 22))
          .join(''),
    );
  }
  lines.push('');
  const wins = fleets.map((fleet) => `${fleet} ${results.filter((result) => result.winner === fleet).length}`);
  const draws = results.filter((result) => result.winner === null).length;
  const turns = results.reduce((total, result) => total + result.turns, 0) / results.length;
  lines.push(`Wins: ${wins.join(', ')}, draws ${draws}. Average length ${turns.toFixed(1)} turns.`);
  for (const [index, fleet] of fleets.entries()) {
    const sides = results.map((result) => result.sides[index]!);
    const average = (pick: (side: (typeof sides)[number]) => number) =>
      (sides.reduce((total, side) => total + pick(side), 0) / sides.length).toFixed(1);
    lines.push(
      `${fleet}: on average ${average((side) => side.shipsDestroyed)} ships destroyed, ${average((side) => side.shipsWithdrawn)} withdrawn, ${average((side) => side.hullLeft)} of ${sides[0]!.hullAtStart} hull boxes left.`,
    );
  }
  return lines.join('\n');
}

test('simulate', () => {
  const { scenario, designs } = loadScenario(env('SIM_SCENARIO', '1'));
  const [greenPlayer, redPlayer] = scenario.players;
  const choices: SideChoices = {
    [greenPlayer!.id]: admiral('SIM_GREEN', 'alpha'),
    [redPlayer!.id]: admiral('SIM_RED', 'alpha'),
  };
  const games = whole('SIM_GAMES', 10);
  const firstSeed = whole('SIM_SEED', 1);
  const maxTurns = whole('SIM_TURNS', 30);
  const results = Array.from({ length: games }, (_, index) =>
    playGame({ scenario, designs, choices, seed: firstSeed + index, maxTurns }),
  );
  console.log(`\n${report(scenario, results, maxTurns)}\n`);
});
