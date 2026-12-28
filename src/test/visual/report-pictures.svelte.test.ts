/**
 * Runs the script of a packed report. In the component project, because it
 * needs a DOM.
 */

import { expect, it } from 'vitest';
import { embedPictures } from '../../../scripts/visual/report.js';

it('answers the viewer with the pictures stored in the page', () => {
  const page = embedPictures('<div id="app"></div>', {
    'after/1-to-review/a b.png': 'data:image/png;base64,AAAA',
  });
  const script = new DOMParser()
    .parseFromString(page, 'text/html')
    .querySelector('script');
  new Function(script?.textContent ?? '')();

  const byProperty = document.createElement('img');
  byProperty.src = 'after/1-to-review/a%20b.png';
  expect(byProperty.getAttribute('src')).toBe('data:image/png;base64,AAAA');

  const byAttribute = document.createElement('img');
  byAttribute.setAttribute('src', 'after/1-to-review/a%20b.png');
  byAttribute.setAttribute('alt', 'after/1-to-review/a%20b.png');
  expect(byAttribute.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  expect(byAttribute.alt).toBe('after/1-to-review/a%20b.png');

  const elsewhere = document.createElement('img');
  elsewhere.setAttribute('src', 'logo.png');
  expect(elsewhere.getAttribute('src')).toBe('logo.png');
});
