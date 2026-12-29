import { afterEach, expect, it, vi } from 'vitest';
import { canvasColor, onColorsChange } from '#lib/canvas-color.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
});

/** Replaces `matchMedia`, and returns a way to make a query change. */
function stubMedia() {
  const listeners = new Map<string, Set<() => void>>();
  vi.stubGlobal('matchMedia', (query: string) => {
    const set = listeners.get(query) ?? new Set();
    listeners.set(query, set);
    return {
      addEventListener: (_type: string, listener: () => void) =>
        set.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        set.delete(listener),
    };
  });
  return (query: string) => {
    for (const listener of listeners.get(query) ?? []) listener();
  };
}

it('looks a named color up again after the colors change', () => {
  const change = stubMedia();
  const drawn: string[] = [];
  const stop = onColorsChange(() => drawn.push(canvasColor('var(--test)')));

  document.documentElement.style.setProperty('--test', '#112233');
  expect(canvasColor('var(--test)')).toBe('#112233');
  document.documentElement.style.setProperty('--test', '#ddeeff');
  change('(prefers-color-scheme: dark)');
  expect(drawn).toEqual(['#ddeeff']);

  document.documentElement.style.setProperty('--test', '#112233');
  change('print');
  expect(drawn).toEqual(['#ddeeff', '#112233']);

  stop();
  change('print');
  expect(drawn).toHaveLength(2);
});

it('looks a named color up again after nobody was listening', () => {
  stubMedia();
  document.documentElement.style.setProperty('--test', '#112233');
  const stop = onColorsChange(() => {});
  expect(canvasColor('var(--test)')).toBe('#112233');

  stop();
  document.documentElement.style.setProperty('--test', '#ddeeff');
  expect(canvasColor('var(--test)')).toBe('#ddeeff');
});
