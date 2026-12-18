import type { AfterNavigate } from '$app/navigation';

/**
 * True for `goto(url, { shallow: true })`, which only adds or changes a
 * history entry of the page on screen. Unlike the deprecated `pushState`
 * and `replaceState`, a shallow goto runs the navigation hooks, so an
 * `afterNavigate` that should see only real page visits skips it.
 *
 * `navigation.shallow` alone is not enough: SvelteKit also sets it when Back
 * or Forward lands on an entry a shallow goto made, and when that comes from
 * another page, the page is loaded again.
 */
export function isShallowGoto(
  navigation: Pick<AfterNavigate, 'type' | 'shallow'>
): boolean {
  return navigation.type === 'goto' && navigation.shallow;
}
