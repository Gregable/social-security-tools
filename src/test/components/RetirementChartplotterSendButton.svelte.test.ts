import posthog from 'posthog-js';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '$lib/birthday';
import { IntegrationContext } from '$lib/components/integrations/integration-context';
import SendButton from '$lib/components/integrations/retirementchartplotter.com/SendButton.svelte';
import {
  buildRcpHousehold,
  type RcpHousehold,
} from '$lib/integrations/retirement-chartplotter';
import { Money } from '$lib/money';
import { MonthDate } from '$lib/month-time';
import { Recipient } from '$lib/recipient';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const ORIGIN = 'https://www.retirementchartplotter.com';
const HANDOFF = {
  returnOrigin: ORIGIN,
  requestId: 'req-1',
  expiresAt: '2026-12-04T22:00:00Z',
};

function household(): RcpHousehold {
  const r = new Recipient();
  r.name = 'Alex';
  r.setPia(Money.from(2000));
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

  function render(): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(SendButton, {
      target,
      props: { household: household() },
    });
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
    window.sessionStorage.setItem('rcpHandoff', JSON.stringify(HANDOFF));
    setOpener(null);
    expect(render().querySelector('button')).toBeNull();
  });

  it('posts the estimates and reports a confirmed delivery', async () => {
    window.sessionStorage.setItem('rcpHandoff', JSON.stringify(HANDOFF));
    const target = render();
    target.querySelector('button')?.click();
    await tick();

    expect(opener.postMessage).toHaveBeenCalledTimes(1);
    const [message, origin] = opener.postMessage.mock.calls[0];
    expect(origin).toBe(ORIGIN);
    expect(message.people).toEqual([
      { dateOfBirth: '1965-03-15', pia: 2000, claimMonth: '2032-03' },
    ]);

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
    await vi.waitFor(() =>
      expect(target.textContent).toContain('Sent. Review them')
    );
    expect(posthog.capture).toHaveBeenCalledWith('Integration: Sent', {
      integration_id: 'retirementchartplotter.com',
      confirmed: true,
    });
  });

  it('offers a retry when no acknowledgment arrives', async () => {
    vi.useFakeTimers();
    window.sessionStorage.setItem('rcpHandoff', JSON.stringify(HANDOFF));
    const target = render();
    target.querySelector('button')?.click();
    await vi.advanceTimersByTimeAsync(5000);
    flushSync();
    expect(target.textContent).toContain("Couldn't confirm delivery");
    expect(target.querySelector('button')?.disabled).toBe(false);
  });
});
