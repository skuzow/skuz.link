<script lang="ts" setup>
import type { TourShareFrame } from '@/lib/landingDemo';
import { linkHueStyle } from '#layers/links/app/lib/slugMark';
import { LANDING_TOUR_LINK } from '@/constants/landing.constant';
import { SAMPLE_START, sampleDate } from '@/lib/landingDemo';
import CopyIcon from '~icons/pixelarticons/copy';
import LockIcon from '~icons/pixelarticons/lock';
import MoreHorizontalIcon from '~icons/pixelarticons/more-horizontal';

defineProps<{ frame: TourShareFrame }>();

const { locale } = useI18n();
const requestURL = useRequestURL();

const { slug, redirectUrl } = LANDING_TOUR_LINK;
const hueStyle = linkHueStyle(slug);
const created = computed(() => sampleDate(SAMPLE_START, locale.value));
// the copy toast's Short URL, on the page's own origin as the app's
const shortUrl = `${requestURL.origin}/${slug}`;
</script>

<template>
  <!-- a picture: nothing in it takes focus or answers the pointer -->
  <div
    class="grid items-center gap-8 px-4 py-5 md:min-h-[420px] md:p-8 lg:grid-cols-2"
  >
    <!-- the Link card, in its own hue -->
    <UiCard class="link-hue pointer-events-none" :style="hueStyle">
      <UiCardHeader class="pr-0">
        <span class="led text-(color:--link-hue)" />
        <span class="type-eyebrow text-faint-foreground">
          {{ $t('links.card.label') }}
        </span>
        <!-- the three dots light while the toast shows -->
        <span
          :class="[
            'ml-auto flex w-9 items-center justify-center self-stretch border-l transition-[color,filter] duration-120',
            frame.toast
              ? 'text-(color:--link-hue) drop-shadow-[0_0_4px_var(--link-hue)]'
              : 'text-faint-foreground'
          ]"
        >
          <MoreHorizontalIcon />
        </span>
      </UiCardHeader>
      <!-- the card's title is plain text here: a picture adds no heading -->
      <UiCardContent class="flex-row items-center gap-5">
        <div class="min-w-0 flex-1">
          <span class="type-title block truncate">/{{ slug }}</span>
          <span class="type-code text-muted-foreground mt-1 block truncate">
            {{ redirectUrl }}
          </span>
        </div>
        <LinksSlugMark :slug="slug" class="size-12" />
      </UiCardContent>
      <UiCardFooter>
        <span class="flex gap-1.5">
          <span class="text-faint-foreground">
            {{ $t('links.card.clicks') }}
          </span>
          <span>{{ $n(frame.clicks) }}</span>
        </span>
        <span class="flex gap-1.5">
          <span class="text-faint-foreground">
            {{ $t('links.card.created') }}
          </span>
          <span>{{ created }}</span>
        </span>
      </UiCardFooter>
    </UiCard>

    <div class="flex min-w-0 flex-col gap-4">
      <!-- the Short URL plate, as ShortUrlPlate draws it, with a pictured Copy -->
      <div
        class="bg-card border-border-strong pointer-events-none flex items-center justify-between gap-4 border py-4 pr-4 pl-5"
      >
        <span
          class="min-w-0 truncate font-mono text-base/6 sm:text-[22px]/7 sm:font-medium"
        >
          <span class="text-faint-foreground">skuz.link/</span>
          <span class="text-signal">{{ slug }}</span>
        </span>
        <LandingTourPicturedButton
          variant="secondary"
          size="sm"
          :pressed="frame.pressed"
        >
          <CopyIcon />
          {{ $t('links.copy') }}
        </LandingTourPicturedButton>
      </div>

      <!-- a browser's address bar, as the Visitor opens the Short URL -->
      <div class="flex flex-col gap-2">
        <span
          class="bg-background border-border-strong type-code flex h-10 items-center gap-2 overflow-hidden border px-3 whitespace-nowrap"
        >
          <LockIcon class="text-faint-foreground shrink-0" />
          <span class="truncate">{{ frame.address }}</span>
        </span>
        <span
          :class="[
            'type-chip flex items-center gap-2',
            frame.opened ? 'text-foreground' : 'text-faint-foreground'
          ]"
        >
          <!-- dark until opened: no glow, even in dark -->
          <span
            :class="[
              'led',
              frame.opened ? 'text-success' : 'text-border-strong shadow-none!'
            ]"
          />
          <span>
            {{
              frame.redirected
                ? $t('landing.tour.redirected')
                : $t('landing.tour.visitor')
            }}
          </span>
        </span>
      </div>

      <!-- the app's copy toast, as Sonner draws it -->
      <div
        v-if="frame.toast"
        class="bg-popover text-popover-foreground border-border-strong shadow-popover flex max-w-[340px] items-start gap-3 border px-3.5 py-3"
      >
        <span class="led text-success mt-2" />
        <div class="min-w-0">
          <div class="type-small font-medium">
            {{ $t('toast.links.copy.title') }}
          </div>
          <div class="text-muted-foreground truncate font-mono text-xs/[18px]">
            {{ shortUrl }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
