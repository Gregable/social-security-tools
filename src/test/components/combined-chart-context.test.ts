import { describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import {
  minCapSlider,
  RecipientContext,
  updateSlider,
} from '#lib/components/combined-chart-context.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';

function contextFor(
  month: number,
  day: number,
  piaDollars = 2000,
  year = 1964
): RecipientContext {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(year, month, day);
  r.setPia(Money.from(piaDollars));
  const ctx = new RecipientContext(r);
  updateSlider(ctx);
  return ctx;
}

describe('updateSlider floor', () => {
  it('starts someone born on the 2nd at 62y0m', () => {
    expect(contextFor(6, 2).userFloor).toBe(62 * 12);
  });

  it('starts someone born on the 1st at 62y1m, their birthday month', () => {
    // Born July 1, 1964: 62 on June 30, 2026, so first 62 all month in July.
    const ctx = contextFor(6, 1);
    expect(ctx.userFloor).toBe(62 * 12 + 1);
    expect(ctx.startDate().year()).toBe(2026);
    expect(ctx.startDate().monthIndex()).toBe(6);
  });

  it('starts someone born on the 15th at 62y1m', () => {
    expect(contextFor(6, 15).userFloor).toBe(62 * 12 + 1);
  });
});

describe('minCapSlider', () => {
  it('keeps a zero-PIA spouse born on the 1st at 62y1m or later', () => {
    // The spouse is much older and files long before this person is 62, so
    // the floor comes from this person's own earliest filing age.
    const zeroPia = contextFor(6, 1, 0, 1964);
    const spouse = contextFor(6, 15, 2000, 1950);
    spouse.sliderMonths = 62 * 12 + 1;
    zeroPia.sliderMonths = 62 * 12;
    minCapSlider(zeroPia, spouse);
    expect(zeroPia.userFloor).toBe(62 * 12 + 1);
    expect(zeroPia.sliderMonths).toBe(62 * 12 + 1);
  });
});
