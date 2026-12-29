/**
 * Keeps dark mode whole: every color in the styles has a light and a dark
 * value, and text stays readable on the dark backgrounds.
 */

import { globSync, readFileSync } from 'node:fs';
import { parse, parseCss } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';
import { getMonthYearColor } from '#lib/strategy/ui/index.ts';

const COLORS_FILE = 'src/colors.css';

interface Declaration {
  file: string;
  property: string;
  value: string;
}

function declarationsIn(file: string): Declaration[] {
  const source = readFileSync(file, 'utf8');
  const sheet = file.endsWith('.css')
    ? parseCss(source)
    : parse(source, { modern: true }).css;
  const found: Declaration[] = [];
  JSON.stringify(sheet, (_key, node) => {
    if (node?.type === 'Declaration') {
      found.push({ file, property: node.property, value: node.value });
    }
    return node;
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

function hexLevels(hex: string): number[] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

/** The dark value of a named color. */
function dark(name: string): number[] {
  return hexLevels(
    (named.get(`--color-${name}`) ?? '').match(/#[0-9a-f]{6}/g)?.at(-1) ?? ''
  );
}

const names = [...named.keys()].map((name) => name.slice('--color-'.length));

describe('on a dark page', () => {
  const texts = names.filter(
    (name) =>
      /(^|-)(text|ink|heading|link|person)(-|$)/.test(name) &&
      !/-(solid|line)$|-chart-/.test(name)
  );
  const panels = [
    'page',
    'panel',
    'panel-strong',
    'blue-panel',
    'green-panel',
    'amber-panel',
  ];

  it.each(texts)('%s is readable on every panel', (text) => {
    for (const panel of panels) {
      expect(contrast(dark(text), dark(panel)), panel).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it.each(
    names.filter((name) => name.includes('-solid') && name !== 'on-solid')
  )('white is readable on %s', (solid) => {
    expect(contrast([255, 255, 255], dark(solid))).toBeGreaterThanOrEqual(4.5);
  });

  it('text is readable on every color of the strategy grid', () => {
    for (let months = 62 * 12; months <= 70 * 12; months++) {
      const { dark: cell } = getMonthYearColor(months, 62 * 12, 70 * 12);
      const [hue, saturation, lightness] = (cell.match(/[\d.]+/g) ?? []).map(
        Number
      );
      expect(
        contrast(
          dark('text'),
          hslLevels(hue, saturation / 100, lightness / 100)
        ),
        cell
      ).toBeGreaterThanOrEqual(4.5);
    }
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
