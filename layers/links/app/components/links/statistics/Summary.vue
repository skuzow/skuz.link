<script lang="ts" setup>
import type { Link } from '#layers/links/shared/domain/link.type';
import ArrowRightIcon from '~icons/pixelarticons/arrow-right';
import CopyIcon from '~icons/pixelarticons/copy';

defineProps<{
  // missing until it lands, when the app held no copy of it
  link?: Link;
  // the tab is hidden, so nothing refreshes
  paused: boolean;
  // the refreshes that have landed
  refreshes: number;
}>();

const { copyShortUrl } = useLinkCopy();
</script>

<template>
  <UiCard :aria-busy="!link">
    <UiCardHeader class="flex-wrap gap-y-1.5 py-1.5">
      <!-- dark until there is a Link to take the colour from -->
      <span
        :class="[
          'led',
          link ? 'text-(color:--link-hue)' : 'text-border-strong shadow-none!'
        ]"
      />
      <span class="type-eyebrow text-faint-foreground">
        {{ $t('links.statistics.title') }}
      </span>
      <LinksStatisticsLive :paused="paused" :refreshes="refreshes" />
    </UiCardHeader>
    <div class="flex min-w-0 items-center gap-5 p-5">
      <div class="min-w-0 flex-1">
        <div class="flex min-w-0 items-center gap-3">
          <!-- each Skeleton keeps the box of what replaces it -->
          <h1 class="type-code sm:type-plate min-w-0 truncate">
            <template v-if="link">
              <span class="text-faint-foreground">skuz.link/</span>
              <span class="text-signal">{{ link.slug }}</span>
            </template>
            <UiSkeleton
              v-else
              class="my-1 h-3.5 w-34 max-w-full sm:h-6 sm:w-64"
            />
          </h1>
          <UiButton
            variant="secondary"
            size="sm"
            :disabled="!link"
            @click="link && copyShortUrl(link.slug)"
          >
            <CopyIcon />
            {{ $t('links.copy') }}
          </UiButton>
        </div>
        <p class="mt-1.5 flex min-w-0 items-center gap-2">
          <ArrowRightIcon class="text-faint-foreground shrink-0" />
          <span v-if="link" class="type-code text-muted-foreground truncate">
            {{ link.redirectUrl }}
          </span>
          <UiSkeleton
            v-else
            class="my-1 h-3.5 min-w-0 shrink grow-0 basis-60"
          />
        </p>
      </div>
      <LinksSlugMark
        v-if="link"
        :slug="link.slug"
        class="size-[33px] sm:size-[55px]"
      />
      <UiSkeleton v-else class="size-[33px] flex-none sm:size-[55px]" />
    </div>
    <!-- the readout, under a hairline -->
    <slot />
  </UiCard>
</template>
