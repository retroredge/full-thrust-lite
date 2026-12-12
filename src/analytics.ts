/**
 * Visitor counting for the published game, through GoatCounter: no cookies
 * and nothing personal, so no consent banner is needed. The dashboard is at
 * https://full-thrust-lite.goatcounter.com.
 */

/** Where GoatCounter's script sends each count. */
export const GOATCOUNTER_ENDPOINT = 'https://full-thrust-lite.goatcounter.com/count';

/** GoatCounter's counting script. */
export const GOATCOUNTER_SCRIPT = 'https://gc.zgo.at/count.js';

/** The host the game is published on. Visits anywhere else, such as localhost or a preview, aren't counted. */
export const PUBLISHED_HOST = 'retroredge.github.io';

/** Whether to count this visit: only a production build on the published site. */
export function shouldCount(production: boolean, hostname: string): boolean {
  return production && hostname === PUBLISHED_HOST;
}

/** Adds GoatCounter's script to the page if this visit should be counted. */
export function startAnalytics(): void {
  if (!shouldCount(import.meta.env.PROD, location.hostname)) {
    return;
  }
  const script = document.createElement('script');
  script.async = true;
  script.src = GOATCOUNTER_SCRIPT;
  script.dataset['goatcounter'] = GOATCOUNTER_ENDPOINT;
  document.head.append(script);
}
