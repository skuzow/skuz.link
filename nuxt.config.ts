import Markdown from 'unplugin-vue-markdown/vite';
import type { LegalSection } from './app/types/legal';
import { SITE_NAME, SITE_URL } from './layers/base/app/constants/site.constant';
import { generateRuntimeConfig } from './layers/base/server/platform/runtimeConfig';

const sectionNumber = /^(\d+)\.\s*/;

const slugifyHeading = (heading: string) =>
  heading
    .replace(sectionNumber, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export default defineNuxtConfig({
  compatibilityDate: '2026-10-23',
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/color-mode',
    '@nuxt/eslint',
    '@nuxtjs/i18n',
    '@nuxtjs/robots',
    '@nuxtjs/sitemap',
    'nitro-cloudflare-dev'
  ],

  colorMode: {
    fallback: 'dark'
  },

  i18n: {
    baseUrl: SITE_URL,
    defaultLocale: 'en',
    locales: [
      {
        code: 'en',
        language: 'en',
        name: 'English',
        file: 'en-US.json'
      },
      {
        code: 'es',
        language: 'es',
        name: 'Español',
        file: 'es-ES.json'
      }
    ]
  },

  site: {
    url: SITE_URL,
    name: SITE_NAME
  },
  robots: {
    disallow: ['/links']
  },
  // why: per-locale sitemaps put an index at /sitemap.xml, which the module answers with an HTML refresh search engines don't follow
  sitemap: {
    sitemaps: false
  },

  runtimeConfig: generateRuntimeConfig(),

  vite: {
    vue: {
      include: [/\.vue$/, /\.md$/]
    },
    plugins: [
      Markdown({
        wrapperDiv: false,
        markdownItSetup: (md) => {
          md.core.ruler.push('heading_ids', (state) => {
            // why: unplugin-vue-markdown exports each frontmatter key, so pages import the index as `sections`
            const sections: LegalSection[] = [];
            state.env.frontmatter = { ...state.env.frontmatter, sections };

            state.tokens.forEach((token, index) => {
              const inline = state.tokens[index + 1];
              if (token.type !== 'heading_open' || !inline) return;

              const id = slugifyHeading(inline.content);
              token.attrSet('id', id);

              const number = sectionNumber.exec(inline.content)?.[1];
              const text = inline.children?.[0];
              if (token.tag !== 'h2' || !number || !text) return;

              text.content = text.content.replace(sectionNumber, '');
              const paddedNumber = number.padStart(2, '0');

              const title = (inline.children ?? [])
                .map((child) => child.content)
                .join('');
              sections.push({ number: paddedNumber, title, id });

              const label = new state.Token('html_inline', '', 0);
              label.content = `<span><span aria-hidden="true">/</span> ${paddedNumber}</span>`;
              inline.children?.unshift(label);
            });
          });
        }
      })
    ]
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true
    }
  }
});
