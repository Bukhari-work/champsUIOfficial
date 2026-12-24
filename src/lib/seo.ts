import { SITE, i18n } from "../config.ts";

// Public addresses have no trailing slash, matching the site's own links.
// Only the English homepage keeps one, because a bare origin always does.
export function canonicalUrl(address: string | URL): string {
  const { pathname } = new URL(address, SITE.base_href);
  return new URL(pathname.replace(/\/+$/, "") || "/", SITE.base_href).href;
}

// Slugs are shared, so the two versions of a page differ only by the /id prefix.
export function languageAlternates(address: string | URL) {
  const path = new URL(canonicalUrl(address)).pathname.replace(
    /^\/id(?=\/|$)/,
    "",
  );
  return i18n.locales.map((lang) => ({
    hrefLang: lang,
    href: canonicalUrl(
      lang === i18n.defaultLocale ? path || "/" : `/${lang}${path}`,
    ),
  }));
}

// Reads the built pages rather than the routes, so the sitemap cannot disagree
// with their canonical links. Redirects, 404s and previews are all noindex.
export function buildSitemap(pages: string[]): string {
  const listed = new Map<string, string[]>();
  for (const html of pages) {
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (!canonical || /<meta name="robots" content="noindex/.test(html))
      continue;
    if (listed.has(canonical))
      throw new Error(`Two pages share the canonical URL ${canonical}`);
    listed.set(
      canonical,
      [...html.matchAll(/hreflang="[^"]+" href="([^"]+)"/g)].map(
        ([, href]) => href,
      ),
    );
  }
  for (const [canonical, alternates] of listed)
    for (const href of alternates)
      if (!listed.has(href))
        throw new Error(
          `${canonical} has no translation at ${href}. Add the missing language file.`,
        );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...listed.keys()].sort().map((url) => `  <url><loc>${url}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
}
