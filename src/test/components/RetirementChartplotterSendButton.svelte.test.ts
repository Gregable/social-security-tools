import posthog from 'posthog-js';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import { IntegrationContext } from '#lib/components/integrations/integration-context.ts';
import SendButton from '#lib/components/integrations/retirementchartplotter.com/SendButton.svelte';
import {
  buildRcpHousehold,
  type RcpHousehold,
} from '#lib/integrations/retirement-chartplotter.ts';
import { saveRcpHandoff } from '#lib/integrations/retirement-chartplotter-handoff.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const ORIGIN = 'https://www.retirementchartplotter.com';
const HANDOFF = {
  returnOrigin: ORIGIN,
  requestId: 'req-1',
  expiresAt: '2026-12-04T22:00:00Z',
};

function household(pia = 2000): RcpHousehold {
  const r = new Recipient();
  r.name = 'Alex';
  r.setPia(Money.from(pia));
  r.birthdate = Birthdate.FromYMD(1965, 2, 15);
  const h = buildRcpHousehold({
    context: new IntegrationContext(r, null),
    recipientFilingDate: MonthDate.initFromYearsMonths({
      years: 2032,
      months: 2,
    }),
    spouseFilingDate: null,
    now: MonthDate.initFromYearsMonths({ years: 2026, months: 11 }),
  });
  if (h === null) throw new Error('expected a household');
  return h;
}

describe('Retirement Chartplotter send button', () => {
  const cleanups: Array<() => void> = [];
  const opener = { closed: false, postMessage: vi.fn() };
  const originalOpener = Object.getOwnPropertyDescriptor(window, 'opener');

  function setOpener(value: unknown) {
    Object.defineProperty(window, 'opener', {
      value,
      configurable: true,
      writable: true,
    });
  }

  // Reassigning props.household re-renders with new estimates.
  let props: { household: RcpHousehold };

  function render(): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const fresh = $state({ household: household() });
    props = fresh;
    const component = mount(SendButton, { target, props });
    flushSync();
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    return target;
  }

  beforeEach(() => {
    window.sessionStorage.clear();
    opener.postMessage.mockReset();
    vi.mocked(posthog.capture).mockClear();
    setOpener(opener);
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    vi.useRealTimers();
    if (originalOpener) {
      Object.defineProperty(window, 'opener', originalOpener);
    }
  });

  it('is hidden without a hand-off from Chartplotter', () => {
    expect(render().querySelector('button')).toBeNull();
  });

  it('is hidden when no opener window is held', () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    setOpener(null);
    expect(render().querySelector('button')).toBeNull();
  });

  it('is hidden when the opener window is closed', () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    setOpener({ ...opener, closed: true });
    expect(render().querySelector('button')).toBeNull();
  });

  function ack(): void {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: ORIGIN,
        source: opener as unknown as Window,
        data: {
          type: 'ssa-tools-benefit-estimates-received',
          version: 1,
          requestId: 'req-1',
        },
      })
    );
  }

  it('posts the estimates and reports a confirmed delivery', async () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const target = render();
    target.querySelector('button')?.click();
    await tick();

    expect(opener.postMessage).toHaveBeenCalledTimes(1);
    const [message, origin] = opener.postMessage.mock.calls[0];
    expect(origin).toBe(ORIGIN);
    expect(message.people).toEqual([
      { dateOfBirth: '1965-03-15', pia: 2000, claimMonth: '2032-03' },
    ]);
    expect(target.querySelector('button')?.disabled).toBe(true);

    ack();
    await vi.waitFor(() =>
      expect(target.textContent).toContain('Sent. Review the estimates')
    );
    expect(posthog.capture).toHaveBeenCalledWith('Integration: Sent', {
      integration_id: 'retirementchartplotter.com',
      confirmed: true,
    });
  });

  it('offers a retry when no acknowledgment arrives', async () => {
    vi.useFakeTimers();
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const target = render();
    target.querySelector('button')?.click();
    await vi.advanceTimersByTimeAsync(5000);
    flushSync();
    expect(target.textContent).toContain("Couldn't confirm delivery");
    expect(target.querySelector('button')?.disabled).toBe(false);
    expect(posthog.capture).toHaveBeenCalledWith('Integration: Sent', {
      integration_id: 'retirementchartplotter.com',
      confirmed: false,
    });
  });

  it('does not post when the opener closed after the page loaded', async () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const target = render();
    setOpener({ ...opener, closed: true });
    target.querySelector('button')?.click();
    await vi.waitFor(() =>
      expect(target.textContent).toContain("Couldn't confirm delivery")
    );
    expect(opener.postMessage).not.toHaveBeenCalled();
  });

  it('does not claim delivery of estimates changed during a send', async () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const target = render();
    target.querySelector('button')?.click();
    await tick();
    props.household = household(2100);
    flushSync();
    ack();
    // Let the acknowledged send settle before checking it was ignored.
    await new Promise((resolve) => setTimeout(resolve, 0));
    flushSync();
    expect(target.textContent).not.toContain('Sent.');
    expect(target.textContent).toContain('Send your benefit estimates');
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it('swaps in a button to close this tab once delivery is confirmed', async () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const close = vi.spyOn(window, 'close').mockImplementation(() => {});
    const target = render();
    const labels = () =>
      Array.from(target.querySelectorAll('button')).map((b) =>
        b.textContent?.trim()
      );
    expect(labels()).toEqual(['Use in Retirement Chartplotter']);
    target.querySelector('button')?.click();
    await tick();
    expect(labels()).toEqual(['Use in Retirement Chartplotter']);
    ack();
    await vi.waitFor(() =>
      expect(labels()).toEqual([
        'Close SSA.tools and return to Retirement Chartplotter',
      ])
    );
    expect(close).not.toHaveBeenCalled();
    target.querySelector('button')?.click();
    expect(close).toHaveBeenCalledTimes(1);
    close.mockRestore();
  });

  it('clears the sent line when the estimates change', async () => {
    saveRcpHandoff(HANDOFF, window.sessionStorage);
    const target = render();
    target.querySelector('button')?.click();
    await tick();
    ack();
    await vi.waitFor(() => expect(target.textContent).toContain('Sent.'));
    props.household = household(2100);
    flushSync();
    expect(target.textContent).not.toContain('Sent.');
    expect(target.querySelector('button')?.textContent?.trim()).toBe(
      'Use in Retirement Chartplotter'
    );
  });
});
