import posthog from 'posthog-js';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PasteFlow from '#lib/components/PasteFlow.svelte';
import averagePaste from '#lib/pastes/averagepaste.txt?raw';
import spousePaste from '#lib/pastes/averagepaste-spouse.txt?raw';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));
vi.mock('$app/env', () => ({ browser: true }));

/**
 * The events the paste flow captures for a couple. The question about adding
 * a spouse is shown once, after the first person's birthdate, and not again
 * after the spouse's.
 */
describe('PasteFlow couple events', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function captured(): string[] {
    return vi.mocked(posthog.capture).mock.calls.map((call) => call[0]);
  }

  async function settle() {
    await tick();
    flushSync();
  }

  async function paste(target: HTMLElement, text: string) {
    const textarea = target.querySelector('textarea');
    if (!textarea) throw new Error('No paste box');
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    await settle();
  }

  async function click(target: HTMLElement, label: string) {
    const button = [...target.querySelectorAll('button')].find((candidate) =>
      candidate.textContent?.includes(label)
    );
    if (!button) throw new Error(`No button labelled "${label}"`);
    button.click();
    await settle();
  }

  async function enterBirthdate(target: HTMLElement) {
    const fill = (id: string, value: string) => {
      const input = target.querySelector<HTMLInputElement>(`#birthdate-${id}`);
      if (!input) throw new Error(`No ${id} input`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    fill('month', '03');
    fill('day', '15');
    fill('year', '1960');
    await settle();
    await click(target, 'Next');
  }

  it('shows the spouse question once for a couple', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const ondone = vi.fn();
    const component = mount(PasteFlow, {
      target,
      props: { ondone, hydrateFromUrl: false },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    await settle();

    await paste(target, averagePaste);
    await click(target, 'Looks correct');
    await enterBirthdate(target);
    await click(target, "Yes, Enter Spouse's Data");
    await click(target, 'Use these names');
    await paste(target, spousePaste);
    await click(target, 'Looks correct');
    await enterBirthdate(target);

    expect(ondone).toHaveBeenCalledOnce();
    const events = captured();
    expect(events.filter((e) => e === 'Pasted with spousal')).toHaveLength(1);
    expect(
      events.filter((e) => e === 'Paste Flow: Spouse Question Shown')
    ).toHaveLength(1);
    expect(events.at(-1)).toBe('Pasted with spousal');
  });
});
