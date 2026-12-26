/**
 * The sentence that says when the early filing reduction changes, 36 months
 * before normal retirement age. The filing date section and the spousal
 * benefit section both have one.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import FilingDateReport from '#lib/components/FilingDateReport.svelte';
import SpousalBenefit from '#lib/components/SpousalBenefit.svelte';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import { installInertCanvas } from '../helpers/inert-canvas';

// The filing date chart draws as soon as it mounts.
installInertCanvas();

function person(birthYear: number, pia: number): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(birthYear, 5, 15);
  r.setPia(Money.from(pia));
  return r;
}

describe('the 36 month mark', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  it.each([
    // Normal retirement age is 66 years and 8 months, then 67.
    [1958, 'age 63 years and 8 months (Feb 2022).'],
    [1970, 'age 64 years (Jun 2034).'],
  ])('for someone born in %i is %s', (birthYear, mark) => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const recipient = person(birthYear, 500);
    const spouse = person(birthYear, 3000);
    const sections = [
      mount(FilingDateReport, { target, props: { recipient } }),
      mount(SpousalBenefit, { target, props: { recipient, spouse } }),
    ];
    cleanup = () => {
      for (const section of sections) unmount(section);
      target.remove();
    };
    flushSync();

    const sentences = [...target.querySelectorAll('p')]
      .map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter((text) => text.startsWith('The 36 month mark'));
    const expected = `The 36 month mark before normal retirement age is ${mark}`;
    expect(sentences).toEqual([expected, expected]);
  });
});
