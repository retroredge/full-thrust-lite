import { copyGameState } from './copyState';
import type { DebugSource } from './debugMenu';
import { choose } from './dialog';
import { h } from './dom';
import { VERSION } from '../version';

/** Where to find out more: the rules' publisher, ship designs, and this game's code. */
export const ABOUT_LINKS: readonly { label: string; href: string }[] = [
  { label: 'Ground Zero Games', href: 'https://www.gzg.com' },
  { label: 'Star Ranger: Full Thrust ship designs', href: 'https://fullthrust.star-ranger.com' },
  { label: 'This game on GitHub', href: 'https://github.com/retroredge/full-thrust-lite' },
];

/** What the game is and where it comes from, with links that open in a new tab. */
function aboutBody(): HTMLElement {
  return h(
    'div',
    { class: 'about-body' },
    h(
      'p',
      { class: 'dialog-message' },
      'This is an unofficial, fan-made adaptation of ',
      h('em', {}, 'Full Thrust Light'),
      ', the tabletop spaceship miniatures wargame created by Jon Tuffley and published by Ground Zero Games. It is not affiliated with or endorsed by Ground Zero Games.',
    ),
    h(
      'ul',
      { class: 'about-links' },
      ...ABOUT_LINKS.map((link) => h('li', {}, h('a', { href: link.href, target: '_blank', rel: 'noopener' }, link.label))),
    ),
  );
}

/**
 * The About popup, from the toolbar's About button: the game's version, what
 * it is with links to find out more and, during a game, a button that copies
 * the game state to the clipboard for a bug report.
 */
export async function showAbout(source: DebugSource | null): Promise<void> {
  const choice = await choose({
    eyebrow: 'About',
    title: 'Full Thrust Lite',
    message: VERSION,
    body: aboutBody(),
    choices: [
      ...(source === null ? [] : [{ value: 'copy', label: 'Copy game state' }]),
      { value: '', label: 'Close', primary: true },
    ],
  });
  if (choice === 'copy' && source !== null) {
    await copyGameState(source.state, source.context, 'About');
  }
}
