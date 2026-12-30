import type { OutboundDestination } from './analytics/outbound';

/**
 * The site's current paid sponsor. The calculator sponsor box and guide
 * CTAs link to `url`, the guides in CHAT_TRIAL_GUIDES also link to
 * `chatUrl`, the calculator's data entry screen links to both, the
 * homepage links only to `chatUrl`, and all report analytics under
 * `destination`. Swapping sponsors means updating this object (dropping
 * or replacing `chatUrl`), adding the new destination to
 * OutboundDestination, revising DEFAULT_SPONSOR_COPY and the copy written
 * into each guide that shows the sponsor CTA (`sponsorCopy`, plus
 * `applySponsorCopy` on guides with a second card; grep for SponsorCopy
 * under src/routes/guides), and revising the remaining hard-coded text in
 * SponsorAd, Sponsor, HomeChoice, CalculatorLandingSponsor, guide-footer,
 * and the sponsor's sidebar label on the calculator page.
 */
export interface SponsorConfig {
  readonly name: string;
  /** The scheduling link: the main destination everywhere but the homepage. */
  readonly url: string;
  /** PostHog `destination` property for impressions and clicks. */
  readonly destination: OutboundDestination;
  /**
   * The sponsor's hosted chat page, linked beside the scheduling link on
   * the guides in CHAT_TRIAL_GUIDES and on the calculator's data entry
   * screen, and alone on the homepage. Leaving it unset turns chat off
   * everywhere and hides the homepage sponsor.
   * Always a page we link to, never a widget script: a third-party script
   * on ssa.tools could read the earnings and birthdates the privacy guide
   * promises stay in the browser. Placements add a ref
   * code with chatUrlWithRef. No trailing slash: LiveChat redirects the
   * slash form to this one and drops the query string on the way.
   */
  readonly chatUrl?: string;
}

/**
 * The pitch shown inside a sponsor placement. SponsorAd renders
 * `intro`, the sponsor name (styled as a link; clicking it schedules,
 * through the wrapping anchor or the Schedule link's overlay), and `outro`
 * as one sentence, supplying the spaces between them,
 * then lists `bullets`. Each guide declares its own copy for each card it
 * shows, so the pitch can follow on from the prose it sits under.
 */
export interface SponsorCopy {
  /** Trimmed fragment before the sponsor name, usually ending in "at". */
  readonly intro: string;
  /** Trimmed fragment after the sponsor name, carrying the final period. */
  readonly outro: string;
  /**
   * Supporting points shown below the sentence on wider screens. Hidden on
   * mobile, so `intro` and `outro` must make the pitch complete alone.
   */
  readonly bullets: readonly string[];
}

/** Copy used by every SponsorAd that is not given guide-specific copy. */
export const DEFAULT_SPONSOR_COPY: SponsorCopy = {
  intro:
    'Still weighing when to file? You can schedule a free call with a Social Security specialist at',
  outro: 'to talk through your specific situation.',
  bullets: [
    "A real person looks at your numbers, including things this calculator doesn't cover like taxes, pensions, and health.",
    'The first call is free, and you pick the time.',
    'If you want more help after that, they can also handle the filing.',
  ],
};

export const SPONSOR: SponsorConfig = {
  name: 'Social Security Advisors',
  url: 'https://app.acuityscheduling.com/schedule/7e26ca70/appointment/97656215/calendar/167392?appointmentTypeIds[]=97656215',
  destination: 'socialsecurityadvisors',
  chatUrl: 'https://direct.lc.chat/4725641',
};
