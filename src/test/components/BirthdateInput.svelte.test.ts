/**
 * The month, day and year fields of the birthdate question. They start from a
 * birthdate the page already knows, such as one from the URL, and are the
 * user's from then on.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import AgeRequest from '#lib/components/AgeRequest.svelte';

const JUNE_15_1957 = Birthdate.FromYMD(1957, 5, 15);

describe('BirthdateInput', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  /** The birthdate question, as the calculator asks it. */
  function render(birthdate: Birthdate | null) {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const onsubmit = vi.fn();
    const component = mount(AgeRequest, {
      target,
      props: { birthdate, onsubmit },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    const inputs = [...target.querySelectorAll('input')];
    const next = target.querySelector('button');
    if (inputs.length !== 3 || !next) throw new Error('missing fields');
    return {
      fields: () => inputs.map((input) => input.value),
      type(field: 'month' | 'day' | 'year', value: string) {
        const input = inputs[['month', 'day', 'year'].indexOf(field)];
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
      },
      canContinue: () => !next.disabled,
      /** The birthdate that Next submits. */
      submit(): string {
        next.click();
        return onsubmit.mock.lastCall?.[0].birthdate.layBirthdateString();
      },
    };
  }

  it('starts from a birthdate it is given', () => {
    const question = render(JUNE_15_1957);
    expect(question.fields()).toEqual(['06', '15', '1957']);
    expect(question.canContinue()).toBe(true);
  });

  it('does not take a date later this year', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 15) });
    try {
      const question = render(null);
      question.type('month', '03');
      question.type('day', '01');
      question.type('year', '2027');
      expect(question.canContinue()).toBe(false);
      expect(document.body.textContent).toContain(
        'Date cannot be in the future'
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ['given', JUNE_15_1957],
    ['typed', null],
  ])('lets the year of a birthdate that was %s be corrected', (_how, given) => {
    const question = render(given);
    if (given === null) {
      question.type('month', '06');
      question.type('day', '15');
      question.type('year', '1957');
      expect(question.canContinue()).toBe(true);
    }

    question.type('year', '');
    expect(question.fields()).toEqual(['06', '15', '']);
    expect(question.canContinue()).toBe(false);

    question.type('year', '1963');
    expect(question.fields()).toEqual(['06', '15', '1963']);
    expect(question.submit()).toBe('Jun 15, 1963');
  });

  it('leaves a typed month and day as they were typed', () => {
    const question = render(null);
    question.type('month', '6');
    question.type('day', '5');
    question.type('year', '1957');
    expect(question.fields()).toEqual(['6', '5', '1957']);
  });
});
