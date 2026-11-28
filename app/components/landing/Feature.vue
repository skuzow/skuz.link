<script lang="ts" setup>
// strings sit under `landing.<name>`: title.first and title.second, subline,
// and bullets.<bullet>.lead and .text
const {
  name,
  bullets,
  flip = false
} = defineProps<{
  name: string;
  bullets: string[];
  // the panel leads from 1024px, and below it every panel goes under its copy
  flip?: boolean;
}>();

const headingId = useId();
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 pt-20 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12"
  >
    <div :class="['flex min-w-0 flex-col gap-4', flip && 'lg:order-2']">
      <h2 :id="headingId" class="type-title sm:type-display-sm text-balance">
        {{ $t(`landing.${name}.title.first`) }}
        <br />
        {{ $t(`landing.${name}.title.second`) }}
      </h2>
      <p
        class="type-body sm:type-lead text-muted-foreground max-w-[52ch] text-pretty"
      >
        {{ $t(`landing.${name}.subline`) }}
      </p>
      <ul class="mt-2 border-t">
        <li
          v-for="bullet in bullets"
          :key="bullet"
          class="text-muted-foreground border-b py-3 text-[15px] leading-[22px]"
        >
          <b class="text-foreground font-semibold">
            {{ $t(`landing.${name}.bullets.${bullet}.lead`) }}
          </b>
          {{ $t(`landing.${name}.bullets.${bullet}.text`) }}
        </li>
      </ul>
    </div>

    <slot />
  </section>
</template>
