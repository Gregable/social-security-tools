<script lang="ts">
import { guideDates } from '#lib/guide-dates.ts';
import { GuidesSchema } from '#lib/schema-org.ts';
import GuideFooter from '../guide-footer.svelte';
import GuideByline from '../GuideByline.svelte';
import InlineCTA from '../InlineCTA.svelte';
import HeroImage from './hero.png';
import type { SponsorCopy } from '#lib/sponsor.ts';

const sponsorCopy: SponsorCopy = {
  intro: "Longer waits and in-person identity checks make small mistakes expensive to fix. You can get help from a Social Security specialist at",
  outro: "before you take this on yourself.",
  bullets: [
    "They deal with SSA regularly and know which requests still need a field office visit and which do not.",
    "Getting an application right the first time matters more when corrections take months.",
    "The first call is free, and you pick the time.",
  ],
};

const title = 'Navigating Social Security During Administrative Changes';
const description =
  "If you've tried to access Social Security services recently, you may have encountered longer wait times, website outages, or difficulty reaching representatives.";
const { publishDate, updateDate } = guideDates('agency-changes');

let schema: GuidesSchema = new GuidesSchema();
schema.url = 'https://ssa.tools/guides/agency-changes';
schema.title = title;
schema.image = HeroImage;
schema.datePublished = publishDate.toISOString();
schema.dateModified = updateDate.toISOString();
schema.description = description; // Pass the description to the schema
schema.imageAlt =
  'A lighthouse on a rocky island with small empty boats on the water';
schema.tags = [
  'SSA',
  'Social Security Administration',
  'Agency Changes',
  'Government',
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

  <figure class="hero-image">
    <img
      src={HeroImage}
      width="512"
      height="512"
      alt="A lighthouse on a rocky island with small empty boats on the water"
    />
  </figure>

  <p>
    If you've tried to access Social Security services recently, you may have
    encountered longer wait times, website outages, or difficulty reaching
    representatives. These challenges are not coincidental but stem from
    significant administrative changes implemented by the Trump administration
    in 2025, particularly through the Department of Government Efficiency (DOGE),
    then led by Elon Musk.
  </p>

  <p>
    In 2025, the Social Security Administration (SSA) underwent
    substantial restructuring, including <a
      href="https://www.washingtonpost.com/politics/2025/04/04/social-security-layoffs-trump-musk/"
      >staff reductions of approximately 7,000 employees</a
    > (about 12% of its workforce). By the end of September 2026, SSA had <a
      href="https://www.ssa.gov/agency/assets/materials/fy-2026-year-in-review.pdf"
      >48,530 full-time permanent employees</a
    >, down from 56,645 two years earlier.
    These changes have created challenges for the 73 million Americans who rely on
    Social Security benefits.
  </p>

  <h2>How Recent Changes May Affect You</h2>

  <h3>1. Longer Wait Times and Reduced Service Availability</h3>
  <p>
    Service was severely disrupted in the spring of 2025. As of December 2026,
    SSA reports shorter phone waits, but it still has fewer employees than
    before:
  </p>
  <ul>
    <li>
      <b>Phone Services:</b> In March 2025, average wait times rose to
      <a
        href="https://www.washingtonpost.com/politics/2025/03/25/social-security-phones-doge-cuts/"
        >80-120 minutes</a
      >, with some callers reporting being on hold for four to five hours. SSA
      reports an
      <a
        href="https://www.ssa.gov/agency/assets/materials/fy-2026-year-in-review.pdf"
        >average of 5.6 minutes</a
      > for the 12 months ending September 2026. That average
      <a
        href="https://www.ssa.gov/finance/2026/The%20Social%20Security%20Administration%E2%80%99s%20Major%20Management%20and%20Performance%20Challenges%20During%20Fiscal%20Year%202026.pdf"
        >counts callers who accept the first offer of a callback as having no
        wait</a
      >. SSA's inspector general found that callers who stayed on hold
      <a href="https://oig.ssa.gov/~assets/uploads/032517.pdf"
        >waited about 100 minutes on average in January 2025 and 19 minutes in
        September 2025</a
      >.
    </li>
    <li>
      <b>Website Access:</b> In March and April 2025, the SSA website
      <a
        href="https://www.washingtonpost.com/politics/2025/04/07/social-security-website-crashes-musk-trump/"
        >crashed repeatedly</a
      >, with outages lasting from 20 minutes to nearly a day. Many users also
      reported difficulty logging in or accessing their account information.
    </li>
    <li>
      <b>Field Office Visits:</b> In 2025, SSA reduced its regional offices from
      10 to 4 and made
      <a
        href="https://www.npr.org/2025/04/26/nx-s1-5368480/social-security-workforce-cuts"
        >staffing cuts at local offices</a
      >. Some offices lost
      <a
        href="https://www.washingtonpost.com/politics/2025/04/04/social-security-layoffs-trump-musk/"
        >25-50% of their staff</a
      >. At the end of September 2026, field offices had
      <a
        href="https://www.ssa.gov/agency/assets/materials/fy-2026-year-in-review.pdf"
        >12.6% fewer employees</a
      > than two years earlier.
    </li>
  </ul>

  <h3>2. Identity Checks</h3>
  <p>
    In March 2025, the SSA announced that <a
      href="https://apnews.com/article/social-security-fraud-waste-doge-elon-musk-212e3089951f731fd3f83443e104b315"
      >beginning March 31</a
    >, people would no longer be able to verify their identity over the phone. It
    <a
      href="https://www.kjzz.org/politics/2025-04-10/trump-administration-changes-course-on-in-person-requirements-for-social-security"
      >dropped most of that plan</a
    > in April 2025. As of December 2026,
    <a href="https://www.ssa.gov/news/en/identity-proofing.html"
      >SSA's rules</a
    > are:
  </p>
  <ul>
    <li>
      <b>Applying for retirement benefits:</b> You can apply online or by phone.
      You only need to visit an office to prove your identity if SSA flags your
      phone application as possible fraud.
    </li>
    <li>
      <b>Changing direct deposit:</b> You can do this online with a
      <a href="https://www.ssa.gov/myaccount/">my Social Security</a> account, or
      by phone with a one-time code that you get from the account first.
      <a href="https://www.ssa.gov/manage-benefits/update-direct-deposit"
        >Some banks</a
      > can also change it for you. If none of these work, you need to visit an
      office.
    </li>
  </ul>

  <p>
    In March 2025, the SSA also <a
      href="https://www.marketwatch.com/story/social-security-field-offices-are-about-to-be-flooded-thanks-to-one-new-change-happening-amid-workforce-cuts-0fde6d24"
      >paused the Enumeration Beyond Entry program</a
    > for people applying for work permits and citizenship. The program
    automatically issues Social Security numbers and cards to certain
    immigrants. At the time, the pause was expected to send 60,000-75,000
    additional people to field offices each week. As of December 2026, the
    <a href="https://www.uscis.gov/i-765">work permit form</a> no longer includes
    a request for a card, so those applicants need to apply to SSA for one.
  </p>

  <InlineCTA type="sponsor" {sponsorCopy} />

  <h3>3. Communication Changes</h3>
  <p>
    In April 2025, Wired reported that the SSA was <a
      href="https://www.wired.com/story/social-security-administration-regional-office-elon-musk-x/"
      >moving its public communications exclusively to Elon Musk's X</a
    > (formerly Twitter), in place of press releases and "dear colleague"
    letters. As of December 2026, the SSA still posts
    <a href="https://www.ssa.gov/news/en/press/releases/">press releases</a> on
    its website.
  </p>

  <h2>Practical Steps to Protect Your Benefits</h2>

  <h3>1. Document Everything</h3>
  <p>
    Keep detailed records of your dealings with SSA:
  </p>
  <ul>
    <li>
      <b>Save Screenshots:</b> When using the SSA website, take screenshots of confirmations,
      account information, and benefit statements.
    </li>
    <li>
      <b>Keep a Call Log:</b> If you contact SSA by phone, note the date, time, representative's
      name, and summary of the conversation.
    </li>
    <li>
      <b>Request Written Confirmation:</b> For any significant changes or applications,
      request written confirmation when possible.
    </li>
  </ul>

  <h3>2. Plan Ahead for Services</h3>
  <ul>
    <li>
      <b>Check Benefit Deposit Dates:</b> Verify your payment dates and monitor
      your bank account.
    </li>
    <li>
      <b>Schedule Appointments Early:</b> If you need in-person services, try to
      schedule appointments several weeks in advance.
    </li>
    <li>
      <b>Use Off-Peak Hours:</b> For website access, try early mornings or late evenings
      when server traffic may be lighter.
    </li>
  </ul>

  <h3>3. Explore Alternative Verification Methods</h3>
  <ul>
    <li>
      <b>Ensure Online Access Now:</b> If you haven't already set up your <a
        href="https://www.ssa.gov/myaccount/">my Social Security</a
      > account, do so before you need it. It lets you change your direct deposit
      without visiting an office.
    </li>
    <li>
      <b>Prepare Identity Documents:</b> If you must visit an office, bring multiple
      forms of identification (driver's license, passport, birth certificate) to
      ensure successful verification.
    </li>
  </ul>

  <h2>Getting Help During System Disruptions</h2>

  <h3>1. Contact Your Congressional Representative</h3>
  <p>
    Congressional offices often have dedicated staff to help constituents with
    federal benefits issues. They may be able to:
  </p>
  <ul>
    <li>Expedite urgent cases</li>
    <li>Connect you with SSA officials</li>
    <li>Provide guidance on alternative solutions</li>
  </ul>

  <h3>2. Work With Advocates</h3>
  <ul>
    <li>
      <b>AARP:</b> In March 2025, AARP reported receiving
      <a
        href="https://www.washingtonpost.com/politics/2025/03/25/social-security-phones-doge-cuts/"
        >double the usual number of calls</a
      > about Social Security concerns. Their staff may offer guidance.
    </li>
    <li>
      <b>Legal Aid:</b> Many communities have legal aid societies that can assist
      with benefit issues.
    </li>
  </ul>

  <h3>3. Consider Professional Help</h3>
  <p>
    For complex situations or when significant benefits are at stake, consider
    consulting with:
  </p>
  <ul>
    <li>A Social Security attorney</li>
    <li>An accredited benefits counselor</li>
    <li>A certified financial planner with expertise in retirement benefits</li>
  </ul>

  <h2>Leadership and Legal Challenges</h2>

  <h3>Leadership</h3>
  <p>
    The Senate
    <a
      href="https://www.npr.org/2025/05/06/nx-s1-5357629/social-security-administration-frank-bisignano-confirmed"
      >confirmed Frank Bisignano</a
    > as commissioner in May 2025. Bisignano still leads the SSA
    <a href="https://www.ssa.gov/agency/commissioner/">as of December 2026</a>.
  </p>

  <h3>Legal Challenges</h3>
  <p>
    Lawsuits were filed in 2025 over DOGE's access to sensitive Social Security
    data. In June 2025, the Supreme Court
    <a
      href="https://www.pbs.org/newshour/politics/supreme-court-allows-doge-team-to-access-social-security-systems"
      >allowed the access</a
    > while one of those cases continued. In April 2026, a federal appeals court
    <a
      href="https://news.bloomberglaw.com/safety/full-4th-circuit-vacates-block-on-doge-social-security-access"
      >set aside the lower court order</a
    > that had blocked it. The case continues: in June 2026, the lower court
    <a
      href="https://www2.mdd.uscourts.gov/Opinions/Opinions/25-596%20AFSCME%20v.%20SSA%20Motion%20to%20Rescind%20Opinion_Final.pdf"
      >let the plaintiffs keep gathering evidence</a
    >.
  </p>

  <h2>Staying Informed and Prepared</h2>

  <p>
    The changes at the Social Security Administration under the Trump
    administration and DOGE present significant challenges for beneficiaries. By
    staying informed, planning ahead, and knowing where to seek help, you can
    better navigate this period of transition.
  </p>

  <p>
    Remember that despite administrative changes, Social Security benefits
    themselves remain protected by law. The challenges primarily involve access
    to services rather than the fundamental structure of benefits.
  </p>

  <GuideFooter />
</div>
