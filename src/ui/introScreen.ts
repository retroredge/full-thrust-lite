import type { CatalogueEntry } from '../data/loader';
import { VERSION } from '../version';
import { h } from './dom';

/**
 * Shows the intro screen: the numbered list of scenarios, a box describing
 * the selected scenario (its title, a short paragraph, its forces and each side's points), and a
 * Play button. The first scenario
 * starts selected, unless `initialNumber` names another. Resolves with the chosen scenario once the player presses
 * Play (or Enter); the screen is then hidden.
 *
 * @param overlay the element the screen is drawn into
 * @param app the game behind it, made inert while the screen is up
 */
export function showIntro(
  overlay: HTMLElement,
  app: HTMLElement,
  entries: readonly CatalogueEntry[],
  initialNumber?: number,
): Promise<CatalogueEntry> {
  if (entries.length === 0) {
    return Promise.reject(new Error('There are no scenarios to play.'));
  }
  let selected = entries.find((entry) => entry.number === initialNumber) ?? entries[0]!;

  const title = h('h3', { class: 'intro-selected-title' });
  const description = h('p', { class: 'intro-text' });
  const summary = h('p', { class: 'intro-summary' });
  const points = h('p', { class: 'intro-summary intro-points' });
  const list = h('div', { class: 'intro-list', role: 'radiogroup', 'aria-labelledby': 'intro-choose' });
  const showSelected = () => {
    title.textContent = selected.title;
    description.textContent = selected.description;
    summary.textContent = selected.summary;
    points.replaceChildren(...selected.points.map((line) => h('span', { class: 'intro-points-side' }, line)));
  };

  for (const entry of entries) {
    const input = h('input', {
      type: 'radio',
      name: 'scenario',
      value: String(entry.number),
      checked: entry === selected,
      'aria-describedby': 'intro-details',
    });
    const option = h(
      'label',
      { class: 'intro-option' },
      input,
      h('span', { class: 'intro-number' }, `${entry.number}.`),
      h('span', { class: 'intro-title' }, entry.title),
    );
    input.addEventListener('change', () => {
      if (input.checked) {
        selected = entry;
        showSelected();
        scrollIntoList(list, option);
      }
    });
    list.append(option);
  }
  showSelected();

  const form = h(
    'form',
    { class: 'intro-card', 'aria-labelledby': 'intro-heading' },
    h('h1', { id: 'intro-heading', class: 'intro-heading' }, 'Full Thrust Light'),
    h('p', { class: 'intro-tagline' }, "Turn-based starship combat based on Ground Zero Games' Full Thrust Light tabletop game"),
    h('h2', { id: 'intro-choose' }, 'Choose a scenario'),
    list,
    h(
      'div',
      { id: 'intro-details', class: 'intro-description', 'aria-live': 'polite' },
      title,
      description,
      h('h4', { class: 'intro-forces-heading' }, 'Forces'),
      summary,
      h('h4', { class: 'intro-forces-heading' }, 'Points'),
      points,
    ),
    h(
      'div',
      { class: 'intro-actions' },
      // Which build this is, so a tester can say before starting a game.
      h('span', { class: 'intro-version' }, VERSION),
      h('button', { type: 'submit', class: 'primary intro-play' }, 'Play'),
    ),
  );

  overlay.replaceChildren(form);
  overlay.hidden = false;
  app.inert = true;
  // Focus the selected scenario so the arrow keys move through the list.
  list.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });

  return new Promise((resolve) => {
    form.addEventListener('keydown', (event) => {
      // Enter plays from anywhere on the screen, including the list.
      if (event.key === 'Enter') {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      overlay.hidden = true;
      overlay.replaceChildren();
      app.inert = false;
      resolve(selected);
    });
  });
}

/**
 * Scrolls the scenario list, and only the list, so a row is wholly in view,
 * e.g. after the arrow keys select one below the fold. Not `scrollIntoView`,
 * which can scroll the page too.
 */
function scrollIntoList(list: HTMLElement, row: HTMLElement): void {
  const top = row.offsetTop - list.offsetTop;
  const bottom = top + row.offsetHeight;
  if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
}
