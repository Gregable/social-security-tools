import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GUIDE_DATES, GUIDE_SLUGS, type GuideSlug } from '#lib/guide-dates.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const { default: GuidesIndex } = await import(
  '../../routes/guides/+page.svelte'
);

interface Entry {
  readonly slug: GuideSlug;
  readonly shownDate: string;
}

function isoDay(shownDate: string): string {
  return new Date(`${shownDate} UTC`).toISOString().slice(0, 10);
}

describe('guides index', () => {
  let cleanup = () => {};
  afterEach(() => cleanup());

  function render(): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(GuidesIndex, { target });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    return target;
  }

  /** Each dated entry, by the first guide it links to. */
  function entries(): Entry[] {
    return [...render().querySelectorAll('ul.guides > li')].map((item) => ({
      slug: item
        .querySelector('a')
        ?.getAttribute('href')
        ?.slice('/guides/'.length) as GuideSlug,
      shownDate: item.querySelector('.postdate')?.textContent ?? '',
    }));
  }

  it('links to every guide', () => {
    const links = render().querySelectorAll('a[href^="/guides/"]');
    const linked = new Set(
      [...links].map((link) =>
        link.getAttribute('href')?.slice('/guides/'.length)
      )
    );
    expect([...linked].sort()).toEqual([...GUIDE_SLUGS].sort());
  });

  it('shows the publish date from the registry on every entry', () => {
    const all = entries();
    expect(all.length).toBeGreaterThan(0);
    for (const { slug, shownDate } of all) {
      expect(isoDay(shownDate), slug).toBe(GUIDE_DATES[slug].published);
    }
  });

  it('lists the newest guide first', () => {
    const days = entries().map(({ slug }) => GUIDE_DATES[slug].published);
    expect(days).toEqual([...days].sort().reverse());
  });
});
