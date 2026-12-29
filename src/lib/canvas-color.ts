/**
 * Colors for drawing on a canvas, which cannot read custom properties.
 */

/** What `canvasColor` has looked up since the colors last changed. */
const known = new Map<string, string>();

/**
 * @param color Any CSS color, such as `var(--color-page)`.
 * @returns The color it stands for now, in a form a canvas takes. Without a
 *     document, as in unit tests, the color as it was given.
 */
export function canvasColor(color: string): string {
  if (typeof document === 'undefined') return color;
  let value = known.get(color);
  if (value === undefined) {
    const probe = document.createElement('span');
    probe.style.color = color;
    document.documentElement.append(probe);
    value = getComputedStyle(probe).color || color;
    probe.remove();
    known.set(color, value);
  }
  return value;
}

/**
 * Calls back whenever the site's colors change, so that a canvas can be drawn
 * again: when the visitor's system switches between light and dark, and before
 * and after printing, because paper is always light.
 *
 * @returns A function that stops the callbacks.
 */
export function onColorsChange(callback: () => void): () => void {
  const queries = ['(prefers-color-scheme: dark)', 'print'].map((query) =>
    window.matchMedia(query)
  );
  const update = () => {
    known.clear();
    callback();
  };
  for (const query of queries) query.addEventListener('change', update);
  return () => {
    for (const query of queries) query.removeEventListener('change', update);
    // The colors may change while nobody is listening.
    known.clear();
  };
}
