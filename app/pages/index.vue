<script lang="ts" setup>
import { SITE_NAME, SITE_URL } from '#layers/base/app/constants/site.constant';

const { t: $t } = useI18n();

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
        name: SITE_NAME,
        // URL gives it its trailing slash: https://skuz.link/
        url: new URL(SITE_URL).href
      })
    }
  ]
});
</script>

<template>
  <div>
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
  </div>
</template>
