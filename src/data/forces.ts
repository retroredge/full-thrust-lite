import type { ShipDesign } from '../rules/ship';
import { designKey, type Scenario } from './loader';

/**
 * Summarises the forces in a scenario in naval shorthand, e.g.
 * "BC, 2 FF vs CH, CL, 2 DD". Each side lists its classes largest first,
 * with a count when there is more than one ship of a class.
 */
export function forceSummary(scenario: Scenario, designs: ReadonlyMap<string, ShipDesign>): string {
  return scenario.players
    .map((player) => {
      const counts = new Map<string, { design: ShipDesign | undefined; count: number }>();
      for (const ship of player.ships) {
        const key = designKey(player.fleet, ship.design);
        const entry = counts.get(key) ?? { design: designs.get(key), count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
      return [...counts.entries()]
        .sort(([, a], [, b]) => (b.design?.length ?? 0) - (a.design?.length ?? 0))
        .map(([key, { design, count }]) => {
          const code = design?.code ?? key;
          return count > 1 ? `${count} ${code}` : code;
        })
        .join(', ');
    })
    .join(' vs ');
}

/**
 * Each side's points under both points systems, one line per side named by
 * fleet, e.g. ["Green 228 NPV (175 CPV)", "Red 210 NPV (168 CPV)"]. It reads
 * the `points` each scenario player is given.
 */
export function pointsSummary(scenario: Scenario): string[] {
  return scenario.players.map((player) => {
    const fleet = player.fleet.charAt(0).toUpperCase() + player.fleet.slice(1);
    return `${fleet} ${player.points.npv} NPV (${player.points.cpv} CPV)`;
  });
}
