<script lang="ts">
  import { guideDates } from "#lib/guide-dates.ts";
  import { GuidesSchema } from "#lib/schema-org.ts";
  import GuideFooter from "../guide-footer.svelte";
  import GuideByline from "../GuideByline.svelte";
  import SiteLink from "./SiteLink.svelte";

  const title = "Third-Party Integrations";
  const description =
    "Learn about third-party tools that integrate with SSA.tools to provide enhanced retirement planning capabilities.";
  const { publishDate, updateDate } = guideDates("integrations");

  const schema = new GuidesSchema();
  schema.url = "https://ssa.tools/guides/integrations";
  schema.title = title;
  schema.description = description;
  schema.datePublished = publishDate.toISOString();
  schema.dateModified = updateDate.toISOString();
  schema.image = "https://ssa.tools/laptop-piggybank.jpg";
  schema.imageAlt = "SSA.tools Integrations Guide";
  schema.tags = [
    "Social Security",
    "Retirement Planning",
    "Integrations",
    "Tools",
  ];
</script>

<svelte:head>
  <title>{title} | SSA.tools</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={schema.url} />
  {@html schema.renderSocialMeta()}
  {@html schema.render()}
</svelte:head>

<div class="guide-page">
  <h1>{title}</h1>
  <GuideByline {publishDate} {updateDate} />

  <p>
    SSA.tools is designed to be a powerful, standalone calculator for Social
    Security benefits. However, retirement planning often involves more than
    just Social Security. That's why I've built an integration system that
    allows other financial planning tools to connect with SSA.tools.
  </p>

  <p>
    These integrations allow you to move data between SSA.tools and other
    platforms, ensuring that your Social Security estimates are accurate and
    consistent across your entire financial plan.
  </p>

  <h2>Current Integrations</h2>
  <p>
    The following tools link their users to SSA.tools with an integration
    turned on.
  </p>

  <table class="integration-table">
    <thead>
      <tr>
        <th>Tool</th>
        <th>Description</th>
        <th>Integration Features</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <a href="/calculator#integration=opensocialsecurity.com"
            >Open Social Security</a
          >
          <SiteLink href="https://opensocialsecurity.com/" destination="opensocialsecurity" />
        </td>
        <td>
          A free, open-source tool that helps you determine the optimal claiming
          strategy to maximize your lifetime benefits.
        </td>
        <td>
          Links you back to Open Social Security with the birth dates and
          Primary Insurance Amounts (PIAs) from your report filled in.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=projectionlab.com">ProjectionLab</a>
          <SiteLink href="https://projectionlab.com/" destination="projectionlab" />
        </td>
        <td>
          A financial planning app for modeling your savings, spending, and
          retirement over your lifetime.
        </td>
        <td>
          Shows a banner while you use the calculator, with a link back to
          ProjectionLab.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=finpodsai.com">Fin Pods AI</a>
          <SiteLink href="https://finpodsai.com/" destination="finpodsai" />
        </td>
        <td>
          Uses auditable intelligence to assist with financial planning.
        </td>
        <td>
          Shows a banner while you use the calculator, with a link back to Fin
          Pods AI.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=owlplanner.streamlit.app"
            >Owl Retirement Planner</a
          >
          <SiteLink href="https://owlplanner.streamlit.app/" destination="owlplanner" />
        </td>
        <td>A comprehensive retirement planning application.</td>
        <td> Displays your Primary Insurance Amount (PIA) values. </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=retirementfigures.com"
            >Retirement Figures</a
          >
          <SiteLink href="https://retirementfigures.com/" destination="retirementfigures" />
        </td>
        <td>
          A free retirement planner with Monte Carlo simulation and a Social
          Security calculator that compares claiming ages.
        </td>
        <td>
          Links you back to the Retirement Figures Social Security calculator
          with the birth dates and Primary Insurance Amounts (PIAs) from your
          report filled in.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=retirementchartplotter.com"
            >Retirement Chartplotter</a
          >
          <SiteLink href="https://www.retirementchartplotter.com/" destination="retirementchartplotter" />
        </td>
        <td>
          A retirement planner that projects income, taxes and savings year by
          year, including Social Security at each claiming age.
        </td>
        <td>
          Lists each person's benefit at full retirement age, claim age and
          start month, ready to enter in Retirement Chartplotter's plan setup.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=bridgetofi.com">BridgeToFI</a>
          <SiteLink href="https://bridgetofi.com/" destination="bridgetofi" />
        </td>
        <td>
          An early retirement calculator that plans the withdrawals needed to
          bridge the years before Social Security and other income start.
        </td>
        <td>
          Links you back to BridgeToFI with each person's age, Social Security
          benefit and claim age filled in.
        </td>
      </tr>
      <tr>
        <td>
          <a href="/calculator#integration=retirementscenario.com"
            >Retirement Scenario Explorer</a
          >
          <SiteLink href="https://retirementscenario.com/" destination="retirementscenario" />
        </td>
        <td>
          A retirement planner that tests how long savings last under different
          scenarios, including Social Security for couples and survivors.
        </td>
        <td>
          Links you back to Retirement Scenario Explorer with each person's
          birth month, Social Security benefit and claim age filled in.
        </td>
      </tr>
    </tbody>
  </table>

  <h2>How Integrations Work</h2>

  <h3>Passing Data In</h3>
  <p>
    Integrations are typically activated via a special URL parameter. For
    example, a third-party site might send you to SSA.tools with a link like:
  </p>
  <pre><code>https://ssa.tools/calculator#integration=sitename.com</code></pre>
  <p>
    They can also pre-fill your data using the <a href="/guides/url-parameters"
      >URL parameters</a
    >, so you don't have to re-enter your information:
  </p>
  <pre><code
      >https://ssa.tools/calculator#integration=sitename.com&pia1=3000&dob1=1980-01-01</code
    ></pre>

  <h3>Getting Data Out</h3>
  <p>
    When an integration is active, you'll see a banner at the top of the page.
    Some integrations also add a section at the bottom of your report once
    you've entered your earnings record.
  </p>
  <p>
    That section is specific to the tool. It might show your data in the format
    the tool expects, give you values to copy, or link you back to the tool
    with your benefits filled in.
  </p>

  <h2>Interested in Integrating?</h2>
  <p>
    I am always looking to expand the ecosystem of high-quality financial
    planning tools. If you run a retirement planning site or financial tool and
    would like to integrate with SSA.tools, I'd love to hear from you.
  </p>
  <p>
    The integration system is designed to be flexible and secure. I can work
    with you to define the best way to exchange data and provide a seamless
    experience for our mutual users.
  </p>
  <p>
    Please <a href="/contact">contact me</a> to discuss potential integrations.
  </p>

  <GuideFooter />
</div>

<style>
  .integration-table {
    width: 100%;
    border-collapse: collapse;
    margin: 2em 0;
    font-size: 0.9em;
  }

  .integration-table th,
  .integration-table td {
    padding: 12px 15px;
    border: 1px solid var(--color-line);
    text-align: left;
    vertical-align: top;
  }

  .integration-table th {
    background-color: var(--color-panel);
    font-weight: bold;
    color: var(--color-text);
  }

  .integration-table tr:nth-child(even) {
    background-color: var(--color-panel);
  }

  .integration-table tr:hover {
    background-color: var(--color-panel-strong);
  }

  .integration-table a {
    font-weight: bold;
  }

  pre {
    background: var(--color-panel);
    padding: 10px;
    border-radius: 4px;
    overflow-x: auto;
    font-size: 0.9em;
  }
</style>
