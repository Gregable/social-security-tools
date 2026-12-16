/**
 * happy-dom has no canvas renderer, and the site's charts draw as soon as
 * they mount. This context accepts every drawing call and draws nothing.
 * Text measures as zero wide, and any property not yet assigned reads as a
 * function that returns nothing.
 */
export function inertCanvasContext(): CanvasRenderingContext2D {
  const textMetrics = { width: 0 };
  const gradient = { addColorStop: () => {} };
  return new Proxy(
    {},
    {
      get(target: Record<string | symbol, unknown>, property) {
        if (property in target) return target[property];
        if (property === 'measureText') return () => textMetrics;
        if (
          property === 'createLinearGradient' ||
          property === 'createRadialGradient'
        ) {
          return () => gradient;
        }
        return () => {};
      },
      set(target: Record<string | symbol, unknown>, property, value) {
        target[property] = value;
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;
}

/** Makes every canvas in the test's document hand out an inert context. */
export function installInertCanvas(): void {
  HTMLCanvasElement.prototype.getContext = (() =>
    inertCanvasContext()) as unknown as HTMLCanvasElement['getContext'];
}
