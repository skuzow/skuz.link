<script lang="ts" setup>
import { SAMPLE_LEDGER_CLICK, sampleDayTime } from '@/lib/landingDemo';

const { locale, t } = useI18n();

const click = SAMPLE_LEDGER_CLICK;

// browsers and systems are names; the kind of device is a word
const client = computed(() =>
  [
    click.browser,
    click.os,
    t(`links.statistics.clicks.device.${click.device.toLowerCase()}`)
  ].join(' · ')
);
</script>

<template>
  <UiCard>
    <UiCardHeader>
      <span class="led text-signal" />
      <span class="type-eyebrow text-faint-foreground">
        {{ $t('landing.example') }}
      </span>
      <span class="type-eyebrow text-faint-foreground ml-auto">
        {{ $t('landing.click.kept') }}
      </span>
    </UiCardHeader>

    <!-- a picture of one Click: plain text, with nothing to pick -->
    <dl
      class="*:last:bg-background [&_dt]:type-chip [&_dt]:text-faint-foreground *:grid *:grid-cols-[120px_minmax(0,1fr)] *:items-center *:gap-3 *:border-b *:px-5 *:py-3 *:text-sm/[21px] *:last:border-b-0 [&_dd]:min-w-0 [&_dd]:truncate"
    >
      <div>
        <dt>{{ $t('links.statistics.clicks.time') }}</dt>
        <dd>{{ sampleDayTime(click.createdAt, locale) }}</dd>
      </div>
      <div>
        <dt>{{ $t('links.statistics.clicks.where') }}</dt>
        <dd>
          <span
            class="type-chip border-border-strong text-foreground mr-1.5 inline-flex h-[18px] min-w-[26px] items-center justify-center border px-1"
          >
            {{ click.country }}
          </span>
          {{ click.city }}
          <span class="text-muted-foreground">{{ click.region }}</span>
        </dd>
      </div>
      <div>
        <dt>{{ $t('links.statistics.clicks.from') }}</dt>
        <dd>{{ click.referrer }}</dd>
      </div>
      <div>
        <dt>{{ $t('links.statistics.clicks.client') }}</dt>
        <dd class="text-muted-foreground">{{ client }}</dd>
      </div>
      <div>
        <dt>{{ $t('links.statistics.clicks.bot') }}</dt>
        <dd>{{ $t('landing.click.no') }}</dd>
      </div>
      <div>
        <dt>{{ $t('landing.click.ip') }}</dt>
        <dd>
          <UiBadge as="span" variant="outline">
            {{ $t('landing.click.never') }}
          </UiBadge>
        </dd>
      </div>
    </dl>
  </UiCard>
</template>
