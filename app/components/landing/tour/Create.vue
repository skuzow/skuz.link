<script lang="ts" setup>
import type { TourCreateFrame } from '@/lib/landingDemo';
import { cn } from '#layers/base/app/lib/utils';
import CloseIcon from '~icons/pixelarticons/close';
import PlusIcon from '~icons/pixelarticons/plus';

defineProps<{ frame: TourCreateFrame }>();

// the pictured fields copy UiInputGroup and UiInput, without an input
const FIELD_CLASS =
  'chamfer type-code h-control-md relative flex w-full min-w-0 items-stretch border border-(--cut-edge) [--cut-edge:var(--input)]';
// the solid ring of a focused field, which drops the cut
const FOCUS_CLASS =
  'outline-ring outline-2 outline-offset-2 [clip-path:none] after:hidden';
</script>

<template>
  <!-- a picture: nothing in it takes focus or answers the pointer -->
  <div
    class="grid items-center gap-8 px-4 py-5 md:min-h-[420px] md:p-8 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]"
  >
    <!-- the Create link Dialog, on popover because it floats in the app -->
    <div
      class="bg-popover text-popover-foreground border-border-strong shadow-popover pointer-events-none flex w-full max-w-[440px] flex-col gap-6 border p-6"
    >
      <div class="flex flex-col gap-1">
        <span class="type-subtitle">{{ $t('links.create.title') }}</span>
        <span class="type-small text-muted-foreground">
          {{ $t('links.create.description') }}
        </span>
      </div>

      <div class="grid gap-2">
        <span class="type-chip text-muted-foreground">
          {{ $t('form.slug') }}
        </span>
        <div
          :class="
            cn(
              FIELD_CLASS,
              'after:chamfer-lines after:pointer-events-none after:absolute after:-inset-px',
              frame.focus === 'slug' && FOCUS_CLASS
            )
          "
        >
          <span
            class="bg-muted text-muted-foreground flex items-center border-r px-3"
          >
            /
          </span>
          <span
            class="flex min-w-0 flex-1 items-center overflow-hidden px-3 whitespace-nowrap"
          >
            <span class="overflow-hidden">{{ frame.slug }}</span>
            <LandingTourCaret v-if="frame.focus === 'slug'" />
          </span>
        </div>
      </div>

      <div class="grid gap-2">
        <span class="type-chip text-muted-foreground">
          {{ $t('form.redirectUrl') }}
        </span>
        <div
          :class="
            cn(
              FIELD_CLASS,
              'chamfer-lines items-center overflow-hidden px-3 whitespace-nowrap',
              frame.focus === 'redirectUrl' && [FOCUS_CLASS, 'bg-none']
            )
          "
        >
          <span class="overflow-hidden">{{ frame.redirectUrl }}</span>
          <LandingTourCaret v-if="frame.focus === 'redirectUrl'" />
        </div>
      </div>

      <div class="flex flex-wrap justify-between gap-2 [&>:last-child]:ml-auto">
        <LandingTourPicturedButton variant="secondary">
          <CloseIcon />
          {{ $t('cancel') }}
        </LandingTourPicturedButton>
        <LandingTourPicturedButton :pressed="frame.pressed">
          <PlusIcon />
          {{ $t('links.create.button') }}
        </LandingTourPicturedButton>
      </div>
    </div>

    <!-- the Slug mark, redrawn on each keystroke, over the Short URL -->
    <div
      class="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6"
    >
      <span
        class="bg-background block size-[84px] flex-none border p-2 sm:size-[120px] sm:p-3"
      >
        <LinksSlugMark v-if="frame.slug" :slug="frame.slug" class="size-full" />
      </span>
      <div class="flex min-w-0 flex-col gap-2">
        <span
          class="sm:type-plate min-h-6 truncate font-mono text-lg/6 font-medium sm:min-h-8"
        >
          <span class="text-faint-foreground">skuz.link/</span>
          <span class="text-signal">{{ frame.slug }}</span>
        </span>
        <p class="type-small text-faint-foreground">
          {{ $t('landing.tour.markNote') }}
        </p>
      </div>
    </div>
  </div>
</template>
