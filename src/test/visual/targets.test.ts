import { describe, expect, it } from 'vitest';
import { pageTargets, storyTargets } from '../../../scripts/visual/targets.js';

const options = {
  phone: { styles: { width: '390px', height: '844px' } },
  percent: { styles: { width: '100%', height: '100%' } },
};

function storyAt(viewport: string) {
  return {
    id: 'a--b',
    storyGlobals: { viewport: { value: viewport } },
    parameters: { viewport: { options } },
  };
}

const url = '/iframe.html?id=a--b&viewMode=story';

describe('storyTargets', () => {
  it('pictures a story at desktop width, in light and dark', () => {
    expect(storyTargets([{ id: 'a--b' }])).toEqual([
      { file: 'a--b.png', colorScheme: 'light', url, width: 1200, height: 900 },
      {
        file: 'a--b.dark.png',
        colorScheme: 'dark',
        url,
        width: 1200,
        height: 900,
      },
    ]);
  });

  it('uses the size of the viewport a story sets', () => {
    const [light, dark] = storyTargets([storyAt('phone')]);
    expect(light).toMatchObject({ width: 390, height: 844 });
    expect(dark).toMatchObject({ width: 390, height: 844 });
  });

  it('takes pictures at each width a story lists', () => {
    const story = {
      id: 'a--b',
      parameters: { visual: { widths: [1280, 390] } },
    };
    const targets = storyTargets([story]);
    expect(targets.map(({ file, width }) => [file, width])).toEqual([
      ['a--b-1280px.png', 1280],
      ['a--b-1280px.dark.png', 1280],
      ['a--b-390px.png', 390],
      ['a--b-390px.dark.png', 390],
    ]);
  });

  it('rejects an empty list of widths', () => {
    const story = { id: 'a--b', parameters: { visual: { widths: [] } } };
    expect(() => storyTargets([story])).toThrow(/a--b lists no widths/);
  });

  it('rejects a viewport that is not defined', () => {
    expect(() => storyTargets([storyAt('phnoe')])).toThrow(/"phnoe"/);
  });

  it('rejects a viewport without a size in px', () => {
    expect(() => storyTargets([storyAt('percent')])).toThrow(/"100%"/);
  });
});

describe('pageTargets', () => {
  it('pictures every page except the embeds and the 404 page', () => {
    const targets = pageTargets([
      'index.html',
      '404.html',
      'embed/bend-points.html',
      'guides/pia.html',
    ]);
    expect(targets.map(({ file, url }) => [file, url])).toEqual([
      ['page-index.jpg', '/'],
      ['page-index.dark.jpg', '/'],
      ['page-guides-pia.jpg', '/guides/pia'],
      ['page-guides-pia.dark.jpg', '/guides/pia'],
    ]);
  });
});
