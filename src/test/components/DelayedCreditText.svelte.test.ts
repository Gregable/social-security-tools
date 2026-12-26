import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import FilingDateReport from '#lib/components/FilingDateReport.svelte';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import { installInertCanvas } from '../helpers/inert-canvas';

// The filing date chart draws as soon as it mounts.
installInertCanvas();

let cleanup: (() => void) | null = null;

afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function reportText(recipient: Recipient): string {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const section = mount(FilingDateReport, { target, props: { recipient } });
  cleanup = () => {
    unmount(section);
    target.remove();
  };
  flushSync();
  return (target.textContent ?? '').replace(/\s+/g, ' ');
}

describe('the rate for filing after normal retirement age', () => {
  // 0.035 * 100 and 0.07 * 100 are not whole in floating point.
  it.each([
    [1926, '0.29% per month (3.5% per year)'],
    [1940, '0.58% per month (7% per year)'],
    [1960, '2 / 3 of one percent per month (8% per year)'],
  ])('for someone born in %i is %s', (birthYear, rate) => {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(birthYear, 5, 15);
    recipient.setPia(Money.from(2000));
    expect(reportText(recipient)).toContain(`${rate} for each month after`);
  });
});

describe('when credits from the year of filing count', () => {
  it.each([
    ['', 'the year you file', 'the month you turn 70'],
    ['Chris', 'the year Chris files', 'the month Chris turns 70'],
  ])('is told to %j', (name, year, month) => {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(1960, 5, 15);
    recipient.setPia(Money.from(2000));
    if (name) {
      recipient.name = name;
      recipient.markSecond();
    }
    expect(reportText(recipient)).toContain(
      `Increases earned in ${year} do not take effect until the following ` +
        `January, or ${month} if that is sooner.`
    );
  });
});
