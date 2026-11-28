<script lang="ts" setup>
import {
  SLUG_MARK_HUES,
  linkHueStyle,
  slugMark
} from '#layers/links/app/lib/slugMark';
import { typedLinkSlug } from '#layers/links/shared/domain/link.schema';
import { LANDING_PLATE_SLUG } from '@/constants/landing.constant';

// nothing typed here is checked, stored or sent
const typed = shallowRef(LANDING_PLATE_SLUG);

// the field keeps only what a Slug can hold, and the caret stays where it was.
// The kept text goes back through the field's own input, so v-model takes it
const keepSlug = (event: Event) => {
  const field = event.target as HTMLInputElement;
  const kept = typedLinkSlug(field.value);
  if (kept === field.value) return;

  const caret = typedLinkSlug(
    field.value.slice(0, field.selectionStart ?? field.value.length)
  ).length;
  field.value = kept;
  field.setSelectionRange(caret, caret);
  field.dispatchEvent(new Event('input'));
};

// an empty field shows the Slug it started with
const slug = computed(() => typed.value || LANDING_PLATE_SLUG);
const mark = computed(() => slugMark(slug.value));
const hue = computed(() => mark.value.hue.replace(/^hue-/, ''));
const hueStyle = computed(() => linkHueStyle(slug.value));
</script>

<template>
  <UiCard :style="hueStyle">
    <UiCardHeader>
      <span class="led text-(color:--link-hue)" />
      <span class="type-eyebrow text-faint-foreground">
        {{ $t('landing.mark.try') }}
      </span>
    </UiCardHeader>

    <div class="flex min-w-0 flex-col gap-5 p-5">
      <UiInputGroup>
        <UiInputGroupAddon>skuz.link/</UiInputGroupAddon>
        <UiInputGroupInput
          v-model="typed"
          :aria-label="$t('form.slug')"
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          @input="keepSlug"
        />
      </UiInputGroup>

      <div class="flex min-w-0 items-center gap-5">
        <LinksSlugMark :slug="slug" class="size-[72px] sm:size-[100px]" />
        <div class="flex min-w-0 flex-col gap-2">
          <span class="type-title truncate text-(color:--link-hue)">
            /{{ slug }}
          </span>
          <span class="type-eyebrow text-faint-foreground">
            {{
              $t(
                'landing.mark.cells',
                {
                  hue: $t(`landing.mark.hues.${hue}`),
                  n: mark.cells.length
                },
                mark.cells.length
              )
            }}
          </span>
        </div>
      </div>

      <!-- the mark's hue lit among all eight; the line above already names it -->
      <div aria-hidden="true" class="grid grid-cols-4 gap-2 sm:grid-cols-8">
        <span
          v-for="name in SLUG_MARK_HUES"
          :key="name"
          :class="[
            'font-pixel flex flex-col items-center gap-1.5 border py-2 text-[10px] leading-[10px] tracking-[0.5px] uppercase',
            name === hue && 'border-current'
          ]"
          :style="{ color: `var(--hue-${name})` }"
        >
          <i class="block size-2.5 bg-current" />
          {{ $t(`landing.mark.hues.${name}`) }}
        </span>
      </div>
    </div>
  </UiCard>
</template>
