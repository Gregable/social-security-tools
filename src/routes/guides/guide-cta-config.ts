import { SPONSOR } from '#lib/sponsor.ts';
import { guideSlugFromPath } from './guide-slug';

export type GuideCTAType = 'calculator' | 'sponsor';

/**
 * The CTA each guide shows. 'sponsor' means the guide carries the sponsor
 * card, not that it carries only that: a long guide may run the calculator
 * card beside the mechanics and the sponsor card beside the decision.
 *
 * The privacy and integrations guides are absent on purpose: they carry no
 * inline CTA at all, because an ad for a third party sits badly on a page
 * promising your data goes nowhere, and on a page recommending planning
 * tools a sponsor pitch has to talk down.
 */
export const GUIDE_CTA_TYPES: Record<string, GuideCTAType> = {
  // Calculator: guides where reader can immediately use the calculator
  '100k-income': 'calculator',
  '1st-and-2nd-of-month': 'calculator',
  '25k-income': 'calculator',
  '40k-income': 'calculator',
  '60k-income': 'calculator',
  '80k-income': 'calculator',
  aime: 'calculator',
  'benefit-estimate-differences': 'calculator',
  'delayed-january-bump': 'calculator',
  'earnings-cap': 'calculator',
  'earnings-record-paste': 'calculator',
  'filing-date-chart': 'calculator',
  'indexing-factors': 'calculator',
  inflation: 'calculator',
  maximum: 'calculator',
  nra: 'calculator',
  pia: 'calculator',
  'projectionlab-review': 'calculator',
  'senior-tax-deduction': 'calculator',
  'spousal-benefit-filing-date': 'calculator',
  'url-parameters': 'calculator',
  'work-credits': 'calculator',
  // Sponsor: guides whose reader faces a decision the calculator cannot
  // settle for them.
  'agency-changes': 'sponsor',
  'break-even-age': 'sponsor',
  'child-benefits': 'sponsor',
  cola: 'sponsor',
  'covid-awi-drop': 'sponsor',
  'divorced-spouse': 'sponsor',
  'earnings-test': 'sponsor',
  'federal-taxes': 'sponsor',
  'government-pension-offset': 'sponsor',
  'government-shutdown': 'sponsor',
  'international-agreements': 'sponsor',
  mortality: 'sponsor',
  remarriage: 'sponsor',
  'retroactive-retirement-benefits': 'sponsor',
  'retroactive-survivor-benefits': 'sponsor',
  'spousal-benefits': 'sponsor',
  'state-taxes': 'sponsor',
  'survivor-benefits': 'sponsor',
  'switch-to-spousal-benefits': 'sponsor',
  wep: 'sponsor',
  'will-social-security-run-out': 'sponsor',
  'withdraw-or-suspend-benefits': 'sponsor',
  'working-past-full-retirement-age': 'sponsor',
};

/**
 * Where on a guide a sponsor card sits, as reported in the `placement`
 * property of its impression and click events. `guide-inline` is the card
 * beside the decision, which every sponsor guide carries.
 * `guide-inline-apply` is a second card ahead of the section on how to
 * apply, on the few guides where that is worth a second ask; those guides
 * are listed in guide-sponsor-copy-sync.test.ts. They are separate
 * placements so each
 * card's clicks are counted against its own impressions. On chat trial
 * guides the card's chat link reports the same value with a `-chat`
 * suffix. The footer's `guide-footer` placement is set in
 * guide-footer.svelte and is not part of this type.
 */
export type GuideSponsorPlacement = 'guide-inline' | 'guide-inline-apply';

export function getGuideCTAType(pathname: string): GuideCTAType {
  return GUIDE_CTA_TYPES[guideSlugFromPath(pathname)] ?? 'sponsor';
}

/**
 * Guides that offer a live chat with the sponsor beside the scheduling
 * link, as a trial. Started in October 2026 on the two guides with the most
 * sponsor impressions and clicks, so chat and scheduling clicks can be
 * compared on the same impressions. government-pension-offset joined at
 * launch in November 2026, after a Fairness Act back-pay case reached the
 * sponsor through chat. Every entry must be a 'sponsor' guide
 * (sponsor.test.ts checks): a calculator guide's inline card has no
 * sponsor, so it would offer chat only in the footer. Empty the set to end
 * the trial; every card and footer then go back to the single link.
 */
export const CHAT_TRIAL_GUIDES: ReadonlySet<string> = new Set([
  'divorced-spouse',
  'government-pension-offset',
  'spousal-benefits',
]);

export function guideOffersChat(pathname: string): boolean {
  return (
    SPONSOR.chatUrl !== undefined &&
    CHAT_TRIAL_GUIDES.has(guideSlugFromPath(pathname))
  );
}
