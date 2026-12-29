<script lang="ts">
import { guideDates } from '#lib/guide-dates.ts';
import type { MonthDuration } from '#lib/month-time.ts';
import { type FAQItem, GuidesSchema, renderFAQSchema } from '#lib/schema-org.ts';
import type { SponsorCopy } from '#lib/sponsor.ts';
import {
  EXAMPLE_PIA,
  exampleRetiree,
  LATEST_CREDIT_AGE,
  SCENARIOS,
  suspension,
  suspensionRows,
  suspensionWithSpouse,
  WITHDRAWAL_WINDOW_MONTHS,
  withdrawal,
  withdrawalRows,
  withdrawOrSuspend,
} from '#lib/withdraw-suspend-example.ts';
import GuideFooter from '../guide-footer.svelte';
import GuideByline from '../GuideByline.svelte';
import InlineCTA from '../InlineCTA.svelte';

const sponsorCopy: SponsorCopy = {
  intro:
    'A withdrawal can be used once, and a suspension stops benefits paid to your spouse and children on your record. You can talk your situation through with a Social Security specialist at',
  outro: 'before you send the form or make the call.',
  bullets: [
    'They check which option is still open to you and what each would cost your household.',
    'They look at how a spouse, a survivor benefit, and Medicare premiums change the answer.',
    'The first call is free, and you pick the time.',
  ],
};

const title =
  'Withdrawing or Suspending Social Security Retirement Benefits After You Have Claimed';
const description =
  'Claimed Social Security and wish you had waited? Within 12 months you can withdraw the application by repaying what you received. From full retirement age to 70 you can suspend the benefit to earn delayed credits. The rules, the costs, and worked examples.';
const { publishDate, updateDate } = guideDates('withdraw-or-suspend-benefits');

let schema: GuidesSchema = new GuidesSchema();
schema.url = 'https://ssa.tools/guides/withdraw-or-suspend-benefits';
schema.title = title;
schema.image = '/laptop-piggybank.jpg';
schema.datePublished = publishDate.toISOString();
schema.dateModified = updateDate.toISOString();
schema.description = description;
schema.imageAlt =
  'Withdrawing a Social Security application or suspending retirement benefits';
schema.tags = [
  'withdraw social security application',
  'form SSA-521',
  'suspend social security benefits',
  'cancel social security benefits',
  'pause social security retirement benefit',
  'pay back social security and reapply',
  'voluntary suspension delayed retirement credits',
];

// One retiree and the situations the guide walks through. The ages and
// month counts live in SCENARIOS, which the golden test also reads; the
// prose below spells several of them out ("nine months", "at 68").
const retiree = exampleRetiree();
const fra = retiree.normalRetirementAge();
const seventy = LATEST_CREDIT_AGE;
const earlyClaim = SCENARIOS.earlyClaimAge;
// Claimed at 62 and withdrawing nine months later.
const early = withdrawal(retiree, earlyClaim, SCENARIOS.earlyMonthsReceived);
const earlyRows = withdrawalRows(retiree, earlyClaim);
// Claimed at 62 and suspending from full retirement age.
const pauseRows = suspensionRows(retiree, earlyClaim);
const fullPause = suspension(retiree, earlyClaim, fra, seventy);
// Claimed at full retirement age and suspending a year later.
const latePause = suspension(
  retiree,
  fra,
  SCENARIOS.lateSuspendAge,
  seventy
);
// The same three-year suspension with a spouse on the record.
const couple = suspensionWithSpouse(retiree, earlyClaim, fra, seventy);
// Claimed at full retirement age eight months ago: both options are open.
const both = withdrawOrSuspend(
  retiree,
  fra,
  SCENARIOS.bothOpenMonthsReceived
);

// A span of time in prose, e.g. "12 years and 6 months" or "14 years".
const durationText = (d: MonthDuration): string => {
  const years = d.years();
  const months = d.modMonths();
  const yearPart = `${years} ${years === 1 ? 'year' : 'years'}`;
  const monthPart = `${months} ${months === 1 ? 'month' : 'months'}`;
  if (months === 0) return yearPart;
  if (years === 0) return monthPart;
  return `${yearPart} and ${monthPart}`;
};
// An age in prose: whole years alone, otherwise years and months.
const ageText = (a: MonthDuration): string =>
  a.modMonths() === 0 ? `${a.years()}` : a.toYearsAndMonthsString();

// The percentages and month counts below are hand-written for a
// two-thirds of one percent monthly credit and a full retirement age of
// 67; re-read them each year alongside
// src/test/withdraw-suspend-example.test.ts.
const faqs: FAQItem[] = [
  {
    question: 'Can I stop Social Security after I have started and restart it later?',
    answer: `Yes, in two ways. Within ${WITHDRAWAL_WINDOW_MONTHS} months of your first month of benefits you can withdraw the application by repaying everything paid on it, and then claim again later as if you had never filed. From full retirement age until 70 you can suspend your benefit, with nothing to repay, and it grows by two-thirds of one percent for each month it is suspended.`,
  },
  {
    question: 'How long do I have to withdraw my Social Security application?',
    answer:
      'The request must be filed within 12 months of the first month your benefit was paid for, which is the start month you chose when you applied. If your benefits began with April, the request has to arrive by the end of the following April. You can withdraw a retirement application only once in your life.',
  },
  {
    question: 'What do I have to pay back if I withdraw?',
    answer: `Every benefit paid on the application: yours, and those of any spouse or child paid on your record, including amounts withheld for Medicare premiums, income tax, or garnishments. A benefit of ${early.monthlyBenefit.wholeDollars()} a month received for ${early.monthsReceived} months means repaying ${early.repayment.wholeDollars()}. No interest is charged.`,
  },
  {
    question: 'Can I suspend my Social Security before full retirement age?',
    answer:
      'No. Suspension is available only from the month you reach full retirement age until the month before you turn 70. Before full retirement age, the only way to undo a claim is to withdraw it within 12 months. If you go back to work, the earnings test may withhold benefits, and the months withheld are credited back at full retirement age.',
  },
  {
    question: 'How much does my benefit grow while it is suspended?',
    answer: `Two-thirds of one percent of the benefit you were receiving for each month, which is 8% a year. Someone who claimed at 62 and suspends from ${ageText(fra)} to 70 goes from ${fullPause.benefitBefore.wholeDollars()} to ${fullPause.benefitAfter.wholeDollars()} a month. The larger checks make up for the suspended months about ${durationText(fullPause.payback.time)} after payments restart.`,
  },
  {
    question: 'Does suspending my benefit affect my spouse?',
    answer:
      'Yes. Since April 30, 2016, benefits paid to a spouse or child on your record stop for as long as your benefit is suspended. A divorced spouse collecting on your record is not affected. Any benefit you receive on someone else\'s record, such as a spousal or survivor benefit, is suspended too.',
  },
  {
    question: 'Is file and suspend still available?',
    answer:
      'No. Filing and suspending so that a spouse could collect on your record while your own benefit grew ended for suspension requests made after April 29, 2016. Suspension itself is still available; it now stops the family\'s benefits along with your own.',
  },
];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link
    rel="canonical"
    href="https://ssa.tools/guides/withdraw-or-suspend-benefits"
  />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
  {@html renderFAQSchema(faqs)}
</svelte:head>

<div class="guide-page">
  <h1>Withdrawing or Suspending Social Security Retirement Benefits</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    People claim Social Security and then wish they had waited. A job comes
    along a few months after an early claim. A spouse learns that the
    survivor benefit depends on the age the higher earner filed. Someone
    files at 62 because a relative said to, and later reads about the
    reduction.
  </p>

  <p>A claim can be changed in two ways:</p>

  <ol>
    <li>
      <strong>Withdraw the application.</strong> Within
      {WITHDRAWAL_WINDOW_MONTHS} months of the first month of benefits, you
      repay what was paid, and Social Security treats the application as
      though it was never filed.
    </li>
    <li>
      <strong>Suspend the benefit.</strong> From
      <a href="/guides/nra">full retirement age</a> until 70, payments stop,
      nothing is repaid, and the benefit earns
      <a href="/guides/delayed-retirement-credits"
        >delayed retirement credits</a
      >
      until you restart it.
    </li>
  </ol>

  <p>
    This guide covers the rules for each, what each costs, and what is left
    for someone who is past the 12 months and not yet at full retirement
    age. The figures are computed with the same code as the
    <a href="/calculator">ssa.tools calculator</a>.
  </p>

  <p>
    Social Security's own pages call these
    <a href="https://www.ssa.gov/manage-benefits/cancel-your-benefits-application"
      >canceling your benefits application</a
    >
    and
    <a href="https://www.ssa.gov/manage-benefits/pause-retirement"
      >pausing your retirement benefit</a
    >. The regulations call them withdrawal and voluntary suspension, and so
    does this guide.
  </p>

  <h2>Which Option Is Open to You</h2>

  <table class="rule-table">
    <thead>
      <tr>
        <th scope="col">Where you are</th>
        <th scope="col">Withdraw</th>
        <th scope="col">Suspend</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Applied, and Social Security has not yet decided the claim</td>
        <td>Yes, with nothing to repay</td>
        <td>Only from full retirement age</td>
      </tr>
      <tr>
        <td>
          Within {WITHDRAWAL_WINDOW_MONTHS} months of your first month of
          benefits, under full retirement age
        </td>
        <td>Yes</td>
        <td>No</td>
      </tr>
      <tr>
        <td>
          Within {WITHDRAWAL_WINDOW_MONTHS} months of your first month of
          benefits, full retirement age to 70
        </td>
        <td>Yes</td>
        <td>Yes</td>
      </tr>
      <tr>
        <td>
          More than {WITHDRAWAL_WINDOW_MONTHS} months in, under full
          retirement age
        </td>
        <td>No</td>
        <td>Not until full retirement age</td>
      </tr>
      <tr>
        <td>
          More than {WITHDRAWAL_WINDOW_MONTHS} months in, full retirement age
          to 70
        </td>
        <td>No</td>
        <td>Yes</td>
      </tr>
      <tr>
        <td>70 or older</td>
        <td>Only within the {WITHDRAWAL_WINDOW_MONTHS} months</td>
        <td>No</td>
      </tr>
    </tbody>
  </table>

  <InlineCTA type="sponsor" {sponsorCopy} />

  <h2>Withdrawing Your Application</h2>

  <p>
    A withdrawal erases the claim. Once Social Security approves it, the
    application is
    <a href="https://www.ecfr.gov/current/title-20/section-404.640"
      >considered as though it was never filed</a
    >. You can apply again at any later age and be paid the benefit for that
    age, with no trace of the earlier reduction.
  </p>

  <h3>The conditions</h3>

  <ul>
    <li>
      <strong>Twelve months.</strong> The request must be filed within
      {WITHDRAWAL_WINDOW_MONTHS} months of the first month your benefit was
      paid for. Social Security counts through the last day of the twelfth
      month after that one: if your benefits began with April, the request
      must arrive by the end of the following April. That first month is the
      start month you chose when you applied. It is not the month you turned
      62, and it is not always the month you applied: it is later if you
      applied ahead of time, and earlier if you took
      <a href="/guides/retroactive-retirement-benefits">back pay</a>. The
      first deposit arrives the month after it. Social Security calls it
      your month of entitlement.
    </li>
    <li>
      <strong>Once.</strong> A retirement application can be withdrawn after
      approval only once in your lifetime. A withdrawal made before Social
      Security decided the claim does not count toward the limit.
    </li>
    <li>
      <strong>Full repayment.</strong> Every benefit paid on the application
      must be repaid: yours and those of anyone paid on your record,
      including the amounts withheld for Medicare premiums, income tax, and
      garnishments. No interest is charged.
    </li>
    <li>
      <strong>Consent.</strong> Anyone whose benefit depends on your
      application, such as a spouse or a child, must agree in writing,
      because their benefits end and must be repaid too. A divorced spouse
      who is entitled independently of your claim is not affected and is not
      asked.
    </li>
    <li>
      <strong>In writing.</strong> The request is made on
      <a href="https://www.ssa.gov/forms/ssa-521.pdf">Form SSA-521</a>,
      Request for Withdrawal of Application, which asks for your reason. It
      can be submitted online after signing in to your Social Security
      account, or mailed to a local office. A request by phone is not
      accepted.
    </li>
  </ul>

  <p>
    If your application also covered a
    <a href="/guides/spousal-benefits">spousal benefit</a> under the deemed
    filing rule, the two are withdrawn together.
  </p>

  <h3>What you repay</h3>

  <p>
    Take a worker with a full retirement age of {ageText(fra)} and a
    <a href="/guides/pia">Primary Insurance Amount</a> of
    {EXAMPLE_PIA.wholeDollars()} who claimed at 62. The benefit at 62 is
    70% of that, {early.monthlyBenefit.wholeDollars()} a month. The amount
    to repay is that benefit times the number of months received.
  </p>

  <table class="rule-table">
    <thead>
      <tr>
        <th scope="col">Months of benefits received</th>
        <th scope="col">Amount to repay</th>
      </tr>
    </thead>
    <tbody>
      {#each earlyRows as row}
        <tr>
          <td>{row.monthsReceived}</td>
          <td>{row.repayment.wholeDollars()}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <p>
    After the withdrawal, this worker is in the position of someone who
    never filed. A new claim at {ageText(fra)} pays
    {early.benefitAtFullRetirementAge.wholeDollars()} a month and a claim at
    70 pays {early.benefitAtSeventy.wholeDollars()}, in today's dollars.
    Whether the repayment is worth making is the ordinary question of when
    to claim, covered in our guide to the
    <a href="/guides/break-even-age">break-even age</a>, with one
    difference: the money has to be on hand now.
  </p>

  <p>
    Social Security stops payments when it receives the request, then sends
    a notice stating the amount owed and how it was calculated. Its
    procedures allow 45 days from that notice to repay. The withdrawal is
    approved once the repayment is in.
  </p>

  <h3>Medicare</h3>

  <p>
    If you are 65 or older, you can withdraw the monthly benefit and keep
    Medicare. Say on the form which you mean. If you keep Medicare,
    Part B premiums can no longer be taken out of a benefit and are billed
    to you. If you withdraw Medicare Part A as well, the hospital costs
    Medicare paid for you during the period are added to what you repay.
  </p>

  <h3>Changing your mind about the withdrawal</h3>

  <p>
    You have
    <a href="https://www.ecfr.gov/current/title-20/section-404.641"
      >60 days from the date of the approval notice</a
    >
    to cancel the withdrawal in writing. Your original claim is then
    restored, what you repaid is returned, and the canceled withdrawal does
    not count as your one use. After the 60 days, an approved withdrawal
    cannot be appealed. Wait for the approval notice before filing a new
    application for the same benefit.
  </p>

  <h3>Taxes on the repayment</h3>

  <p>
    Benefits you repay are shown in box 4 of your SSA-1099 for the year you
    repay them and are subtracted from that year's benefits. If you repay
    more than you received in that year, which happens when the repayment
    covers months from the year before,
    <a href="https://www.irs.gov/publications/p915">IRS Publication 915</a>
    explains the deduction or credit available for the difference.
  </p>

  <h2>Suspending Your Benefit</h2>

  <p>
    From the month you reach full retirement age until the month before you
    turn 70, you can ask Social Security to stop paying your retirement
    benefit. Each suspended month earns a delayed retirement credit of
    two-thirds of one percent, 8% a year, for anyone born in 1943 or later.
    It does not matter whether you claimed early or at full retirement age.
  </p>

  <h3>The conditions</h3>

  <ul>
    <li>
      <strong>How to ask.</strong> By phone, in person, or in writing. There
      is no form and no signature is needed.
    </li>
    <li>
      <strong>When it starts.</strong> No earlier than the month after you
      ask, and no earlier than the month you reach full retirement age.
      Benefits are paid the month after they are due, so if you ask in June,
      the June benefit still arrives in July and the suspension begins with
      July's. You can ask shortly before full retirement age for the
      suspension to begin the month you reach it.
    </li>
    <li>
      <strong>When it ends.</strong> The month after you ask for payments to
      restart, or automatically the month you turn 70. A restart cannot be
      backdated, so suspended months are never paid out later.
    </li>
    <li>
      <strong>Your family's benefits stop.</strong> A spouse or child paid
      on your record is not paid for any month your benefit is suspended. A
      divorced spouse collecting on your record continues to be paid.
    </li>
    <li>
      <strong>Your other benefits stop.</strong> A spousal or survivor
      benefit you receive on someone else's record is suspended along with
      your own.
    </li>
    <li>
      <strong>Medicare premiums are billed.</strong> Part B premiums cannot
      be deducted from a suspended benefit. Medicare bills you, and missing
      the payments can end the coverage.
    </li>
    <li>
      <strong>Supplemental Security Income ends.</strong> Suspending a
      retirement benefit makes you ineligible for SSI.
    </li>
  </ul>

  <p>
    A month in which something is being withheld from your benefit, such as
    the repayment of an overpayment, does not earn a credit.
  </p>

  <h3>What a suspension earns</h3>

  <p>
    The credit is a percentage of the benefit you were being paid. For
    someone who claimed at or after full retirement age, that is the full
    benefit plus any credits already earned. For someone who claimed early,
    it is the reduced benefit, and the early reduction is not removed. The
    worker above, receiving {fullPause.benefitBefore.wholeDollars()} after
    claiming at 62, earns credits on
    {fullPause.benefitBefore.wholeDollars()}.
  </p>

  <table class="rule-table">
    <thead>
      <tr>
        <th scope="col">Suspended from {ageText(fra)} until</th>
        <th scope="col">Payments given up</th>
        <th scope="col">Monthly benefit afterward</th>
        <th scope="col">Suspending has paid more once you reach</th>
      </tr>
    </thead>
    <tbody>
      {#each pauseRows as row}
        <tr>
          <td>{ageText(row.restartAge)}</td>
          <td>{row.forgone.wholeDollars()}</td>
          <td>{row.benefitAfter.wholeDollars()}</td>
          <td>{ageText(row.payback.age)}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <p>
    Three years of suspension adds 24%, which takes a benefit that was 70%
    of the full amount to 86.8% of it:
    {fullPause.benefitAfter.wholeDollars()} a month, where waiting to claim
    until 70 in the first place would have paid
    {early.benefitAtSeventy.wholeDollars()}.
  </p>

  <p>
    The payback takes about the same time however long the suspension
    runs, apart from rounding to whole dollars. Each
    suspended month gives up one month's benefit and adds two-thirds of one
    percent of that benefit to every later check, and one divided by
    two-thirds of one percent is {fullPause.payback.time.asMonths()} months,
    {durationText(fullPause.payback.time)} after payments restart. The same
    holds for someone who claimed at full retirement age and suspends at 68:
    {latePause.forgone.wholeDollars()} given up over two years raises the
    benefit from {latePause.benefitBefore.wholeDollars()} to
    {latePause.benefitAfter.wholeDollars()}, repaid by age
    {ageText(latePause.payback.age)}. The figures are in today's dollars.
    <a href="/guides/cola">Cost-of-living adjustments</a> are applied to a
    suspended benefit as usual and raise both columns alike.
  </p>

  <p>
    Credits earned in one year are
    <a href="https://www.ecfr.gov/current/title-20/section-404.313"
      >added the following January</a
    >. If you restart before 70, the credits for the current year arrive as
    a raise in January, or the month you turn 70 if that is sooner. If you
    restart at 70, all of them are paid at once. Our
    guide to the
    <a href="/guides/delayed-january-bump">January bump</a> explains the
    rule.
  </p>

  <h3>With a spouse on your record</h3>

  <p>
    The payback above counts only your own benefit. If your spouse receives
    a spousal benefit on your record, it stops too, and it does not grow:
    delayed credits are never added to a spousal benefit. Suppose the
    worker's spouse receives {couple.spousalBenefit.wholeDollars()} a month,
    half the worker's full benefit. Suspending from {ageText(fra)} to 70
    gives up {couple.householdForgone.wholeDollars()} between them, for the
    same {couple.own.monthlyGain.wholeDollars()} a month afterward. That
    takes {durationText(couple.payback.time)} to repay, until the worker is
    {ageText(couple.payback.age)}.
  </p>

  <p>
    A spouse who has not reached their own full retirement age gets some of
    this back: their early-claiming reduction is recalculated at full
    retirement age to leave out the months their benefit was suspended.
  </p>

  <h3>What a survivor receives</h3>

  <p>
    Credits earned during a suspension carry into the
    <a href="/guides/survivor-benefits">survivor benefit</a> paid to a widow
    or widower. For a worker who claimed early, a survivor is already
    protected by a floor of 82.5% of the worker's full benefit, so the
    credits help the survivor only once they lift the worker's benefit above
    that floor. In the example, three years of suspension reaches 86.8%. If
    you die while your benefit is suspended, the suspended months are not
    paid to your survivors, but the credits earned count toward a widow's
    or widower's benefit.
  </p>

  <h2>Past 12 Months and Under Full Retirement Age</h2>

  <p>
    Someone who claimed at 62 and is now 64 can neither withdraw nor
    suspend. One thing still reduces the effect of the early claim: work.
    Under the <a href="/guides/earnings-test">earnings test</a>, Social
    Security withholds benefits from people under full retirement age who
    earn more than an annual limit. At full retirement age, the reduction
    for claiming early is recalculated to leave out every month that was
    withheld. A person who claimed 60 months early and had 18 months
    withheld is paid from then on as though they had claimed 42 months
    early.
  </p>

  <p>
    This is not a choice you can make without the earnings: benefits are
    withheld only when wages or self-employment income exceed the limit.
    From full retirement age, suspension becomes available, and the two can
    be used one after the other.
  </p>

  <h2>When Both Are Open</h2>

  <p>
    Someone who claimed at or after full retirement age and is still inside
    the {WITHDRAWAL_WINDOW_MONTHS} months can do either. Suspending keeps
    the months already paid and earns credits from here on. Withdrawing
    repays those months and earns credits for them as well.
  </p>

  <table class="rule-table">
    <thead>
      <tr>
        <th></th>
        <th scope="col">Withdraw</th>
        <th scope="col">Suspend</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Money due now</td>
        <td>Everything paid so far</td>
        <td>Nothing</td>
      </tr>
      <tr>
        <td>Months that earn credits</td>
        <td>All of them, including those already paid</td>
        <td>Only the months from the suspension on</td>
      </tr>
      <tr>
        <td>Family benefits on your record</td>
        <td>End, and are repaid</td>
        <td>Stop while you are suspended</td>
      </tr>
      <tr>
        <td>How to ask</td>
        <td>Form SSA-521</td>
        <td>A phone call</td>
      </tr>
      <tr>
        <td>Limit</td>
        <td>Once in a lifetime</td>
        <td>No limit</td>
      </tr>
    </tbody>
  </table>

  <p>
    Take the same worker, who claimed at {ageText(fra)} and has received
    {both.withdrawal.monthsReceived} months at
    {both.withdrawal.monthlyBenefit.wholeDollars()}. Suspending now until 70
    leads to {both.suspension.benefitAfter.wholeDollars()} a month.
    Withdrawing, repaying {both.withdrawal.repayment.wholeDollars()}, and
    claiming again at 70 leads to
    {both.withdrawal.benefitAtSeventy.wholeDollars()}. The repayment buys
    {both.monthlyDifference.wholeDollars()} a month, which takes
    {durationText(both.payback.time)} from 70 to add up to what was repaid.
    That is about the same payback time as a suspension, because both give
    up one month's benefit for one month's credit.
  </p>

  <h2>Three Examples</h2>

  <p>
    Each example uses a full retirement age of {ageText(fra)} and a full
    benefit of {EXAMPLE_PIA.wholeDollars()} a month.
  </p>

  <h3>Dana, nine months after claiming at 62</h3>

  <p>
    Dana was laid off at 61 and claimed at 62, at
    {early.monthlyBenefit.wholeDollars()} a month. Nine months later Dana
    has a full-time job again and expects to work until
    {ageText(fra)}. The earnings test would withhold most of the benefit
    anyway. Dana files Form SSA-521, repays
    {early.repayment.wholeDollars()}, and plans to claim at
    {ageText(fra)} for {early.benefitAtFullRetirementAge.wholeDollars()} a
    month.
  </p>

  <h3>Alex and Chris, with Alex turning {ageText(fra)}</h3>

  <p>
    Alex claimed at 62 and receives
    {couple.own.benefitBefore.wholeDollars()} a month. Chris, who has no
    retirement benefit of their own, receives
    {couple.spousalBenefit.wholeDollars()} on Alex's record. Alex considers
    suspending until 70 to raise the benefit to
    {couple.own.benefitAfter.wholeDollars()}. Both checks would stop for
    three years, {couple.householdForgone.wholeDollars()} in all, and the
    larger check would not make that up until Alex is
    {ageText(couple.payback.age)}. They leave the benefit as it is.
  </p>

  <h3>Sam, eight months after claiming at {ageText(fra)}</h3>

  <p>
    Sam claimed at {ageText(fra)}, is single, and has decided to wait until
    70 after all. Withdrawing would mean repaying
    {both.withdrawal.repayment.wholeDollars()} for
    {both.monthlyDifference.wholeDollars()} a month more at 70 than
    suspending would give. Sam would rather keep the cash, calls Social
    Security, and suspends the benefit. At 70 it restarts at
    {both.suspension.benefitAfter.wholeDollars()} a month.
  </p>

  <h2>Rules That No Longer Apply</h2>

  <p>
    Older articles describe options that have since been closed.
  </p>

  <ul>
    <li>
      Before December 8, 2010, there was no time limit on withdrawing an
      application and no limit on the number of withdrawals. Some people
      claimed at 62, repaid
      everything at 70 without interest, and claimed again at the higher
      rate. The 12-month and one-time limits ended that.
    </li>
    <li>
      Before April 30, 2016, a worker could file and suspend so that a
      spouse collected on the record while the worker's own benefit grew. A
      suspension requested since then stops the family's benefits too.
    </li>
    <li>
      A restricted application, which let someone at full retirement age
      collect only a spousal benefit while their own grew, is limited to
      people born before January 2, 1954. All of them are now past 70.
    </li>
  </ul>

  <h2>What to Do</h2>

  <ol>
    <li>
      Find the month your benefits began on your award letter and count
      {WITHDRAWAL_WINDOW_MONTHS} months from it. If that date has not
      passed, withdrawal is still open.
    </li>
    <li>
      If you are considering a withdrawal, add up what would be repaid,
      including benefits paid to your family and anything withheld for
      premiums or taxes, and make sure the money is available.
    </li>
    <li>
      If you are at full retirement age or older, compare suspending with
      withdrawing. If anyone receives benefits on your record, count their
      payments as part of what a suspension gives up.
    </li>
    <li>
      If you are under full retirement age and past the 12 months, note the
      month you reach full retirement age. You can ask for a suspension
      shortly before it.
    </li>
    <li>
      If you have Medicare, arrange to pay Part B premiums directly before
      the benefit stops.
    </li>
    <li>
      Run your own figures in the <a href="/calculator">calculator</a>:
      compare your benefit at the age you claimed with the benefit at the
      age you would claim again.
    </li>
  </ol>

  <h2>Frequently Asked Questions</h2>

  {#each faqs as faq}
    <h3>{faq.question}</h3>
    <p>{faq.answer}</p>
  {/each}

  <h2>Sources</h2>

  <ul>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.640"
        >20 CFR 404.640: Withdrawal of an application</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.641"
        >20 CFR 404.641: Cancellation of a request to withdraw</a
      >
    </li>
    <li>
      <a href="https://www.ecfr.gov/current/title-20/section-404.313"
        >20 CFR 404.313: What are delayed retirement credits and how do they
        increase my old-age benefit amount?</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0200206005"
        >SSA POMS GN 00206.005: Requirements for Withdrawal of a Benefit
        Application</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0200206020"
        >SSA POMS GN 00206.020: Hospital Insurance and Withdrawal</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0202409110"
        >SSA POMS GN 02409.110: Conditions for Voluntary Suspension</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0202409130"
        >SSA POMS GN 02409.130: Voluntary Suspension Reinstatement</a
      >
    </li>
    <li>
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615692"
        >SSA POMS RS 00615.692: Computing the Amount of the Delayed
        Retirement Credits</a
      >
    </li>
    <li>
      <a
        href="https://www.ssa.gov/manage-benefits/cancel-your-benefits-application"
        >SSA: Cancel your benefits application</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/manage-benefits/pause-retirement"
        >SSA: Pause your Retirement benefit</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/benefits/retirement/planner/suspend.html"
        >SSA: Suspending Your Retirement Benefit Payments</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/benefits/retirement/planner/claiming.html"
        >SSA: Filing Rules for Retirement and Spouses Benefits</a
      >
    </li>
    <li>
      <a
        href="https://www.federalregister.gov/documents/2010/12/08/2010-30868/amendments-to-regulations-regarding-withdrawal-of-applications-and-voluntary-suspension-of-benefits"
        >Federal Register, December 8, 2010: Amendments to Regulations
        Regarding Withdrawal of Applications and Voluntary Suspension of
        Benefits</a
      >
    </li>
    <li>
      <a href="https://www.irs.gov/publications/p915"
        >IRS Publication 915: Social Security and Equivalent Railroad
        Retirement Benefits</a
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
</style>
