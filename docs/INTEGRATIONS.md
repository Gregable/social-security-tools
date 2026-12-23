# Third-Party Integration System

This document describes the third-party integration system for customized
calculator experiences.

## Overview

The integration system allows predetermined third-party sites to provide
customized content when users navigate to the calculator from their site. This
is triggered by a URL parameter.

## Usage

### URL Format

To activate an integration, add the `integration` parameter to the URL hash:

```text
https://ssa.tools/calculator#integration=opensocialsecurity.com
```

The integration parameter can be combined with other hash parameters:

```text
https://ssa.tools/calculator#integration=opensocialsecurity.com&other=value
```

**Combining with Data Parameters**: As of the unified URL parameter system,
integration parameters can be seamlessly combined with recipient data parameters
(pia1, dob1, name1, etc.) to pre-populate the calculator:

```text
https://ssa.tools/calculator#integration=opensocialsecurity.com&pia1=3000&dob1=1965-09-21&name1=Alex
```

This allows third-party sites to both display their integration content AND skip
the data entry step, providing a fully streamlined experience. The parameters
can appear in any order. See the
[URL Parameters Guide](https://ssa.tools/guides/url-parameters) for details on
data parameters.

**Navigation from Home Page**: Users can also enter the integration via the home
page. The hash parameter is automatically preserved when navigating from the
home page to the calculator:

```text
https://ssa.tools/#integration=opensocialsecurity.com
```

When users click "Get Started" or any calculator links from the home page, the
integration parameter will be carried through to the calculator page.

### User Experience

When an integration is active:

1. **Intro Banner**: A small banner appears at the top of both the home page and
   calculator page (after the header) informing the user that the integration is
   active and that they'll see additional information at the end of their
   report. On the calculator page, the banner automatically hides during the
   earnings data entry process (while the user is filling out or confirming
   their data), then reappears when the full report is displayed, providing a
   reminder of the integration context.

   When the report is displayed, the banner includes a **"See Details ↓"**
   button that smoothly scrolls the page directly to the integration's end
   section, providing an immediate call-to-action for users to access the
   integration-specific content.

2. **Report End Section**: After the user enters their data and completes the
   report, a new section appears immediately before the "More Reading" section.
   This section is automatically added to the sidebar navigation.

## Architecture

### Components

#### Configuration (`src/lib/integrations/config.ts`)

- Central registry of allowed integrations
- Type-safe configuration for each integration

#### Component loaders (`src/lib/integrations/component-loaders.ts`)

- `loadIntroBanner` and `loadReportEnd`, which import an integration's
  components on demand
- Imported only by the home and calculator pages, so integration styles stay
  off every other page

#### Context (`src/lib/integrations/context.ts`)

- Svelte store for active integration state
- URL hash parsing and validation
- Initialization and cleanup functions

#### Integration Components (`src/lib/components/integrations/<sitename>/`)

Each integration has two components:

- `IntroBanner.svelte`: Shown at the top when integration is active
- `ReportEnd.svelte`: Shown at the end of the report before "More Reading"

### Security

Only whitelisted integrations (defined in `INTEGRATIONS` registry) can be
activated. Any unknown integration ID in the URL will be rejected with a console
warning.

## Adding a New Integration

1. **Register the integration** in `src/lib/integrations/config.ts`:

   ```typescript
   'newsite.com': {
     id: 'newsite.com',
     displayName: 'New Site Name',
     reportEndLabel: 'Section Title for Sidebar',
   }
   ```

2. **Create integration components**:

   - `src/lib/components/integrations/newsite.com/IntroBanner.svelte`
   - `src/lib/components/integrations/newsite.com/ReportEnd.svelte`

3. **Component Props**:

   - `IntroBanner.svelte`: No required props. Optional `showCta={true}` prop
     to display a "See Details" button that scrolls to the integration's end
     section (only use this if the integration has a ReportEnd component)
   - `ReportEnd.svelte`: Receives `recipient` and `spouse` (nullable) as props

4. **Test**: Add the integration ID to the URL hash and verify both components
   appear correctly.

## Current Integrations

### Open Social Security (opensocialsecurity.com)

- **Intro Banner**: Informs users that they'll see information about maximizing
  lifetime benefits
- **Report End**: Provides context about filing date strategies and a
  pre-populated link back to Open Social Security with the user's data

### Linopt (linopt.com)

- **Intro Banner**: Informs users that they'll see their PIA information for use
  with Linopt
- **Report End**: Displays yearly Social Security benefits in thousands, with
  starting ages rounded to the nearest year, and provides a link to Linopt for
  retirement income optimization. Amounts are inflated to the year they start,
  at a rate the user can change (Linopt's 2.5% by default). For couples,
  includes the same personal or combined benefit toggle as FIRECalc.

### FIRECalc (firecalc.com)

- **Intro Banner**: Informs users that they'll see their Social Security
  calculations for use with FIRECalc
- **Report End**: Displays annual Social Security amounts in today's dollars
  with starting years (not ages). For couples, includes a toggle to choose
  between personal benefit only or combined personal + spousal benefit for the
  lower earner. The combined benefit starts at the later of the two filing
  dates, when both are being paid. No inflation adjustment is applied since
  FIRECalc expects amounts in today's dollars.

### FI Calc (ficalc.app)

- **Intro Banner**: Highlights that the user will receive tailored guidance for
  entering Social Security into FI Calc's income tool
- **Report End**: Provides up to three income entries (personal benefits for
  each recipient and a separate spousal benefit when applicable) with annual
  amounts, start-year offsets, and explicit checkbox settings for FI Calc's “Add Income” modal

### cFIREsim (cfiresim.com)

- **Intro Banner**: Explains that SSA.tools will prep the exact Social Security
  figures and any required spousal adjustment for cFIREsim's form
- **Report End**: Maps each personal benefit to the two Social Security fields
  (annual amount and start year) and, when a spousal benefit exists, walks the
  user through creating a single recurring adjustment entry with the correct
  label, timing, and checkbox settings

### Fin Pods AI (finpodsai.com)

- **Intro Banner**: Informs users that they're using the calculator via Fin Pods
  AI
- **Report End**: None (this integration only displays an intro banner)

### Owl Retirement Planner (owlplanner.streamlit.app)

- **Intro Banner**: Informs users that they're using the calculator via Owl
  Retirement Planner
- **Report End**: Displays the user's Primary Insurance Amount(s) as text
  values, for both recipients in couple scenarios. It has no link back to Owl
  Retirement Planner.

### FIREProof (fireproofme.com)

- **Intro Banner**: Informs users that they're using the calculator via FIREProof
  and that they'll see how to enter their Social Security data back into FIREProof
- **Report End**: Displays Social Security benefits as annual amounts with start
  years, formatted for FIREProof's income tracking system. Includes copy-to-clipboard
  buttons for each value (name, amount, start year) and guidance on FIREProof
  settings (Recurrence: Recurring, End Year: default, Treat as post-tax: off).
  Links to the federal taxes guide for more information on Social Security taxation.

### TPAW Planner (tpawplanner.com)

- **Intro Banner**: Says the report will list the Social Security entries to
  add to TPAW's Income During Retirement section
- **Report End**: Lists one entry per benefit for TPAW's "Add Retirement
  Income" dialog.
  - Link: `/plan?section=income-during-retirement`. Signed-in users land on
    the section; visitors who aren't signed in see TPAW's Login / Guest
    screen first.
  - Entries: each person's own benefit, then the lower earner's spousal
    benefit. Benefits of $0, and benefits without a filing date, are left
    out. With every PIA at $0, the section says there is nothing to add.
  - Fields: Label, Amount per Month in today's dollars ("adjusted for
    inflation (real dollars)"), Start "When you are" / "When your partner
    is" an age, End "At your max age" / "At your partner's max age". Labels
    and amounts have copy buttons.
  - Amounts are the ones payable a year after each benefit starts, after
    all delayed retirement credits apply.
  - Ages are counted from the calendar birth month, matching TPAW's Month of
    Birth, not SSA's attained age. The report shows the month of birth to
    enter in TPAW.
  - TPAW has no "now" start, so a benefit that has already started begins
    at the person's current age.
  - Couples choose who is "you" in TPAW, and see a note that survivor
    benefits are not included.
  - Code: `src/lib/integrations/tpaw.ts`. Clicks on the TPAW link are
    recorded as `Outbound: Clicked` with `destination: 'tpawplanner'` and
    `placement: 'integration-report-end'`.

### Retirement Scenario Explorer (retirementscenario.com)

- **Intro Banner**: Says the report will link back with the Social Security
  benefits filled in, and list them for entering by hand
- **Report End**: A link that opens Retirement Scenario's app with the
  household's Social Security and birthdays, plus the Social Security
  settings to type into a plan the visitor already has. Birthdays are not
  listed there; an existing plan is assumed to have them.
  - Retirement Scenario links to `#integration=retirementscenario.com` from
    its Social Security section and is listed on `/guides/integrations`.
  - Link: `https://app.retirementscenario.com/?goto=social-security#plan=<base64 JSON>&hoff=1&src=ssa-tools`.
    The app merges the given fields over its defaults. The hand-off tags
    (`hoff`, `src`), which Retirement Scenario added for SSA.tools, skip its
    shared-plan card: a new visitor sees the benefits marked as from
    SSA.tools and a short setup, and a visitor with a saved plan sees what
    would change and can add the figures, with Undo.
  - Fields: `planType` (`solo_single` or `household`), `filingStatus`,
    `birthYear` / `birthMonth` (calendar month, January = 1), `ssClaimAge`,
    `ssFRABenefit`, `ssAlreadyClaiming`, the `spouse...` equivalents, and
    `spouseUse50pct` for a spouse with a $0 PIA.
  - Retirement Scenario works out full retirement age from the calendar
    birth year and works out other claim ages, spousal top-ups and survivor
    benefits itself. For someone not yet claiming, the link sends their
    benefit for filing at that age (the PIA, rounded down to the dollar; a
    January 1 birthday, which SSA counts as the year before, can have an
    earlier SSA full retirement age, and then the amount includes delayed
    credits)
    and their claim age, rounded to the nearest year. The higher earner is
    "you", since only the spouse can use the 50% spousal estimate.
  - A spouse with a $0 PIA is always sent as spousal-only, with a claim age
    of at most 67; Retirement Scenario starts that estimate no earlier than
    the year "you" claims, and has no already-claiming option for it.
  - Any other benefit that began before this month is sent as already
    claiming:
    `ssFRABenefit` is the current benefit divided by Retirement Scenario's
    age-67 claim-age factor, with cents kept, which is how its "Current
    Monthly Benefit" field stores a value; it converts that to the person's
    own full retirement age itself.
  - Code: `src/lib/integrations/retirement-scenario.ts`. Clicks on the link
    are recorded as `Outbound: Clicked` with
    `destination: 'retirementscenario'` and
    `placement: 'integration-report-end'`.

### Retirement Chartplotter (retirementchartplotter.com)

- **Intro Banner**: Says the report will list the Social Security settings to
  enter in Retirement Chartplotter
- **Report End**: The values to enter in Chartplotter's Guided Setup, with
  copy buttons for values typed into number fields, and a link to its
  planner. Chartplotter has
  no link prefill, and its "Import Plan" needs a complete plan file including
  its tax tables, so nothing is filled in automatically.
  - Retirement Chartplotter links to `#integration=retirementchartplotter.com`
    from its Social Security help and is listed on `/guides/integrations`.
  - Guided Setup, Income step, rebuilds the "SS at 62" to "SS at 70" table
    from the full-retirement-age amount with SSA's factors, so only three
    values per person are listed: "Gross SS/mo at Full Retirement Age" (the
    PIA rounded down to the dollar), the claim age ("Initially Selected Claim Age" for
    the primary person, "Selected Claim Age" for the spouse) and "Benefit
    Start Month" ("Spouse Benefit Start Month"). Chartplotter computes
    spousal and survivor benefits itself. For couples, the report names the
    higher earner as the primary person and says to set Plan For to Married
    Couple if there is no spouse section.
  - A claim is a whole age plus the start month (that month of the year
    birth year + age), so filing months are entered exactly. A filing month
    outside what Chartplotter accepts (before the first month the person is
    62 all month, or after age 70) is moved to the nearest accepted month,
    with a note.
  - Benefits that began before this month need receiving mode, which Guided
    Setup does not set. A second section, "Already receiving benefits", lists
    the settings for the regular Social Security panel: the claim as the
    original claim and the current own-record benefit (computed a year after
    filing, in whole dollars). The full-retirement-age amount is already set
    by Guided Setup.
  - Code: `src/lib/integrations/retirement-chartplotter.ts`. Clicks are
    recorded as `Outbound: Clicked` with
    `destination: 'retirementchartplotter'` and
    `placement: 'integration-report-end'`.

### Retirement Figures (retirementfigures.com)

- **Intro Banner**: Says the report will link back to the Retirement Figures
  Social Security calculator with the benefits filled in
- **Report End**: Lists each person's PIA and birth date and links to the
  calculator with them filled in. The calculator works out the benefit for
  each claiming age from 62 to 70, including spousal benefits, itself, so
  the filing dates chosen on SSA.tools are not sent.
  - Link format, proposed by Retirement Figures:
    `https://retirementfigures.com/social-security-calculator/#from=ssa.tools&pia1=2547&dob1=1965-09-21&pia2=599&dob2=1966-03-02`.
    `pia` is the PIA rounded down to the dollar and `dob` the calendar
    birthdate (`YYYY-MM-DD`). Person 1 is the higher earner, because
    `pia2=0` means a spouse with spousal benefits only. A single person
    gets no `pia2` / `dob2`. `from=ssa.tools` lets Retirement Figures say
    where the figures came from.
  - Retirement Figures links to `#integration=retirementfigures.com` and is
    listed on `/guides/integrations`.
  - Code: `src/lib/integrations/retirement-figures.ts`. Clicks on the link
    are recorded as `Outbound: Clicked` with
    `destination: 'retirementfigures'` and
    `placement: 'integration-report-end'`.

### BridgeToFI (bridgetofi.com)

- **Intro Banner**: Says the report will link back to BridgeToFI with the
  Social Security benefits filled in, and list them for entering by hand
- **Report End**: A link that opens BridgeToFI with the household's Social
  Security, plus the "Monthly Benefit" and "Claim Age" to type into a plan the
  visitor already has, drawn like BridgeToFI's "Social Security (SS)" section
  (light theme) with its checkboxes ticked.
  - Listed on `/guides/integrations`. BridgeToFI agreed (2026-11-30) to link
    to `#integration=bridgetofi.com` from its early-retiree Social Security
    post and next to its Monthly Benefit field.
  - Link: `https://bridgetofi.com/?share=<base64 of percent-encoded JSON>`,
    BridgeToFI's own share format (`v: 2`, US region) with only these
    settings: `currentAge`, `enableSS`, `ssAmount`, `ssStartAge`, and for a
    couple `enablePartner`, `partnerAge`, `partnerSSAmount`, `partnerSSAge`,
    `enableSpousalSS`. Numbers are sent as strings, because BridgeToFI keeps
    its default for a numeric 0. BridgeToFI has no `#` prefill, so the values
    are in the query string and reach its host when the link is opened; the
    report says what the link includes.
  - The link sets no accounts, spending or retirement age, so BridgeToFI's
    sample values stay in place. A new visitor's result is saved. A visitor
    with a saved plan sees a temporary shared plan, and "Keep this plan" would
    replace theirs with it, so the report says not to select it.
  - The first person in SSA.tools is "you". BridgeToFI uses 67 as everyone's
    full retirement age, takes claim ages in whole years, and works out
    spousal and survivor benefits itself.
  - BridgeToFI reads a claim age that the current age has reached as already
    being paid, and then applies no early or late adjustment to the amount (as
    of November 2026). So:
    - claim age still ahead: the benefit for filing at SSA age 67, and the
      filing age rounded to the nearest year;
    - claim age reached: the benefit for filing on the chosen date;
    - filed before this month: the same, with the rounded claim age lowered to
      the current age if needed.
  - Benefits for a filing date are computed a year after filing, so they
    include delayed credits that may not be paid until January. When the
    amount depends on BridgeToFI's age field, the report says what it should
    be.
  - Current age is counted from the calendar birth month.
  - Code: `src/lib/integrations/bridgetofi.ts`. Clicks on the link are
    recorded as `Outbound: Clicked` with `destination: 'bridgetofi'` and
    `placement: 'integration-report-end'`.

## Testing

Unit tests for the integration system are in `src/test/integrations.test.ts`.
Run with:

```bash
npm test -- src/test/integrations.test.ts
```

## Implementation Details

### Root Page Integration

The root page (`src/routes/+page.svelte`) displays the intro banner when an
integration is active:

1. On mount, it subscribes to the active integration state
2. It dynamically loads the IntroBanner component based on the active
   integration
3. The banner is conditionally rendered after the header

### Calculator Page Integration

The calculator page (`src/routes/calculator/+page.svelte`) handles the
integration display:

1. On mount, it initializes the integration context by parsing the URL hash
2. It dynamically loads the appropriate components based on the active
   integration
3. Components are conditionally rendered based on the integration state

### Sidebar Integration

Integration sections automatically appear in the sidebar navigation because
they're wrapped in `SidebarSection` components. The `Sidebar` component
dynamically discovers all sections with the `data-sidebarsection` attribute.

Integration sections are visually distinguished in the sidebar with the
integration's favicon icon.

### Hash Parameter Preservation

The integration system preserves the active integration across page navigation
within the same browser session using `sessionStorage`:

1. **Initial Load**: When a user visits any page with `#integration=...` in the
   URL, the integration ID is saved to `sessionStorage`
2. **Root Layout**: The root layout (`src/routes/+layout.svelte`) initializes
   the integration on every page load by checking:
   - First priority: URL hash parameter (explicit)
   - Second priority: `sessionStorage` (persisted from earlier navigation)
3. **Session Persistence**: The integration remains active for the entire
   browser session, even when navigating to pages without the hash parameter
4. **Navigation Flow Example**:
   - User visits `https://ssa.tools/#integration=opensocialsecurity.com`
   - Visits `/about` → integration persists (from sessionStorage)
   - Visits `/guides` → integration persists (from sessionStorage)
   - Visits `/calculator` → integration is active, shows banner and report end

This allows users to browse the site naturally without losing their integration
context, while still allowing explicit URL parameters to take precedence.

### Backward Compatibility

The hard-coded Open Social Security reference in `CombinedChart.svelte` is now
conditional - it only displays when no integration is active, serving as a
fallback for users who navigate directly to the calculator without an
integration parameter.
