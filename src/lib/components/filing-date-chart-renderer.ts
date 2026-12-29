import { benefitOnDateNominal } from '#lib/benefit-calculator.ts';
import { canvasColor } from '#lib/canvas-color.ts';
import {
  type ChartLayout,
  dollarLineIncrement,
  renderHorizontalLine,
  renderTextInBox,
} from '#lib/components/chart-utils.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import {
  LINE_DASH,
  LINE_LABEL_FONT,
  lineLabel,
  overlaps,
  type Rect,
  rotatedLabelAt,
} from './filing-date-chart-labels';
import {
  canvasX,
  canvasY,
  dateX,
  maxRenderedYDollars,
} from './filing-date-chart-math';

/**
 * Render horizontal dollar-amount grid lines.
 */
export function renderHorizontalLines(
  ctx: CanvasRenderingContext2D,
  recipient: Recipient,
  layout: ChartLayout
): void {
  const maxY = maxRenderedYDollars(recipient);

  ctx.save();
  ctx.strokeStyle = canvasColor('var(--color-chart-grid)');
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]);

  renderHorizontalLine(
    ctx,
    Money.from(0),
    canvasY(Money.from(0), maxY, layout),
    layout.canvasWidth
  );

  if (maxY.value() < 500) {
    ctx.restore();
    return;
  }

  const increment = dollarLineIncrement(maxY);

  for (let i = increment; i.value() < maxY.value(); i = i.plus(increment)) {
    renderHorizontalLine(ctx, i, canvasY(i, maxY, layout), layout.canvasWidth);
  }

  ctx.restore();
}

/**
 * Render vertical year grid lines with rotated year labels.
 *
 * @param coveredBy An area that another label will be drawn over. A year
 *     label that would overlap it is left out, rather than half covered.
 */
export function renderYearVerticalLines(
  ctx: CanvasRenderingContext2D,
  recipient: Recipient,
  layout: ChartLayout,
  coveredBy: Rect | null = null
): void {
  const maxY = maxRenderedYDollars(recipient);
  const birthdate = recipient.birthdate;

  ctx.save();
  ctx.strokeStyle = canvasColor('var(--color-chart-axis-line)');
  ctx.setLineDash([2, 2]);

  let startDate = birthdate.dateAtSsaAge(
    MonthDuration.initFromYearsMonths({ years: 62, months: 0 })
  );
  const endDate = birthdate.dateAtSsaAge(
    MonthDuration.initFromYearsMonths({ years: 71, months: 0 })
  );

  // If the start date doesn't fall on a year value, move it forward until
  // it does.
  if (startDate.monthIndex() !== 0)
    startDate = MonthDate.initFromYearsMonths({
      years: startDate.year() + 1,
      months: 0,
    });

  // Iterate over each year within the date range.
  for (
    let date = MonthDate.copyFrom(startDate);
    date.lessThanOrEqual(endDate);
    date = date.addDuration(
      MonthDuration.initFromYearsMonths({ years: 1, months: 0 })
    )
  ) {
    const x = canvasX(date, birthdate, layout);

    // Draw vertical line.
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasY(Money.from(0), maxY, layout));
    ctx.stroke();

    // Print the year vertically atop the line, with a white rectangle behind
    // the text, so that the line isn't going through the text.
    const text = `${date.year()}`;
    const textWidth = ctx.measureText(text).width;
    const ypos = layout.reservedTop - textWidth - 5;
    if (
      coveredBy !== null &&
      overlaps(rotatedLabelAt(x + 5, ypos, textWidth).bounds, coveredBy)
    ) {
      continue;
    }
    ctx.save();
    ctx.translate(x + 5, ypos);
    ctx.rotate((-90 * Math.PI) / 180);
    ctx.fillStyle = canvasColor('var(--color-chart-year-text)');
    renderTextInBox(ctx, text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Calculates benefit boxes: the step-function regions showing benefit at
 * each date given the selected filing date.
 *
 * @returns Array of [x, y, benefit] tuples for each step.
 */
export function benefitBoxes(
  recipient: Recipient,
  selectedDate: MonthDate,
  layout: ChartLayout
): Array<[number, number, Money]> {
  const maxY = maxRenderedYDollars(recipient);
  const birthdate = recipient.birthdate;

  const boxes: Array<[number, number, Money]> = [];
  let benefit = benefitOnDateNominal(recipient, selectedDate, selectedDate);
  boxes.push([
    canvasX(selectedDate, birthdate, layout),
    canvasY(benefit, maxY, layout),
    benefit,
  ]);

  const endDate = dateX(layout.canvasWidth, birthdate, layout);
  for (
    let i = selectedDate;
    i.lessThanOrEqual(endDate);
    i = i.addDuration(new MonthDuration(1))
  ) {
    if (
      benefitOnDateNominal(recipient, selectedDate, i).value() !==
      benefit.value()
    ) {
      benefit = benefitOnDateNominal(recipient, selectedDate, i);
      boxes.push([
        canvasX(i, birthdate, layout),
        canvasY(benefit, maxY, layout),
        benefit,
      ]);
    }
  }
  return boxes;
}

/**
 * Renders the filled step-function boxes showing benefit amounts.
 */
export function renderFilingDateBenefitBoxes(
  ctx: CanvasRenderingContext2D,
  boxes: Array<[number, number, Money]>,
  recipient: Recipient,
  layout: ChartLayout
): void {
  const maxY = maxRenderedYDollars(recipient);

  ctx.save();
  ctx.strokeStyle = canvasColor(recipient.colors().medium);
  ctx.lineWidth = 2;
  ctx.beginPath();

  // Horizontal line from full right to starting date,
  // along the bottom ($0 axis).
  const zeroY = canvasY(Money.from(0), maxY, layout);
  ctx.moveTo(layout.canvasWidth, zeroY);
  ctx.lineTo(boxes[0][0], zeroY);
  for (let i = 0; i < boxes.length; i++) {
    const [x, y, _] = boxes[i];
    // First draw horizontally to the same date but the previous benefit.
    // This avoids a diagonal line when the benefit changes.
    if (i !== 0) {
      const [_x0, y0, _benefit] = boxes[i - 1];
      ctx.lineTo(x, y0);
    }
    ctx.lineTo(x, y);
  }
  // Draw all of the way to the right edge of the chart.
  ctx.lineTo(layout.canvasWidth, boxes[boxes.length - 1][1]);

  ctx.fillStyle = canvasColor(recipient.colors().light);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders text labels (dollars) for benefits along the edges of the boxes.
 *
 * Strategy (in order):
 * 1) Above and to the left of the box
 * 2) Same, but shorter text (no " / mo")
 * 3) To the left, vertically centered
 * 4) Same, but shorter text
 * 5) Give up
 */
export function renderBenefitLabels(
  ctx: CanvasRenderingContext2D,
  boxes: Array<[number, number, Money]>,
  recipient: Recipient,
  layout: ChartLayout
): void {
  const maxY = maxRenderedYDollars(recipient);

  ctx.save();
  ctx.fillStyle = canvasColor(recipient.colors().dark);
  ctx.font = '14px Helvetica';
  const fontHeight = 12;

  for (let boxIt = 0; boxIt < boxes.length; ++boxIt) {
    const [boxX, boxY, benefit] = boxes[boxIt];

    let horizSpace = layout.canvasWidth - boxX;
    if (boxes.length - 1 > boxIt) horizSpace = boxes[boxIt + 1][0] - boxX;
    let vertSpace = 100; // typically have plenty to top of chart.
    if (boxes.length - 1 > boxIt) vertSpace = boxY - boxes[boxIt + 1][1];

    // Prefer to fix text above, rather than left.
    let text = `${benefit.wholeDollars()} / mo`;
    let textBox = ctx.measureText(text);
    if (textBox.width + 10 < horizSpace && fontHeight + 10 < vertSpace) {
      renderTextInBox(ctx, text, boxX + 5, boxY - 5);
      continue;
    }

    // Again above, using shorter text.
    text = benefit.wholeDollars();
    textBox = ctx.measureText(text);
    if (textBox.width + 10 < horizSpace && fontHeight + 10 < vertSpace) {
      renderTextInBox(ctx, text, boxX + 5, boxY - 5);
      continue;
    }

    // Attempt to fix box 0 to the left of the text
    const boxMinX = boxIt === 0 ? 1 : boxes[boxIt - 1][0];
    const boxMaxY =
      boxIt === 0 ? canvasY(Money.from(0), maxY, layout) : boxes[boxIt - 1][1];
    horizSpace = boxX - boxMinX;
    vertSpace = boxMaxY - boxY;

    text = `${benefit.wholeDollars()} / mo`;
    textBox = ctx.measureText(text);
    if (textBox.width + 15 < horizSpace && fontHeight + 15 < vertSpace) {
      renderTextInBox(
        ctx,
        text,
        boxX - 8 - textBox.width,
        boxMaxY - (vertSpace - fontHeight) / 2 - fontHeight
      );
      continue;
    }

    // Try again with shorter text, removing ' / mo';
    text = benefit.wholeDollars();
    textBox = ctx.measureText(text);
    if (textBox.width + 15 < horizSpace && fontHeight + 15 < vertSpace) {
      renderTextInBox(
        ctx,
        text,
        boxX - 8 - textBox.width,
        boxMaxY - (vertSpace - fontHeight) / 2 - fontHeight
      );
    }
    // Give up and move to next box.
  }
  ctx.restore();
}

/**
 * Render the trendline showing benefit at each possible filing date.
 */
export function renderTrendline(
  ctx: CanvasRenderingContext2D,
  recipient: Recipient,
  userFloor: number,
  layout: ChartLayout
): void {
  const maxY = maxRenderedYDollars(recipient);
  const birthdate = recipient.birthdate;

  ctx.save();
  ctx.strokeStyle = canvasColor(recipient.colors().medium);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();

  const startDate = birthdate.dateAtSsaAge(new MonthDuration(userFloor));
  const endDate = birthdate.dateAtSsaAge(
    MonthDuration.initFromYearsMonths({ years: 70, months: 0 })
  );

  for (
    let i = startDate;
    i.lessThanOrEqual(endDate);
    i = i.addDuration(new MonthDuration(1))
  ) {
    const thisX = canvasX(i, birthdate, layout);
    const yDollars = benefitOnDateNominal(recipient, i, i);
    const thisY = canvasY(yDollars, maxY, layout);
    if (i.monthsSinceEpoch() === startDate.monthsSinceEpoch()) {
      ctx.moveTo(thisX, thisY);
    } else {
      ctx.lineTo(thisX, thisY);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a vertical dashed line at the selected date with a label, which is
 * the month and year unless other text is given.
 *
 * The selected date is passed as a MonthDate (not a pixel) so the line and its
 * label land on the same month regardless of the current canvas width. The
 * pixel position is recomputed here via canvasX for whatever width is in
 * effect, which keeps screen and print output consistent. See issue #561.
 */
export function renderSelectedDateVerticalLine(
  ctx: CanvasRenderingContext2D,
  date: MonthDate,
  recipient: Recipient,
  layout: ChartLayout,
  text: string = `${date.monthName()} ${date.year()}`
): void {
  const x = canvasX(date, recipient.birthdate, layout);
  if (x < layout.reservedLeft || x >= layout.canvasWidth) return;

  ctx.save();

  ctx.font = LINE_LABEL_FONT;
  const textWidth = ctx.measureText(text).width;
  const label = lineLabel(x, textWidth, layout);

  // blueish dashed line:
  ctx.strokeStyle = canvasColor('var(--color-link)');
  ctx.setLineDash(LINE_DASH);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 2;

  // Draw vertical line. It starts where the label's text ends, rather than
  // running on up to the slider, where only the filing date line belongs.
  ctx.beginPath();
  ctx.moveTo(x, label.anchorY - textWidth);
  ctx.lineTo(x, layout.canvasHeight);
  ctx.stroke();
  ctx.save();
  ctx.translate(label.anchorX, label.anchorY);
  ctx.rotate((-90 * Math.PI) / 180);
  ctx.fillStyle = canvasColor('var(--color-link)');
  renderTextInBox(ctx, text, 0, 0);
  ctx.restore();

  ctx.restore();
}
