export interface RecipientColors {
  dark: string;
  medium: string;
  light: string;
}

/**
 * Returns a dark, medium, and light color for the recipient, named for how
 * they look on a light page. A canvas needs them passed through `canvasColor`.
 * First and only recipients are orange, while second recipients are green.
 */
export function recipientColors(recipient: {
  first: boolean;
}): RecipientColors {
  if (recipient.first) {
    return chartColors('first');
  } else {
    return chartColors('second');
  }
}

function chartColors(person: 'first' | 'second'): RecipientColors {
  return {
    dark: `var(--color-${person}-chart-text)`,
    medium: `var(--color-${person}-chart-line)`,
    light: `var(--color-${person}-chart-fill)`,
  };
}
