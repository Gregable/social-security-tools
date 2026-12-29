/**
 * Keeps the site readable in light and dark: every color in the styles has a
 * value for both, and text has a contrast of 4.5:1 (WCAG AA) on what it is on.
 */

import { globSync, readFileSync } from 'node:fs';
import { parse, parseCss } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';
import {
  getStrategyColor,
  isPaleStrategyColor,
} from '#lib/strategy/calculations/alternative-strategies.ts';
import { getMonthYearColor } from '#lib/strategy/ui/index.ts';

const COLORS_FILE = 'src/colors.css';

interface Declaration {
  file: string;
  property: string;
  value: string;
}

/** Calls `visit` with each node of the file's styles. */
function visitStyles(file: string, visit: (node: any, source: string) => void) {
  const source = readFileSync(file, 'utf8');
  const sheet = file.endsWith('.css')
    ? parseCss(source)
    : parse(source, { modern: true }).css;
  JSON.stringify(sheet, (_key, node) => {
    if (node?.type) visit(node, source);
    return node;
  });
}

function declarationsIn(file: string): Declaration[] {
  const found: Declaration[] = [];
  visitStyles(file, ({ type, property, value }) => {
    if (type === 'Declaration') found.push({ file, property, value });
  });
  return found;
}

const files = globSync(
  'src/{app.css,colors.css,lib/**/*.svelte,routes/**/*.{css,svelte}}'
);
const declarations = files.flatMap(declarationsIn);
const named = new Map(
  declarations
    .filter(
      ({ file, property }) =>
        file === COLORS_FILE && property.startsWith('--color-')
    )
    .map(({ property, value }) => [property, value])
);

/** Removes each `name(...)`, with the parentheses inside it. */
function without(name: string, value: string): string {
  const start = value.indexOf(`${name}(`);
  if (start === -1) return value;
  let end = start + name.length;
  let depth = 0;
  do {
    if (value[end] === '(') depth++;
    if (value[end] === ')') depth--;
    end++;
  } while (depth > 0);
  return value.slice(0, start) + without(name, value.slice(end));
}

/** The CSS color names. */
const NAMED =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen';

/** A hex color, also inside a data URL, a color function or a color name. */
const COLOR = new RegExp(
  `(?:#|%23)[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|oklch|oklab)\\([^()]*\\)|(?<![\\w-])(?:${NAMED.replaceAll(' ', '|')})(?![\\w-])`,
  'gi'
);

/** Black shadows and faint white shines, which suit light and dark. */
function worksOnBoth(property: string, color: string): boolean {
  if (property === 'filter' && color === '#000') return true;
  const [red, green, blue, alpha] = (color.match(/[\d.]+/g) ?? []).map(Number);
  if (red !== green || green !== blue) return false;
  if (red === 0) return alpha < 1 && /shadow|^background/.test(property);
  return red === 255 && alpha <= 0.85;
}

/** Each `style:property="..."` and `style="..."` with a fixed value. */
function inlineStylesIn(file: string): Declaration[] {
  const { fragment } = parse(readFileSync(file, 'utf8'), { modern: true });
  const found: Declaration[] = [];
  JSON.stringify(fragment, (_key, node) => {
    const isStyle =
      node?.type === 'StyleDirective' ||
      (node?.type === 'Attribute' && node.name === 'style');
    if (isStyle && Array.isArray(node.value)) {
      for (const { type, data } of node.value) {
        if (type === 'Text') {
          found.push({ file, property: node.name, value: data });
        }
      }
    }
    return node;
  });
  return found;
}

describe('colors', () => {
  it('are named in colors.css or come as a light-dark() pair', () => {
    const inline = files
      .filter((file) => file.endsWith('.svelte'))
      .flatMap(inlineStylesIn);
    // In colors.css, a color with one value is there on purpose.
    const single = [...declarations, ...inline]
      .filter(({ file }) => file !== COLORS_FILE)
      .filter(
        ({ property }) => !/^(animation|transition|grid|font)/.test(property)
      )
      .flatMap(({ file, property, value }) =>
        (without('light-dark', value).match(COLOR) ?? [])
          .filter((color) => !worksOnBoth(property, color))
          .map((color) => `${file}: ${property}: ${color}`)
      );
    expect(single).toEqual([]);
  });

  it('are all defined and all used', () => {
    const sources = [...files, ...globSync('src/lib/**/*.ts')]
      .filter((file) => file !== COLORS_FILE)
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    const used = new Set(sources.match(/--color-[a-z-]+[a-z]/g));
    // Built from `first` and `second` in recipient-colors.ts.
    const built = [...named.keys()].filter((name) =>
      /-(first|second)-chart-/.test(name)
    );
    expect([...used].filter((name) => !named.has(name))).toEqual([]);
    expect(
      [...named.keys()].filter(
        (name) => !used.has(name) && !built.includes(name)
      )
    ).toEqual([]);
  });
});

/** @returns Relative luminance, as WCAG defines it. */
function luminance([red, green, blue]: number[]): number {
  const [r, g, b] = [red, green, blue].map((level) => {
    const share = level / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: number[], other: number[]): number {
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b
  );
  return (light + 0.05) / (dark + 0.05);
}

type Mode = 'light' | 'dark';

/** The opaque hex colors in a CSS value: one, or each stop of a gradient. */
function colorsIn(value: string, mode: Mode): number[][] {
  const pairs = value.replaceAll(
    /var\((--color-[a-z-]+)\)/g,
    (_, name) => named.get(name) ?? ''
  );
  const picked = without('rgba', without('rgb', pairs)).replaceAll(
    /light-dark\(([^,()]*),([^()]*)\)/g,
    (_, light, dark) => (mode === 'light' ? light : dark)
  );
  const colors = picked.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi) ?? [];
  return colors.map(hexLevels);
}

function hexLevels(hex: string): number[] {
  const digits = hex.length === 4 ? hex.replaceAll(/[0-9a-f]/gi, '$&$&') : hex;
  return [1, 3, 5].map((i) => Number.parseInt(digits.slice(i, i + 2), 16));
}

const names = [...named.keys()].map((name) => name.slice('--color-'.length));
const texts = names.filter(
  (name) =>
    /(^|-)(text|ink|heading|link|person)(-|$)/.test(name) &&
    !/-(solid|line)$|-chart-|^chart-/.test(name)
);
const chartTexts = names.filter((name) => /chart-(.*-)?text$/.test(name));
const panels = [
  'page',
  'panel',
  'panel-strong',
  'blue-panel',
  'green-panel',
  'amber-panel',
];
const solids = names.filter(
  (name) => name.includes('-solid') && name !== 'on-solid'
);

interface Rule {
  file: string;
  selector: string;
  color?: string;
  background?: string;
}

function rulesIn(file: string): Rule[] {
  const found: Rule[] = [];
  visitStyles(file, ({ type, prelude, block }, source) => {
    if (type !== 'Rule') return;
    const lastValue = (property: RegExp): string | undefined =>
      block.children.findLast((child: { property?: string }) =>
        property.test(child.property ?? '')
      )?.value;
    found.push({
      file,
      selector: source.slice(prelude.start, prelude.end),
      color: lastValue(/^color$/),
      background: lastValue(/^background(-color)?$/),
    });
  });
  return found;
}

/**
 * Rules with a background and a text color, their own or, for one that only
 * applies on hover, the color the same element has without it. Finds faint text
 * in states that no picture of the visual review shows.
 */
const rulesWithBoth = files.flatMap(rulesIn).flatMap((rule, _i, rules) => {
  const resting = rule.selector.replaceAll(':hover', '');
  const color =
    rule.color ??
    rules.find(
      ({ file, selector, color }) =>
        file === rule.file && selector === resting && color !== undefined
    )?.color;
  const { background } = rule;
  return color && background ? [{ ...rule, color, background }] : [];
});

it('finds the colors to check', () => {
  expect(texts).not.toEqual([]);
  expect(chartTexts).not.toEqual([]);
  expect(solids).not.toEqual([]);
  expect(rulesWithBoth).not.toEqual([]);
});

describe.each(['light', 'dark'] as const)('on a %s page', (mode) => {
  const levels = (name: string) => colorsIn(`var(--color-${name})`, mode)[0];
  const contrastOf = (text: string, background: string) =>
    contrast(levels(text), levels(background));

  it.each(texts)('%s is readable on every panel', (text) => {
    for (const panel of panels) {
      expect(contrastOf(text, panel), panel).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(solids)('white is readable on %s', (solid) => {
    expect(contrastOf('on-solid', solid)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ...chartTexts.map((name) => [name, 'page']),
    // Lines with text in the same color.
    ['chart-own', 'page'],
    ['chart-survivor', 'page'],
    ['chart-mortality', 'page'],
    // Each person's name on their area.
    ['first-chart-text', 'first-chart-fill'],
    ['second-chart-text', 'second-chart-fill'],
    // The amounts at the edges of the bend point chart.
    ['page', 'chart-earnings'],
    ['page', 'link'],
  ])('%s is readable on %s in a chart', (text, background) => {
    expect(contrastOf(text, background)).toBeGreaterThanOrEqual(4.5);
  });

  it('text is readable on every color for how good a strategy is', () => {
    const strategies = [
      { percent: 100, isOptimal: true },
      ...[99, 98.9, 95, 90, 85, 80, 79.9].map((percent) => ({
        percent,
        isOptimal: false,
      })),
    ];
    for (const { percent, isOptimal } of strategies) {
      const color = getStrategyColor(percent, isOptimal);
      const text = isPaleStrategyColor(percent, isOptimal)
        ? 'on-pale-scale'
        : 'on-solid';
      expect(
        contrast(levels(text), colorsIn(color, mode)[0]),
        color
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text is readable on every color of the strategy grid', () => {
    for (let months = 62 * 12; months <= 70 * 12; months++) {
      const cell = getMonthYearColor(months, 62 * 12, 70 * 12)[mode];
      const [hue, saturation, lightness] = (cell.match(/[\d.]+/g) ?? []).map(
        Number
      );
      expect(
        contrast(
          levels('text'),
          hslLevels(hue, saturation / 100, lightness / 100)
        ),
        cell
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text is readable on the background its own rule gives it', () => {
    const faint = rulesWithBoth.filter(({ color, background }) => {
      const [text] = colorsIn(color, mode);
      const backgrounds = colorsIn(background, mode);
      return text && backgrounds.some((back) => contrast(text, back) < 4.5);
    });
    expect(faint).toEqual([]);
  });
});

function hslLevels(
  hue: number,
  saturation: number,
  lightness: number
): number[] {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return 255 * (lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  });
}
