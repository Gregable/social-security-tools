/**
 * The animations that `npm run record-demos` makes, each for a light and a
 * dark page. Width and height are those of the files.
 */

import combined from './combined-demo.mp4';
import combinedDark from './combined-demo-dark.mp4';
import combinedDarkPoster from './combined-demo-dark-poster.jpg';
import combinedPoster from './combined-demo-poster.jpg';
import copyPaste from './copy-paste-demo.mp4';
import copyPasteDark from './copy-paste-demo-dark.mp4';
import copyPasteDarkPoster from './copy-paste-demo-dark-poster.jpg';
import copyPastePoster from './copy-paste-demo-poster.jpg';
import futureEarnings from './future-earnings-demo.mp4';
import futureEarningsDark from './future-earnings-demo-dark.mp4';
import futureEarningsDarkPoster from './future-earnings-demo-dark-poster.jpg';
import futureEarningsPoster from './future-earnings-demo-poster.jpg';
import pia from './pia-demo.mp4';
import piaDark from './pia-demo-dark.mp4';
import piaDarkPoster from './pia-demo-dark-poster.jpg';
import piaPoster from './pia-demo-poster.jpg';
import strategy from './strategy-demo.mp4';
import strategyDark from './strategy-demo-dark.mp4';
import strategyDarkPoster from './strategy-demo-dark-poster.jpg';
import strategyPoster from './strategy-demo-poster.jpg';

export interface Demo {
  light: { video: string; poster: string };
  dark: { video: string; poster: string };
  width: number;
  height: number;
}

export const COPY_PASTE_DEMO: Demo = {
  light: { video: copyPaste, poster: copyPastePoster },
  dark: { video: copyPasteDark, poster: copyPasteDarkPoster },
  width: 912,
  height: 500,
};

export const FUTURE_EARNINGS_DEMO: Demo = {
  light: { video: futureEarnings, poster: futureEarningsPoster },
  dark: { video: futureEarningsDark, poster: futureEarningsDarkPoster },
  width: 1080,
  height: 380,
};

export const PIA_DEMO: Demo = {
  light: { video: pia, poster: piaPoster },
  dark: { video: piaDark, poster: piaDarkPoster },
  width: 990,
  height: 722,
};

export const COMBINED_DEMO: Demo = {
  light: { video: combined, poster: combinedPoster },
  dark: { video: combinedDark, poster: combinedDarkPoster },
  width: 990,
  height: 1130,
};

export const STRATEGY_DEMO: Demo = {
  light: { video: strategy, poster: strategyPoster },
  dark: { video: strategyDark, poster: strategyDarkPoster },
  width: 1260,
  height: 1438,
};
