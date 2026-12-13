import { describe, expect, it } from 'vitest';
import { Birthdate } from '$lib/birthday';
import {
  RecipientContext,
  updateSlider,
} from '$lib/components/combined-chart-context';
import { Money } from '$lib/money';
import { Recipient } from '$lib/recipient';

function contextFor(month: number, day: number): RecipientContext {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(1964, month, day);
  r.setPia(Money.from(2000));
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
