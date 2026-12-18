/**
 * A stand-in for `page` from `$app/state`, for component tests where
 * SvelteKit's router does not run. Only `state` is modeled. Like the real
 * one it is reactive, so a component reading `page.state` sees each change.
 */

let state = $state.raw<App.PageState>({});

export const page = {
  get state(): App.PageState {
    return state;
  },
};

/**
 * Sets `page.state`, as the router does after pushState or replaceState and
 * when Back or Forward lands on an entry with this state. The router parses
 * a fresh copy each time, so a test that passes the same object twice, such
 * as `history.state`, still counts as a change.
 */
export function setPageState(value: App.PageState): void {
  state = { ...value };
}
