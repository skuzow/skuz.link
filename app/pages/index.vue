<script lang="ts" setup>
seoMeta();
</script>

<template>
  <SharedFadeIn class="pb-20">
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
  </SharedFadeIn>
</template>
