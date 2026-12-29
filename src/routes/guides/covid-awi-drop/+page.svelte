<script lang="ts">
import { guideDates } from '#lib/guide-dates.ts';
import { GuidesSchema } from '#lib/schema-org.ts';
import GuideFooter from '../guide-footer.svelte';
import GuideByline from '../GuideByline.svelte';
import InlineCTA from '../InlineCTA.svelte';

import HeroImage from './covid-19.jpg';
import CovidAimeImage from './covid-aime.jpg';
import CovidEarningsImage from './covid-earnings.jpg';
import CovidPiaImage from './covid-pia.jpg';
import CovidPia2Image from './covid-pia-2.jpg';
import type { SponsorCopy } from '#lib/sponsor.ts';

const sponsorCopy: SponsorCopy = {
  intro: "If you were born around 1960, you're close enough to filing that your actual record matters more than any forecast. You can go through it with a Social Security specialist at",
  outro: "to see where your benefit really lands.",
  bullets: [
    "They work from your indexed earnings as they stand, not from a projection of where the wage index might go.",
    "They also cover what this guide doesn't, like taxes, pensions, and health.",
    "The first call is free, and you pick the time.",
  ],
};

const title = 'Effect of Covid-19 on Social Security Benefits';
const description =
  'In 2020, a drop in the Average Wage Index was expected to cut the benefits of people born in 1960. The index rose instead. What a drop would have done.';
const { publishDate, updateDate } = guideDates('covid-awi-drop');

let schema: GuidesSchema = new GuidesSchema();
schema.url = 'https://ssa.tools/guides/covid-awi-drop'; // Corrected URL
schema.title = title;
schema.image = HeroImage;
schema.datePublished = publishDate.toISOString();
schema.dateModified = updateDate.toISOString();
schema.description = description; // Pass the description to the schema
schema.imageAlt = 'An image of a covid virus, artists rendition';
schema.tags = ['COVID-19', 'Social Security', 'Wage Index', 'Pandemic Impact'];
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
  <img class="hero" src={HeroImage} alt="Artist depiction of Covid-19 virus" />
  <GuideByline {publishDate} {updateDate} />
  <p>
    Reddit user <a href="https://www.reddit.com/user/jgatcomb/">jgatcomb</a>
    started an interesting thread about the
    <a
      href="https://www.reddit.com/r/financialindependence/comments/k4rlv8/91_permanent_reduction_in_social_security/"
    >
      impact of Covid-19 on Social Security recipients born in 1960
    </a>. In it, jgatcomb referred to a
    <a
      href="https://www.morningstar.com/news/marketwatch/20200912157/a-drop-in-social-securitys-average-wage-index-could-hurt-four-million-people"
    >
      morningstar article
    </a> suggesting that those born in 1960 will potentially have their benefits
    permanently reduced by 9.1%. How true is this? Let's use the SSA.Tools calculator
    to understand this better.
  </p>
  <br style:clear="both" />
  <p>
    <b>Update, December 2026:</b> The drop never happened. This guide was
    written in December 2020, before the 2020 wage index was known. When it was
    published in 2021, the index
    <a href="https://www.ssa.gov/oact/cola/AWI.html">rose 2.8%</a> from 2019,
    from $54,099.99 to $55,628.60, so people born in 1960 did not lose benefits
    this way. The rest of this page explains what would have happened if the
    index had fallen.
  </p>
  <p>We want to simulate a earner who:</p>
  <ul>
    <li>Has 35 years of average earnings records.</li>
    <li>Their last record will be 2020.</li>
    <li>They were born in 1960.</li>
  </ul>
  <p>
    I've created a data file with exactly this setup. You can try it for
    yourself by copying the entire file at
    <a href="/covidpaste.txt">covidpaste.txt</a> and then pasting it in to the
    text box on the <a href="/calculator">SSA.tools Calculator</a>. After doing
    so, select a birthday in 1960, but not Jan 1, because with Social Security
    law, you attain an age the day before your standard birthday.
  </p>
  <p>The resulting earnings table will look like this:</p>
  <img class="screenshot"
    src={CovidEarningsImage}
    style:margin="2em auto 2em auto"
    style:display="block"
    style:border="1px solid"
    alt="Earnings table screenshot"
  />
  <p>
    From this table, Social Security will
    <a href="https://www.ssa.gov/oact/progdata/retirebenefit1.html"
      >calculate your AIME</a
    > or Average Indexed
    Monthly Earnings. If you have 35 vaules, it's really just the average of all
    of the values in the "Indexed Earnings" column divided by 12 to get from
    annual to monthly. The calculation is a little further down the page:
  </p>
  <img class="screenshot"
    src={CovidAimeImage}
    style:margin="2em auto 2em auto"
    style:display="block"
    style:border="1px solid"
    alt="AIME calculation resulting in $4,375"
  />
  <p>
    At this point, we can start to think about how Covid-19 might affect the
    AIME calculation for this 1960-born earner. The key is the "Multiplier"
    collumn in the earnings table. The ssa.tools calculator doesn't currently
    explain where these multipliers come from, since the user has no control
    over them, but I will attempt to do so now.
  </p>
  <p>
    These multipliers are only estimates until a person turns 62. In the year
    one turns 62, the
    <a href="https://www.ssa.gov/oact/cola/awifactors.html"
      >final multipliers are calculated</a
    > for all years up to and
    including age 60. All later years, the multiplier will always be 1.0. For
    the years up to and including age 60, the multipler for a given year will be
    the Average Wage Index (AWI) in the year you turned 60 divided by the AWI of
    the multiplier year. So, for someone who turns 60 in year 2020:
  </p>

  <table style:margin="auto">
    <tbody>
      <tr>
        <td rowspan="2" style:padding="6px" style:text-align="center"
          >Multiplier (year X) =</td
        >
        <td
          style:border-bottom="1px solid"
          style:padding="6px"
          style:text-align="center">AWI (year 2020)</td
        >
      </tr>
      <tr>
        <td style:padding="6px" style:text-align="center">AWI (year X)</td>
      </tr>
    </tbody>
  </table>
  <p>
    We can then multiply this by Taxed Earnings to see how AWI affects the
    Indexed Earnings in each year:
  </p>
  <table style:margin="auto">
    <tbody>
      <tr>
        <td rowspan="2" style:padding="6px" style:text-align="center"
          >Indexed Earnings (year X) =</td
        >
        <td
          style:border-bottom="1px solid"
          style:padding="6px"
          style:text-align="center"
          >Taxed Earnings (year X) x
          <b>AWI (year 2020)</b>
        </td>
      </tr>
      <tr>
        <td style:padding="6px" style:text-align="center">AWI (year X)</td>
      </tr>
    </tbody>
  </table>
  <p>
    We can also see why calculations are made 2-years "late". The AWI for a
    given year is
    <a href="https://www.ssa.gov/oact/cola/awidevelop.html"
      >not known until taxes are filed</a
    > the following year. So the AWI
    for 2020 won't be known until late in 2021. By the start of 2022, we will
    know the AWI correctly.
  </p>
  <p>
    Typically multipliers only increase every year, because typically
    <a href="https://www.ssa.gov/oact/cola/AWI.html">AWI only increases</a>
    every year, but this is not guaranteed. In fact, you can see the
    2008 multiplier is slightly lower than the 2009 multiplier (1.31 vs 1.33)
    because of the 2008 recession.
  </p>
  <InlineCTA type="sponsor" {sponsorCopy} />

  <p>
    How does Covid-19 factor into this? If the AWI (year 2020) is reduced by
    9.1% for example, then <u>every</u> Indexed Earnings value is also reduced
    by 9.1%. If <u>every</u> Indexed Earnings value is reduced by 9.1%, then the
    AIME is also reduced by 9.1% since it is just an average of the top 35 years
    of Indexed Earnings values.
  </p>
  <p>
    The morningstar article suggest that AWI could be 9.1% less than expected
    (or 5.9% less than 2019 depending on what you are comparing it to). This is
    based on the
    <a href="https://www.ssa.gov/oact/TR/2020/index.html"
      >Social Security Trustees report</a
    >, so it is probably a good
    estimate.
  </p>
  <p>
    The number one really cares about is the Primary Insurance Amount (PIA), not
    AIME, since PIA is the number that benefits are based on. However, since the
    <a href="https://www.ssa.gov/oact/cola/bendpoints.html"
      >bend points in the PIA formula</a
    > are also adjusted by AWI, the effect on PIA
    is also very close to the same as on AIME. The calculator provides no easy
    means for manually modifying bend points to demonstrate easily, but we can
    do so manually for this example.
  </p>
  <p>
    First, let's see what the calculator predicts as the PIA if there was not a
    covid related drop:
  </p>
  <img class="screenshot"
    src={CovidPiaImage}
    style:margin="2em auto 2em auto"
    style:display="block"
    style:border="1px solid"
    alt="PIA without covid, predicted at $1,977.60"
  />

  <p>
    Next, adjust both the AIME and the bendpoints downward by 9.1%:
    <img class="screenshot"
      src={CovidPia2Image}
      style:margin="2em auto 2em auto"
      style:display="block"
      style:border="1px solid"
      alt="PIA with covid, predicted at $1,798.40"
    />
    Going from $1,977.60 to $1,798.40 is a 9.06% drop, very similar to the 9.1% number
    we started with. In conclusion, a significant drop in AWI in a single year can
    have an similarly outsized effect on the Social Security benefits for those who
    turn 60 in that year. In the
    <a href="https://www.ssa.gov/oact/cola/AWI.html"
      >history of the Social Security program</a
    >, there has
    never been such a large drop in AWI from one year to the next, and Covid did
    not cause one either.
  </p>

  <h2>Additional Resources</h2>

  <ul>
    <li>
      <a href="https://www.ssa.gov/oact/cola/awifactors.html"
        >Social Security Administration: Indexing Factors for Earnings</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/oact/progdata/retirebenefit1.html"
        >Social Security Administration: Social Security Retirement Benefit
        Calculation</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/oact/cola/awidevelop.html"
        >Social Security Administration: Average Wage Index (AWI)</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/oact/cola/AWI.html"
        >Social Security Administration: National Average Wage Index</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/oact/TR/2020/index.html"
        >Social Security Administration: The 2020 OASDI Trustees Report</a
      >
    </li>
    <li>
      <a href="https://www.ssa.gov/oact/cola/bendpoints.html"
        >Social Security Administration: Benefit Formula Bend Points</a
      >
    </li>
  </ul>

  <GuideFooter />
</div>
