<script lang="ts" setup>
const { date } = defineProps<{
  date: Date | string;
}>();

const { locale } = useI18n();

const isMounted = shallowRef(false);
onMounted(() => (isMounted.value = true));

// why: the Worker runs in UTC, so the year compares in UTC or hydration fails around New Year
const year =
  new Date(date).getUTCFullYear() === new Date().getUTCFullYear()
    ? undefined
    : 'numeric';

// why: NuxtTime formats its text in the browser's timezone before hydration but not its title, which the Worker would format in UTC
const fullTime = computed(() =>
  isMounted.value
    ? new Intl.DateTimeFormat(locale.value, {
        dateStyle: 'medium',
        timeStyle: 'medium'
      }).format(new Date(date))
    : undefined
);
</script>

<template>
  <!-- why: d() would format in the Worker's UTC, so the time would fail hydration -->
  <NuxtTime
    :datetime="date"
    :locale="locale"
    month="short"
    day="numeric"
    :year="year"
    hour="numeric"
    minute="2-digit"
    :title="fullTime"
  />
</template>
