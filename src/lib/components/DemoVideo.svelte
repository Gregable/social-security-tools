<!--
  @component
  @name DemoVideo
  @description
    A silent, looping animation of the calculator, in the version that goes
    with a light or a dark page. It is a still picture until the page has
    loaded, on paper, and for visitors who prefer less motion.

  @example
    <DemoVideo demo={PIA_DEMO} alt="The PIA chart, with a point moving along it" />
-->
<script lang="ts">
import { onMount } from 'svelte';
import type { Demo } from '#lib/videos/index.ts';

interface Props {
  demo: Demo;
  /** What the animation shows. */
  alt: string;
}
const { demo, alt }: Props = $props();

let isDark = $state(false);
let isMoving = $state(false);
const video = $derived(isDark ? demo.dark.video : demo.light.video);

onMount(() => {
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const update = () => {
    isDark = dark.matches;
    isMoving = !lessMotion.matches;
  };
  update();
  dark.addEventListener('change', update);
  lessMotion.addEventListener('change', update);
  return () => {
    dark.removeEventListener('change', update);
    lessMotion.removeEventListener('change', update);
  };
});
</script>

<div class="demo">
  <picture>
    <source
      media="screen and (prefers-color-scheme: dark)"
      srcset={demo.dark.poster}
    />
    <img
      src={demo.light.poster}
      width={demo.width}
      height={demo.height}
      {alt}
      loading="lazy"
      decoding="async"
    />
  </picture>
  {#if isMoving}
    <video
      src={video}
      autoplay
      playsinline
      loop
      muted
      disableRemotePlayback
      aria-hidden="true"
      tabindex="-1"
    ></video>
  {/if}
</div>

<style>
  .demo {
    position: relative;
  }
  img,
  video {
    display: block;
    width: 100%;
    height: auto;
  }
  /* Over the still picture, which shows until the video has loaded. */
  video {
    position: absolute;
    inset: 0;
    height: 100%;
  }
  @media print {
    video {
      display: none;
    }
  }
</style>
