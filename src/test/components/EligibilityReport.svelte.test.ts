/**
 * What the report tells someone whose recorded and projected earnings do not
 * reach the 40 credits a retirement benefit requires.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import EligibilityReport from '#lib/components/EligibilityReport.svelte';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';

describe('EligibilityReport without enough credits', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function ineligible(name: string): Recipient {
    const r = new Recipient();
    r.name = name;
    r.birthdate = Birthdate.FromYMD(1970, 5, 15);
    r.earningsRecords = [2016, 2017, 2018].map((year) => {
      const wage = Money.from(50000);
      return new EarningRecord({
        year,
        taxedEarnings: wage,
        taxedMedicareEarnings: wage,
      });
    });
    return r;
  }

  /** The paragraph under the "Ineligible" heading. */
  function render(recipient: Recipient): string {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(EligibilityReport, {
      target,
      props: { recipient },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    const text = target.querySelector('.ineligible + p')?.textContent ?? '';
    return text.replace(/\s+/g, ' ').trim();
  }

  it('says that the report shows their own benefit as $0', () => {
    const r = ineligible('Alex');
    expect(r.pia().primaryInsuranceAmount().cents()).toBe(0);
    const text = render(r);
    expect(text).toContain(
      'Until then, this report shows your own benefit as $0.'
    );
    expect(text).not.toContain('would be if');
  });

  it('points to the spousal section only when there is one', () => {
    const single = render(ineligible('Alex'));
    expect(single).toContain('eligible to receive spousal benefits.');
    expect(single).not.toContain('below');
    cleanup?.();

    const spouse = ineligible('Chris');
    spouse.markSecond();
    expect(render(spouse)).toContain(
      'eligible to receive spousal benefits (see spousal benefits section below).'
    );
  });
});
