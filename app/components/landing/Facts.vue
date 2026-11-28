<script lang="ts" setup>
import CalendarIcon from '~icons/pixelarticons/calendar-2';
import CodeIcon from '~icons/pixelarticons/code';
import EyeClosedIcon from '~icons/pixelarticons/eye-closed';
import GlobeIcon from '~icons/pixelarticons/globe';
import KeyIcon from '~icons/pixelarticons/key';
import RobotIcon from '~icons/pixelarticons/robot';

// every fact is true of the product today
const FACTS = [
  { key: 'signIn', icon: KeyIcon },
  { key: 'noIp', icon: EyeClosedIcon },
  { key: 'kept', icon: CalendarIcon },
  { key: 'bots', icon: RobotIcon },
  { key: 'languages', icon: GlobeIcon },
  { key: 'source', icon: CodeIcon }
];
</script>

<template>
  <!-- the hairlines run the full window, and the facts sit in the container.
  A plain list, with no landmark name -->
  <div class="mt-20 border-y">
    <ul
      class="mx-auto grid w-full max-w-6xl grid-cols-2 px-4 sm:grid-cols-3 md:px-8 lg:grid-cols-6"
    >
      <!-- a cell's left hairline starts every row but the first column's -->
      <li
        v-for="fact in FACTS"
        :key="fact.key"
        class="text-muted-foreground flex items-center gap-2 px-3 py-4 text-sm leading-5 max-sm:odd:pl-0 max-sm:even:border-l max-sm:nth-[n+3]:border-t sm:max-lg:not-nth-[3n+1]:border-l sm:max-lg:nth-[3n+1]:pl-0 sm:max-lg:nth-[n+4]:border-t lg:not-first:border-l lg:first:pl-0"
      >
        <component :is="fact.icon" class="text-signal size-4 flex-none" />
        {{ $t(`landing.facts.${fact.key}`) }}
      </li>
    </ul>
  </div>
</template>
