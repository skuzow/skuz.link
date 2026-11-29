import type { MaybeRefOrGetter } from 'vue';

interface SeoMeta {
  // a getter follows a title that changes once the page has opened
  title?: MaybeRefOrGetter<string | undefined>;
  description?: string;
  image?: string | null;
}

const seoMeta = ({ title, description, image }: SeoMeta = {}) => {
  const { origin } = useRequestURL();
  const { path } = useRoute();

  const websiteURL: string = origin + path;

  useHead({
    link: [
      {
        rel: 'canonical',
        href: websiteURL
      }
    ]
  });

  const fullTitle = computed(() => {
    const value = toValue(title);

    return value ? `${value} - skuz.link` : 'skuz.link';
  });

  if (!description) {
    const { t: $t } = useI18n();

    description = $t('description');
  }

  if (!image) image = origin + '/images/website.png';

  useSeoMeta({
    title: fullTitle,
    description: description,

    twitterTitle: fullTitle,
    twitterDescription: description,
    twitterImage: image,
    twitterImageAlt: fullTitle,

    ogUrl: websiteURL,
    ogTitle: fullTitle,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: fullTitle,
    ogSiteName: fullTitle
  });
};

export default seoMeta;
