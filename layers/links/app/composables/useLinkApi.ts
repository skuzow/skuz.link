import LinkModule from '#layers/links/app/repository/modules/link.module';

export const useLinkApi = () => {
  // why: global $fetch drops cookies and Cloudflare bindings during SSR
  const fetcher = useRequestFetch();

  return new LinkModule(fetcher);
};
