import { shiftedDate } from './shifted-date';

/**
 * Stories render as of this date. Strategy results depend on each person's
 * age today, so with the real clock their snapshots changed every month.
 *
 * Mid-month at midday, so no time zone can push it into another month. Change
 * it only on purpose (for example during the annual update): every story that
 * shows an age or a filing date will change with it.
 */
const STORYBOOK_NOW = new Date(2026, 6, 15, 12, 0, 0);

globalThis.Date = shiftedDate(Date, STORYBOOK_NOW.getTime());
