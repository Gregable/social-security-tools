/**
 * Returns a stand-in for `Date` whose "now" starts at `startMs` and then keeps
 * ticking in real time. Dates built from explicit arguments are unchanged.
 *
 * Storybook installs this globally so stories render as of a fixed date. The
 * strategy stories compute ages from fixed birthdates and "now", so with the
 * real clock their snapshots changed every month.
 *
 * The clock keeps moving, rather than freezing, so code that measures elapsed
 * time with `Date.now()` still sees time pass.
 *
 * A Proxy, not a subclass, so `Date()` called without `new` still returns a
 * string, as the real one does.
 */
export function shiftedDate(
  RealDate: DateConstructor,
  startMs: number
): DateConstructor {
  const offset = startMs - RealDate.now();
  function now(): number {
    return RealDate.now() + offset;
  }

  return new Proxy(RealDate, {
    apply: () => new RealDate(now()).toString(),
    construct: (target, args, newTarget) =>
      Reflect.construct(target, args.length === 0 ? [now()] : args, newTarget),
    get: (target, property, receiver) =>
      property === "now" ? now : Reflect.get(target, property, receiver),
  });
}
