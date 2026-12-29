<script lang="ts">
import { guideDates } from '#lib/guide-dates.ts';
import { GuidesSchema } from '#lib/schema-org.ts';
import GuideFooter from '../guide-footer.svelte';
import GuideByline from '../GuideByline.svelte';
import InlineCTA from '../InlineCTA.svelte';

import HeroImage from './delayed-bump.png';

const title = 'Bump in delayed Social Security benefits after January';
const description =
  'For those starting benefits after Normal Retirement Age, there is a small delay in some of the delayed credits until the following January, or age 70 if that is sooner.';
const { publishDate, updateDate } = guideDates('delayed-january-bump');

let schema: GuidesSchema = new GuidesSchema();
schema.url = 'https://ssa.tools/guides/delayed-january-bump';
schema.title = title;
schema.image = HeroImage;
schema.datePublished = publishDate.toISOString();
schema.dateModified = updateDate.toISOString();
schema.description = description; // Pass the description to the schema
schema.imageAlt =
  'Laptop with piggybank representing Social Security delayed retirement credits';
schema.tags = [
  'Delayed Retirement Credits',
  'Social Security',
  'January Bump',
  'DRC',
];
</script>

<svelte:head>
  <title>{title} | SSA.tools</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={schema.url} />
  {@html schema.render()}
  {@html schema.renderSocialMeta()}
</svelte:head>

<div class="guide-page">
  <h1>{title}</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    When using the ssa.tools calculator, you may have noticed a small notch or
    bump in the income chart when choosing a benefits start date later than the
    Normal Retirement Age. Here's an example of what this might look like for
    someone retiring at the age of 68 and 5 months. Initially, the recipient's
    benefit is $2,258 / mo but in the following January it jumps to $2,392 / mo:
  </p>

  <img class="screenshot"
    src={HeroImage}
    width="285"
    height="503"
    style:margin="40px auto"
    style:display="block"
    style:border="1px solid"
    alt="Screenshot of benefit chart showing a bump in January"
  />

  <p>If this is not a bug, what's going on?</p>

  <p>
    When someone chooses to delay collecting social security past the Normal
    Retirement Age, they earn delayed credits that
    <a href="https://www.ssa.gov/oact/ProgData/ar_drc.html">increase their benefit by 8% per year (0.67% per month)</a>
    in exchange for waiting a little longer.
  </p>

  <p>
    However, due to a little known quirk in the way the credits work, your
    benefit only includes the credits you earned
    <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615690">through the end of the previous calendar year</a>.
  </p>

  <p>
    In the example image above, the recipient began their benefit in November
    2018, so initially the benefit included only the 19 months of credits earned
    through the end of 2017. The additional 10 months of delayed credits were in
    2018 and are not yet credited to the recipient. In Jan 2019, those credits
    kick in and the additional bump in benefits does as well.
  </p>

  <p>
    If you turn 70 before that January, the bump comes sooner:
    <a href="https://www.law.cornell.edu/uscode/text/42/402">all of your credits count from the month you turn 70</a>.
    For example, someone who turns 70 in July and starts benefits in June has
    earned credits for January through May of that year. Those are added in July
    instead of the following January.
  </p>

  <InlineCTA type="calculator" />

  <p>There are a few cases where this bump does not appear:</p>

  <ol>
    <li>
      <u>Early Benefit Reductions</u>: This rule only affects credits from
      delaying after Normal Retirement age, it does not affect
      <a href="https://www.ssa.gov/benefits/retirement/planner/agereduction.html">reductions from starting benefits early</a>.
    </li>
    <li>
      <u>Age 70</u>: If the recipient starts the benefit at age 70, even if that
      is in the middle of the year, the <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615690">full credits are applied</a>.
    </li>
    <li>
      <u>Spousal Benefits</u>:
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0300202001">Spousal benefits do not grow with the worker's delayed credits</a>,
      so the worker's increase does not change them. Your own delayed
      credits do count: when they raise your own benefit,
      <a href="https://secure.ssa.gov/poms.nsf/lnx/0300615694">your spousal benefit goes down by the same amount</a>,
      to no less than $0.
    </li>
  </ol>

  <p>
    This is not related to Cost of living adjustments (COLA). COLA is also
    applied in January, but in addition to this rule.
  </p>

  <h2>ssa.gov reference</h2>
  <p>
    <a
      href="https://www.ssa.gov/benefits/retirement/planner/delayret.html"
      target="_blank">ssa.gov</a
    > has this to say about delayed credits:
  </p>
  <blockquote>
    <p>
      If you retire before age 70, some of your delayed retirement credits will
      not be applied until the January after you start receiving benefits.
    </p>
    <p>
      For example, if you reach your full retirement age (67) in June, you may
      plan to wait until your 69th birthday to start your retirement benefits.
      Your initial benefit amount will reflect delayed retirement credits earned
      from your full retirement age through the year before your 69th birthday.
      In January of the following calendar year, your benefit will increase for
      the credits earned in the year of your 69th birthday.
    </p>
  </blockquote>
  <p>
    That summary does not mention that the credits are added sooner if you turn
    70 before that January.
  </p>
  <h2>Additional Resources</h2>

  <ul>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/delayret.html">Social Security Administration: Delayed Retirement Credits</a></li>
    <li><a href="https://www.ssa.gov/oact/ProgData/ar_drc.html">Social Security Administration: Early or Delayed Retirement</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300615690">SSA POMS RS 00615.690: Delayed Retirement Credits</a></li>
    <li><a href="https://www.ssa.gov/benefits/retirement/planner/agereduction.html">Social Security Administration: Retirement Age and Benefit Reduction</a></li>
    <li><a href="https://secure.ssa.gov/poms.nsf/lnx/0300202001">SSA POMS RS 00202.001: Definitions and Requirements for Spouse Benefits</a></li>
  </ul>

  <GuideFooter />
</div>
