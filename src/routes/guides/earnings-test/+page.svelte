<script lang="ts">
  import { guideDates } from '#lib/guide-dates.ts';
  import { EARNINGS_TEST_LIMITS, MAX_EARNINGS_TEST_YEAR } from "#lib/constants.ts";
  import { earningsTest } from "#lib/earnings-test.ts";
  import { Money } from "#lib/money.ts";
  import { GuidesSchema } from "#lib/schema-org.ts";
  import type { SponsorCopy } from "#lib/sponsor.ts";
  import GuideFooter from "../guide-footer.svelte";
import GuideByline from "../GuideByline.svelte";
  import InlineCTA from "../InlineCTA.svelte";
  import EarningsTestCalculator from "./EarningsTestCalculator.svelte";

  // The guide shows the two most recent years of limits: the one in force
  // and the one just announced. SSA publishes the monthly test amounts as
  // one twelfth of the annual figures.
  const latestYear = MAX_EARNINGS_TEST_YEAR;
  const priorYear = latestYear - 1;
  const limitYears = [priorYear, latestYear];
  const limits = (year: number) => EARNINGS_TEST_LIMITS[year];
  const monthlyLimit = (annual: Money) => annual.div(12);

  // Worked examples, computed so they follow the annual update. Sarah earns
  // a round $10,000 over the limit; Tom's earnings are fixed, so his excess
  // moves with the limit. earnings-test.test.ts pins both.
  const sarahBenefit = Money.from(1500);
  const sarahEarnings = limits(latestYear).underFra.plus(Money.from(10000));
  const sarah = earningsTest({
    year: latestYear,
    period: "underFra",
    earnings: sarahEarnings,
    monthlyBenefit: sarahBenefit,
  });
  const tomBenefit = Money.from(2000);
  const tomEarnings = Money.from(73000);
  const tom = earningsTest({
    year: latestYear,
    period: "fraYear",
    fraMonthIndex: 7,
    earnings: tomEarnings,
    monthlyBenefit: tomBenefit,
  });

  const sponsorCopy: SponsorCopy = {
    intro:
      "Whether to claim while you keep working depends on more than the earnings limits. You can weigh it with a Social Security specialist at",
    outro: "before you settle on a date.",
    bullets: [
      "They weigh the months withheld against your tax bracket, your pension, and how long you expect to draw the benefit.",
      "Your filing date also moves things this test doesn't touch, like Medicare premiums and when your spouse should file.",
      "The first call is free, and you pick the time.",
    ],
  };

  const title =
    "Working While Receiving Social Security: The Earnings Test Explained";
  const description =
    `Can you work while collecting Social Security? Learn about the earnings test, ${priorYear} and ${latestYear} income limits, how benefits are reduced, and why withheld benefits are returned at full retirement age.`;
  const { publishDate, updateDate } = guideDates('earnings-test');

  let schema: GuidesSchema = new GuidesSchema();
  schema.url = "https://ssa.tools/guides/earnings-test";
  schema.title = title;
  schema.image = "/laptop-piggybank.jpg";
  schema.datePublished = publishDate.toISOString();
  schema.dateModified = updateDate.toISOString();
  schema.description = description;
  schema.imageAlt = "Social Security earnings test calculator";
  schema.tags = [
    "Social Security earnings test",
    "working while on Social Security",
    "Social Security income limit",
    "earnings limit 2026",
    "earnings limit 2027",
    "can I work and collect Social Security",
    "Social Security benefit reduction",
    "retirement earnings limit",
  ];

</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="https://ssa.tools/guides/earnings-test" />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
</svelte:head>

<div class="guide-page">
  <h1>Working While Receiving Social Security</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    A lot of people believe that if they work while collecting Social Security,
    they'll permanently lose part of their benefit. That's not how it works.
    If you're under <a href="/guides/nra">full retirement age</a> and earn
    above certain limits, some of your benefit is withheld for now — but the
    money that gets withheld comes back to you later. Once you understand this,
    the decision about whether to keep working while claiming looks quite
    different.
  </p>

  <h2>{priorYear} and {latestYear} Earnings Limits</h2>

  <p>
    The Social Security Administration adjusts the
    <a href="https://www.ssa.gov/oact/cola/rtea.html">earnings limits</a> annually based on
    changes in national average wages.
  </p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Situation</th>
        {#each limitYears as year}
          <th>{year} Limit</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Under FRA all year</td>
        {#each limitYears as year}
          <td>{limits(year).underFra.wholeDollars()}</td>
        {/each}
      </tr>
      <tr>
        <td>Year you reach FRA</td>
        {#each limitYears as year}
          <td>{limits(year).fraYear.wholeDollars()}</td>
        {/each}
      </tr>
      <tr>
        <td>Month you reach FRA and after</td>
        <td colspan="2">No limit</td>
      </tr>
    </tbody>
  </table>

  <h2>How the Earnings Test Works</h2>

  <p>
    The earnings test has different rules depending on your age relative to your
    <a href="/guides/nra">full retirement age (FRA)</a>:
  </p>

  <h3>Under Full Retirement Age All Year</h3>

  <p>
    If you won't reach FRA at any point during the year, Social Security
    <a href="https://www.ssa.gov/benefits/retirement/planner/whileworking.html">deducts $1 from your benefits for every $2</a>
    you earn above the annual limit.
  </p>

  <p>
    Take Sarah, age 63, with a benefit of {sarahBenefit.wholeDollars()} per
    month ({sarah.annualBenefit.wholeDollars()} per year). She earns
    {sarahEarnings.wholeDollars()} in {latestYear} — that's
    {sarah.excess.wholeDollars()} over the {sarah.limit.wholeDollars()} limit.
    Half of the excess, {sarah.withheld.wholeDollars()}, is withheld from her
    benefits, so she receives {sarah.netBenefit.wholeDollars()} for the year
    instead of {sarah.annualBenefit.wholeDollars()}. In practice, Social
    Security
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0302501095">withholds whole checks starting in January</a>
    until the {sarah.withheld.wholeDollars()} is recovered: Sarah gets no
    checks for the first {sarah.checksWithheld} months, then full checks the
    rest of the year, and the {sarah.overWithheld.wholeDollars()} that those
    whole checks over-collected comes back to her after the year ends.
  </p>

  <h3>Year You Reach Full Retirement Age</h3>

  <p>
    In the year you reach FRA, the rules are more generous. Social Security
    only counts earnings from the months before the month you reach it, and
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0302501021">deducts just $1 for every $3</a> over a
    higher limit. Only checks for those same months can be withheld.
  </p>

  <p>
    Say Tom turns 67 — his FRA — in August {latestYear}, and his benefit is
    {tomBenefit.wholeDollars()} per month. He earns {tomEarnings.wholeDollars()}
    from January through July, which is {tom.excess.wholeDollars()} over the
    {tom.limit.wholeDollars()} limit. One third of that, about
    {tom.withheld.wholeDollars()}, is withheld — roughly
    {tom.checksWithheld === 1 ? "one month" : `${tom.checksWithheld} months`}
    of benefits. Starting in August, the earnings test no longer applies to
    him at all.
  </p>

  <p>
    And once you're at full retirement age or older,
    <a href="https://www.ssa.gov/benefits/retirement/planner/whileworking.html">the earnings test disappears entirely</a>. You can earn any amount from working without any
    reduction to your benefits.
  </p>

  <EarningsTestCalculator
    year={latestYear}
    period="underFra"
    earnings={sarahEarnings.value()}
    monthlyBenefit={sarahBenefit.value()}
  />

  <InlineCTA type="calculator" />

  <h2>Your Withheld Benefits Are Returned</h2>

  <p>
    So what happens to the money that was withheld? You get it back. When you
    reach full retirement age, Social Security
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615482">recalculates your benefit</a> as if
    you had claimed later than you actually did, giving you credit for the
    months when benefits were withheld.
  </p>

  <p>
    For example, Lisa claimed benefits at 62 and had benefits withheld for 24
    months before reaching her FRA of 67. Her original reduction for claiming
    at 62 was 30% — she got 70% of her PIA. At FRA, Social Security credits her
    for those 24 withheld months, and her reduction shrinks to roughly 20%. She
    now gets about 80% of PIA, and that higher amount continues for the rest of
    her life.
  </p>

  <p>
    The payback isn't immediate, though. You won't receive a lump sum. Instead,
    your monthly benefit is increased, and over time — typically 12 to 15 years
    — you recover the full amount that was withheld.
  </p>

  <h2>What Counts as "Earnings"?</h2>

  <p>
    Not all income counts. The earnings test only looks at
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0302505045">money you earn from working</a>.
  </p>

  <div class="two-column">
    <div class="count-box">
      <h3>Income That COUNTS</h3>
      <ul>
        <li>Wages from employment</li>
        <li>Net self-employment income</li>
        <li>Bonuses</li>
        <li>Commissions</li>
        <li>Vacation pay</li>
        <li>Severance pay (in some cases)</li>
      </ul>
    </div>

    <div class="not-count-box">
      <h3>Income That Does NOT Count</h3>
      <ul>
        <li>Investment income (dividends, interest)</li>
        <li>Capital gains</li>
        <li>Pension payments</li>
        <li>Annuity income</li>
        <li>401(k) or IRA withdrawals</li>
        <li>Rental income (if not a business)</li>
        <li>Social Security benefits</li>
        <li>Veterans benefits</li>
        <li>Other government benefits</li>
      </ul>
    </div>
  </div>

  <p>
    This distinction matters if you're under FRA and want to reduce the impact
    of the earnings test. Because only work income counts, drawing more from
    retirement accounts while working less can give you the same total income
    while keeping your Social Security benefits intact.
  </p>

  <h2>The Monthly Earnings Test (First Year Rule)</h2>

  <p>
    In your first year of receiving benefits, Social Security offers an
    alternative <a href="https://www.ssa.gov/benefits/retirement/planner/rule.html">monthly test</a>. This helps people who retire mid-year after
    earning a lot earlier in the year.
  </p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Situation</th>
        {#each limitYears as year}
          <th>{year} Monthly Limit</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Under FRA all year</td>
        {#each limitYears as year}
          <td>{monthlyLimit(limits(year).underFra).wholeDollars()}</td>
        {/each}
      </tr>
      <tr>
        <td>Year you reach FRA</td>
        {#each limitYears as year}
          <td>{monthlyLimit(limits(year).fraYear).wholeDollars()}</td>
        {/each}
      </tr>
    </tbody>
  </table>

  <p>
    Here's how it helps. Mike, age 64, earned $80,000 from January through June
    {latestYear}, then retired and started Social Security in July. Under the
    annual test, $80,000 is way over the
    {limits(latestYear).underFra.wholeDollars()} limit. But under the monthly
    test, he earns $0 per month from July through December — well under the
    {monthlyLimit(limits(latestYear).underFra).wholeDollars()} monthly limit —
    so he receives full benefits for those months. The monthly
    test only applies in the first year you receive benefits; after that, only
    the annual test applies.
  </p>

  <h2>Special Situations</h2>

  <h3>Self-Employment</h3>

  <p>
    If you're self-employed, Social Security counts your net earnings
    (profit after business expenses). In your first year of retirement, they may
    also apply a <a href="https://www.ssa.gov/benefits/retirement/planner/rule.html">"services test"</a> - if you work more than 45 hours per month in your
    business (or 15-45 hours in a highly skilled occupation), you may not be considered
    retired for that month regardless of income.
  </p>

  <h3>Working Outside the United States</h3>

  <p>
    Different rules apply if you work outside the U.S. The
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0302605001">"foreign work test"</a>
    may suspend benefits for any month you work more than 45 hours, regardless
    of earnings amount. See our
    <a href="/guides/international-agreements">international agreements guide</a>
    for more information.
  </p>

  <h3>Family Benefits</h3>

  <p>
    If your spouse or children receive benefits on your record, your excess
    earnings can reduce their benefits too - but only up to the maximum family
    benefit. Their own earnings don't affect your benefit. This matters most
    for a parent thinking of claiming early so the children can collect; the
    <a href="/guides/child-benefits">child benefits guide</a> covers that
    decision.
  </p>

  <h2>Common Misconceptions</h2>

  <p>
    Does working permanently reduce your Social Security? No. <a href="https://www.ssa.gov/faqs/en/questions/KA-01921.html">Benefits withheld
    by the earnings test are credited back</a> to you at full retirement age
    through higher monthly payments, so you eventually recover the withheld
    amounts.
  </p>

  <p>
    Does all your income count toward the test? Also no. Only wages and
    self-employment income count. Investment income, pensions, retirement
    account withdrawals, and other passive income don't trigger the earnings
    test at all. And once you reach full retirement age, the test simply stops
    applying — you can earn any amount without affecting your benefits. From
    that point, working can only raise your benefit; see
    <a href="/guides/working-past-full-retirement-age"
      >working past full retirement age</a
    > for how much.
  </p>

  <p>
    So should you wait until FRA to claim if you're still working? Not
    necessarily. Because withheld benefits are returned, claiming early while
    working can still make sense. The math depends on your expected earnings,
    life expectancy, and other factors.
  </p>

  <h2>Strategic Considerations</h2>

  <p>
    If you're deciding whether to claim while still working, start by
    estimating how much would be withheld using the limits above. Then weigh
    the usual claiming factors: a longer life expectancy favors delaying,
    working income plus Social Security may push you into a higher tax bracket,
    and your claiming decision affects the survivor benefit your spouse could
    receive later. If you can cover expenses without Social Security, waiting
    is often the simpler choice.
  </p>

  <p>
    Timing within the year matters too. Retiring early in the year means fewer
    months of earnings count against you, the monthly test can help in your
    first year if you retire mid-year, and earnings from the month you reach
    FRA on don't count at all.
  </p>

  <InlineCTA type="sponsor" {sponsorCopy} />

  <h2>Calculate Your Benefits</h2>

  <p>
    To see what your own benefit would be, try the
    <a href="/calculator">ssa.tools calculator</a> with your earnings record.
  </p>

  <p>
    For more information on related topics, see our guides on
    <a href="/guides/nra">Normal Retirement Age</a>,
    <a href="/guides/federal-taxes">federal taxation of benefits</a>, and
    <a href="/guides/pia">Primary Insurance Amount</a>.
  </p>

  <h2>Additional Resources</h2>

  <ul>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/whileworking.html">Social Security Administration: Receiving Benefits While Working</a></li>
    <li><a href="https://www.ssa.gov/oact/cola/rtea.html">Social Security Administration: Exempt Amounts Under the Earnings Test</a></li>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/rule.html">Social Security Administration: Special Earnings Limit Rule</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0302501021">SSA POMS RS 02501.021: The Earnings Test</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0302501095">SSA POMS RS 02501.095: Charging Excess Earnings</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300615482">SSA POMS RS 00615.482: Requirements for ARF Crediting Months</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0302505045">SSA POMS RS 02505.045: Income That Is Not Wages for Earnings Test Purposes</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0302605001">SSA POMS RS 02605.001: The Work Tests Outside the U.S.</a></li>
    <li><a href="https://www.ssa.gov/faqs/en/questions/KA-01921.html">Social Security Administration: What Happens If I Work and Get Social Security Retirement Benefits?</a></li>
  </ul>

  <GuideFooter />
</div>

<style>
  .benefit-table {
    width: fit-content;
    max-width: 80%;
    border-collapse: collapse;
    margin: 20px auto;
  }

  .benefit-table th,
  .benefit-table td {
    padding: 10px 25px;
    text-align: left;
    border-bottom: 1px solid var(--color-line);
  }

  .benefit-table th:first-child,
  .benefit-table td:first-child {
    text-align: right;
  }

  .benefit-table th {
    background-color: var(--color-panel-strong);
    font-weight: 600;
  }

  .benefit-table tbody tr:hover {
    background-color: var(--color-panel);
  }

  .two-column {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin: 20px 0;
  }

  .count-box {
    background-color: light-dark(#ffebee, #2d2123);
    border: 1px solid light-dark(#ef5350, #d4665f);
    border-radius: 8px;
    padding: 15px;
  }

  .count-box h3 {
    margin-top: 0;
    color: light-dark(#c62828, #ffa096);
    font-size: 1em;
  }

  .count-box ul {
    margin-bottom: 0;
  }

  .not-count-box {
    background-color: var(--color-green-panel);
    border: 1px solid var(--color-green-line);
    border-radius: 8px;
    padding: 15px;
  }

  .not-count-box h3 {
    margin-top: 0;
    color: var(--color-green-text);
    font-size: 1em;
  }

  .not-count-box ul {
    margin-bottom: 0;
  }

  @media (max-width: 768px) {
    .two-column {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 600px) {
    .benefit-table {
      font-size: 14px;
    }

    .benefit-table th,
    .benefit-table td {
      padding: 8px 10px;
    }
  }
</style>
