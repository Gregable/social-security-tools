import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DemoVideo from '#lib/components/DemoVideo.svelte';

const demo = {
  light: { video: '/light.mp4', poster: '/light.jpg' },
  dark: { video: '/dark.mp4', poster: '/dark.jpg' },
  width: 100,
  height: 50,
};

const DARK = '(prefers-color-scheme: dark)';
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

let component: ReturnType<typeof mount> | undefined;

afterEach(async () => {
  if (component) await unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

/** Mounts the video for a visitor, and returns a way to change a setting. */
function show(settings: Record<string, boolean>) {
  const listeners = new Map<string, () => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return settings[query] ?? false;
    },
    addEventListener: (_type: string, listener: () => void) =>
      listeners.set(query, listener),
    removeEventListener: () => listeners.delete(query),
  }));
  component = mount(DemoVideo, {
    target: document.body,
    props: { demo, alt: 'A chart' },
  });
  flushSync();
  return (query: string, matches: boolean) => {
    settings[query] = matches;
    listeners.get(query)?.();
    flushSync();
  };
}

const source = () => document.querySelector('video')?.getAttribute('src');

describe('DemoVideo', () => {
  it('plays the version that suits the page, and follows a change', () => {
    const change = show({ [DARK]: false });
    expect(source()).toBe('/light.mp4');
    change(DARK, true);
    expect(source()).toBe('/dark.mp4');
  });

  it('stays a still picture for visitors who prefer less motion', () => {
    const change = show({ [DARK]: true, [LESS_MOTION]: true });
    expect(document.querySelector('video')).toBeNull();
    expect(document.querySelector('img')?.alt).toBe('A chart');
    expect(document.querySelector('source')?.getAttribute('srcset')).toBe(
      '/dark.jpg'
    );
    change(LESS_MOTION, false);
    expect(source()).toBe('/dark.mp4');
  });
});
