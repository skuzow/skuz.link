import type { MaybeRefOrGetter } from 'vue';
import { SITE_NAME, SITE_URL } from '#layers/base/app/constants/site.constant';

interface SeoMeta {
  // a getter follows a title that changes once the page has opened
  title?: MaybeRefOrGetter<string | undefined>;
  // the whole title, in place of "<title> - skuz.link"
  wholeTitle?: string;
  description?: string;
  image?: string | null;
}

// URL gives the landing its trailing slash: https://skuz.link/
const normalizeAddress = (address: unknown) =>
  address ? new URL(String(address)).href : undefined;

const seoMeta = ({ title, wholeTitle, description, image }: SeoMeta = {}) => {
  // i18n's base URL is the site URL, so the canonical, og:url and hreflang
  // addresses name https://skuz.link whatever address the request came to.
  // The layout names og:locale and its alternate, with their region
  const localeHead = useLocaleHead({ dir: false, lang: false, seo: true });

  useHead({
    link: () =>
      localeHead.value.link.map((link) => ({
        ...link,
        href: normalizeAddress(link.href)
      })),
    meta: () =>
      localeHead.value.meta
        .filter(({ property }) => property === 'og:url')
        .map((meta) => ({
          ...meta,
          content: normalizeAddress(meta.content)
        }))
  });

  const fullTitle = computed(() => {
    if (wholeTitle) return wholeTitle;

    const value = toValue(title);

    return value ? `${value} - ${SITE_NAME}` : SITE_NAME;
  });

  if (!description) {
    const { t: $t } = useI18n();

    description = $t('description');
  }

  // from the site URL too, like the canonical address
  if (!image) image = `${SITE_URL}/images/website.png`;

  useSeoMeta({
    title: fullTitle,
    description: description,

    twitterTitle: fullTitle,
    twitterDescription: description,
    twitterImage: image,
    twitterImageAlt: fullTitle,

    ogTitle: fullTitle,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: fullTitle,
    ogSiteName: SITE_NAME
  });
};

export default seoMeta;
