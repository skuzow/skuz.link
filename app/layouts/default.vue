<script lang="ts" setup>
import { SITE_URL } from '#layers/base/app/constants/site.constant';
import { cn } from '#layers/base/app/lib/utils';
import { Theme, ThemeColor } from '@/constants/theme.constant';

// error.vue renders here in place of the route's page, so no route's own frame or field applies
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
// the server can't see a first visit's system theme, so it renders the fallback
const themeColor = computed(() =>
  colorMode.value === Theme.LIGHT ? ThemeColor.LIGHT : ThemeColor.DARK
);
// the landing page's sections run the full window, and its Hero holds its own field
const pagePath = computed(() => (errorPage ? undefined : route.path));
const isLanding = computed(() => pagePath.value === localePath('/'));
const showLoginField = computed(() => pagePath.value === localePath('/login'));

if (import.meta.server) {
  useHead({
    // Pixel labels sit on Buttons above the fold, and Geist Mono loads when needed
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
    // for browsers and crawlers without SVG icons; sizes keeps Chrome on the SVG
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
    // iOS tabs, bookmarks and home-screen shortcuts; iOS rounds its corners
    {
      rel: 'apple-touch-icon',
      href: '/apple-touch-icon.png'
    },

    // the address robots.txt gives, on https://skuz.link from every build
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
    <!-- here, not in app.vue: Nuxt renders error.vue in place of the app -->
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
