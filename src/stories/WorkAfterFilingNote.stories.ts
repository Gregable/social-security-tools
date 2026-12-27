import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';
import WorkAfterFilingNote from '#lib/components/WorkAfterFilingNote.svelte';
import { recipientFilingDate } from '#lib/context.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';

const meta: Meta<typeof WorkAfterFilingNote> = {
  component: WorkAfterFilingNote,
  title: 'Report/FilingDate/WorkAfterFilingNote',
  tags: ['autodocs'],
};
export default meta;

/** A worker who files at 63 and works until 70 at the given pay. */
function story(wage: number, firstYear: number = 1998, couple = false) {
  const recipient = new Recipient();
  recipient.earningsRecords = parsePaste(demo0).filter(
    (record) => record.year >= firstYear
  );
  recipient.name = 'Alex';
  if (couple) recipient.markFirst();
  recipient.birthdate = Birthdate.FromYMD(1965, 6, 2);
  recipient.simulateFutureEarningsYears(10, Money.from(wage));
  return {
    render: () => {
      recipientFilingDate.set(
        recipient.birthdate.dateAtSsaAge(
          MonthDuration.initFromYearsMonths({ years: 63, months: 0 })
        )
      );
      return { Component: WorkAfterFilingNote, props: { recipient, couple } };
    },
  };
}

export const SomePaymentsWithheld = story(45000);
export const UnderTheEarningsTestLimit = story(20000);
export const NotEnoughCredits = story(20000, 2022);
export const UnderTheCoupleChart = story(45000, 1998, true);
