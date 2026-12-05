/**
 * Reads the page head the way a search engine or a share card does. Each
 * reader returns every matching tag, so a duplicate shows up as a second entry.
 */

/** The href of every canonical link. */
export const canonicalLinks = () =>
  [...document.head.querySelectorAll('link[rel="canonical"]')].map((link) =>
    link.getAttribute('href')
  );

/** The content of every meta tag with this Open Graph property. */
export const ogContents = (property: string) =>
  [...document.head.querySelectorAll(`meta[property="${property}"]`)].map(
    (meta) => meta.getAttribute('content')
  );

/** Every language alternate as its hreflang and where it points. */
export const hreflangLinks = () =>
  [...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map(
    (link) => [link.getAttribute('hreflang'), link.getAttribute('href')]
  );

/** The content of every meta tag with this name, such as description. */
export const namedContents = (name: string) =>
  [...document.head.querySelectorAll(`meta[name="${name}"]`)].map((meta) =>
    meta.getAttribute('content')
  );

/** Every inline JSON-LD block, parsed, and whether any loads a file. */
export const jsonLdBlocks = () =>
  [...document.head.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => ({
      src: script.getAttribute('src'),
      data: JSON.parse(script.textContent ?? 'null') as unknown
    })
  );
