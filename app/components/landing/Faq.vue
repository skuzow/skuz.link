<script lang="ts" setup>
import { LANDING_REPOSITORY_URL } from '@/constants/landing.constant';

// every answer is true of the product today
const QUESTIONS = [
  'who',
  'record',
  'kept',
  'previews',
  'rename',
  'slugs',
  'source'
] as const;

// the address, without its scheme, is the link's text
const repositoryText = LANDING_REPOSITORY_URL.replace(/^https:\/\//, '');

const headingId = useId();
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="mx-auto grid w-full max-w-6xl items-start gap-8 px-4 pt-20 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12"
  >
    <h2 :id="headingId" class="type-title sm:type-display-sm text-balance">
      {{ $t('landing.faq.title.first') }}
      <br />
      {{ $t('landing.faq.title.second') }}
    </h2>

    <!-- the first row starts open, and each row opens on its own -->
    <UiAccordion type="multiple" :default-value="[QUESTIONS[0]]">
      <UiAccordionItem
        v-for="question in QUESTIONS"
        :key="question"
        :value="question"
      >
        <UiAccordionTrigger>
          {{ $t(`landing.faq.items.${question}.question`) }}
        </UiAccordionTrigger>
        <UiAccordionContent class="max-w-[62ch]">
          <!-- underlined, like the login page's links, inside a sentence -->
          <i18n-t
            v-if="question === 'source'"
            keypath="landing.faq.items.source.answer"
            scope="global"
          >
            <template #repository>
              <a
                :href="LANDING_REPOSITORY_URL"
                class="text-foreground focus-visible:outline-ring underline decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {{ repositoryText }}
              </a>
            </template>
          </i18n-t>
          <template v-else>
            {{ $t(`landing.faq.items.${question}.answer`) }}
          </template>
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>
  </section>
</template>
