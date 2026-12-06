<script lang="ts" setup>
import ZapIcon from '~icons/pixelarticons/zap';

import { LINKS_ROUTE } from '#layers/links/app/constants/links.constant';

const { isAuthenticated } = useAuth();
</script>

<template>
  <UiButton as-child size="lg">
    <NuxtLinkLocale :to="isAuthenticated ? LINKS_ROUTE : '/login'">
      <ZapIcon />
      {{ $t('landing.cta') }}
    </NuxtLinkLocale>
  </UiButton>
</template>
