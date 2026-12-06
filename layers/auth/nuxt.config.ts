// why: Nitro runs a task only when the firing Cron Trigger carries exactly its schedule
const SESSION_PURGE_CRON = '0 3 * * *';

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
      [SESSION_PURGE_CRON]: ['auth:purge-sessions']
    },
    cloudflare: {
      wrangler: {
        triggers: {
          crons: [SESSION_PURGE_CRON]
        }
      }
    }
  }
});
