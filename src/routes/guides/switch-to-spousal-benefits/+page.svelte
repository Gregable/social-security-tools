<script lang="ts">
import { guideDates } from '#lib/guide-dates.ts';
import type { MonthDuration } from '#lib/month-time.ts';
import {
  claimingEarlyCost,
  EXAMPLE_COUPLE,
  exampleCouple,
  ownThenSpousalRows,
} from '#lib/own-then-spousal-example.ts';
import { type FAQItem, GuidesSchema, renderFAQSchema } from '#lib/schema-org.ts';
import type { SponsorCopy } from '#lib/sponsor.ts';
import GuideFooter from '../guide-footer.svelte';
import GuideByline from '../GuideByline.svelte';
import InlineCTA from '../InlineCTA.svelte';

const sponsorCopy: SponsorCopy = {
  intro:
    'Which of you files first, and when, sets what you are both paid for life. You can go over the order with a Social Security specialist at',
  outro: 'before either of you files.',
  bullets: [
    'They compare both records and tell you whether a spousal benefit will be added at all.',
    'They can check whether you are already owed a spousal benefit that was never started.',
    'The first call is free, and you pick the time.',
  ],
};

const title =
  'Can You Claim Your Own Social Security at 62 and Switch to Spousal Benefits Later?';
const description =
  'If your spouse has not filed yet, you can claim your own Social Security first and may have a spousal benefit added when they do. If you claimed early, the two together come to less than half of theirs. Which changes are allowed, with a worked example.';
const { publishDate, updateDate } = guideDates('switch-to-spousal-benefits');

let schema: GuidesSchema = new GuidesSchema();
schema.url = 'https://ssa.tools/guides/switch-to-spousal-benefits';
schema.title = title;
schema.image = '/laptop-piggybank.jpg';
schema.datePublished = publishDate.toISOString();
schema.dateModified = updateDate.toISOString();
schema.description = description;
schema.imageAlt = 'Claiming your own Social Security first and spousal benefits later';
schema.tags = [
  'switch to spousal benefits',
  'claim social security at 62 then spousal benefits',
  'own benefit then spousal benefit',
  'spousal benefits when husband files',
  'spousal benefits when wife files',
  'deemed filing',
  'social security switch benefits',
];

const { chris, alex } = exampleCouple();
const { chrisPia, alexPia } = EXAMPLE_COUPLE;
const half = alexPia.div(2);
const fullSpousalPart = half.sub(chrisPia);
const fraDuration = chris.normalRetirementAge();
const fra = fraDuration.years();

const rows = ownThenSpousalRows(chris, alex);
const rowAt = (age: number) => {
  const row = rows.find((r) => r.spousalStartAge.asMonths() === age * 12);
  if (!row) throw new Error(`no row for a spousal start at ${age}`);
  return row;
};
const at62 = rowAt(62);
const at64 = rowAt(64);
const atFra = rowAt(fra);

const filesLater = claimingEarlyCost(chris, alex, fraDuration);
const alreadyFiled = claimingEarlyCost(chris, alex, at62.spousalStartAge);

const ageText = (a: MonthDuration): string =>
  a.modMonths() === 0
    ? `${a.years()}`
    : `${a.years()} years and ${a.modMonths()} ${a.modMonths() === 1 ? 'month' : 'months'}`;

// The claiming ages, the child's age limit and the January 2, 1954 cutoff are
// hand-written, here and in the page body. Dollar amounts and full retirement
// age are computed, except the $1,300 PIA and its $910 benefit under "When
// nothing is added", which src/test/own-then-spousal-example.test.ts pins.
const faqs: FAQItem[] = [
  {
    question:
      'Can I collect my own Social Security at 62 and switch to spousal benefits later?',
    answer:
      'Yes, if your spouse has not filed yet. You are paid your own reduced benefit until they file, and then a spousal amount is added if half of their full benefit is more than your own full benefit. If your spouse has already filed when you claim, or receives Social Security disability benefits, you are treated as applying for both benefits at once.',
  },
  {
    question: 'Will I get half of my spouse\'s benefit when I switch?',
    answer: `Not if you claimed your own benefit early. The reduction on your own benefit normally lasts for life. In this guide's example, half of the spouse's full benefit is ${half.wholeDollars()}, but someone who claimed their own benefit at 62 is paid ${atFra.total.wholeDollars()} after the spousal amount is added at ${fra}.`,
  },
  {
    question:
      'Can I wait until full retirement age to add the spousal benefit?',
    answer: `Only if your spouse waits to file until you reach it. If you were born on January 2, 1954 or later and are already receiving your own benefit, you are treated as applying for the spousal benefit in the first month you are eligible for it, which is usually the month your spouse's benefit starts.`,
  },
  {
    question: 'Can I take spousal benefits first and my own benefit at 70?',
    answer:
      'Not in general. Anyone born on January 2, 1954 or later who files for a spousal benefit is treated as filing for their own benefit too. The main exception is a spouse who is caring for the worker\'s child who is under 16 or disabled, and it ends when the child turns 16 unless the child is disabled.',
  },
  {
    question: 'Does the spousal benefit start automatically when my spouse files?',
    answer:
      'Do not count on it. The law treats you as having applied, but Social Security may need an application from you before it pays. Contact them when your spouse files. If it was missed, its staff are instructed to go back to the first month you were eligible.',
  },
  {
    question:
      'Does claiming my own benefit early reduce my survivor benefit?',
    answer:
      'No. A survivor benefit depends on your late spouse\'s record, when they claimed, and your age when the survivor benefit starts, not on when you claimed your own benefit.',
  },
];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link
    rel="canonical"
    href="https://ssa.tools/guides/switch-to-spousal-benefits"
  />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
  {@html renderFAQSchema(faqs)}
</svelte:head>

<div class="guide-page">
  <h1>Claiming Your Own Social Security First and Spousal Benefits Later</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    If your spouse has not filed for Social Security yet, you can claim your
    own retirement benefit as early as 62 and have a
    <a href="/guides/spousal-benefits">spousal benefit</a> added when they
    file, as long as half of their full benefit is more than your own full
    benefit. If your spouse has already filed, you cannot leave the spousal
    benefit for later: claiming one benefit counts as claiming both. A spouse
    who receives Social Security disability benefits counts as having filed.
  </p>

  <p>
    The word "switch" is misleading, though. Your own benefit does not go
    away, and having your spouse file does not remove the reduction for
    claiming it early. Social Security keeps paying it, based on the age at
    which you claimed, and adds a second amount to it. If you claimed early,
    the two together come to less than half of your spouse's full benefit.
    This guide covers
    which changes are allowed, what the total comes to, and what to do when
    your spouse files. The figures are computed with the same code as the
    <a href="/calculator">ssa.tools calculator</a>.
  </p>

  <h2>Which Changes Are Allowed</h2>

  <table class="rule-table">
    <thead>
      <tr>
        <th scope="col">First</th>
        <th scope="col">Later</th>
        <th scope="col">Allowed?</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Your own benefit, before your spouse files</td>
        <td>Spousal benefit</td>
        <td>
          Yes. If one is payable, it is added from the month your spouse's
          benefit starts.
        </td>
      </tr>
      <tr>
        <td>Your own benefit, after your spouse has filed</td>
        <td>Spousal benefit</td>
        <td>No. Both start together.</td>
      </tr>
      <tr>
        <td>Spousal benefit</td>
        <td>Your own benefit</td>
        <td>
          No, unless you are paid as a spouse because you are caring for a
          child
        </td>
      </tr>
      <tr>
        <td>Your own benefit</td>
        <td>Survivor benefit</td>
        <td>Yes</td>
      </tr>
      <tr>
        <td>Survivor benefit</td>
        <td>Your own benefit</td>
        <td>Yes</td>
      </tr>
    </tbody>
  </table>

  <p>
    The two "no" rows come from a rule called deemed filing. If you are
    receiving a retirement benefit in any month you are also eligible for a
    spousal benefit, the law treats you as having
    <a href="https://www.law.cornell.edu/uscode/text/42/402"
      >applied for the spousal benefit for that month</a
    >, and the same is true in reverse. Social Security
    <a href="https://www.ssa.gov/benefits/retirement/planner/claiming.html"
      >applies this at every age</a
    >
    to people born on January 2, 1954 or later. You are not eligible for a
    spousal benefit until your spouse is entitled to a retirement or
    disability benefit, which is why the first row is allowed.
  </p>

  <h2>What You Are Paid After Your Spouse Files</h2>

  <p>
    Two amounts are figured separately and paid together:
  </p>

  <ul>
    <li>
      <strong>Your own benefit</strong>, reduced for the age at which you
      claimed it.
    </li>
    <li>
      <strong>The spousal part</strong>, which starts from half of your
      spouse's <a href="/guides/pia">Primary Insurance Amount</a> (PIA, the
      benefit at full retirement age) minus your own PIA. It is
      <a href="https://www.ecfr.gov/current/title-20/section-404.410"
        >reduced for your age in the month it starts</a
      >, not for the age at which you claimed your own benefit.
    </li>
  </ul>

  <p>
    If you claimed your own benefit after full retirement age, the
    <a href="/guides/delayed-retirement-credits">delayed retirement credits</a>
    you earned are
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615694"
      >subtracted from the spousal part</a
    >. The total is then the larger of your own benefit and half of your
    spouse's PIA.
  </p>

  <h3>Example: Chris claims at 62 and Alex files later</h3>

  <p>
    Chris and Alex are the same age, with a full retirement age of {fra}.
    Chris's PIA is {chrisPia.wholeDollars()} and Alex's is
    {alexPia.wholeDollars()}. Half of Alex's is {half.wholeDollars()}, so the
    full spousal part is {half.wholeDollars()} minus
    {chrisPia.wholeDollars()}, or {fullSpousalPart.wholeDollars()}. Chris
    claims at 62 and is paid {at62.own.wholeDollars()} a month. What Chris is
    paid after that depends on when Alex files. What counts is the first month
    Alex is paid for, which can be up to six months before the application if
    Alex asks for <a href="/guides/retroactive-retirement-benefits">back pay</a
    > after full retirement age.
  </p>

  <table class="rule-table">
    <thead>
      <tr>
        <th scope="col">Chris's age when Alex's benefit starts</th>
        <th scope="col">Chris's own benefit</th>
        <th scope="col">Spousal part</th>
        <th scope="col">Monthly total</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row}
        <tr>
          <td>{ageText(row.spousalStartAge)}</td>
          <td>{row.own.wholeDollars()}</td>
          <td>{row.spousalPart.wholeDollars()}</td>
          <td><strong>{row.total.wholeDollars()}</strong></td>
        </tr>
      {/each}
    </tbody>
  </table>

  <p>
    Chris's own part stays at {at62.own.wholeDollars()} in every row. The
    spousal part is larger the older Chris is when it starts, and stops
    growing at {fra}. The most Chris can be paid after claiming at 62 is
    {atFra.total.wholeDollars()}, not {half.wholeDollars()}. To be paid
    {half.wholeDollars()}, Chris would have to start both parts at {fra} or
    later.
  </p>

  <div class="callout">
    <h3>You cannot choose when the spousal part starts</h3>
    <p>
      Suppose Alex files when Chris is 64. Chris might prefer to leave the
      spousal part until {fra} and be paid the full
      {fullSpousalPart.wholeDollars()}. That is not an option. Chris is
      treated as having applied in the first month of eligibility, so the
      spousal part starts at 64, reduced to
      {at64.spousalPart.wholeDollars()} a month. The starting month depends
      on when Alex's benefit starts, and Chris cannot ask for a later one.
    </p>
  </div>

  <h3>When nothing is added</h3>

  <p>
    The comparison uses your PIA, not the reduced amount you receive. If
    Chris's PIA were $1,300, a claim at 62 would pay $910 a month. That is
    less than half of Alex's PIA, but the $1,300 PIA is more than half, so no
    spousal benefit would be added when Alex files.
  </p>

  <InlineCTA type="sponsor" {sponsorCopy} />

  <h2>What Claiming at 62 Costs</h2>

  <p>
    Chris could instead wait until {fra} to claim anything. The comparison
    depends on whether Alex has already filed when Chris turns 62.
  </p>

  <table class="rule-table">
    <thead>
      <tr>
        <th></th>
        <th scope="col">Alex files when Chris is {fra}</th>
        <th scope="col">Alex has filed by the time Chris is 62</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Paid to Chris from 62 to {fra}</td>
        <td>{filesLater.receivedBeforeFra.wholeDollars()}</td>
        <td>{alreadyFiled.receivedBeforeFra.wholeDollars()}</td>
      </tr>
      <tr>
        <td>Monthly total from {fra}, after claiming at 62</td>
        <td>{filesLater.early.total.wholeDollars()}</td>
        <td>{alreadyFiled.early.total.wholeDollars()}</td>
      </tr>
      <tr>
        <td>Monthly total from {fra}, after waiting</td>
        <td>{filesLater.waiting.total.wholeDollars()}</td>
        <td>{alreadyFiled.waiting.total.wholeDollars()}</td>
      </tr>
      <tr>
        <td>Difference each month</td>
        <td>{filesLater.monthlyCost.wholeDollars()}</td>
        <td>{alreadyFiled.monthlyCost.wholeDollars()}</td>
      </tr>
      <tr>
        <td><strong>Age at which waiting has caught up in total</strong></td>
        <td><strong>{ageText(filesLater.evenAge)}</strong></td>
        <td><strong>{ageText(alreadyFiled.evenAge)}</strong></td>
      </tr>
    </tbody>
  </table>

  <p>
    When Alex files later, only Chris's own part is reduced. When Alex has
    already filed, both parts are. The totals are in today's dollars and
    leave out investment returns; our guide to
    <a href="/guides/break-even-age">break-even ages</a> explains what they
    do and do not tell you. They also apply only while both spouses are
    living. If Alex dies first, Chris can be paid a survivor benefit in place
    of the spousal part, and that ends the difference between the two
    choices whenever the survivor benefit is the larger amount.
  </p>

  <h3>If you or your spouse are still working</h3>

  <p>
    The figures on this page assume neither spouse is working. Before full
    retirement age, the <a href="/guides/earnings-test">earnings test</a> can
    hold back part or all of what you are paid. Alex's earnings, if Alex is
    under full retirement age, can
    <a href="https://www.ecfr.gov/current/title-20/section-404.415"
      >hold back Chris's spousal part</a
    >
    too. Months held back are not counted as early months, so your benefit is
    <a href="https://www.ecfr.gov/current/title-20/section-404.412"
      >raised at full retirement age</a
    > to make up for them.
  </p>

  <p>
    If you have claimed early and changed your mind, you may be able to
    <a href="/guides/withdraw-or-suspend-benefits"
      >withdraw the claim within 12 months, or suspend it from full
      retirement age</a
    >.
  </p>

  <h2>When Your Spouse Files</h2>

  <p>
    The law treats you as having applied for the spousal benefit, but that
    does not mean the payment appears by itself. When one spouse's claim
    makes the other eligible, Social Security's manual tells its staff that
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0200204035"
      >no further action is required</a
    >
    unless the other spouse receives Supplemental Security Income. It is up to
    you to contact them.
  </p>

  <ol>
    <li>
      Tell Social Security that your spouse is filing and that you want the
      spousal benefit on their record. You may be asked for your marriage
      certificate, but do not wait to apply if you cannot find it.
    </li>
    <li>
      When the award letter arrives, check that the spousal benefit begins
      with the same month as your spouse's benefit. You must have been
      <a href="https://www.ecfr.gov/current/title-20/section-404.330"
        >married for a year</a
      >
      by then, with some exceptions, such as having had a child together.
    </li>
    <li>
      If your spouse filed some time ago and you were never paid a spousal
      benefit you qualify for, ask for it now. The same manual section tells
      staff to go back to the first month you were eligible, and says the law
      sets no time limit for doing so. This applies if you were born on
      January 2, 1954 or later and were already receiving your own benefit. If
      you were born earlier, it applies only if you claimed your own benefit
      before full retirement age and already qualified as a spouse in the
      first month you were paid. Ask even if you are not sure.
    </li>
  </ol>

  <h2>If You Are Divorced</h2>

  <p>
    A <a href="/guides/divorced-spouse">divorced spouse's benefit</a> follows
    the same rule, but you can become eligible without your former spouse
    filing. If the marriage lasted at least ten years and you are not married
    now, you can qualify from 62
    <a href="https://www.ecfr.gov/current/title-20/section-404.331"
      >whether or not they have claimed</a
    >, once two things are true: you have been divorced for two years, and
    your former spouse is 62 with enough work credits. As with a current
    spouse, half of their PIA must be more than your own.
  </p>

  <p>
    If you already qualify when you claim your own benefit, you are treated
    as applying for both, and the divorced spouse's part cannot be left for
    later. If you do not qualify yet, because the divorce is less than two
    years old or your former spouse is under 62, and they are not receiving
    retirement or disability benefits, your own benefit can start first. The
    second part is added once both conditions are met, or when your former
    spouse's own benefit starts, if that is sooner.
  </p>

  <h2>Taking the Spousal Benefit First</h2>

  <p>
    Collecting a spousal benefit at full retirement age while your own
    benefit grows until 70 was once a common plan, known as a restricted
    application. It is available only to people born before January 2, 1954,
    all of whom are now past 70. Two exceptions remain:
  </p>

  <ul>
    <li>
      <strong>Caring for a child.</strong> If you are paid as a spouse
      because you have the worker's child in your care, and the child is
      under 16 or disabled and entitled to benefits, you are not treated as
      applying for your own benefit. When you apply, say in writing that you
      do not want your own retirement benefit included. The exception ends
      when the child turns 16, unless the child is disabled, or leaves your
      care, and it does not extend to divorced spouses. See our guide to
      <a href="/guides/child-benefits">children's benefits</a>.
    </li>
    <li>
      <strong>Disability.</strong> If you are receiving Social Security
      disability benefits when your spousal benefit starts, you are not
      treated as applying for a reduced retirement benefit. Your disability
      benefit becomes a retirement benefit at full retirement age. If it
      stops before then, you are
      <a href="https://www.ecfr.gov/current/title-20/section-404.623"
        >treated as applying for your retirement benefit</a
      > at that point.
    </li>
  </ul>

  <h2>Survivor Benefits Are Different</h2>

  <p>
    Deemed filing does not apply to survivor benefits. A widow or widower can
    claim their own benefit first and the survivor benefit later, or the
    other way around. The one left for later can keep growing: a survivor
    benefit until full retirement age, or sooner if your late spouse claimed
    early, and your own until 70. When you apply for the first one, ask that
    the application be limited to that benefit. Our guide to
    <a href="/guides/survivor-benefits">survivor benefits</a> works through
    how to choose the order.
  </p>

  <p>
    Claiming your own benefit at 62 does not reduce a survivor benefit you
    are paid later. That amount depends on your late spouse's record, when
    they claimed, and your age when the survivor benefit starts.
  </p>

  <h2>Finding Your Own Numbers</h2>

  <p>
    Enter both spouses' records in the <a href="/calculator">calculator</a>
    and move the two filing dates to see your own benefit and the spousal
    part for each combination. The
    <a href="/strategy">strategy optimizer</a> compares filing dates for the
    couple together, including what the survivor would be paid.
  </p>

  <h2>Frequently Asked Questions</h2>

  {#each faqs as faq}
    <h3>{faq.question}</h3>
    <p>{faq.answer}</p>
  {/each}

  <h2>Sources</h2>

  <ul>
    <li>
      <a href="https://www.law.cornell.edu/uscode/text/42/402"
        >42 U.S.C. 402(r): Presumed filing of application by individuals
        eligible for old-age insurance benefits and for wife's or husband's
        insurance benefits</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/benefits/retirement/planner/claiming.html"
        >Social Security Administration: Filing Rules for Retirement and
        Spouses Benefits</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0200204035"
        >SSA POMS GN 00204.035: Deemed Filing</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.330"
        >20 CFR 404.330: Who is entitled to wife's or husband's benefits</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.331"
        >20 CFR 404.331: Who is entitled to wife's or husband's benefits as a
        divorced spouse</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.410"
        >20 CFR 404.410: How does SSA reduce my benefits when my entitlement
        begins before full retirement age?</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.412"
        >20 CFR 404.412: After my benefits are reduced for age when and how
        will adjustments to that reduction be made?</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.415"
        >20 CFR 404.415: Deductions because of excess earnings</a
      >
    </li>
  </ul>

  <GuideFooter />
</div>

<style>
  .rule-table {
    width: fit-content;
    max-width: 100%;
    border-collapse: collapse;
    margin: 20px auto;
  }

  .rule-table th,
  .rule-table td {
    border: 1px solid var(--color-line-strong);
    padding: 8px 16px;
    text-align: left;
    vertical-align: top;
  }

  .rule-table th {
    background-color: var(--color-panel);
  }

  .callout {
    background-color: var(--color-blue-panel);
    border: 1px solid var(--color-blue-line);
    border-radius: 8px;
    padding: 20px;
    margin: 20px 0;
  }

  .callout h3 {
    margin-top: 0;
    color: light-dark(#2a6db0, #85c3ff);
  }

  .callout p {
    margin-bottom: 0;
  }
</style>
