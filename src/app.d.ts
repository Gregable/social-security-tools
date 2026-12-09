// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
// and what to do when importing types

declare namespace App {
  // interface Error {}
  // interface Locals {}
  // interface PageData {}
  /**
   * State kept with a history entry (shallow routing). The calculator's
   * report uses it; see src/lib/report-history.ts.
   */
  interface PageState {
    /** Token of the calculator report that pushed this entry. */
    calculatorReport?: string;
    /** Element id of the report section a sidebar link scrolled to. */
    reportSection?: string;
  }
  // interface Platform {}
}
