<script lang="ts" setup>
import { SITE_URL } from '#layers/base/app/constants/site.constant';
import { cn } from '#layers/base/app/lib/utils';
import { Theme, ThemeColor } from '@/constants/theme.constant';

const { errorPage = false } = defineProps<{ errorPage?: boolean }>();

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- read only inside a type
const { locale, locales } = useI18n();
const colorMode = useColorMode();
const route = useRoute();
const localePath = useLocalePath();

type LocaleCode = (typeof locales.value)[number]['code'];

const ogLocales: Record<LocaleCode, string> = {
  en: 'en_US',
  es: 'es_ES'
};

const ogLocale = computed(() => ogLocales[locale.value as LocaleCode]);
const ogLocaleAlternate = computed(() =>
  Object.entries(ogLocales)
    .filter(([code]) => code !== locale.value)
    .map(([, ogCode]) => ogCode)
);
// why: the server can't see a first visit's system theme, so it renders the fallback
const themeColor = computed(() =>
  colorMode.value === Theme.LIGHT ? ThemeColor.LIGHT : ThemeColor.DARK
);
const pagePath = computed(() => (errorPage ? undefined : route.path));
const isLanding = computed(() => pagePath.value === localePath('/'));
const showLoginField = computed(() => pagePath.value === localePath('/login'));

if (import.meta.server) {
  useHead({
    // why: Pixel labels sit on Buttons above the fold, and Geist Mono loads when needed
    link: ['/fonts/Geist-Variable.woff2', '/fonts/GeistPixel-Square.woff2'].map(
      (href) => ({
        rel: 'preload',
        href,
        as: 'font',
        type: 'font/woff2',
        crossorigin: ''
      })
    )
  });
}

useHead({
  htmlAttrs: {
    lang: locale
  },
  link: [
    // why: sizes keeps Chrome on the SVG
    {
      rel: 'icon',
      href: '/favicon.ico',
      sizes: '32x32'
    },
    {
      rel: 'icon',
      type: 'image/svg+xml',
      href: '/favicon.svg'
    },
    {
      rel: 'apple-touch-icon',
      href: '/apple-touch-icon.png'
    },

    {
      rel: 'sitemap',
      href: `${SITE_URL}/sitemap.xml`
    }
  ]
});

useSeoMeta({
  themeColor: themeColor,
  author: 'Alejandro Porras - skuzow',

  twitterCard: 'summary_large_image',
  twitterSite: '@skuzow',
  twitterCreator: '@skuzow',

  ogLocale: ogLocale,
  ogLocaleAlternate: ogLocaleAlternate,
  ogType: 'website',
  ogImageType: 'image/png',
  ogImageWidth: '1200',
  ogImageHeight: '630'
});
</script>

<template>
  <UiTooltipProvider>
    <!-- why: here, not in app.vue, because Nuxt renders error.vue in place of the app -->
    <div
      :class="
        cn(
          'relative grid min-h-dvh grid-rows-[auto_1fr_auto]',
          !isLanding && 'gap-2'
        )
      "
    >
      <PixelField v-if="showLoginField" variant="login" />

      <NavHeader />
      <main
        :class="
          cn(
            'w-full min-w-0',
            !isLanding && 'mx-auto mb-4 max-w-6xl p-4 md:my-11 md:px-8'
          )
        "
      >
        <slot />
      </main>
      <NavFooter />
    </div>
  </UiTooltipProvider>
</template>
