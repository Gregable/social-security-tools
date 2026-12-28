import { describe, expect, it } from 'vitest';
import { storyTargets } from '../../../scripts/visual/targets.js';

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

describe('storyTargets', () => {
  it('pictures a story once, at desktop width', () => {
    expect(storyTargets([{ id: 'a--b' }])).toEqual([
      { name: 'a--b', storyId: 'a--b', width: 1200, height: 900 },
    ]);
  });

  it('uses the size of the viewport a story sets', () => {
    expect(storyTargets([storyAt('phone')])).toEqual([
      { name: 'a--b', storyId: 'a--b', width: 390, height: 844 },
    ]);
  });

  it('takes one picture per width a story lists', () => {
    const story = {
      id: 'a--b',
      parameters: { visual: { widths: [1280, 390] } },
    };
    expect(storyTargets([story])).toEqual([
      { name: 'a--b-1280px', storyId: 'a--b', width: 1280, height: 900 },
      { name: 'a--b-390px', storyId: 'a--b', width: 390, height: 900 },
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
