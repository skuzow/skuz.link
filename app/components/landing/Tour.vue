<script lang="ts" setup>
import type { TourScene } from '@/lib/landingDemo';
import PauseIcon from '~icons/pixelarticons/pause';
import PlayIcon from '~icons/pixelarticons/play';
import { useIntervalFn } from '@vueuse/core';
import {
  TOUR_PROGRESS_CELLS,
  TOUR_SCENES,
  TOUR_SCENE_LENGTH,
  tourFrame,
  tourProgress
} from '@/lib/landingDemo';

// how often the ticker moves time on, in ms
const TICK_MS = 50;

const headingId = useId();
const baseId = useId();

const selected = shallowRef<TourScene>('create');
// the time since the selected scene started; at rest its end, the finished frame
const elapsed = shallowRef(TOUR_SCENE_LENGTH.create);
const isPaused = shallowRef(false);
// the loop's first run starts Create from its first frame
let hasStarted = false;
// a picked scene plays once, then holds
let playsOnce = false;

const panel = useTemplateRef('panel');
const { mayRun, isMotionReduced } = useLandingDemo(panel, isPaused);

// the scene by steps after this one, wrapping at the ends
const sceneAfter = (scene: TourScene, by = 1) =>
  TOUR_SCENES[
    (TOUR_SCENES.indexOf(scene) + by + TOUR_SCENES.length) % TOUR_SCENES.length
  ]!;

let lastTick = 0;

const tick = () => {
  const now = performance.now();
  elapsed.value += now - lastTick;
  lastTick = now;

  const length = TOUR_SCENE_LENGTH[selected.value];
  if (elapsed.value < length) return;

  // a picked scene holds its finished frame, and Play moves on from it
  if (playsOnce) {
    playsOnce = false;
    elapsed.value = length;
    isPaused.value = true;
    return;
  }

  // the loop moves on, and the next scene starts from its first frame
  selected.value = sceneAfter(selected.value);
  elapsed.value = 0;
};

const { pause, resume } = useIntervalFn(tick, TICK_MS, { immediate: false });

watch(mayRun, (run) => {
  if (!run) return pause();

  if (!hasStarted) {
    hasStarted = true;
    elapsed.value = 0;
  }
  // time stood still while it couldn't run
  lastTick = performance.now();
  resume();
});

// motion turned reduced mid-scene: the scene shows its finished frame
watch(isMotionReduced, (reduced) => {
  if (!reduced) return;

  playsOnce = false;
  elapsed.value = TOUR_SCENE_LENGTH[selected.value];
});

// Pause freezes the frame, and Play continues from it. From a finished frame,
// Play moves on to the next scene
const togglePause = () => {
  if (!isPaused.value) {
    isPaused.value = true;
    return;
  }

  const scene = selected.value;
  if (elapsed.value >= TOUR_SCENE_LENGTH[scene]) {
    selected.value = sceneAfter(scene);
    elapsed.value = 0;
  }
  hasStarted = true;
  playsOnce = false;
  isPaused.value = false;
};

// each scene's time: the selected one's own, and every other one finished
const sceneTime = (scene: TourScene) =>
  scene === selected.value ? elapsed.value : TOUR_SCENE_LENGTH[scene];

const litCells = (scene: TourScene) =>
  scene === selected.value ? tourProgress(scene, elapsed.value) : 0;

const tabs = useTemplateRef('tabs');

// a picked scene plays once from its first frame. Picked while paused or
// under reduced motion, it shows its finished frame and stays there
const select = (scene: TourScene) => {
  selected.value = scene;

  if (isPaused.value || isMotionReduced.value) {
    elapsed.value = TOUR_SCENE_LENGTH[scene];
    playsOnce = false;
    return;
  }

  hasStarted = true;
  playsOnce = true;
  elapsed.value = 0;
};

// the arrow keys move focus and selection, and wrap at the ends
const moveSelection = (by: number) => {
  const scene = sceneAfter(selected.value, by);

  select(scene);
  tabs.value?.find((tab) => tab.dataset.scene === scene)?.focus();
};

const tabId = (scene: TourScene) => `${baseId}-tab-${scene}`;
const panelId = (scene: TourScene) => `${baseId}-panel-${scene}`;

// every panel renders, the server's render included, and only the selected one shows
const panelAttrs = (scene: TourScene) => ({
  id: panelId(scene),
  role: 'tabpanel',
  'aria-labelledby': tabId(scene),
  hidden: scene !== selected.value
});

const frame = <Scene extends TourScene>(scene: Scene) =>
  tourFrame(scene, sceneTime(scene));
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pt-20 md:px-8"
  >
    <div class="flex max-w-[640px] flex-col gap-3">
      <h2 :id="headingId" class="type-title sm:type-display-sm text-balance">
        {{ $t('landing.tour.title.first') }}
        <br />
        {{ $t('landing.tour.title.second') }}
      </h2>
      <p
        class="type-body sm:type-lead text-muted-foreground max-w-[52ch] text-pretty"
      >
        {{ $t('landing.tour.subline') }}
      </p>
    </div>

    <!-- while it can't run, the caret's blink and a Click's flash freeze too -->
    <UiCard
      ref="panel"
      :class="[
        'overflow-hidden',
        !mayRun && '**:[animation-play-state:paused]'
      ]"
    >
      <div
        role="tablist"
        :aria-label="$t('landing.tour.tabs')"
        class="bg-background grid grid-cols-3 border-b"
      >
        <!-- below sm the bar hides and the label centers -->
        <button
          v-for="scene in TOUR_SCENES"
          :id="tabId(scene)"
          ref="tabs"
          :key="scene"
          :data-scene="scene"
          type="button"
          role="tab"
          :aria-selected="scene === selected"
          :aria-controls="panelId(scene)"
          :tabindex="scene === selected ? 0 : -1"
          :class="[
            'type-eyebrow focus-visible:outline-ring flex min-h-12 cursor-pointer items-center justify-center gap-2 border-r px-2 transition-colors duration-120 last:border-r-0 focus-visible:relative focus-visible:z-1 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:justify-start sm:px-4',
            scene === selected
              ? 'bg-card text-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          ]"
          @click="select(scene)"
          @keydown.right.prevent="moveSelection(1)"
          @keydown.left.prevent="moveSelection(-1)"
        >
          <!-- the lit LED glows in dark only, like every LED -->
          <span
            aria-hidden="true"
            :class="[
              'led',
              scene === selected
                ? 'text-signal'
                : 'text-border-strong shadow-none!'
            ]"
          />
          <span>{{ $t(`landing.tour.${scene}`) }}</span>
          <span
            aria-hidden="true"
            class="ml-auto grid grid-cols-[repeat(8,4px)] gap-0.5 max-sm:hidden"
          >
            <span
              v-for="cell in TOUR_PROGRESS_CELLS"
              :key="cell"
              :class="[
                'size-1',
                cell <= litCells(scene) ? 'bg-signal' : 'bg-border-strong'
              ]"
            />
          </span>
        </button>
      </div>

      <LandingTourCreate
        v-bind="panelAttrs('create')"
        :frame="frame('create')"
      />
      <LandingTourShare v-bind="panelAttrs('share')" :frame="frame('share')" />
      <LandingTourWatch v-bind="panelAttrs('watch')" :frame="frame('watch')" />

      <div class="flex min-h-9 items-center gap-2 border-t pr-2 pl-3">
        <span class="type-eyebrow text-faint-foreground">
          {{ $t('landing.tour.sample') }}
        </span>
        <!-- its label says what it will do, so it carries no pressed state.
        The class hides it under reduced motion before the client mounts -->
        <UiButton
          v-if="!isMotionReduced"
          variant="ghost"
          size="sm"
          class="ml-auto motion-reduce:hidden"
          @click="togglePause"
        >
          <PlayIcon v-if="isPaused" />
          <PauseIcon v-else />
          {{ isPaused ? $t('landing.tour.play') : $t('landing.tour.pause') }}
        </UiButton>
      </div>
    </UiCard>
  </section>
</template>
