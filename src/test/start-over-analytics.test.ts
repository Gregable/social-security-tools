import { describe, expect, it } from 'vitest';
import {
  entryScreenHash,
  START_OVER_EVENT,
  startOverProperties,
} from '#lib/analytics/start-over.ts';
import { UrlParams } from '#lib/url-params.ts';

describe('start over analytics', () => {
  it('names the event', () => {
    expect(START_OVER_EVENT).toBe('Calculator: Start Over');
  });

  it('reports whether the data was the demo and what triggered it', () => {
    expect(startOverProperties(true, 'bar')).toEqual({
      is_demo: true,
      trigger: 'bar',
    });
    expect(startOverProperties(false, 'nav')).toEqual({
      is_demo: false,
      trigger: 'nav',
    });
    expect(startOverProperties(false, 'back')).toEqual({
      is_demo: false,
      trigger: 'back',
    });
  });
});

describe('entryScreenHash', () => {
  it('is empty when no integration is active', () => {
    expect(entryScreenHash(null)).toBe('');
  });

  it('keeps the active integration', () => {
    expect(entryScreenHash('opensocialsecurity.com')).toBe(
      '#integration=opensocialsecurity.com'
    );
  });

  it('encodes an id so that it reads back unchanged', () => {
    const id = 'a&b=c d';
    expect(new UrlParams(entryScreenHash(id)).getIntegration()).toBe(id);
  });

  it('carries no person parameters', () => {
    const params = new UrlParams(entryScreenHash('opensocialsecurity.com'));
    expect(params.hasValidRecipientParams()).toBe(false);
    expect(params.hasValidRecipientEarnings()).toBe(false);
  });
});
