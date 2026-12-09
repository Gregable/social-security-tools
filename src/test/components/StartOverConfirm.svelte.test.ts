import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StartOverConfirm from '$lib/components/StartOverConfirm.svelte';

/**
 * The question asked before a report built from the user's own data is
 * discarded.
 */
describe('StartOverConfirm', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  interface Rendered {
    readonly dialog: HTMLDialogElement;
    readonly onconfirm: ReturnType<typeof vi.fn>;
    readonly oncancel: ReturnType<typeof vi.fn>;
    readonly click: (label: string) => void;
  }

  function render(open: boolean): Rendered {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const onconfirm = vi.fn();
    const oncancel = vi.fn();
    const component = mount(StartOverConfirm, {
      target,
      props: { open, onconfirm, oncancel },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    const dialog = target.querySelector('dialog');
    if (!dialog) throw new Error('no dialog rendered');
    const click = (label: string) => {
      const button = [...dialog.querySelectorAll('button')].find(
        (candidate) => candidate.textContent?.trim() === label
      );
      if (!button) throw new Error(`no button labelled "${label}"`);
      button.click();
      flushSync();
    };
    return { dialog, onconfirm, oncancel, click };
  }

  it('stays closed until asked to open', () => {
    expect(render(false).dialog.open).toBe(false);
  });

  it('opens and says what will be lost', () => {
    const { dialog } = render(true);
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Start over?');
    expect(dialog.textContent).toContain(
      'This clears the information you entered.'
    );
  });

  it('confirms with the Start over button', () => {
    const { click, onconfirm, oncancel } = render(true);
    click('Start over');
    expect(onconfirm).toHaveBeenCalledTimes(1);
    expect(oncancel).not.toHaveBeenCalled();
  });

  it('cancels with the Keep my report button', () => {
    const { click, onconfirm, oncancel } = render(true);
    click('Keep my report');
    expect(oncancel).toHaveBeenCalledTimes(1);
    expect(onconfirm).not.toHaveBeenCalled();
  });

  it('treats Escape as cancelling', () => {
    const { dialog, onconfirm, oncancel } = render(true);
    // The browser fires "cancel" on a modal dialog when Escape is pressed.
    const escapePress = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escapePress);
    // The parent closes the dialog; the browser must not do it first.
    expect(escapePress.defaultPrevented).toBe(true);
    expect(oncancel).toHaveBeenCalledTimes(1);
    expect(onconfirm).not.toHaveBeenCalled();
  });

  it('reports a close it did not ask for as cancelling', () => {
    const { dialog, oncancel } = render(true);
    dialog.close();
    dialog.dispatchEvent(new Event('close'));
    expect(oncancel).toHaveBeenCalled();
  });

  it('treats a click on the backdrop as cancelling', () => {
    const { dialog, oncancel } = render(true);
    // A click outside the content lands on the dialog element itself.
    dialog.click();
    expect(oncancel).toHaveBeenCalledTimes(1);
  });
});
