import { benefitAtAge } from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import { MAX_YEAR, MAXIMUM_EARNINGS } from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

/**
 * Creates a Recipient with maximum earnings for every year starting at age 22.
 *
 * This is useful for calculating the maximum possible Social Security
 * benefit for someone born in a given year. Age 22 is used as a typical
 * starting age for someone entering the workforce after college.
 *
 * @param birthYear - The year the person was born
 * @param endYear - The last year to include earnings for (exclusive).
 *                  Defaults to MAX_YEAR from constants.
 * @returns A Recipient configured with maximum earnings records
 */
export function createMaxEarnerForBirthYear(
  birthYear: number,
  endYear: number = MAX_YEAR
): Recipient {
  const recipient = new Recipient();
  recipient.birthdate = Birthdate.FromYMD(birthYear, 0, 2);

  const records: EarningRecord[] = [];
  const startAge = 22;
  const start = birthYear + startAge;
  for (let y = start; y < endYear; y++) {
    if (MAXIMUM_EARNINGS[y]) {
      records.push(
        new EarningRecord({
          year: y,
          taxedEarnings: MAXIMUM_EARNINGS[y],
          taxedMedicareEarnings: MAXIMUM_EARNINGS[y],
        })
      );
    }
  }
  recipient.earningsRecords = records;
  return recipient;
}

/**
 * The monthly benefit of a maximum earner who reaches `age` in `year` and
 * files then, as SSA states it for retirement in January of that year.
 *
 * A COLA announced in October is first paid the following January, so a
 * benefit for `year` carries the COLAs through `year - 1` and no later ones.
 * Pinning that explicitly, rather than taking the COLAs applied as of today,
 * keeps past years from absorbing later increases and lets the newest year
 * include the COLA announced for it before January arrives.
 *
 * By default the worker is born in `year` minus `age` rounded to whole
 * years. For full retirement age, which is not a whole number of years for
 * every birth year, use maximumBenefitAtFraInYear.
 */
export function maximumBenefitInYear(
  age: MonthDuration,
  year: number,
  birthYear: number = year - age.roundedYears()
): Money {
  if (year > MAX_YEAR) {
    throw new Error(
      `no SSA figures for ${year} yet; constants run through MAX_YEAR ${MAX_YEAR}`
    );
  }
  const recipient = createMaxEarnerForBirthYear(birthYear, year);
  return benefitAtAge(recipient, age, year - 1);
}

/**
 * The birth years with workers who reach full retirement age in `year`.
 *
 * While that age is 66 and some months, a birth year reaches it across two
 * calendar years: January births in the first, December births in the second.
 */
function birthYearsReachingFraIn(year: number): number[] {
  return [year - 67, year - 66, year - 65].filter((birthYear) => {
    const fra = createMaxEarnerForBirthYear(birthYear).normalRetirementAge();
    const firstYear = birthYear + fra.years();
    const lastYear = fra.modMonths() === 0 ? firstYear : firstYear + 1;
    return firstYear <= year && year <= lastYear;
  });
}

/**
 * The largest monthly benefit of any maximum earner who reaches full
 * retirement age in `year` and files then. This is the "worker retiring at
 * full retirement age" maximum in SSA's fact sheet for the year.
 */
export function maximumBenefitAtFraInYear(year: number): Money {
  return birthYearsReachingFraIn(year)
    .map((birthYear) =>
      maximumBenefitInYear(
        createMaxEarnerForBirthYear(birthYear).normalRetirementAge(),
        year,
        birthYear
      )
    )
    .reduce(Money.max);
}

/**
 * How much more than the full retirement age benefit a worker born in
 * `birthYear` receives by waiting until 70, in percent.
 */
export function delayedCreditPercentAt70(birthYear: number): number {
  const worker = createMaxEarnerForBirthYear(birthYear);
  const monthsDelayed = MonthDuration.initFromYearsMonths({
    years: 70,
    months: 0,
  })
    .subtract(worker.normalRetirementAge())
    .asMonths();
  return (worker.delayedRetirementIncrease() * 100 * monthsDelayed) / 12;
}
