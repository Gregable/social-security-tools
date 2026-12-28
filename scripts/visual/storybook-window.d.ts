/** What Storybook adds to the window of the page that shows a story. */
interface Window {
  __STORYBOOK_PREVIEW__?: {
    /** Resolves once the list of stories has loaded. */
    ready(): Promise<unknown>;
    extract(): Promise<Record<string, import('./targets.js').Story>>;
    currentRender?: { phase?: string };
  };
  __STORYBOOK_ADDONS_CHANNEL__: {
    /** The arguments of the last event of this name. */
    last(event: string): [Error, ...unknown[]] | undefined;
  };
}
