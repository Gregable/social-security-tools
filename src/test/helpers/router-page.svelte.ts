/**
 * A stand-in for `page` from `$app/state`, for component tests where
 * SvelteKit's router does not run. Only `state` is modeled. Like the real
 * one it is reactive, so a component reading `page.state` sees each
 * `setPageState`.
 */

let state = $state.raw<App.PageState>({});

export const page = {
  get state(): App.PageState {
    return state;
  },
};

/** What the router does when the browser moves onto an entry with `value`. */
export function setPageState(value: App.PageState): void {
  state = value;
}
