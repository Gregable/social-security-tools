<script lang="ts">
  import { guideDates } from '#lib/guide-dates.ts';
  import { GuidesSchema, renderFAQSchema } from "#lib/schema-org.ts";
  import GuideFooter from "../guide-footer.svelte";
import GuideByline from "../GuideByline.svelte";
  import InlineCTA from "../InlineCTA.svelte";
import type { SponsorCopy } from '#lib/sponsor.ts';

const sponsorCopy: SponsorCopy = {
  intro: "A survivor benefit and your own retirement benefit can be claimed in either order, and the order changes the total. You can sort that out with a Social Security specialist at",
  outro: "before you file for either one.",
  bullets: [
    "They can tell you which benefit to take now and which to leave growing, working from both records.",
    "If you're recently widowed, they know what SSA asks for, and which pieces, like the lump-sum death payment, do run on a clock.",
    "The first call is free, and you pick the time.",
  ],
};

// The second card, ahead of "How to Apply". The section below tells the
// reader to call SSA at once to protect the filing date, so this pitch
// must never read as a reason to put that call off. The intro says so
// itself, because phones do not show the bullets.
const applySponsorCopy: SponsorCopy = {
  intro: "Survivor claims are made by phone or in person, and which benefit you ask for decides what you are paid for years. Once you have called Social Security to protect your filing date, you can talk that choice through with a Social Security specialist at",
  outro: "before your appointment.",
  bullets: [
    "Do not wait on this to make your first call to Social Security; that call protects your filing date.",
    "They work out from both records which benefit to start now and which to switch to later.",
    "The first call is free, and you pick the time.",
  ],
};

  const title =
    "Social Security Survivor Benefits: Guide for Widows, Widowers & Families";
  const description =
    "Learn about Social Security survivor benefits for widows, widowers, and children. Understand eligibility at age 60, benefit amounts up to 100% of spouse's benefit, and claiming strategies.";
  const { publishDate, updateDate } = guideDates('survivor-benefits');

  let schema: GuidesSchema = new GuidesSchema();
  schema.url = "https://ssa.tools/guides/survivor-benefits";
  schema.title = title;
  schema.image = "/laptop-piggybank.jpg";
  schema.datePublished = publishDate.toISOString();
  schema.dateModified = updateDate.toISOString();
  schema.description = description;
  schema.imageAlt = "Social Security survivor benefits calculator";
  schema.tags = [
    "survivor benefits",
    "Social Security survivor",
    "widow benefits",
    "widower benefits",
    "surviving spouse",
    "Social Security death benefits",
    "survivor benefit age 60",
    "remarriage survivor benefits",
  ];

  const faqs = [
    {
      question: "Can I collect survivor benefits at age 60?",
      answer:
        "Yes, though claiming at 60 reduces the benefit to about 71.5% of the full amount. If you're disabled, you can claim as early as 50.",
    },
    {
      question:
        "Can I receive both my own Social Security and survivor benefits?",
      answer:
        "Not both at once; Social Security pays the higher of the two. But you can claim one first and switch to the other later, as described above.",
    },
    {
      question: "Can I remarry and still collect survivor benefits?",
      answer:
        "It depends on when. Remarriage at 60 or later (50 if disabled) doesn't affect your eligibility; remarriage before then generally does, at least while the new marriage lasts.",
    },
    {
      question:
        "Do survivor benefits increase if I wait past full retirement age?",
      answer:
        "They don't. Survivor benefits max out at your survivor NRA; there are no delayed retirement credits.",
    },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="https://ssa.tools/guides/survivor-benefits" />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
  {@html renderFAQSchema(faqs)}
</svelte:head>

<div class="guide-page">
  <h1>Social Security Survivor Benefits</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    How much can a surviving spouse receive? Up to 100% of the deceased
    spouse's benefit amount. That's twice the 50% maximum for spousal benefits
    while your spouse was alive.
  </p>

  <p>
    Survivor benefits go to widows and widowers, and sometimes to children and
    dependent parents. The rules are different from regular retirement benefits
    in a few ways that are worth knowing about.
  </p>

  <h2>Who Qualifies for Survivor Benefits?</h2>

  <p>
    Several categories of family members may be eligible for survivor benefits
    when a worker dies:
  </p>

  <div class="requirements-box">
    <h3>Eligible Beneficiaries</h3>

    <h4>Widows and Widowers</h4>
    <ul>
      <li><a href="https://www.ssa.gov/OP_Home/cfr20/404/404-0335.htm">Age 60 or older</a> (or age 50 if disabled)</li>
      <li>Marriage lasted at least 9 months (with exceptions)</li>
      <li>Currently unmarried, or remarried after age 60</li>
    </ul>

    <h4>Divorced Surviving Spouses</h4>
    <ul>
      <li>Marriage lasted at least 10 years</li>
      <li>Age 60 or older (or age 50 if disabled)</li>
      <li>Currently unmarried, or remarried after age 60</li>
      <li>
        See our <a href="/guides/divorced-spouse"
          >divorced spouse benefits guide</a
        > for more details
      </li>
    </ul>

    <h4>Surviving Children</h4>
    <ul>
      <li>Unmarried and under age 18</li>
      <li>OR age 18-19 and still attending high school full-time</li>
      <li>OR any age if disabled before age 22</li>
      <li>Can receive <a href="https://www.ssa.gov/benefits/survivors/survivorchartred.html">up to 75%</a> of deceased's benefit</li>
      <li>
        While the parent is alive and retired, the same children can collect
        up to 50%; see the
        <a href="/guides/child-benefits">child benefits guide</a>
      </li>
    </ul>

    <h4>Dependent Parents (Age 62+)</h4>
    <ul>
      <li>
        Must have received <a href="https://www.ssa.gov/OP_Home/cfr20/404/404-0370.htm">at least half their support</a>
        from the deceased
      </li>
      <li>One parent: up to 82.5% of deceased's benefit</li>
      <li>Two parents: up to 75% each</li>
    </ul>
  </div>

  <h2>The 9-Month Marriage Requirement</h2>

  <p>
    To qualify for survivor benefits as a widow or widower, your marriage
    generally must have lasted <a href="https://www.ssa.gov/OP_Home/cfr20/404/404-0335.htm">at least 9 months</a>
    before your spouse's death.
    There are exceptions, though. The 9-month rule doesn't apply if the death
    was accidental, if it occurred in the line of military duty, if you and
    your spouse were previously married, divorced, and then remarried, or if
    you are the parent of the worker's child.
  </p>

  <h2>How Survivor Benefits Are Calculated</h2>

  <p>
    The survivor benefit amount depends on what your spouse was receiving (or
    would have received) and when you claim. The calculation varies based on
    whether your spouse had already filed for benefits.
  </p>

  <h3>Calculation Scenarios</h3>

  <p>The amount you receive depends on your spouse's filing status at death:</p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Scenario</th>
        <th>Survivor Benefit Basis</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Spouse claimed before <a href="/guides/nra">NRA</a></td>
        <td
          >100% of their <a href="/guides/pia">PIA</a>; after any reduction for
          your age, capped at the greater of their benefit at death or 82.5% of
          their PIA</td
        >
      </tr>
      <tr>
        <td>Spouse claimed at or after NRA</td>
        <td>Their benefit at death, including delayed retirement credits</td>
      </tr>
      <tr>
        <td>Spouse died after <a href="/guides/nra">NRA</a> without filing</td>
        <td>What they would have received if they'd filed at death</td>
      </tr>
      <tr>
        <td>Spouse died before NRA without filing</td>
        <td>100% of their PIA</td>
      </tr>
    </tbody>
  </table>

  <p>
    What if your spouse claimed early and was receiving a reduced amount? Your
    survivor benefit still starts from 100% of their PIA and is reduced only for
    your own age if you claim before your survivor full retirement age. It is
    then capped at the larger of what they were receiving and 82.5% of their
    PIA, a rule called the
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615320">widow(er)'s limit</a>.
    So once you wait long enough, you get at least 82.5% of their PIA even if
    they were receiving less. The cap also means your survivor benefit can stop
    growing before your survivor full retirement age: once your reduced amount
    reaches the cap, waiting longer gains nothing.
  </p>

  <InlineCTA type="sponsor" {sponsorCopy} />

  <h2>Survivor Normal Retirement Age</h2>

  <p>
    Survivor benefits have their own full retirement age schedule, which is
    different from the regular retirement age. The
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615301">survivor NRA</a> determines
    when you can receive 100% of the survivor benefit without reduction.
  </p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Year of Birth</th>
        <th>Survivor Full Retirement Age</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>1939 or earlier</td><td>65</td></tr>
      <tr><td>1940</td><td>65 and 2 months</td></tr>
      <tr><td>1941</td><td>65 and 4 months</td></tr>
      <tr><td>1942</td><td>65 and 6 months</td></tr>
      <tr><td>1943</td><td>65 and 8 months</td></tr>
      <tr><td>1944</td><td>65 and 10 months</td></tr>
      <tr><td>1945-1956</td><td>66</td></tr>
      <tr><td>1957</td><td>66 and 2 months</td></tr>
      <tr><td>1958</td><td>66 and 4 months</td></tr>
      <tr><td>1959</td><td>66 and 6 months</td></tr>
      <tr><td>1960</td><td>66 and 8 months</td></tr>
      <tr><td>1961</td><td>66 and 10 months</td></tr>
      <tr><td>1962 or later</td><td>67</td></tr>
    </tbody>
  </table>

  <p>
    Compare this to the <a href="/guides/nra">regular retirement NRA</a>, which
    reaches 67 for those born in 1960 or later. The survivor NRA schedule
    transitions more gradually.
  </p>

  <h2>Early Claiming Reductions</h2>

  <p>
    You can claim survivor benefits as early as age 60 (or 50 if disabled), but
    claiming before your survivor NRA reduces your benefit:
  </p>

  <table class="benefit-table">
    <thead>
      <tr>
        <th>Claiming Age</th>
        <th>Approximate Percentage of Full Benefit</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>60</td><td>71.5%</td></tr>
      <tr><td>61</td><td>75.6%</td></tr>
      <tr><td>62</td><td>79.6%</td></tr>
      <tr><td>63</td><td>83.7%</td></tr>
      <tr><td>64</td><td>87.8%</td></tr>
      <tr><td>65</td><td>91.9%</td></tr>
      <tr><td>66</td><td>95.9%</td></tr>
      <tr><td>67 (Survivor NRA for 1962+)</td><td>100%</td></tr>
    </tbody>
  </table>

  <p class="table-note">
    *Exact percentages vary based on your birth year and corresponding survivor
    NRA. The reduction is approximately 28.5% spread evenly over 84 months from
    age 60 to 67 (see SSA's
    <a href="https://www.ssa.gov/benefits/survivors/survivorchartred.html">survivor benefit chart</a>).
  </p>

  <p>
    Note that survivor benefits do not earn delayed retirement credits. The
    maximum is reached at your survivor full retirement age, or earlier if your
    spouse claimed early and the widow(er)'s limit caps it; waiting until 70
    provides no additional increase.
  </p>

  <h2>Strategic Claiming: Switching Between Benefits</h2>

  <p>
    Here's the part most people miss: you can claim one benefit first and
    <a href="https://www.ssa.gov/benefits/retirement/planner/claiming.html">switch to the other later</a>. With spousal benefits that is
    <a href="/guides/switch-to-spousal-benefits">possible only in limited cases</a>, but with
    survivor benefits either order is allowed.
  </p>

  <p>
    Take an example. Maria is 60 when her husband dies. Her own
    <a href="/guides/pia">PIA</a> is $1,800, and her full survivor benefit would
    be $2,400.
  </p>

  <p>
    Option A is survivor first, own later. At 60, Maria claims the survivor
    benefit at 71.5%: $2,400 × 71.5% = $1,716/month. At 70, she switches to her
    own benefit with delayed credits: $1,800 × 124% = $2,232/month.
  </p>

  <p>
    Option B is own first, survivor later. At 62, she claims her own benefit at
    70%: $1,800 × 70% = $1,260/month. At 67, she switches to the full survivor
    benefit of $2,400/month.
  </p>

  <p>
    Which order? Compare your own benefit at 70 against your full survivor
    benefit. Whichever is bigger, save it for later and claim the other one
    early. In Maria's case, the survivor benefit at 67 ($2,400) beats her own
    at 70 ($2,232), so Option B gives her the higher ultimate benefit, while
    Option A provides more money initially. Health, financial needs, and life
    expectancy all factor in.
  </p>

  <p>
    The <a href="/strategy">strategy optimizer</a> has a widowed mode that
    works this out for you. It weighs every combination of start dates for the
    two benefits against how long you might live, and it accounts for a spouse
    who claimed early. When you apply for the first benefit, ask SSA to limit
    the application to that benefit; otherwise it may be treated as an
    application for both.
  </p>

  <h2>Remarriage and Survivor Benefits</h2>

  <p>
    If you <a href="https://secure.ssa.gov/poms.nsf/lnx/0300207003">remarry before age 60</a> (or 50 if
    disabled), you generally cannot
    receive survivor benefits from your deceased spouse while you remain
    married. If that marriage ends, you may regain eligibility.
  </p>

  <p>
    If you remarry at age 60 or later (50 if disabled), you keep your
    eligibility. So if you're considering remarriage and are close to 60,
    waiting until after your 60th birthday preserves your survivor benefit.
    Our guide to <a href="/guides/remarriage">remarriage and Social Security</a>
    works through what marrying before 60 can cost.
  </p>

  <h2>Work Credits Required</h2>

  <p>
    For survivors to receive benefits, the deceased worker must have earned
    enough <a href="/guides/work-credits">work credits</a>. The number required
    <a href="https://www.ssa.gov/OP_Home/handbook/handbook.02/handbook-0203.html">depends on the worker's age at death</a>: generally 6 credits for workers under
    age 28, and 1 credit for each year after age 21 for older workers, up to a
    maximum of 40.
  </p>

  <p>
    There's also a special rule: if a worker dies leaving a spouse with
    children, benefits may be payable if the worker had
    <a href="https://www.ssa.gov/OP_Home/handbook/handbook.02/handbook-0206.html">at least 6 credits within the 13 calendar quarters
    ending with the quarter of death</a> (roughly the three years before
    death), regardless of total credits earned.
  </p>

  <h2>The Lump Sum Death Benefit</h2>

  <p>
    In addition to monthly survivor benefits, Social Security pays a one-time
    lump sum death benefit of <a href="https://www.ssa.gov/OP_Home/handbook/handbook.04/handbook-0428.html">$255</a> to:
  </p>

  <ul>
    <li>A surviving spouse who was living with the deceased, OR</li>
    <li>A surviving spouse eligible for benefits in the month of death, OR</li>
    <li>An eligible child (if no eligible spouse)</li>
  </ul>

  <p>
    You must apply for this benefit
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300210001">within two years</a> of the worker's death.
    Note: This amount has not been increased since 1954.
  </p>

  <p>
    Monthly survivor benefits have no such deadline, but applying late can
    still cost you months of payments. How far back Social Security will pay
    depends on your age and on whether your spouse had claimed early; see our
    guide to
    <a href="/guides/retroactive-survivor-benefits"
      >retroactive survivor benefits</a
    >.
  </p>

  <h2>Government Pension Offset (GPO) - Now Repealed</h2>

  <p>
    The Government Pension Offset used to reduce survivor benefits for
    widows and widowers with a pension from government work that did not pay
    Social Security taxes, often to $0. The
    <a href="https://www.ssa.gov/benefits/retirement/social-security-fairness-act.html"
      >Social Security Fairness Act</a
    > ended it for benefits payable from January 2024. If GPO cut your
    survivor benefit to $0, or you never applied because of it, see our
    <a href="/guides/government-pension-offset"
      >Government Pension Offset guide</a
    > for back pay you may still be owed.
  </p>

  <h2>Common Misconceptions</h2>

  <p>
    A common one: thinking you have to wait until 62 to claim. Not so. Widows
    and widowers can claim survivor benefits as early as age 60, or 50 if
    disabled. The age-62 minimum applies to retirement and spousal benefits,
    not survivor benefits.
  </p>

  <p>
    Another: assuming survivor benefits are half of your spouse's benefit.
    That's spousal benefits you're thinking of. Survivor benefits can be up to
    100% of your deceased spouse's benefit, not 50%.
  </p>

  <h2>Frequently Asked Questions</h2>

  <div class="faq">
    <h3>Can I collect survivor benefits at age 60?</h3>
    <p>
      Yes, though claiming at 60 reduces the benefit to about 71.5% of the full
      amount. If you're disabled, you can claim as early as 50.
    </p>

    <h3>Can I receive both my own Social Security and survivor benefits?</h3>
    <p>
      Not both at once; Social Security pays the higher of the two. But you can
      claim one first and switch to the other later, as described above.
    </p>

    <h3>Can I remarry and still collect survivor benefits?</h3>
    <p>
      It depends on when. Remarriage at 60 or later (50 if disabled) doesn't
      affect your eligibility; remarriage before then generally does, at least
      while the new marriage lasts.
    </p>

    <h3>Do survivor benefits increase if I wait past full retirement age?</h3>
    <p>
      They don't. Survivor benefits max out at your survivor NRA; there are no
      delayed retirement credits.
    </p>
  </div>

  <InlineCTA
    type="sponsor"
    placement="guide-inline-apply"
    sponsorCopy={applySponsorCopy}
  />

  <h2>How to Apply for Survivor Benefits</h2>

  <p>
    You can apply by phone at 1-800-772-1213 or in person at your local Social
    Security office. Online options at ssa.gov are limited for survivor
    claims.
  </p>

  <p>
    Call as soon as you can, even if you do not have the documents yet. The
    date you first tell Social Security you intend to file becomes your
    filing date, and for many widows and widowers under full retirement age,
    benefits start with that month rather than the month of death. Our
    <a href="/guides/retroactive-survivor-benefits"
      >retroactive survivor benefits guide</a
    > explains how much back pay you can receive and how to protect your
    filing date.
  </p>

  <p>You'll need:</p>

  <ul>
    <li>Death certificate</li>
    <li>Your Social Security number and the deceased's</li>
    <li>Your birth certificate</li>
    <li>Marriage certificate (for widow/widower claims)</li>
    <li>Divorce decree (for divorced surviving spouse claims)</li>
    <li>Dependent children's birth certificates and Social Security numbers</li>
  </ul>

  <h2>Calculate Your Benefits</h2>

  <p>
    Use the <a href="/calculator">ssa.tools calculator</a> to estimate your retirement
    benefit based on your earnings history.
  </p>

  <div class="highlight-box">
    <strong>Interactive Survivor Benefits:</strong> When you enter earnings data
    for both you and your spouse in the calculator, it generates an interactive survivor
    benefits report. This shows how much each spouse would receive as a survivor
    at different claiming ages, helping you plan the optimal strategy for your situation.
  </div>

  <p>
    For more information on related topics, see our guides on
    <a href="/guides/retroactive-survivor-benefits"
      >retroactive survivor benefits</a
    >,
    <a href="/guides/spousal-benefits">spousal benefits</a>,
    <a href="/guides/divorced-spouse">divorced spouse benefits</a>,
    <a href="/guides/spousal-benefit-filing-date"
      >spousal benefits and filing dates</a
    >, and <a href="/guides/nra">Normal Retirement Age</a>.
  </p>

  <h2>Additional Resources</h2>

  <ul>
    <li><a href="https://www.ssa.gov/OP_Home/cfr20/404/404-0335.htm">20 CFR 404.335: How do I become entitled to widow's or widower's benefits</a></li>
    <li><a href="https://www.ssa.gov/OP_Home/cfr20/404/404-0370.htm">20 CFR 404.370: Who is entitled to parent's benefits</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300615301">SSA POMS RS 00615.301: Reduced Widow(er)'s Benefits</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300207003">SSA POMS RS 00207.003: How Remarriage Affects Widow(er)'s Benefits</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300210001">SSA POMS RS 00210.001: Requirements for the Lump-Sum Death Payment</a></li>
    <li><a href="https://www.ssa.gov/OP_Home/handbook/handbook.02/handbook-0203.html">Social Security Administration: SSA Handbook 203</a></li>
    <li><a href="https://www.ssa.gov/OP_Home/handbook/handbook.02/handbook-0206.html">Social Security Administration: SSA Handbook 206</a></li>
    <li><a href="https://www.ssa.gov/OP_Home/handbook/handbook.04/handbook-0428.html">Social Security Administration: SSA Handbook 428</a></li>
    <li><a href="https://www.ssa.gov/benefits/survivors/survivorchartred.html">Social Security Administration: What you could get from Survivor benefits</a></li>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/claiming.html">Social Security Administration: Filing Rules for Retirement and Spouses Benefits</a></li>
    <li><a href="https://www.ssa.gov/benefits/retirement/social-security-fairness-act.html">Social Security Administration: Social Security Fairness Act</a></li>
  </ul>

  <GuideFooter />
</div>

<style>
  .requirements-box {
    background-color: var(--color-amber-panel);
    border: 1px solid var(--color-orange-line);
    border-radius: 8px;
    padding: 20px;
    margin: 20px 0;
  }

  .requirements-box h3 {
    margin-top: 0;
    color: var(--color-orange-text);
  }

  .requirements-box h4 {
    color: var(--color-orange-text);
    margin-bottom: 0.5em;
  }

  .requirements-box ul {
    margin-top: 0.5em;
    margin-bottom: 1em;
  }

  .requirements-box ul:last-child {
    margin-bottom: 0;
  }

  .highlight-box {
    background-color: var(--color-panel);
    border-left: 4px solid var(--color-blue-line);
    padding: 15px;
    margin: 20px auto;
    border-radius: 4px;
    width: fit-content;
    max-width: 70%;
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

  .table-note {
    font-size: 0.9em;
    color: var(--color-text-muted);
    font-style: italic;
    margin-top: -10px;
    text-align: center;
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
