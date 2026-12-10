import type { ScenarioPlayer } from '../data/loader';
import { showDialog } from './dialog';
import { h } from './dom';
import { HUMAN, defaultChoices, sideBlurb, sideLabel, sideOptions, type SideChoices } from './playersModel';

/**
 * Asks who plays each side of the chosen scenario: a human, or a computer
 * admiral. Resolves with the choices on Start, or null on Back (or Escape),
 * to go back to the scenario list.
 */
export async function choosePlayers(scenarioName: string, players: readonly ScenarioPlayer[]): Promise<SideChoices | null> {
  const choices = defaultChoices(players);
  const rows = players.map((player) => {
    const id = `side-${player.id}`;
    const select = h(
      'select',
      { id, name: player.id },
      ...sideOptions().map((option) =>
        h('option', { value: option.value, selected: option.value === (choices[player.id] ?? HUMAN) }, option.label),
      ),
    );
    const blurb = h('p', { class: 'players-blurb', id: `${id}-blurb` });
    const describe = () => {
      const { grade, description } = sideBlurb(select.value);
      blurb.replaceChildren(
        ...(grade === null ? [] : [h('span', { class: `players-grade grade-${grade.toLowerCase()}` }, grade), ' ']),
        description,
      );
    };
    select.setAttribute('aria-describedby', blurb.id);
    select.addEventListener('change', () => {
      choices[player.id] = select.value === HUMAN ? null : select.value;
      describe();
    });
    describe();
    return h(
      'div',
      { class: 'players-side-block' },
      h(
        'div',
        { class: 'players-row' },
        h('label', { for: id, class: 'players-side', style: `color: ${player.colour}` }, sideLabel(player)),
        select,
      ),
      blurb,
    );
  });
  const dialog = h(
    'dialog',
    { class: 'game-dialog players-dialog', 'aria-labelledby': 'dialog-title' },
    h(
      'form',
      { method: 'dialog' },
      h('p', { class: 'dialog-eyebrow' }, scenarioName),
      h('h2', { id: 'dialog-title', class: 'dialog-title' }, 'Who is playing?'),
      h('p', { class: 'dialog-message' }, 'Choose a human or a computer admiral for each side.'),
      h('div', { class: 'players-rows' }, ...rows),
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { type: 'submit', value: 'back' }, 'Back'),
        h('button', { type: 'submit', value: 'start', class: 'primary', autofocus: true }, 'Start'),
      ),
    ),
  );
  return (await showDialog(dialog, null)) === 'start' ? choices : null;
}
