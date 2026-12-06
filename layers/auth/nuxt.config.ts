import { cronTaskConfig } from '../base/server/platform/cronTask';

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

  nitro: cronTaskConfig('0 3 * * *', 'auth:purge-sessions')
});
