import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DemoBar from '$lib/components/DemoBar.svelte';

/**
 * The bar across the top of a demo report. It says the figures are sample
 * data and offers the way back to entering real data.
 */
describe('DemoBar', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function render(onstartover: () => void): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(DemoBar, { target, props: { onstartover } });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    return target;
  }

  it('says the report is sample data for the example couple', () => {
    const target = render(() => {});
    expect(target.textContent).toContain('Sample data for Alex and Chris');
  });

  it('calls onstartover when its button is clicked', () => {
    const onstartover = vi.fn();
    const target = render(onstartover);
    const button = target.querySelector('button');
    expect(button?.textContent?.trim()).toBe('Enter your own data');
    button?.click();
    expect(onstartover).toHaveBeenCalledTimes(1);
  });
});
