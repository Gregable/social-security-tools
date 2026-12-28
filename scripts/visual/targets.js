/**
 * Which pictures to take of which story.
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
 * @property {string} name file name of the picture, without its extension
 * @property {string} storyId
 * @property {number} width window size in CSS pixels
 * @property {number} height
 */

export const DEFAULT_SIZE = Object.freeze({ width: 1200, height: 900 });

/**
 * One picture per story, at the size of the viewport the story sets, or one
 * per width in the story's `visual.widths` parameter.
 *
 * @param {Story[]} stories
 * @returns {Target[]}
 */
export function storyTargets(stories) {
  return stories.flatMap((story) => {
    const widths = story.parameters?.visual?.widths;
    if (widths === undefined) {
      return [{ name: story.id, storyId: story.id, ...viewportSize(story) }];
    }
    // Without a picture, no change to the story would ever show.
    if (widths.length === 0) {
      throw new Error(`Story ${story.id} lists no widths to picture it at.`);
    }
    return widths.map((width) => ({
      name: `${story.id}-${width}px`,
      storyId: story.id,
      width,
      height: DEFAULT_SIZE.height,
    }));
  });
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
