<script lang="ts" setup>
const { t: $t } = useI18n();
// i18n's base URL is the site URL, as for the canonical address
const siteUrl = useRuntimeConfig().public.i18n.baseUrl;

seoMeta({
  wholeTitle: $t('landing.title'),
  description: $t('landing.subline')
});

// tells search engines the site's name, inline so the page loads nothing more
useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'skuz.link',
        // URL gives it its trailing slash: https://skuz.link/
        url: new URL(siteUrl).href
      })
    }
  ]
});
</script>

<template>
  <SharedFadeIn>
    <LandingHero />
    <LandingTour />
    <LandingFacts />
    <LandingFeature name="mark" :bullets="['follows', 'case', 'setup']">
      <LandingMarkPad />
    </LandingFeature>
    <LandingFeature name="stats" :bullets="['ranges', 'live', 'bots']" flip>
      <LandingStatisticsPad />
    </LandingFeature>
    <LandingFeature name="click" :bullets="['thirdParties', 'browser']">
      <LandingClickPad />
    </LandingFeature>
    <LandingSteps />
    <LandingFaq />
    <LandingClose />
  </SharedFadeIn>
</template>
