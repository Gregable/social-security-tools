<script lang="ts">
import { afterUpdate, onMount, tick } from 'svelte';

let sliderEl: HTMLDivElement;
let handleEl: HTMLSpanElement;
let handleLabelEl: HTMLSpanElement;

export let value: number = 0;

/**
 * Minimum value shown on the slider.
 */
export let floor: number = 0;

/**
 * Maximum value shown on the slider.
 */
export let ceiling: number = 10;

export let userFloor: number = floor;
export let userCeiling: number = ceiling;

/**
 * Increment between slider values.
 */
export let step: number = 1;

/**
 * Color of the ticks to the left of the slider handle.
 */
export let tickLeftColor: string = 'var(--color-slider-active)';
/**
 * Color of the ticks to the right of the slider handle.
 */
export let tickRightColor: string = 'var(--color-slider-rest)';
/**
 * Color of the bar to the left of the slider handle.
 */
export let barLeftColor: string = 'var(--color-slider-active)';
/**
 * Color of the bar to the right of the slider handle.
 */
export let barRightColor: string = 'var(--color-slider-rest)';
/**
 * Color of the slider handle.
 */
export let handleColor: string = 'var(--color-slider-active)';
/**
 * Color of the slider handle inner dot when selected.
 */
export let handleSelectedColor: string = 'var(--color-slider-pressed)';
/**
 * Text color of the tick labels, as well as the slider handle label.
 */
export let tickLabelColor: string = 'var(--color-ink)';
/**
 * Text color of the tick legends.
 */
export let tickLegendColor: string = 'var(--color-ink)';

/**
 * Shows the ticks along the slider bar.
 * If ticksArray is unset, ticks will be shown at the step interval.
 */
export let showTicks: boolean = false;

/**
 * Selection of specific tick locations, labels, and legends. Overrides
 * the default ticks at the step interval and translate function.
 *
 * Usage:
 *   Values in the array should be either of form:
 *     {value: 1}
 *   or:
 *     {value: 1, label: "One", legend: "Foo", color: "#f00"}
 *
 *   Only value is required.
 *
 * If the array is empty, ticks will be shown at the step interval.
 */
export let ticksArray: Array<{
  value: number;
  label?: string;
  legend?: string;
  color?: string;
  legendColor?: string;
}> = [];

/**
 * Custom translate function. Use this if you want to translate the values
 * displayed in the slider bar. `label` is a string that can take the
 * following values:
 * - `'value'`: The current value label
 * - `'ceiling'`: The high label
 * - `'floor'`: The low label
 */
export let translate: (value: number, _label: string) => string = (
  value,
  _label
) => value.toLocaleString();

export let onchange: ((event: { value: number }) => void) | undefined =
  undefined;

// Reactive statement to call the callback when value changes
$: onchange?.({ value });

// The width of the slider in pixels, which places the handle and the ticks. It
// is 0 until the slider is laid out, and while it is hidden.
let width: number = 0;
function measure() {
  width = sliderEl.getBoundingClientRect().width;
}
onMount(() => {
  // Observing the slider rather than the window catches every change to its
  // width, such as a chart that lines its slider up again after a resize.
  const observer = new ResizeObserver(measure);
  observer.observe(sliderEl);

  // The observer does not run when the page is laid out for print, so listen
  // for that too. A chart does the same to line its slider up again, and the
  // slider has to measure after that. Browsers go through media queries in the
  // order they were created, and the chart creates its own as it mounts, which
  // is just after this.
  let printMediaQuery: MediaQueryList | null = null;
  let destroyed = false;
  tick().then(() => {
    if (destroyed) return;
    printMediaQuery = window.matchMedia('print');
    printMediaQuery.addEventListener('change', measure);
  });

  return () => {
    destroyed = true;
    observer.disconnect();
    printMediaQuery?.removeEventListener('change', measure);
  };
});

// If we're dragging the slider, it's selected. However, it can also be
// selected by tabbing to it. It also remains selected after dragging until
// the user clicks elsewhere.
let dragging: boolean = false;
let selected: boolean = false;

// True while the handle is pulsing to draw attention to itself. Cleared when
// the pulse animation ends.
let attention: boolean = false;

/**
 * Briefly pulses a ring around the handle, to show that it can be moved.
 * Does nothing for readers who have asked for reduced motion.
 */
export function drawAttention() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  attention = true;
}

function onFocus(_event: FocusEvent) {
  selected = true;
}
function onBlur(_event: FocusEvent) {
  selected = false;
}

function onStart(event: PointerEvent) {
  event.preventDefault();
  event.stopPropagation();
  dragging = true;
  handleEl.focus();
  dragTo(event.clientX);
}
function onMove(event: PointerEvent) {
  if (dragging) {
    dragTo(event.clientX);
  }
}
function onEnd(_event: PointerEvent) {
  dragging = false;
}
function onKeyDown(event: KeyboardEvent) {
  if (!selected) return;

  let val = value;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    val = Math.max(userFloor, val - step);
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    val = Math.min(userCeiling, val + step);
  } else if (event.key === 'PageDown') {
    val = Math.max(userFloor, val - step * 5);
  } else if (event.key === 'PageUp') {
    val = Math.min(userCeiling, val + step * 5);
  } else if (event.key === 'Home') {
    val = userFloor;
  } else if (event.key === 'End') {
    val = userCeiling;
  } else {
    return;
  }

  // Only prevent default if we actually changed the value. Otherwise, we
  // want to allow the default behavior of whatever key we didn't interpret.
  // For example, this could be <tab> which we want to allow to remove focus.
  event.preventDefault();
  event.stopPropagation();

  // Ensure that we snap to the nearest "step" increment unless we are at
  // the bounds:
  if (val > userFloor && val < userCeiling) {
    val = Math.round(val / step) * step;
  }
  // Ensure that we don't go out of bounds.
  val = Math.max(userFloor, Math.min(userCeiling, val));

  value = val;
}

/**
 * Set the value of the slider from the x coordinate of the event.
 * The value is rounded to the nearest step.
 * @param eventX The x coordinate of the event.
 */
function dragTo(eventX: number) {
  if (width <= 0) return;
  const percent = (eventX - sliderEl.getBoundingClientRect().left) / width;
  let val = floor + percent * (ceiling - floor);
  val = Math.round(val / step) * step;
  val = Math.max(userFloor, Math.min(userCeiling, val));
  value = val;
}

/**
 * Compute the pixel position of an element matching a given value,
 * considering the current width of the slider.
 * @param value The logical value to move the slider to.
 * @param floor The minimum value of the slider.
 * @param ceiling The maximum value of the slider.
 * @param width The width of the slider element.
 * @returns The position of the slider in pixels.
 */
function valueToPosition(
  value: number,
  floor: number,
  ceiling: number,
  width: number
): number {
  const percent = (value - floor) / (ceiling - floor);
  // Round to the nearest pixel, as the charts drawn under a slider do for the
  // same value, so that the handle sits directly above what it controls.
  return Math.round(percent * width);
}
let sliderPosition: string = '0px';
$: sliderPosition =
  width > 0
    ? `${valueToPosition(value, floor, ceiling, width)}px`
    : '0px';

// When the label for the handle changes, it's width may change as well.
// We need to update it's position to be centered over the handle.
let handleLabel: string = '';
$: handleLabel = translate(value, 'value');

/**
 * Update the position of the handle label based on the current value and
 * element width. Called in afterUpdate to ensure that the label has been
 * rendered before we try to measure it.
 */
function updateHandleLabel() {
  if (width <= 0) return;
  const rect = handleLabelEl.getBoundingClientRect();
  const percent = (value - floor) / (ceiling - floor);
  handleLabelEl.style.left = `${Math.round(percent * width) - rect.width / 2}px`;
}
afterUpdate(updateHandleLabel);

/**
 * Update the list of ticks based on the current input values.
 *
 * If `showTicks` is false, the list is empty. If `ticksArray` is non-empty,
 * it is used as the list of ticks. Otherwise, the list is generated from
 * `floor`, `ceiling`, and `step` with labels generated by `translate`.
 */
function updateTicks(
  width: number,
  floor: number,
  ceil: number,
  step: number,
  showTicks: boolean,
  ticksArray: Array<{ value: number; label?: string; legend?: string; legendColor?: string }>
): Array<{ value: number; label?: string; legend?: string; legendColor?: string; x?: number }> {
  if (!showTicks) return [];
  let ticks: Array<{
    value: number;
    label?: string;
    legend?: string;
    legendColor?: string;
    x?: number;
  }> = [];
  if (ticksArray.length > 0) {
    ticks = ticksArray;
    ticks.forEach((element) => {
      element.x = valueToPosition(element.value, floor, ceiling, width);
    });
    ticks = ticks.filter(
      (element) => element.value >= floor && element.value <= ceiling
    );
  } else {
    for (let i = floor; i <= ceil; i += step) {
      ticks.push({
        value: i,
        label: translate(i, 'tick'),
        x: valueToPosition(i, floor, ceiling, width),
      });
    }
  }
  return ticks;
}
let ticks: Array<{
  value: number;
  label?: string;
  legend?: string;
  color?: string;
  legendColor?: string;
  x?: number;
}> = [];
$: ticks =
  width > 0
    ? updateTicks(width, floor, ceiling, step, showTicks, ticksArray)
    : [];
</script>

<svelte:document
  on:pointermove={onMove}
  on:pointerdown={onBlur}
  on:pointerup={onEnd}
/>

<div
  class="slider"
  bind:this={sliderEl}
  style:--tick-left-color={tickLeftColor}
  style:--tick-right-color={tickRightColor}
  style:--bar-left-color={barLeftColor}
  style:--bar-right-color={barRightColor}
  style:--slider-position={sliderPosition}
  style:--handle-color={handleColor}
  style:--handle-selected-color={handleSelectedColor}
  style:--tick-label-color={tickLabelColor}
  style:--tick-legend-color={tickLegendColor}
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <span
    class="barWrapper noTouchAction"
    on:pointerdown={onStart}
    on:pointermove={onMove}
    on:pointerup={onEnd}
  >
    <span class="bar"></span>
  </span>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <span
    class="barWrapper selection noTouchAction"
    on:pointerdown={onStart}
    on:pointermove={onMove}
    on:pointerup={onEnd}
  >
    <span class="bar selection"></span>
  </span>
  <span
    class="handle noTouchAction"
    class:selected
    class:attention
    on:animationend={() => (attention = false)}
    tabindex="0"
    role="slider"
    aria-valuemin={floor}
    aria-valuemax={ceiling}
    aria-valuenow={value}
    aria-valuetext={translate(value, 'value')}
    on:pointerdown={onStart}
    on:pointermove={onMove}
    on:pointerup={onEnd}
    on:focus={onFocus}
    on:blur={onBlur}
    on:keydown={onKeyDown}
    bind:this={handleEl}
  ></span>
  <span class="handleLabel" bind:this={handleLabelEl}>{handleLabel}</span>
  <ul class="ticks">
    {#each ticks as tick}
      <li
        class="tick"
        class:right={tick.value > value}
        style:transform="translateX({tick.x}px)"
        style:background-color={tick.color}
      >
        {#if tick.label}
          <span class="tickLabel">{tick.label}</span>
        {/if}
        {#if tick.legend}
          <span class="tickLegend" style:color={tick.legendColor}>{tick.legend}</span>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .slider {
    width: 100%;
    display: inline-block;
    /* Set relative so that this becomes "positioned" and the children will be
     * positioned relative to this element. */
    position: relative;
    height: 4px;
    margin: 35px 0 15px 0;
    vertical-align: middle;
    user-select: none;
    box-sizing: border-box;
  }
  span {
    position: absolute;
    display: inline-block;
  }
  .noTouchAction {
    /* Prevent the browser from hijacking dragging on the sliders. */
    touch-action: none;
  }
  .barWrapper {
    left: 0;
    z-index: 1;
    width: 100%;
    height: 32px;
    padding-top: 16px;
    margin-top: -16px;
  }
  .barWrapper.selection {
    width: var(--slider-position, 0);
  }
  .bar {
    left: 0;
    z-index: 1;
    width: 100%;
    height: 4px;
    background-color: var(--bar-right-color);
    border-radius: 2px;
  }
  .bar.selection {
    z-index: 2;
    background-color: var(--bar-left-color);
    border-radius: 2px;
  }
  .handle {
    cursor: pointer;
    width: 32px;
    height: 32px;
    top: -14px; /* 32px (height) - 4px (bar height) / 2 */
    z-index: 3;
    background-color: var(--handle-color);
    border-radius: 16px;
    outline-color: var(--handle-selected-color);
    left: calc(var(--slider-position, 16px) - 16px);
  }
  .handle::after {
    /* Forms the inner dot on the handle */
    content: '';
    width: 8px;
    height: 8px;
    position: absolute;
    /* 32px (height) / 2 - 8px (handle inner height) / 2 */
    top: 12px;
    left: 12px;
    background-color: var(--color-page);
    border-radius: 4px;
  }
  .handle::before {
    /* A disc the size of the handle, which expands and fades to draw
     * attention. It is the handle's own color, so only the part that
     * spreads beyond the handle shows, as a ring. It is invisible except
     * while that animation runs. */
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background-color: var(--handle-color);
    opacity: 0;
    pointer-events: none;
  }
  .handle.attention::before {
    animation: attention-ring 0.9s ease-out 2;
  }
  @keyframes attention-ring {
    from {
      transform: scale(1);
      opacity: 0.6;
    }
    to {
      transform: scale(2.4);
      opacity: 0;
    }
  }
  .handle.selected::after {
    background-color: var(--handle-selected-color);
  }
  .handle:hover::after {
    background-color: var(--handle-selected-color);
  }
  .handleLabel {
    bottom: 16px;
    padding: 1px 8px;
    cursor: default;
    background-color: var(--color-page);
    z-index: 2;
    white-space: nowrap;
    color: var(--tick-label-color, var(--color-ink));
  }
  ul.ticks {
    position: absolute;
    list-style: none;
    margin: 0;
    left: 0;
    /* (10px (tick height) - 4px (bar height)) / 2 */
    top: -3px;
    z-index: 1;
    width: 100%;
    height: 0;
  }
  li.tick {
    background-color: var(--tick-left-color, light-dark(#000, #060606));
    position: absolute;
    width: 10px;
    height: 10px;
    top: 0;
    /* Half of the width of the tick */
    left: -5px;
    /* 32px (handle height) / 2 - 10px (tick width) / 2 */
    /* margin-left: 11px; */
    text-align: center;
    cursor: pointer;
    border-radius: 50%;
  }
  li.tick.right {
    background-color: var(--tick-right-color, light-dark(#000, #060606));
  }
  .tickLabel {
    top: -28px;
    position: absolute;
    transform: translate(-50%, 0);
    white-space: nowrap;
    color: var(--tick-label-color, var(--color-ink));
    background-color: var(--color-page);
  }
  .tickLegend {
    top: 22px;
    position: absolute;
    transform: translate(-50%, 0);
    white-space: nowrap;
    color: var(--tick-legend-color, var(--color-ink));
    background-color: var(--color-page);
    padding: 0 3px;
  }
</style>
