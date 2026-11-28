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
  </SharedFadeIn>
</template>
