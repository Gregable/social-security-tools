import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LockedSummary from '../../routes/strategy/components/LockedSummary.svelte';
import { createRecipientPair } from '../helpers/strategy-mocks';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const SHARE_URL = 'https://ssa.tools/strategy#pia1=2500&dob1=1965-03-15';

describe('LockedSummary share link', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(
    navigator,
    'clipboard'
  );
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  /** Clicks "Copy share link" with a clipboard whose writes do `writeText`. */
  async function copy(writeText: () => Promise<void>): Promise<HTMLElement> {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(LockedSummary, {
      target,
      props: {
        recipients: createRecipientPair(),
        mode: 'couple',
        shareUrl: SHARE_URL,
        onedit: () => {},
      },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    target.querySelector<HTMLButtonElement>('.share-btn')?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    flushSync();
    return target;
  }

  it('shows the link to copy by hand when it cannot be copied', async () => {
    const target = await copy(() => Promise.reject(new Error('denied')));
    const text = target.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Could not copy the link');
    expect(text).toContain('birthdate and PIA');
    // The page's address does not hold what was entered.
    expect(text).not.toContain('address bar');
    const link = target.querySelector<HTMLInputElement>('.share-row input');
    expect(link?.value).toBe(SHARE_URL);
    expect(link?.readOnly).toBe(true);
  });

  it('does not show the link once it is copied', async () => {
    const target = await copy(() => Promise.resolve());
    expect(target.textContent).toContain('Link copied');
    expect(target.querySelector('.share-row input')).toBeNull();
  });
});
