import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTEGRATIONS } from '#lib/integrations/config.ts';
import { activeIntegration } from '#lib/integrations/context.ts';
import demoPaste from '#lib/pastes/averagepaste.txt?raw';
import { SPONSOR } from '#lib/sponsor.ts';
import { isLinkTo, refOnChatLink, SPONSOR_REF_PATTERN } from './sponsor-links';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));

// Impressions are not under test, so the observer does nothing.
class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver);

const { default: CalculatorLandingSponsor } = await import(
  '#lib/components/CalculatorLandingSponsor.svelte'
);
const { default: PasteFlow } = await import('#lib/components/PasteFlow.svelte');

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  activeIntegration.set(null);
});

function render<Props extends Record<string, unknown>>(
  component: Parameters<typeof mount>[0],
  props: Props
): HTMLElement {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const instance = mount(component, { target, props });
  cleanups.push(() => {
    unmount(instance);
    target.remove();
  });
  flushSync();
  return target;
}

function scheduleLink(target: HTMLElement): HTMLAnchorElement {
  const links = Array.from(target.querySelectorAll('a')).filter((a) =>
    isLinkTo(a, SPONSOR.url)
  );
  expect(links).toHaveLength(1);
  return links[0];
}

function chatLink(target: HTMLElement): HTMLAnchorElement {
  const links = Array.from(target.querySelectorAll('a')).filter((a) =>
    isLinkTo(a, SPONSOR.chatUrl)
  );
  expect(links).toHaveLength(1);
  return links[0];
}

function outboundClickProps(): unknown[] {
  return vi
    .mocked(posthog.capture)
    .mock.calls.filter(([event]) => event === 'Outbound: Clicked')
    .map(([, props]) => props);
}

describe('CalculatorLandingSponsor', () => {
  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
  });

  it.each([
    ['card', 'calculator-landing'],
    ['line', 'calculator-landing-mobile-link'],
  ] as const)(
    'the %s offers scheduling and chat in new tabs, reported as %s',
    (layout, placement) => {
      const target = render(CalculatorLandingSponsor, { layout });
      const schedule = scheduleLink(target);
      const chat = chatLink(target);
      for (const link of [schedule, chat]) {
        expect(link.target).toBe('_blank');
        expect(link.rel).toContain('noopener');
      }
      expect(target.textContent).toContain('Sponsor');

      schedule.click();
      const ref = refOnChatLink(chat);
      expect(ref).toMatch(SPONSOR_REF_PATTERN);
      chat.click();
      expect(outboundClickProps()).toEqual([
        { destination: SPONSOR.destination, placement },
        {
          destination: SPONSOR.destination,
          placement: `${placement}-chat`,
          ref,
        },
      ]);
    }
  );
});

describe('the sponsor on the data entry screen', () => {
  function sponsorLinkCount(target: HTMLElement): number {
    return Array.from(target.querySelectorAll('a')).filter(
      (a) => isLinkTo(a, SPONSOR.url) || isLinkTo(a, SPONSOR.chatUrl)
    ).length;
  }

  it('shows the card beside the demo and the phone line', () => {
    const target = render(PasteFlow, {});
    expect(target.querySelector('.startChoices')).not.toBeNull();
    expect(target.querySelector('.startChoices .card')).not.toBeNull();
    expect(target.querySelector('.startChoices .line')).toBeNull();
    expect(target.querySelector('.line')).not.toBeNull();
    // Scheduling and chat, once in the card and once in the line.
    expect(sponsorLinkCount(target)).toBe(4);
  });

  it('shows no sponsor to partner-integration visitors, and the demo alone', () => {
    const target = render(PasteFlow, {});
    // The calculator page reads the partner from the URL after PasteFlow
    // has mounted.
    activeIntegration.set(Object.values(INTEGRATIONS)[0]);
    flushSync();
    expect(sponsorLinkCount(target)).toBe(0);
    expect(target.querySelector('.startChoices')).toBeNull();
    expect(target.textContent).toContain('Just exploring?');
  });

  it("does not come back on the spouse's entry step", async () => {
    const target = render(PasteFlow, {});

    async function settle(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve, 0));
      flushSync();
    }
    async function click(label: string): Promise<void> {
      const button = Array.from(target.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(label)
      );
      if (!button) throw new Error(`no button labelled "${label}"`);
      button.click();
      await settle();
    }
    async function type(selector: string, value: string): Promise<void> {
      const field = target.querySelector<
        HTMLInputElement | HTMLTextAreaElement
      >(selector);
      if (!field) throw new Error(`no field ${selector}`);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    }

    await type('textarea', demoPaste);
    expect(sponsorLinkCount(target)).toBe(0);
    await click('Looks correct');
    await type('input[placeholder=MM]', '06');
    await type('input[placeholder=DD]', '15');
    await type('input[placeholder=YYYY]', '1965');
    await click('Next');
    await click("Yes, Enter Spouse's Data");
    await click('Use these names');

    expect(target.querySelector('textarea')).not.toBeNull();
    expect(sponsorLinkCount(target)).toBe(0);
  });
});
