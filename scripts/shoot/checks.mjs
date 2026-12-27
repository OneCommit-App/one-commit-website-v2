export function sitemapUrls(xml) {
  const urls = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map((m) => m[1].trim().replaceAll('&amp;', '&'));
  if (!urls.length || /<sitemapindex[\s>]/.test(xml)) throw new Error('Expected a nonempty URL sitemap');
  return [...new Set(urls.map((url) => new URL(url).href))];
}

export function internalUrl(href, source, origin, hosts) {
  const url = new URL(href, source);
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  if (url.origin !== origin && !hosts.includes(url.hostname)) return null;
  return new URL(`${url.pathname}${url.search}${url.hash}`, origin).href;
}

// Runs inside the browser. Empty alt is valid for decorative images.
export function inspectDocument() {
  return {
    width: window.innerWidth,
    canonical: document.querySelector('link[rel="canonical"]')?.href,
    socialUrl: document.querySelector('meta[property="og:url"]')?.content,
    socialAlt: document.querySelector('meta[property="og:image:alt"]')?.content,
    twitterAlt: document.querySelector('meta[name="twitter:image:alt"]')?.content,
    clipped: [...document.querySelectorAll('h1,h2,h3,a,button,p')].filter((el) => {
      const rect = el.getBoundingClientRect()
      return rect.width > 1 && (rect.right > window.innerWidth + 2 || rect.left < -2)
    }).map((el) => el.innerText.slice(0, 64)),
    broken: [...document.querySelectorAll('img[src]')].filter((img) => (!img.complete || !img.naturalWidth) && !(img.loading === 'lazy' && img.closest('dialog:not([open])'))).map((img) => img.src),
    scrollWidth: document.documentElement.scrollWidth,
    missingAlt: [...document.querySelectorAll('img:not([alt])')].map((img) => img.outerHTML),
    links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
  };
}

export function documentFailures(result) {
  return [
    ...(result.scrollWidth > result.width ? [`horizontal overflow: ${result.scrollWidth} > ${result.width}`] : []),
    ...result.missingAlt.map((html) => `img missing alt: ${html}`),
  ];
}

export function isMutation(method) { return !['GET', 'HEAD', 'OPTIONS'].includes(method); }
