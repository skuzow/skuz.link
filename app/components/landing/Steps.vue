<script lang="ts" setup>
import {
  AuthProvider,
  authProviderNameMap
} from '#layers/auth/app/constants/auth.constant';
import { LANDING_TOUR_LINK } from '@/constants/landing.constant';

const STEPS = ['signIn', 'create', 'share'] as const;

const MINI_CLASS =
  'flex h-9 min-w-0 items-center gap-2 overflow-hidden border border-input px-3 whitespace-nowrap';

const headingId = useId();
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pt-20 md:px-8"
  >
    <h2
      :id="headingId"
      class="type-title sm:type-display-sm max-w-[640px] text-balance"
    >
      {{ $t('landing.steps.title.first') }}
      <br />
      {{ $t('landing.steps.title.second') }}
    </h2>

    <ol class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-3">
      <li v-for="(step, index) in STEPS" :key="step" class="flex">
        <UiCard class="flex-1">
          <UiCardHeader>
            <span class="type-eyebrow text-signal">/ 0{{ index + 1 }}</span>
            <span class="type-eyebrow text-faint-foreground">
              {{ $t(`landing.steps.items.${step}.name`) }}
            </span>
          </UiCardHeader>

          <div class="flex flex-1 flex-col gap-4 p-5">
            <p class="text-base/6">
              {{ $t(`landing.steps.items.${step}.text`) }}
            </p>

            <div class="mt-auto flex min-w-0 flex-col gap-2">
              <template v-if="step === 'signIn'">
                <span :class="[MINI_CLASS, 'type-chip']">
                  <IconGoogle class="size-4 shrink-0" aria-hidden="true" />
                  {{
                    $t('auth.continueWith', {
                      provider: authProviderNameMap[AuthProvider.GOOGLE]
                    })
                  }}
                </span>
                <span :class="[MINI_CLASS, 'type-chip']">
                  <IconGithub class="size-4 shrink-0" aria-hidden="true" />
                  {{
                    $t('auth.continueWith', {
                      provider: authProviderNameMap[AuthProvider.GITHUB]
                    })
                  }}
                </span>
              </template>

              <template v-else-if="step === 'create'">
                <span :class="[MINI_CLASS, 'font-mono text-[13px]/5']">
                  <span class="truncate">
                    <span class="text-faint-foreground">/</span
                    >{{ LANDING_TOUR_LINK.slug }}
                  </span>
                </span>
                <span :class="[MINI_CLASS, 'font-mono text-[13px]/5']">
                  <span class="truncate">
                    {{ LANDING_TOUR_LINK.redirectUrl }}
                  </span>
                </span>
              </template>

              <span
                v-else
                :class="[
                  MINI_CLASS,
                  'border-border-strong bg-background h-12 px-3.5 font-mono text-base/6 font-medium'
                ]"
              >
                <LinksSlugMark
                  :slug="LANDING_TOUR_LINK.slug"
                  class="mr-0.5 size-5"
                />
                <span class="truncate">
                  <span class="text-faint-foreground">skuz.link/</span
                  ><span class="text-signal">{{ LANDING_TOUR_LINK.slug }}</span>
                </span>
              </span>
            </div>
          </div>
        </UiCard>
      </li>
    </ol>
  </section>
</template>
