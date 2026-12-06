<script lang="ts" setup>
import { SITE_NAME, SITE_URL } from '#layers/base/app/constants/site.constant';

const { t: $t } = useI18n();

seoMeta({
  fullTitle: $t('landing.title'),
  description: $t('landing.subline')
});

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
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
