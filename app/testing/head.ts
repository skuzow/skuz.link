export const canonicalLinks = () =>
  [...document.head.querySelectorAll('link[rel="canonical"]')].map((link) =>
    link.getAttribute('href')
  );

export const ogContents = (property: string) =>
  [...document.head.querySelectorAll(`meta[property="${property}"]`)].map(
    (meta) => meta.getAttribute('content')
  );

export const hreflangLinks = () =>
  [...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map(
    (link) => [link.getAttribute('hreflang'), link.getAttribute('href')]
  );

export const namedContents = (name: string) =>
  [...document.head.querySelectorAll(`meta[name="${name}"]`)].map((meta) =>
    meta.getAttribute('content')
  );

export const iconLinks = () =>
  [
    ...document.head.querySelectorAll(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]'
    )
  ].map((link) => ({
    rel: link.getAttribute('rel'),
    href: link.getAttribute('href'),
    type: link.getAttribute('type'),
    sizes: link.getAttribute('sizes')
  }));

export const jsonLdBlocks = () =>
  [...document.head.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => ({
      src: script.getAttribute('src'),
      data: JSON.parse(script.textContent ?? 'null') as unknown
    })
  );
