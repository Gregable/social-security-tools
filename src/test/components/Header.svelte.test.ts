import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Header from '$lib/components/Header.svelte';

/**
 * A page can take over a click on its own pill in the header, which
 * otherwise links to the page already showing and so does nothing.
 */
describe('Header onActiveClick', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function render(props: {
    active: string;
    onActiveClick?: () => void;
  }): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(Header, { target, props });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    return target;
  }

  /**
   * Clicks the pill with this label and reports whether the header stopped
   * the link from being followed. A listener on the document also cancels
   * the event afterwards, so the test never navigates.
   */
  function clickPill(
    header: HTMLElement,
    label: string,
    init: MouseEventInit = {}
  ): { prevented: boolean } {
    const link = [...header.querySelectorAll('nav a')].find(
      (candidate) => candidate.textContent?.trim() === label
    );
    if (!link) throw new Error(`no pill labelled "${label}"`);
    let prevented = false;
    const record = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', record);
    link.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    );
    document.removeEventListener('click', record);
    return { prevented };
  }

  it('hands a click on the active pill to the page', () => {
    const onActiveClick = vi.fn();
    const header = render({ active: 'Calculator', onActiveClick });
    const { prevented } = clickPill(header, 'Calculator');
    expect(onActiveClick).toHaveBeenCalledTimes(1);
    expect(prevented).toBe(true);
  });

  it('leaves the other pills as ordinary links', () => {
    const onActiveClick = vi.fn();
    const header = render({ active: 'Calculator', onActiveClick });
    expect(clickPill(header, 'Strategy').prevented).toBe(false);
    expect(clickPill(header, 'Guides').prevented).toBe(false);
    expect(onActiveClick).not.toHaveBeenCalled();
  });

  it('leaves a modified click alone so it can open a new tab', () => {
    const onActiveClick = vi.fn();
    const header = render({ active: 'Calculator', onActiveClick });
    expect(clickPill(header, 'Calculator', { ctrlKey: true }).prevented).toBe(
      false
    );
    expect(clickPill(header, 'Calculator', { metaKey: true }).prevented).toBe(
      false
    );
    expect(clickPill(header, 'Calculator', { shiftKey: true }).prevented).toBe(
      false
    );
    expect(clickPill(header, 'Calculator', { altKey: true }).prevented).toBe(
      false
    );
    expect(clickPill(header, 'Calculator', { button: 1 }).prevented).toBe(
      false
    );
    expect(onActiveClick).not.toHaveBeenCalled();
  });

  it('leaves the active pill as an ordinary link without a handler', () => {
    const header = render({ active: 'Calculator' });
    expect(clickPill(header, 'Calculator').prevented).toBe(false);
  });
});
