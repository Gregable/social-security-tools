/**
 * Which pictures to take of which story, and of which page.
 *
 * @typedef {object} Story the parts of Storybook's extracted story this uses
 * @property {string} id
 * @property {{ viewport?: { value?: string } }} [storyGlobals]
 * @property {{
 *   visual?: { widths?: number[] },
 *   viewport?: { options?: Record<string, { styles: ViewportStyles }> },
 * }} [parameters]
 *
 * @typedef {{ width: string, height: string }} ViewportStyles CSS lengths
 *
 * @typedef {object} Target one picture
 * @property {string} file name of the picture
 * @property {string} url path below the server's root
 * @property {'light' | 'dark'} colorScheme
 * @property {number} width window size in CSS pixels
 * @property {number} height
 */

export const DEFAULT_SIZE = Object.freeze({ width: 1200, height: 900 });

/**
 * One picture per story, at the size of the viewport the story sets, or one
 * per width in the story's `visual.widths` parameter. Each in light and dark.
 *
 * @param {Story[]} stories
 * @returns {Target[]}
 */
export function storyTargets(stories) {
  return stories.flatMap((story) => {
    const url = `/iframe.html?id=${story.id}&viewMode=story`;
    const widths = story.parameters?.visual?.widths;
    if (widths === undefined) {
      return lightAndDark(story.id, 'png', { url, ...viewportSize(story) });
    }
    // Without a picture, no change to the story would ever show.
    if (widths.length === 0) {
      throw new Error(`Story ${story.id} lists no widths to picture it at.`);
    }
    return widths.flatMap((width) =>
      lightAndDark(`${story.id}-${width}px`, 'png', {
        url,
        width,
        height: DEFAULT_SIZE.height,
      })
    );
  });
}

/**
 * One picture per page of the built site, in light and dark. As JPEG, because
 * many pages have photos.
 *
 * Leaves out the embeds, which show nothing without data in their URL (they
 * have stories), and the page for unknown URLs.
 *
 * @param {string[]} files paths of the site's HTML files
 * @returns {Target[]}
 */
export function pageTargets(files) {
  return files
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file !== '404.html' && !file.startsWith('embed/'))
    .flatMap((file) => {
      const page = file.slice(0, -'.html'.length);
      return lightAndDark(`page-${page.replaceAll('/', '-')}`, 'jpg', {
        url: page === 'index' ? '/' : `/${page}`,
        ...DEFAULT_SIZE,
      });
    });
}

/**
 * @param {string} name
 * @param {'png' | 'jpg'} extension
 * @param {{ url: string, width: number, height: number }} target
 * @returns {Target[]}
 */
function lightAndDark(name, extension, target) {
  return [
    { file: `${name}.${extension}`, colorScheme: 'light', ...target },
    { file: `${name}.dark.${extension}`, colorScheme: 'dark', ...target },
  ];
}

/**
 * @param {Story} story
 * @returns {{ width: number, height: number }}
 */
function viewportSize(story) {
  const name = story.storyGlobals?.viewport?.value;
  if (name === undefined) return DEFAULT_SIZE;
  const viewport = story.parameters?.viewport?.options?.[name];
  // Storybook ignores an unknown name and shows the story at full width.
  if (viewport === undefined) {
    throw new Error(
      `Story ${story.id} sets the viewport "${name}", which ` +
        '.storybook/preview.ts does not define.'
    );
  }
  return {
    width: pixels(viewport.styles.width),
    height: pixels(viewport.styles.height),
  };
}

/**
 * @param {string} length
 * @returns {number}
 */
function pixels(length) {
  if (!/^\d+px$/.test(length)) {
    throw new Error(`Expected a viewport length in px, got "${length}".`);
  }
  return Number.parseInt(length, 10);
}
