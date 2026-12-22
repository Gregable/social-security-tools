import { Birthdate } from '#lib/birthday.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import type { EarningsEntry } from '#lib/url-params.ts';

export function parseDob(dob: string | null): Birthdate | null {
  if (!dob) return null;

  // Anchored so "1965-09-21-extra" / "junk1965-09-21" don't slip through.
  const match = dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day))
    return null;

  // Birthdate.FromYMD throws on out-of-range year/month/day (e.g. 1899, month=13,
  // Feb 30). Treat any throw as "unparseable DOB" — same contract as a regex miss.
  try {
    return Birthdate.FromYMD(year, month, day);
  } catch {
    return null;
  }
}

export function earningsEntriesToRecords(
  entries: EarningsEntry[]
): EarningRecord[] {
  const records = entries.map(
    (entry) =>
      new EarningRecord({
        year: entry.year,
        taxedEarnings: Money.from(entry.amount),
        taxedMedicareEarnings: Money.from(entry.amount),
      })
  );

  records.sort((a, b) => a.year - b.year);

  return records;
}

/**
 * A person from a link's PIA and birthdate, or null if either is unusable.
 *
 * @param defaultName The name to show when the link gives none. Pass
 *   'Spouse' for the second person, so a couple are not both called 'Self'.
 */
export function parseRecipient(
  pia: number | null,
  dob: string | null,
  name: string | null,
  defaultName: 'Self' | 'Spouse' = 'Self'
): Recipient | null {
  if (pia === null || !dob) return null;

  const birthdate = parseDob(dob);
  if (!birthdate) return null;

  const r = new Recipient();
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  r.name = name || defaultName;

  return r;
}

/** Like parseRecipient, for a link that gives earnings instead of a PIA. */
export function parseRecipientFromEarnings(
  earnings: EarningsEntry[] | null,
  dob: string | null,
  name: string | null,
  defaultName: 'Self' | 'Spouse' = 'Self'
): Recipient | null {
  if (!earnings || earnings.length === 0 || !dob) return null;

  const birthdate = parseDob(dob);
  if (!birthdate) return null;

  const r = new Recipient();
  r.earningsRecords = earningsEntriesToRecords(earnings);
  r.birthdate = birthdate;
  r.name = name || defaultName;

  return r;
}
