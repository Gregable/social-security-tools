/**
 * The slider places its handle and ticks in pixels, so it has to measure
 * itself again whenever its own width changes. That is not only when the
 * window does: a chart gives its slider a new width just after a resize.
 */

import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Slider from '#lib/components/Slider.svelte';

describe('Slider width', () => {
  let cleanup: (() => void) | null = null;
  /** The slider's width; nothing has a size in these tests otherwise. */
  let width = 0;
  let observers: FakeResizeObserver[] = [];
  /**
   * The media queries that change when the page is laid out for print. A
   * browser goes through them in the order they were created, whenever their
   * listeners were added.
   */
  let printQueries: PrintQuery[] = [];

  interface PrintQuery {
    listener: (() => void) | null;
  }

  class FakeResizeObserver {
    observed: Element[] = [];
    constructor(private readonly callback: () => void) {
      observers.push(this);
    }
    observe(element: Element) {
      this.observed.push(element);
    }
    disconnect() {
      this.observed = [];
    }
    notify() {
      if (this.observed.length > 0) this.callback();
    }
  }

  beforeEach(() => {
    observers = [];
    printQueries = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.stubGlobal('matchMedia', () => {
      const query: PrintQuery = { listener: null };
      printQueries.push(query);
      return {
        matches: false,
        addEventListener(_type: string, listener: () => void) {
          query.listener = listener;
        },
        removeEventListener() {
          query.listener = null;
        },
      };
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        return new DOMRect(
          0,
          0,
          this.classList.contains('slider') ? width : 0,
          0
        );
      }
    );
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** A slider from 0 to 10, set to 5, with a tick at every other value. */
  function render(initialWidth: number) {
    width = initialWidth;
    const target = document.createElement('div');
    document.body.appendChild(target);
    const slider = mount(Slider, {
      target,
      props: { value: 5, floor: 0, ceiling: 10, step: 5, showTicks: true },
    });
    cleanup = () => {
      unmount(slider);
      target.remove();
    };
    flushSync();
    // A browser reports the size of an element once it is first laid out.
    resizeTo(initialWidth);
    return target;
  }

  /** Changes the slider's width, with nothing said about the window's. */
  function resizeTo(newWidth: number) {
    width = newWidth;
    for (const observer of observers) observer.notify();
    flushSync();
  }

  const printListeners = () =>
    printQueries.flatMap(({ listener }) => listener ?? []);

  const handle = (target: HTMLElement) =>
    target
      .querySelector<HTMLElement>('.slider')
      ?.style.getPropertyValue('--slider-position');

  const ticks = (target: HTMLElement) =>
    [...target.querySelectorAll<HTMLElement>('.tick')].map(
      (tick) => tick.style.transform
    );

  it('places the handle and ticks for the width it starts with', () => {
    const target = render(600);
    expect(handle(target)).toBe('300px');
    expect(ticks(target)).toEqual([
      'translateX(0px)',
      'translateX(300px)',
      'translateX(600px)',
    ]);
  });

  it('moves them when its width changes', () => {
    const target = render(600);
    resizeTo(400);
    expect(handle(target)).toBe('200px');
    expect(ticks(target)).toEqual([
      'translateX(0px)',
      'translateX(200px)',
      'translateX(400px)',
    ]);
  });

  it('places them once it is shown, if it starts out hidden', () => {
    const target = render(0);
    expect(ticks(target)).toEqual([]);
    resizeTo(400);
    expect(handle(target)).toBe('200px');
    expect(ticks(target)).toHaveLength(3);
  });

  it('moves them for print, after the chart around it has', async () => {
    const target = render(600);
    // A chart listens as it mounts, right after its slider has.
    window.matchMedia('print').addEventListener('change', () => {
      width = 500;
    });
    await tick();

    for (const { listener } of printQueries) listener?.();
    flushSync();
    expect(handle(target)).toBe('250px');
  });

  it('stops listening when it goes away', async () => {
    render(600);
    await tick();
    expect(printListeners()).toHaveLength(1);
    cleanup?.();
    cleanup = null;
    expect(observers.flatMap((observer) => observer.observed)).toEqual([]);
    expect(printListeners()).toEqual([]);
  });

  it('does not start listening if it goes away at once', async () => {
    render(600);
    cleanup?.();
    cleanup = null;
    await tick();
    expect(printListeners()).toEqual([]);
  });
});
