import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTEGRATIONS } from '#lib/integrations/config.ts';
import { activeIntegration } from '#lib/integrations/context.ts';
import { SPONSOR } from '#lib/sponsor.ts';
import { isLinkTo, refOnChatLink, SPONSOR_REF_PATTERN } from './sponsor-links';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

// happy-dom has no IntersectionObserver; impressions are not under test.
class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver);

const { default: HomeChoice } = await import(
  '#lib/components/HomeChoice.svelte'
);

describe('homepage sponsor option', () => {
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
    activeIntegration.set(null);
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    activeIntegration.set(null);
  });

  function render(): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(HomeChoice, { target });
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    flushSync();
    return target;
  }

  function sponsorLinks(target: HTMLElement): HTMLAnchorElement[] {
    return Array.from(target.querySelectorAll('a')).filter(
      (a) => isLinkTo(a, SPONSOR.url) || isLinkTo(a, SPONSOR.chatUrl)
    );
  }

  function outboundClickProps(): unknown[] {
    return vi
      .mocked(posthog.capture)
      .mock.calls.filter(([event]) => event === 'Outbound: Clicked')
      .map(([, props]) => props);
  }

  it('links the card and the phone line to chat only, never scheduling', () => {
    const links = sponsorLinks(render());
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(isLinkTo(link, SPONSOR.chatUrl)).toBe(true);
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    }
  });

  it.each([
    ['card', 0, 'homepage-choice-chat'],
    ['phone line', 1, 'homepage-mobile-link-chat'],
  ])(
    'reports a %s click as a chat placement with its ref',
    (_name, index, placement) => {
      const link = sponsorLinks(render())[index];
      const ref = refOnChatLink(link);
      expect(ref).toMatch(SPONSOR_REF_PATTERN);
      link.click();
      expect(outboundClickProps()).toEqual([
        expect.objectContaining({
          destination: SPONSOR.destination,
          placement,
          ref,
        }),
      ]);
    }
  );

  it('gives each homepage visit its own ref', () => {
    const first = refOnChatLink(sponsorLinks(render())[0]);
    const second = refOnChatLink(sponsorLinks(render())[0]);
    expect(first).toMatch(SPONSOR_REF_PATTERN);
    expect(second).toMatch(SPONSOR_REF_PATTERN);
    expect(first).not.toBe(second);
  });

  it('shows no sponsor to partner-integration visitors', () => {
    activeIntegration.set(Object.values(INTEGRATIONS)[0]);
    expect(sponsorLinks(render())).toHaveLength(0);
  });
});
