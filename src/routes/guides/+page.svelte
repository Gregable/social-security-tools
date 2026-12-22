<script lang="ts">
import { type GuideSlug, guideDates } from '#lib/guide-dates.ts';
import { renderWebsiteSocialMeta } from '#lib/schema-org.ts';

const pageTitle = 'Social Security Guides & Resources - SSA.tools';
const pageDescription =
  'Explore comprehensive guides on Social Security benefits, eligibility, taxes, and retirement planning. Find answers to common questions and understand how Social Security works.';
const pageUrl = 'https://ssa.tools/guides';
const pageImageAlt = 'Social Security guides and educational resources';

const postDateFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function postDate(slug: GuideSlug): string {
  return postDateFormat.format(guideDates(slug).publishDate);
}
</script>

<svelte:head>
  <title>{pageTitle}</title>
  <meta name="description" content={pageDescription} />
  <link rel="canonical" href={pageUrl} />

  <!-- Open Graph / Social Meta Tags -->
  {@html renderWebsiteSocialMeta({
    url: pageUrl,
    title: pageTitle,
    description: pageDescription,
    imageAlt: pageImageAlt,
  })}
</svelte:head>

<main>
  <div>
    <h1>Social Security Guides</h1>
    <ul class="guides">
      <li>
        <span class="postdate">{postDate('switch-to-spousal-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/switch-to-spousal-benefits">
            Can You Claim Your Own Social Security at 62 and Switch to
            Spousal Benefits Later?
          </a>
        </h3>
        <p class="description">
          If your spouse has not filed yet, you can claim your own benefit
          first, and a spousal benefit can be added when they do. Which changes
          are allowed, what the total comes to, and what to do when your
          spouse files.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('withdraw-or-suspend-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/withdraw-or-suspend-benefits">
            Withdrawing or Suspending Social Security Retirement Benefits
            After You Have Claimed
          </a>
        </h3>
        <p class="description">
          Within 12 months of claiming you can withdraw the application by
          repaying what you received. From full retirement age to 70 you can
          suspend the benefit to earn delayed credits. The rules for each,
          what they cost, and worked examples.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('claiming-age-clarity-act')}</span>
        <h3 class="posttitle">
          <a href="/guides/claiming-age-clarity-act">
            Claiming Age Clarity Act: New Names for Ages 62, Full Retirement
            Age, and 70
          </a>
        </h3>
        <p class="description">
          A new law renames Social Security's claiming ages: the minimum,
          standard, and maximum monthly benefit age. What the new terms mean,
          what stays the same, and when Social Security switches.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('government-pension-offset')}</span>
        <h3 class="posttitle">
          <a href="/guides/government-pension-offset">
            Government Pension Offset (GPO) Repeal: Spousal and Survivor
            Back Pay You May Still Be Owed
          </a>
        </h3>
        <p class="description">
          If GPO cut your spousal or survivor benefit to $0, the Social
          Security Fairness Act may owe you every month from January 2024. If
          you never applied, back pay is limited. Who is owed what, a worked
          example, and what to do now.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('remarriage')}</span>
        <h3 class="posttitle">
          <a href="/guides/remarriage">
            How Remarriage Affects Social Security Benefits: What Ends, What
            Continues, and the Age 60 Rule
          </a>
        </h3>
        <p class="description">
          Remarrying can end benefits paid on a former spouse's record, and
          before 60 it blocks survivor benefits on a late spouse. Which
          benefits are affected, the exceptions, what the new marriage adds,
          and two worked examples.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('retroactive-retirement-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/retroactive-retirement-benefits">
            Retroactive Social Security Retirement Benefits: Six Months of
            Back Pay, and What It Costs
          </a>
        </h3>
        <p class="description">
          Filing after full retirement age lets you ask for up to six months
          of back pay, at the price of a permanently smaller check. How the
          six-month rule works, the payback age for each filing age, why the
          months after 70 are free, and what a surviving spouse inherits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('benefit-estimate-differences')}</span>
        <h3 class="posttitle">
          <a href="/guides/benefit-estimate-differences">
            Why Your Social Security Benefit Doesn't Match the Estimate
          </a>
        </h3>
        <p class="description">
          The Statement, the agent, and the deposit can all show different
          numbers. Assumed future earnings, cost-of-living adjustments since
          62, Medicare premiums, delayed credits paid in January, spousal
          benefits, the earnings test, and errors in your record, with worked
          examples and how to check your own figure.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('break-even-age')}</span>
        <h3 class="posttitle">
          <a href="/guides/break-even-age">
            Social Security Break-Even Age: Claiming at 62 vs 67 vs 70
          </a>
        </h3>
        <p class="description">
          How long you have to live for a later claim to pay off. The
          break-even ages for 62 vs 67, 62 vs 70, and 67 vs 70, a table for
          every claiming year, how the arithmetic works, and the survivor,
          longevity, and investment factors it leaves out.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('child-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/child-benefits">
            Social Security Benefits for Children When a Parent Retires: Who
            Qualifies, How Much, and Whether to Claim Early
          </a>
        </h3>
        <p class="description">
          Each child under 18 can collect up to half a retired parent's full
          benefit, and a spouse caring for them can too. How the family
          maximum caps the total, what claiming at 62 for the children costs
          and earns, when benefits end, and how to apply.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('working-past-full-retirement-age')}</span>
        <h3 class="posttitle">
          <a href="/guides/working-past-full-retirement-age">
            Working Past Full Retirement Age: Will Your Social Security
            Benefit Go Up?
          </a>
        </h3>
        <p class="description">
          The two ways working at or after full retirement age raises your
          benefit, how much one more year is worth for different work
          histories, when the automatic recalculation shows up in your check,
          and why the earnings test no longer applies.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('retroactive-survivor-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/retroactive-survivor-benefits">
            Retroactive Survivor Benefits: How Far Back Social Security Pays
          </a>
        </h3>
        <p class="description">
          How many months of back pay a widow or widower can receive after
          applying late, the three exceptions for those under full retirement
          age, how a phone call protects your filing date, and the two-year
          deadline for the lump-sum death payment.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('cola')}</span>
        <h3 class="posttitle">
          <a href="/guides/cola">
            Social Security COLA: How the Annual Increase Works
          </a>
        </h3>
        <p class="description">
          How the cost-of-living adjustment is calculated from the CPI-W, when
          it reaches your check, why you receive it even before you file, the
          full history since 1975, and what else changes each January.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('spousal-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/spousal-benefits">
            Social Security Spousal Benefits: Eligibility, How Much You Get,
            and When to Claim
          </a>
        </h3>
        <p class="description">
          Who qualifies for benefits on a spouse's record, why the 50% rule is
          based on the PIA rather than the actual check, how claiming age
          reduces the amount, and what happens if you never worked.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('strategy-vs-opensocialsecurity')}</span>
        <h3 class="posttitle">
          <a href="/guides/strategy-vs-opensocialsecurity">
            SSA.tools vs OpenSocialSecurity
          </a>
        </h3>
        <p class="description">
          If both tools recommend different optimal filing dates, why? A look
          at the mortality, trust-fund, and rounding choices that drive the
          differences, and why the lifetime dollar impact is usually well
          under 1%.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('delayed-retirement-credits')}</span>
        <h3 class="posttitle">
          <a href="/guides/delayed-retirement-credits">
            Delayed Retirement Credits: How Waiting Past Full Retirement Age
            Increases Your Benefit
          </a>
        </h3>
        <p class="description">
          Learn how Delayed Retirement Credits increase your Social Security
          benefit by 8% per year for each year you wait past Full Retirement
          Age, up to age 70. Includes the month-by-month calculation,
          survivor benefit rules, and COLA interactions.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('state-taxes')}</span>
        <h3 class="posttitle">
          <a href="/guides/state-taxes">
            State Taxes on Social Security Benefits: Which States Tax Your
            Benefits?
          </a>
        </h3>
        <p class="description">
          Most states don't tax Social Security benefits. Learn which 8 states
          still tax benefits in 2026, exemption thresholds, recent changes, and
          planning strategies.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('projectionlab-review')}</span>
        <h3 class="posttitle">
          <a href="/guides/projectionlab-review">
            ProjectionLab Review and Coupon Code: Retirement Planning Beyond Social Security
          </a>
        </h3>
        <p class="description">
          A review of ProjectionLab, a retirement planning tool that
          complements Social Security calculators like SSA.tools. Covers
          features, pricing, pros and cons, and an exclusive discount code.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('senior-tax-deduction')}</span>
        <h3 class="posttitle">
          <a href="/guides/senior-tax-deduction">
            The New Senior Tax Deduction: What It Means for Social Security
            Recipients
          </a>
        </h3>
        <p class="description">
          The One Big Beautiful Bill Act created a new $6,000 tax
          deduction for seniors 65+. Learn who qualifies, income phase-outs,
          how it interacts with Social Security benefit taxation, and planning
          strategies for 2025-2028.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('earnings-test')}</span>
        <h3 class="posttitle">
          <a href="/guides/earnings-test">
            Working While Receiving Social Security: The Earnings Test Explained
          </a>
        </h3>
        <p class="description">
          Can you work while collecting Social Security? Learn about the
          earnings test, 2026 and 2027 income limits, how benefits are reduced
          if you earn too much, and why withheld benefits are returned to you
          at full retirement age.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('survivor-benefits')}</span>
        <h3 class="posttitle">
          <a href="/guides/survivor-benefits"
            >Social Security Survivor Benefits</a
          >
        </h3>
        <p class="description">
          Learn about Social Security survivor benefits for widows, widowers,
          and children. Understand eligibility at age 60, benefit amounts up to
          100% of your spouse's benefit, and strategic claiming options.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('divorced-spouse')}</span>
        <h3 class="posttitle">
          <a href="/guides/divorced-spouse"
            >Social Security Benefits for Divorced Spouses</a
          >
        </h3>
        <p class="description">
          Can you collect Social Security from your ex-spouse? Learn the divorced
          spouse benefit rules, including the 10-year marriage requirement, how
          much you can receive (up to 50% of your ex's benefit), and whether your
          ex needs to know or consent.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('nra')}</span>
        <h3 class="posttitle">
          <a href="/guides/nra">Normal Retirement Age (NRA)</a>
        </h3>
        <p class="description">
          Learn about Normal Retirement Age (NRA), also called Full Retirement
          Age (FRA), how it varies by birth year from 65 to 67, and why it
          matters for calculating your Social Security benefits. Understand how
          filing before or after NRA affects your monthly payment.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('wep')}</span>
        <h3 class="posttitle">
          <a href="/guides/wep">Windfall Elimination Provision (WEP)</a>
        </h3>
        <p class="description">
          For 42 years, the Windfall Elimination Provision reduced Social
          Security benefits for teachers, firefighters, and other public
          servants. Learn what WEP was, who it affected, and why it no longer
          applies after the Social Security Fairness Act.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('integrations')}</span>
        <h3 class="posttitle">
          <a href="/guides/integrations">Third-Party Integrations</a>
        </h3>
        <p class="description">
          Learn about third-party tools that integrate with SSA.tools to provide
          enhanced retirement planning capabilities. Discover how to connect
          your Social Security data with other financial planning platforms.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('url-parameters')}</span>
        <h3 class="posttitle">
          <a href="/guides/url-parameters"
            >Sharing Social Security Scenarios with URL Parameters</a
          >
        </h3>
        <p class="description">
          Learn how to use URL parameters to link directly to the SSA.tools
          calculator with preloaded scenarios. Perfect for financial advisors,
          educators, or sharing examples with family and friends. Create
          shareable links with specific Primary Insurance Amounts and
          birthdates.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('government-shutdown')}</span>
        <h3 class="posttitle">
          <a href="/guides/government-shutdown"
            >How Government Shutdowns Affect Social Security</a
          >
        </h3>
        <p class="description">
          Government shutdowns never stop Social Security payments, but they
          severely disrupt services. Learn what continues, what stops, and how
          to protect yourself during funding gaps. Covers the 43-day shutdown of
          2025 and when current funding runs out.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('aime')}</span>
        <h3 class="posttitle">
          <a href="/guides/aime">Averaged Indexed Monthly Earnings (AIME)</a>
        </h3>
        <p class="description">
          Understanding how Social Security calculates your Averaged Indexed
          Monthly Earnings (AIME) and its impact on your benefits. Learn about
          the three-step process, common misconceptions, and strategies to
          maximize your AIME.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('pia')}</span>
        <h3 class="posttitle">
          <a href="/guides/pia">Primary Insurance Amount (PIA)</a>
        </h3>
        <p class="description">
          Learn how Social Security calculates your Primary Insurance Amount
          (PIA) using bendpoints, the implications of earning more money late in
          your career, and how PIA forms the foundation of all Social Security
          benefits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('mortality')}</span>
        <h3 class="posttitle">
          <a href="/guides/mortality">
            Mortality Tables and Health Adjustments
          </a>
        </h3>
        <p class="description">
          How SSA cohort life tables are used in benefit strategy calculations,
          how death probabilities are derived, gender blending, and how the
          health multiplier adjusts mortality estimates for your personal
          situation.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('25k-income')}</span>
        <h3 class="posttitle">
          How much Social Security will I get based on my income?
        </h3>
        <p class="description">
          A series of guides estimating your Social Security benefits based on
          different annual income levels.
        </p>
        <ul>
          <li><a href="/guides/25k-income">If you make $25,000 / year</a></li>
          <li><a href="/guides/40k-income">If you make $40,000 / year</a></li>
          <li><a href="/guides/60k-income">If you make $60,000 / year</a></li>
          <li><a href="/guides/80k-income">If you make $80,000 / year</a></li>
          <li><a href="/guides/100k-income">If you make $100,000 / year</a></li>
        </ul>
      </li>

      <li>
        <span class="postdate">{postDate('agency-changes')}</span>
        <h3 class="posttitle">
          <a href="/guides/agency-changes"
            >Navigating Social Security During Administrative Changes</a
          >
        </h3>
        <p class="description">
          If you've tried to access Social Security services recently, you may
          have encountered longer wait times, website outages, or difficulty
          reaching representatives. These challenges are not coincidental but
          stem from significant administrative changes implemented by the Trump
          administration in 2025.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('privacy')}</span>
        <h3 class="posttitle">
          <a href="/guides/privacy">Privacy & Security</a>
        </h3>
        <p class="description">
          SSA.tools is designed with privacy as a core principle. Learn how your
          Social Security earnings data never leaves your computer. All
          calculations happen entirely in your browser with no server storage.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('work-credits')}</span>
        <h3 class="posttitle">
          <a href="/guides/work-credits">Social Security Work Credits</a>
        </h3>
        <p class="description">
          Social Security work credits determine your eligibility for benefits.
          This guide explains how these credits are earned throughout your
          working life and the number required to qualify for retirement,
          disability, and survivor benefits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('delayed-january-bump')}</span>
        <h3 class="posttitle">
          <a href="/guides/delayed-january-bump">
            Bump in delayed benefits after January
          </a>
        </h3>
        <p class="description">
          If you delay claiming Social Security benefits past your Normal
          Retirement Age, you earn delayed retirement credits. This guide
          explains a specific nuance: a small portion of these credits may be
          delayed until the January following the year you become eligible,
          impacting your initial payments.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('earnings-record-paste')}</span>
        <h3 class="posttitle">
          <a href="/guides/earnings-record-paste"
            >Possible causes of Parsing Errors
          </a>
        </h3>
        <p class="description">
          SSA.tools relies on accurate parsing of your earnings record from the
          Social Security Administration's website. If your earnings data isn't
          loading correctly, this guide identifies common reasons for parsing
          errors and provides troubleshooting tips to help you resolve them.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('spousal-benefit-filing-date')}</span>
        <h3 class="posttitle">
          <a href="/guides/spousal-benefit-filing-date"
            >Deep look at Spousal Benefits and Filing Dates
          </a>
        </h3>
        <p class="description">
          Spousal Benefits are sometimes commonly misunderstood to be equal to
          half of the other spouse's benefit. This guide takes a deep dive into
          how spousal benefits are calculated and how different filing dates can
          affect the final benefit calculation in confusing ways.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('filing-date-chart')}</span>
        <h3 class="posttitle">
          <a href="/guides/filing-date-chart">Navigate the Filing Date Chart</a>
        </h3>
        <p class="description">
          The SSA.tools calculator features a detailed chart illustrating how
          different Social Security filing dates impact your benefit amount.
          This guide demystifies the chart, helping you interpret its data to
          make informed decisions about when to claim your benefits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('will-social-security-run-out')}</span>
        <h3 class="posttitle">
          <a href="/guides/will-social-security-run-out">
            Will Social Security Run Out?
          </a>
        </h3>
        <p class="description">
          And what happens if it does? Learn more about the Social Security
          Trust Fund, how it's slowly running out, and how what happens next
          could affect your benefits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('federal-taxes')}</span>
        <h3 class="posttitle">
          <a href="/guides/federal-taxes">
            Federal Taxation of Social Security Benefits
          </a>
        </h3>
        <p class="description">
          How much of your Social Security is taxable: the provisional income
          formula and thresholds, a calculator for your own numbers, the tax
          torpedo, and withholding with Form W-4V.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('international-agreements')}</span>
        <h3 class="posttitle">
          <a href="/guides/international-agreements">
            International Agreements
          </a>
        </h3>
        <p class="description">
          Working abroad can impact your Social Security benefits. This guide
          explains how international agreements, known as Totalization
          Agreements, coordinate Social Security coverage and benefits between
          the U.S. and other countries, helping you understand your eligibility.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('1st-and-2nd-of-month')}</span>
        <h3 class="posttitle">
          <a href="/guides/1st-and-2nd-of-month">
            Rules for those born on the 1st or 2nd of the month
          </a>
        </h3>
        <p class="description">
          Social Security rules can sometimes have surprising details. This
          guide explains a specific regulation that affects individuals born on
          the 1st or 2nd day of the month, potentially impacting their
          eligibility for benefits or the timing of their payments.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('indexing-factors')}</span>
        <h3 class="posttitle">
          <a href="/guides/indexing-factors">
            Social Security Wage Indexing: How Your Earnings Are Adjusted
          </a>
        </h3>
        <p class="description">
          Learn how Social Security uses wage indexing to adjust your earnings
          for inflation. Understand indexing factors, the AWI formula, and why
          your benefit is shown in today's dollars.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('covid-awi-drop')}</span>
        <h3 class="posttitle">
          <a href="/guides/covid-awi-drop">
            Effect of Covid-19 on Social Security Benefits
          </a>
        </h3>
        <p class="description">
          The Average Wage Index (AWI) plays a crucial role in calculating
          Social Security benefits. In 2020, a drop in the AWI was expected to
          cut the benefits of people born in 1960. The AWI rose instead. This
          guide explains what a drop would have done.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('earnings-cap')}</span>
        <h3 class="posttitle">
          <a href="/guides/earnings-cap">Earnings Caps</a>
        </h3>
        <p class="description">
          Social Security applies an annual earnings cap, meaning income above a
          certain threshold is not subject to Social Security taxes and does not
          count towards your benefit calculation. This guide explains how these
          earnings caps work, their historical changes, and their impact on your
          Social Security benefits.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('maximum')}</span>
        <h3 class="posttitle">
          <a href="/guides/maximum">Maximum Benefits </a>
        </h3>
        <p class="description">
          Curious about the highest possible Social Security benefit? This guide
          explains the factors that determine the maximum monthly payment,
          including your earnings history and the age at which you claim
          benefits, providing insight into the upper limits of Social Security.
        </p>
      </li>

      <li>
        <span class="postdate">{postDate('inflation')}</span>
        <h3 class="posttitle">
          <a href="/guides/inflation">
            How Inflation Affects Your Social Security Benefits: AWI and COLA Explained
          </a>
        </h3>
        <p class="description">
          Discover how Social Security protects your benefits from inflation
          through wage indexing (AWI) during your working years and Cost of
          Living Adjustments (COLA) after retirement.
        </p>
      </li>
    </ul>
  </div>
</main>

<style>
  main {
    max-width: 1080px;
    margin: 0 auto;
  }
  p.description {
    text-align: justify;
    margin: 0 0 0 1em;
  }
  ul.guides {
    padding: 0 2em;
    margin: 0 auto;
  }
  ul.guides > li {
    list-style-type: none;
    margin-bottom: 2em; /* Add space between list items */
  }
  ul.guides > li > span.postdate {
    float: right;
    color: #666;
    font-size: 0.9em;
    margin-left: 30px;
    vertical-align: text-top;
  }
  ul.guides > li > p {
    font-size: 1.4em;
  }

  @media (max-width: 768px) {
    main {
      padding: 0 1em; /* Add padding to main for consistent spacing */
    }
    p.description {
      text-align: left; /* Remove justify on mobile */
      margin: 0; /* Adjust margin for better mobile spacing */
    }
    ul.guides > li > p {
      font-size: 1.1em; /* Smaller font size for descriptions on mobile */
    }
    ul.guides > li > span.postdate {
      float: none; /* Remove float on mobile */
      display: block; /* Make it a block element */
      margin-left: 0; /* Remove left margin */
      text-align: left; /* Align to left */
      font-size: 0.8em; /* Slightly smaller postdate */
      margin-bottom: 0.5em; /* Add space below postdate */
    }
    ul.guides {
      padding: 0; /* Remove padding from ul.guides as main now has it */
    }
    ul.guides > li > h3.posttitle {
      margin-top: 0.5em; /* Add space above heading */
    }
  }
</style>
