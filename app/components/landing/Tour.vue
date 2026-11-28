<script lang="ts" setup>
import type { TourScene } from '@/lib/landingDemo';
import {
  TOUR_PROGRESS_CELLS,
  TOUR_SCENES,
  TOUR_SCENE_LENGTH,
  tourFrame,
  tourProgress
} from '@/lib/landingDemo';

const headingId = useId();
const baseId = useId();

const selected = shallowRef<TourScene>('create');

// at rest every scene shows its finished frame
const litCells = (scene: TourScene) =>
  scene === selected.value ? tourProgress(scene, TOUR_SCENE_LENGTH[scene]) : 0;

const tabs = useTemplateRef('tabs');

const select = (scene: TourScene) => (selected.value = scene);

// the arrow keys move focus and selection, and wrap at the ends
const moveSelection = (by: number) => {
  const index = TOUR_SCENES.indexOf(selected.value);
  const scene =
    TOUR_SCENES[(index + by + TOUR_SCENES.length) % TOUR_SCENES.length]!;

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

const finished = <Scene extends TourScene>(scene: Scene) =>
  tourFrame(scene, TOUR_SCENE_LENGTH[scene]);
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

    <UiCard class="overflow-hidden">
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
        :frame="finished('create')"
      />
      <LandingTourShare
        v-bind="panelAttrs('share')"
        :frame="finished('share')"
      />
      <LandingTourWatch
        v-bind="panelAttrs('watch')"
        :frame="finished('watch')"
      />

      <div class="flex min-h-9 items-center gap-2 border-t px-3">
        <span class="type-eyebrow text-faint-foreground">
          {{ $t('landing.tour.sample') }}
        </span>
      </div>
    </UiCard>
  </section>
</template>
