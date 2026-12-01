import posthog from 'posthog-js';
import { mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SiteLink from '../../routes/guides/integrations/SiteLink.svelte';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

describe('integrations guide site link', () => {
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
  });

  function render(href: string): HTMLAnchorElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(SiteLink, {
      target,
      props: { href, destination: 'retirementchartplotter' },
    });
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    const link = target.querySelector('a');
    if (link === null) throw new Error('expected a link');
    return link;
  }

  it('links straight to the site, followed, showing its domain', () => {
    const link = render('https://www.retirementchartplotter.com/');

    expect(link.getAttribute('href')).toBe(
      'https://www.retirementchartplotter.com/'
    );
    expect(link.textContent?.trim()).toBe('retirementchartplotter.com');
    expect(link.hasAttribute('rel')).toBe(false);
    expect(link.hasAttribute('target')).toBe(false);
  });

  it('records a click as an outbound click from the guide', () => {
    const link = render('https://www.retirementchartplotter.com/');

    link.addEventListener('click', (e) => e.preventDefault());
    link.click();
    expect(posthog.capture).toHaveBeenCalledWith('Outbound: Clicked', {
      destination: 'retirementchartplotter',
      placement: 'integrations-guide',
    });
  });
});
