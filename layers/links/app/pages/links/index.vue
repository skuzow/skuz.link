<script lang="ts" setup>
definePageMeta({ middleware: 'auth' });

const { t: $t } = useI18n();

seoMeta({ title: $t('links.statistics.back') });
</script>

<template>
  <Links />
</template>
