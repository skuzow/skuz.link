<script lang="ts" setup>
import { useIntervalFn } from '@vueuse/core';
import { keepTypedSlug } from '@/lib/keepTypedSlug';
import {
  SLUG_WALL_HUES,
  SLUG_WALL_SLUGS,
  SLUG_WALL_TICK,
  slugWallAtRest,
  slugWallLit,
  slugWallMatches,
  tickSlugWall
} from '@/lib/landingDemo';

const headingId = useId();

// nothing typed here is checked, reserved, stored or sent
const typed = shallowRef('');
const isMatching = computed(() => typed.value !== '');

const wall = shallowRef(slugWallAtRest());

// the wall is decoration, like the PixelField, so it has no Pause: it stops
// while the plate holds a Slug
const wallElement = useTemplateRef('wallElement');
const { mayRun, isMotionReduced } = useLandingDemo(wallElement, isMatching);

const { pause, resume } = useIntervalFn(
  () => (wall.value = tickSlugWall(wall.value)),
  SLUG_WALL_TICK,
  { immediate: false }
);

watch(mayRun, (run) => (run ? resume() : pause()));

// under reduced motion the wall holds its resting frame
watch(isMotionReduced, (reduced) => {
  if (reduced) wall.value = slugWallAtRest();
});

// a typed Slug lights the tiles that share its hue, even under reduced
// motion, because that answers the reader's input
const lit = computed(() =>
  isMatching.value ? slugWallMatches(typed.value) : slugWallLit(wall.value)
);
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="mx-auto w-full max-w-6xl px-4 py-20 md:px-8"
  >
    <UiCard
      class="grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"
    >
      <div class="flex min-w-0 flex-col gap-5 px-5 py-8 lg:px-8 lg:py-12">
        <h2 :id="headingId" class="type-title sm:type-display-sm text-balance">
          {{ $t('landing.close.title.first') }}
          <br />
          {{ $t('landing.close.title.second') }}
        </h2>

        <p class="type-body text-muted-foreground max-w-[44ch]">
          {{ $t('landing.close.subline') }}
        </p>

        <!-- the label wraps the whole plate, so a press anywhere on it types -->
        <label
          class="bg-card border-border-strong hover:border-input focus-within:outline-ring mt-2 flex cursor-text items-center justify-between gap-4 border py-4 pr-4 pl-5 transition-colors focus-within:outline-2 focus-within:outline-offset-2"
        >
          <span
            class="sm:type-plate flex min-w-0 flex-1 items-baseline font-mono text-[18px]/6"
          >
            <span class="text-faint-foreground">skuz.link/</span>
            <input
              v-model="typed"
              :aria-label="$t('landing.close.slug')"
              :placeholder="$t('landing.close.placeholder')"
              class="text-signal caret-signal placeholder:text-border-strong w-full min-w-0 flex-1 bg-transparent p-0 outline-none"
              spellcheck="false"
              autocomplete="off"
              autocapitalize="off"
              @input="keepTypedSlug"
            />
          </span>
          <!-- the mark's place is kept while the plate is empty -->
          <span class="size-8 flex-none">
            <LinksSlugMark v-if="typed" :slug="typed" class="size-8" />
          </span>
        </label>

        <p class="type-small text-faint-foreground">
          {{ $t('landing.close.note') }}
        </p>

        <LandingGetStarted class="self-start" />
      </div>

      <!-- decoration: it says nothing to a screen reader. Below 1024px it's a
      band above the copy -->
      <div
        ref="wallElement"
        aria-hidden="true"
        class="bg-border relative h-[147px] overflow-hidden border-b max-lg:order-first sm:h-[196px] lg:h-auto lg:min-h-[320px] lg:border-b-0 lg:border-l"
      >
        <div
          class="absolute inset-0 grid auto-rows-[48px] grid-cols-[repeat(auto-fill,minmax(48px,1fr))] content-start gap-px overflow-hidden"
        >
          <!-- unlit in border-strong; while matching, the rest drop to border -->
          <span
            v-for="(slug, index) in SLUG_WALL_SLUGS"
            :key="slug"
            :class="[
              'flex items-center justify-center',
              isMatching && lit[index] ? 'bg-background' : 'bg-card',
              isMatching ? 'text-border' : 'text-border-strong'
            ]"
            :style="
              lit[index] ? { color: `var(--${SLUG_WALL_HUES[index]})` } : {}
            "
          >
            <LinksSlugMark :slug="slug" plain class="size-5" />
          </span>
        </div>
      </div>
    </UiCard>
  </section>
</template>
