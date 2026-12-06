import type { MaybeRefOrGetter } from 'vue';
import { SITE_NAME, SITE_URL } from '#layers/base/app/constants/site.constant';

interface SeoMeta {
  title?: MaybeRefOrGetter<string | undefined>;
  fullTitle?: string;
  description?: string;
  image?: string | null;
}

const normalizeAddress = (address?: string | number) =>
  address ? new URL(String(address)).href : undefined;

const seoMeta = ({ title, fullTitle, description, image }: SeoMeta = {}) => {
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

  const headTitle = computed(() => {
    if (fullTitle) return fullTitle;

    const value = toValue(title);

    return value ? `${value} - ${SITE_NAME}` : SITE_NAME;
  });

  if (!description) {
    const { t: $t } = useI18n();

    description = $t('description');
  }

  if (!image) image = `${SITE_URL}/images/website.png`;

  useSeoMeta({
    title: headTitle,
    description: description,

    twitterTitle: headTitle,
    twitterDescription: description,
    twitterImage: image,
    twitterImageAlt: headTitle,

    ogTitle: headTitle,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: headTitle,
    ogSiteName: SITE_NAME
  });
};

export default seoMeta;
