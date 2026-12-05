<script lang="ts" setup>
definePageMeta({ middleware: 'auth' });

const { t: $t } = useI18n();

// the same "Links" the way back from Statistics reads
seoMeta({ title: $t('links.statistics.back') });
</script>

<template>
  <Links />
</template>
