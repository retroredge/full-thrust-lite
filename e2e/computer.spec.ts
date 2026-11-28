import { expect, test } from '@playwright/test';
import { dismissPopup, mainButton, seen, startScenario } from './helpers';

test('the player setup starts as a human (green) against Admiral Alpha (red)', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.locator('.intro-play').click();
  await expect(page.locator('#side-p1')).toHaveValue('human');
  await expect(page.locator('#side-p2')).toHaveValue('alpha');
  // Back returns to the scenario list.
  await page.locator('.players-dialog button[value="back"]').click();
  await expect(page.locator('.intro-play')).toBeVisible();
});

test('a human against Admiral Alpha: he plots unseen, fires by himself, and the turn ends', async ({ page }) => {
  await startScenario(page, 'Introductory Scenario', 1, { green: 'human', red: 'alpha' });
  let alphaFired = false;
  for (let step = 0; step < 120 && (await seen(page)).turn === 1; step++) {
    if (await dismissPopup(page)) {
      await page.waitForTimeout(300);
      continue;
    }
    const state = await seen(page);
    if (state.phase.kind === 'firing' && state.phase.playerId === 'p2') {
      alphaFired = true;
      await expect(mainButton(page)).toBeDisabled();
      await expect(mainButton(page)).toHaveText('Admiral Alpha firing…');
    } else if (await mainButton(page).isEnabled()) {
      // The human locks in, goes to the fire phase, passes and ends the turn.
      await mainButton(page).click();
    }
    await page.waitForTimeout(400);
  }
  expect((await seen(page)).turn).toBe(2);
  expect(alphaFired).toBe(true);
});

test('Admiral Alpha against himself plays a turn while the watcher presses the popups', async ({ page }) => {
  await startScenario(page, 'Introductory Scenario', 1, { green: 'alpha', red: 'alpha' });
  await expect(page.locator('#resign')).toBeHidden();
  for (let step = 0; step < 120 && (await seen(page)).turn === 1; step++) {
    if (!(await dismissPopup(page)) && (await mainButton(page).isEnabled())) {
      // Only Fire phase and End turn are left to the watcher.
      await mainButton(page).click();
    }
    await page.waitForTimeout(400);
  }
  expect((await seen(page)).turn).toBe(2);
  const names = await page.evaluate(() =>
    (window as unknown as { game: { state: { players: { name: string }[] } } }).game.state.players.map((player) => player.name),
  );
  expect(names).toEqual(['Admiral Alpha (Green)', 'Admiral Alpha (Red)']);
});
