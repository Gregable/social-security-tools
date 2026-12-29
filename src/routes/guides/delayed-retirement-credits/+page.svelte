<script lang="ts">
  import { guideDates } from '#lib/guide-dates.ts';
  import { GuidesSchema, renderFAQSchema } from "#lib/schema-org.ts";
  import GuideFooter from "../guide-footer.svelte";
import GuideByline from "../GuideByline.svelte";
  import InlineCTA from "../InlineCTA.svelte";

  const title =
    "Delayed Retirement Credits: How Waiting Past Full Retirement Age Increases Your Benefit";
  const description =
    "Learn how Delayed Retirement Credits (DRCs) increase your Social Security benefit by 8% per year for each year you wait past Full Retirement Age, up to age 70. Includes the month-by-month calculation, survivor benefit rules, and COLA interactions.";
  const { publishDate, updateDate } = guideDates('delayed-retirement-credits');

  let schema: GuidesSchema = new GuidesSchema();
  schema.url = "https://ssa.tools/guides/delayed-retirement-credits";
  schema.title = title;
  schema.image = "/laptop-piggybank.jpg";
  schema.datePublished = publishDate.toISOString();
  schema.dateModified = updateDate.toISOString();
  schema.description = description;
  schema.imageAlt = "Social Security delayed retirement credits calculator";
  schema.tags = [
    "Delayed Retirement Credits",
    "Social Security delay",
    "when to claim Social Security",
    "Full Retirement Age",
    "Social Security benefit increase",
    "retirement planning",
    "delayed credits",
  ];

  const faqs = [
    {
      question: "How much do Delayed Retirement Credits increase my benefit?",
      answer:
        "Delayed Retirement Credits increase your benefit by 2/3 of 1% for each month you delay past Full Retirement Age, which equals 8% per year. If your FRA is 67 and you wait until 70, your benefit increases by 24% above your PIA. If your FRA is 66, the maximum increase is 32% (4 years × 8%).",
    },
    {
      question: "What is the last age at which I can earn Delayed Retirement Credits?",
      answer:
        "Delayed Retirement Credits stop accruing at age 70. There is no benefit to waiting past 70 — you should claim by then to avoid leaving money on the table.",
    },
    {
      question: "Do Delayed Retirement Credits apply to spousal benefits?",
      answer:
        "No. A spousal benefit is based on your spouse's PIA. Your own delayed credits do not increase it. Your spouse's credits do not increase it either: if your spouse waits past Full Retirement Age, their own benefit grows, but your spousal benefit stays the same. Delaying does raise the survivor benefit you would receive if your spouse dies first.",
    },
    {
      question: "Does my surviving spouse receive my Delayed Retirement Credits?",
      answer:
        "Yes. If you die before your spouse, your surviving spouse's benefit is based on the amount you were actually receiving (or were entitled to receive), which includes your DRCs. This is one of the strongest reasons high earners should consider delaying — it provides a larger survivor benefit for a lower-earning spouse.",
    },
    {
      question: "What happens to withheld benefits from the earnings test — are they returned as DRCs?",
      answer:
        "Yes. If benefits are withheld before FRA because you exceeded the earnings test limit, SSA credits you for those withheld months when you reach FRA. Your benefit is recalculated as if you had claimed later, effectively restoring those credits through a higher monthly payment.",
    },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link
    rel="canonical"
    href="https://ssa.tools/guides/delayed-retirement-credits"
  />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
  {@html renderFAQSchema(faqs)}
</svelte:head>

<div class="guide-page">
  <h1>Delayed Retirement Credits</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    If you've ever wondered whether it's worth waiting to claim Social Security,
    Delayed Retirement Credits (DRCs) are the core mechanism behind that
    decision. For every month you delay claiming past your
    <a href="/guides/nra">Full Retirement Age (FRA)</a>, your monthly benefit
    permanently increases. Wait from 67 to 70 and your check is 24% bigger, for
    life.
  </p>

  <p>
    The rule itself is simple: your benefit grows by
    <a href="https://www.ssa.gov/benefits/retirement/planner/delayret.html">2/3 of 1% for every month you wait, or 8% per year</a>. But there are a few details worth understanding,
    especially around spousal and survivor benefits.
  </p>

  <p>
    Under the
    <a href="/guides/claiming-age-clarity-act">Claiming Age Clarity Act</a>,
    signed in November 2026, Social Security will stop using the term
    "delayed retirement credit" by November 2027 and will call age 70 the
    "maximum monthly benefit age." The increase itself does not change.
  </p>

  <h2>What Are Delayed Retirement Credits?</h2>

  <p>
    When you reach Full Retirement Age, you are entitled to 100% of your
    <a href="/guides/pia">Primary Insurance Amount (PIA)</a>. If you claim
    before FRA, your benefit is permanently reduced. If you claim <em>after</em>
    FRA, your benefit is permanently increased through Delayed Retirement
    Credits.
  </p>

  <p>
    The credit rate is 2/3 of 1% per month, which equals exactly 8% per year.
    This rate applies to <a href="https://www.ssa.gov/oact/ProgData/ar_drc.html">everyone born in 1943 or later</a>. People born before
    1943 had lower credit rates of 3% to 7.5% per year, but that cohort is now
    past age 82 and largely retired.
  </p>

  <p>
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615690">DRCs accumulate</a> from the month you reach
    FRA until the earlier of: the month you claim benefits, or the month you
    turn 70.
    Claiming after 70 provides no additional increase.
  </p>

  <h2>How Much Can DRCs Increase Your Benefit?</h2>

  <p>
    The size of the maximum possible increase depends on
    <a href="https://www.ssa.gov/oact/ProgData/ar_drc.html">your birth year, which determines your FRA</a>. A later FRA means fewer years available to earn DRCs
    before age 70.
  </p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Birth Year</th>
        <th>Full Retirement Age</th>
        <th>Max Delay Window</th>
        <th>Max DRC Increase</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1943–1954</td>
        <td>66</td>
        <td>4 years</td>
        <td>32%</td>
      </tr>
      <tr>
        <td>1955</td>
        <td>66 + 2 months</td>
        <td>3 years 10 months</td>
        <td>~30.7%</td>
      </tr>
      <tr>
        <td>1956</td>
        <td>66 + 4 months</td>
        <td>3 years 8 months</td>
        <td>~29.3%</td>
      </tr>
      <tr>
        <td>1957</td>
        <td>66 + 6 months</td>
        <td>3 years 6 months</td>
        <td>28%</td>
      </tr>
      <tr>
        <td>1958</td>
        <td>66 + 8 months</td>
        <td>3 years 4 months</td>
        <td>~26.7%</td>
      </tr>
      <tr>
        <td>1959</td>
        <td>66 + 10 months</td>
        <td>3 years 2 months</td>
        <td>~25.3%</td>
      </tr>
      <tr>
        <td>1960 and later</td>
        <td>67</td>
        <td>3 years</td>
        <td>24%</td>
      </tr>
    </tbody>
  </table>

  <h2>Month-by-Month Calculation</h2>

  <p>
    Because DRCs are <a href="https://www.ssa.gov/oact/quickcalc/early_late.html">calculated monthly</a> (not annually),
    delaying even a partial
    year earns proportional credit.
  </p>

  <div class="example-box">
    <h4>Example: James, Born in 1960</h4>
    <ul>
      <li>FRA: 67 (January 2027)</li>
      <li>PIA: $2,000/month</li>
      <li>Decides to claim at age 69 and 6 months (July 2029)</li>
      <li>Months of delay past FRA: 30 months</li>
      <li>
        DRC rate: 30 × (2/3 of 1%) = 30 × 0.6667% = 20%
      </li>
      <li>
        Benefit at claim: $2,000 × 1.16 = $2,320/month from July 2029, counting
        the 24 months earned through December 2028
      </li>
      <li>
        With all 30 months: $2,000 × 1.20 = $2,400/month from January 2030,
        when the 6 months earned in 2029
        <a href="/guides/delayed-january-bump">are added</a>
      </li>
    </ul>
    <p>
      Had James waited 6 more months to age 70 (January 2030), he would earn
      the full 36-month credit: $2,000 × 1.24 = $2,480/month.
    </p>
  </div>

  <h2>Who Earns Delayed Retirement Credits?</h2>

  <p>
    DRCs apply only to your own worker benefit, the retirement benefit
    calculated from your own earnings record. If you collect a spousal benefit
    based on your spouse's work record, that benefit is
    <a href="https://www.ssa.gov/benefits/retirement/planner/applying7.html">capped at 50% of your spouse's PIA</a> no matter
    how old you are. Your own DRCs have no effect on it.
    Disability benefits are similar: SSDI converts to a retirement benefit at
    FRA, and there is no option to delay SSDI to earn DRCs.
  </p>

  <p>
    What if you're eligible for both your own worker benefit and a spousal
    benefit? SSA pays your own benefit first. Your DRCs do increase your worker
    benefit, which may reduce or eliminate the spousal top-up.
  </p>

  <h2>DRCs and Survivor Benefits</h2>

  <p>
    There's a second reason to delay that many people miss: survivor benefits.
    When you die, your surviving spouse can receive
    <a href="https://www.ssa.gov/benefits/survivors/survivorchartred.html">up to 100%</a> of what you were
    actually receiving, including the delayed credits.
  </p>

  <div class="example-box">
    <h4>Example: Survivor Benefit Impact</h4>
    <p>
      Maria (FRA 67, PIA $3,000) is considering when to claim. Her husband
      David has a much lower benefit.
    </p>
    <ul>
      <li>
        If Maria claims at FRA (67): David's survivor benefit = $3,000/month
      </li>
      <li>
        If Maria claims at 70: David's survivor benefit = $3,720/month (24%
        higher)
      </li>
      <li>
        Over 20 years of David's survivorship, the difference = $172,800 in
        additional lifetime income
      </li>
    </ul>
    <p>
      If one of you earned a lot more than the other, delaying the higher
      earner's benefit protects whichever of you lives longer. That's worth
      more than the breakeven math alone suggests.
    </p>
  </div>

  <p>
    See our full guide on <a href="/guides/survivor-benefits">survivor benefits</a>
    for more detail on this topic.
  </p>

  <h2>DRCs and Cost-of-Living Adjustments (COLA)</h2>

  <p>
    Social Security benefits receive annual Cost-of-Living Adjustments (COLA)
    to keep pace with inflation. COLA applies to your entire benefit amount,
    including the portion added by DRCs.
  </p>

  <p>
    Why does this matter? Because COLA is a percentage, a bigger benefit grows
    by more dollars each year. The gap between claiming at 67 and 70 actually
    widens over time. A $2,480 benefit at 70 versus $2,000 at 67 starts with a
    $480 monthly gap. After 10 years of 2.5% COLA, that gap grows to roughly
    $615.
  </p>

  <p>
    For this year's adjustment and the full history, see our
    <a href="/guides/cola">Social Security COLA guide</a>. For how COLA fits
    alongside wage indexing, see
    <a href="/guides/inflation">inflation and Social Security benefits</a>.
  </p>

  <h2>The Delayed January Bump</h2>

  <p>
    There is a subtle nuance to how DRCs are applied. If you claim benefits
    between February and December of a year, a portion of your DRCs for that
    year may not appear in your initial benefit check. They are delayed until
    January of the following year, or the month you turn 70 if that is sooner.
  </p>

  <p>
    This is because SSA
    <a href="https://www.ssa.gov/benefits/retirement/planner/delayret.html">applies DRCs earned in a given year on a January basis</a>.
    The practical effect is a slightly lower benefit at first, then the full
    amount once the remaining credits are added. See our detailed guide on the
    <a href="/guides/delayed-january-bump">delayed January bump</a> for the
    full explanation.
  </p>

  <InlineCTA type="calculator" />

  <h2>Frequently Asked Questions</h2>

  <div class="faq">
    {#each faqs as faq}
      <h3>{faq.question}</h3>
      <p>{faq.answer}</p>
    {/each}
  </div>

  <h2>Related Guides</h2>

  <p>
    For more on related topics, see:
  </p>
  <ul>
    <li>
      <a href="/guides/break-even-age">Break-Even Age</a>: how long you have
      to live for the credits to pay off, and why that is not the whole story
    </li>
    <li>
      <a href="/guides/nra">Normal Retirement Age (FRA)</a>: when your DRC
      window begins
    </li>
    <li>
      <a href="/guides/pia">Primary Insurance Amount (PIA)</a>: the base amount
      DRCs are applied to
    </li>
    <li>
      <a href="/guides/survivor-benefits">Survivor Benefits</a>: how your DRCs
      protect a surviving spouse
    </li>
    <li>
      <a href="/guides/delayed-january-bump">Delayed January Bump</a>: nuance in
      how DRCs are applied month-to-month
    </li>
    <li>
      <a href="/guides/earnings-test">Earnings Test</a>: how working before FRA
      interacts with DRCs
    </li>
    <li>
      <a href="/guides/working-past-full-retirement-age"
        >Working Past Full Retirement Age</a
      >: how new earnings and DRCs stack while you wait
    </li>
    <li>
      <a href="/guides/inflation">COLA and Inflation</a>: how your enhanced
      benefit grows over time
    </li>
  </ul>

  <h2>Additional Resources</h2>

  <ul>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/delayret.html">Social Security Administration: Delayed Retirement Credits</a></li>
    <li><a href="https://www.ssa.gov/oact/ProgData/ar_drc.html">Social Security Administration: Early or Delayed Retirement</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300615690">SSA POMS RS 00615.690: Delayed Retirement Credits</a></li>
    <li><a href="https://www.ssa.gov/oact/quickcalc/early_late.html">Social Security Administration: Early or Late Retirement</a></li>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/applying7.html">Social Security Administration: Family Benefits</a></li>
    <li><a href="https://www.ssa.gov/benefits/survivors/survivorchartred.html">Social Security Administration: What You Could Get from Survivor Benefits</a></li>
  </ul>

  <GuideFooter />
</div>

<style>
  .example-box {
    background-color: var(--color-panel);
    border: 1px solid var(--color-line);
    border-radius: 8px;
    padding: 20px;
    margin: 20px 0;
  }

  .example-box h4 {
    margin-top: 0;
    color: var(--color-text);
  }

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

  .faq h3 {
    color: var(--color-heading);
    margin-top: 1.5em;
    margin-bottom: 0.5em;
  }

  .faq p {
    margin-top: 0;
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
