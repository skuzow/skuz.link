// why: Nitro runs a task only when the firing Cron Trigger carries exactly its schedule, so the trigger and the task share this value
const CLICK_PURGE_CRON = '5 3 * * *';

export default defineNuxtConfig({
  i18n: {
    locales: [
      {
        code: 'en',
        file: 'en-US.json'
      },
      {
        code: 'es',
        file: 'es-ES.json'
      }
    ]
  },

  nitro: {
    experimental: {
      tasks: true
    },
    scheduledTasks: {
      [CLICK_PURGE_CRON]: ['links:purge-clicks']
    },
    cloudflare: {
      wrangler: {
        triggers: {
          crons: [CLICK_PURGE_CRON]
        }
      }
    }
  }
});
