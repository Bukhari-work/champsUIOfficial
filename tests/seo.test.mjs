import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildSitemap,
  canonicalUrl,
  languageAlternates,
} from "../src/lib/seo.ts";

const site = "https://www.champs-ui.org";
const page = (path, robots = "index, follow") =>
  `<link rel="canonical" href="${canonicalUrl(path)}"><meta name="robots" content="${robots}">` +
  (robots.startsWith("noindex")
    ? ""
    : languageAlternates(path)
        .map(
          ({ hrefLang, href }) =>
            `<link rel="alternate" hreflang="${hrefLang}" href="${href}">`,
        )
        .join(""));

test("canonical URLs use one form: absolute, with no trailing slash", () => {
  assert.equal(canonicalUrl("/about/"), `${site}/about`);
  assert.equal(canonicalUrl("/about"), `${site}/about`);
  assert.equal(canonicalUrl(new URL(`${site}/id/`)), `${site}/id`);
  assert.equal(canonicalUrl("/"), `${site}/`);
});

test("both versions of a page declare the same pair of canonical URLs", () => {
  const pair = [
    { hrefLang: "en", href: `${site}/events/ghld-2025` },
    { hrefLang: "id", href: `${site}/id/events/ghld-2025` },
  ];
  assert.deepEqual(languageAlternates("/events/ghld-2025/"), pair);
  assert.deepEqual(languageAlternates("/id/events/ghld-2025"), pair);
  const home = [`${site}/`, `${site}/id`];
  for (const path of ["/", "/id/"])
    assert.deepEqual(
      languageAlternates(path).map(({ href }) => href),
      home,
    );
  // A slug that only begins with "id" is not a language prefix.
  assert.equal(languageAlternates("/ideas")[0].href, `${site}/ideas`);
});

test("the sitemap lists indexable pages only", () => {
  const xml = buildSitemap([
    page("/about/"),
    page("/id/about/"),
    page("/404", "noindex, nofollow"),
    "<p>no canonical link</p>",
  ]);
  assert.deepEqual(
    [...xml.matchAll(/<loc>([^<]+)/g)].map(([, url]) => url),
    [`${site}/about`, `${site}/id/about`],
  );
});

test("a missing translation or repeated canonical URL stops the build", () => {
  assert.throws(() => buildSitemap([page("/about")]), /has no translation at/);
  assert.throws(
    () => buildSitemap([page("/about"), page("/about/")]),
    /share the canonical URL/,
  );
});

test("robots.txt points to the sitemap on the public site", () => {
  const robots = readFileSync(
    new URL("../public/robots.txt", import.meta.url),
    "utf8",
  );
  assert.match(robots, new RegExp(`^Sitemap: ${site}/sitemap\\.xml$`, "m"));
});
