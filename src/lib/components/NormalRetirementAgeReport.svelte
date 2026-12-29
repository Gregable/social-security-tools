<script lang="ts">
import { benefitOnDateNominal } from '#lib/benefit-calculator.ts';
import * as constants from '#lib/constants.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import RName from './RecipientName.svelte';

export let recipient: Recipient = new Recipient();
const r: Recipient = recipient;

const exampleAge = recipient.birthdate.exampleSsaAge(constants.CURRENT_YEAR);

/** Whether normal retirement age is already in the past. */
let isPastNra = false;
$: isPastNra = $recipient
  .normalRetirementDate()
  .lessThan(MonthDate.initFromNow());

/**
 * The benefit amount at normal retirement age. Filing exactly at NRA means no
 * reduction or delayed credits, so this is the PIA. benefitOnDateNominal caps
 * the COLA vintage at the NRA month, so a past NRA yields the nominal amount
 * payable then and a future NRA yields today's dollars.
 */
let benefit: Money = Money.from(0);
$: benefit = benefitOnDateNominal(
  $recipient,
  $recipient.normalRetirementDate(),
  $recipient.normalRetirementDate()
).floorToDollar();

/**
 * Whether cost-of-living adjustments have raised the benefit since NRA. They
 * have not if NRA was only months ago. A PIA entered without an earnings
 * record is already in today's dollars, so for that this is always false.
 */
let hasGrown = false;
$: hasGrown = benefit.lessThan(
  $recipient.pia().primaryInsuranceAmount().floorToDollar()
);
</script>

<div>
  <h2>Normal Retirement Age</h2>
  <div class="text pageBreakAvoid">
    {#if benefit.cents() === 0}
      <p>
        Since your primary insurance amount is <b>$0</b>, there is no benefit on
        your own record to collect at your <u>normal retirement age</u> (NRA).
      </p>
    {:else if hasGrown}
      <p>
        The benefit you would have earned by collecting at your
        <u>normal retirement age</u> (NRA) in
        {recipient.normalRetirementDate().toFullString()} was
        <b>{benefit.wholeDollars()} / month</b>. This is the nominal amount
        payable then; it has since grown with annual
        <u>cost-of-living adjustments</u> (COLAs), so the equivalent in today's
        dollars is higher.
      </p>
    {:else if isPastNra}
      <p>
        The primary insurance amount rounded down (<b>{benefit.wholeDollars()}</b
        >
        / month) is the benefit you would be receiving now if you had begun
        collecting at your <u>normal retirement age</u> (NRA) in
        {recipient.normalRetirementDate().toFullString()}.
      </p>
    {:else}
      <p>
        The primary insurance amount rounded down (<b>{benefit.wholeDollars()}</b
        >
        / month) is the benefit you will earn if you begin collecting your
        benefit at your <u>normal retirement age</u> (NRA).
      </p>
    {/if}
    <p>
      You may also see this referred to as the <u>full retirement age</u> (FRA).
    </p>

    <p>
      Normal Retirement Age is between 65 and 67, depending on when you were
      born. For <RName {r} suffix=" who was">those</RName>
      born in <b>{recipient.birthdate.ssaBirthYear()}</b>, normal retirement age
      is
      {#if recipient.normalRetirementAge().modMonths() == 0}
        <b>{recipient.normalRetirementAge().years()}</b> years.
      {:else}
        <b
          >{recipient.normalRetirementAge().years()} years and {recipient
            .normalRetirementAge()
            .modMonths()} months</b
        >.
      {/if}
      This is in
      <b
        >{recipient.normalRetirementDate().toFullString()}</b
      >.
    </p>

    {#if recipient.birthdate.isFirstOfMonth()}
      <div class="insetTextBox pageBreakAvoid">
        <h4>Special Rule</h4>
        <p>
          The month you reach specific ages may seem "off by one" from what you
          entered. Social Security follows English common law that finds that a
          person "attains" an age on the day before their birthdate. For
          example, because
          <RName {r} suffix=" was">you were</RName>
          born on the first of the month, this means that <RName
            {r}
            suffix=" attains">you attain</RName
          > age
          <b>{exampleAge.age}</b> on
          <b>{exampleAge.month} {exampleAge.day}, {exampleAge.year}</b>.
          <a href="/guides/1st-and-2nd-of-month" target="_blank" class="noprint"
            >Learn More</a
          >
        </p>
      </div>
    {/if}
  </div>
</div>

<style>
  .text {
    margin: 0 0.5em;
  }
  .insetTextBox {
    box-shadow:
      inset 0px 0px 10px 0px var(--color-shadow),
      5px 5px 5px 1px var(--color-shadow-soft);
    -webkit-box-shadow:
      inset 0px 0px 10px 0px var(--color-shadow),
      5px 5px 5px 1px var(--color-shadow-soft);
    -moz-box-shadow:
      inset 0px 0px 10px 0px var(--color-shadow),
      5px 5px 5px 1px var(--color-shadow-soft);
    -o-box-shadow:
      inset 0px 0px 10px 0px var(--color-shadow),
      5px 5px 5px 1px var(--color-shadow-soft);
    margin: 1em;
    padding: 10px;
  }
  .insetTextBox h4 {
    margin: 5px 0 10px 0;
  }
  .insetTextBox p {
    margin: 0 20px;
  }
</style>
