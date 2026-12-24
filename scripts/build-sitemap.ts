import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSitemap } from "../src/lib/seo.ts";

// Runs after `astro build`, like Pagefind, because it reads the finished HTML.
const root = join(import.meta.dirname, "../.vercel/output/static");
const pages = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".html"))
  .map((file) => readFileSync(join(root, file), "utf8"));
const sitemap = buildSitemap(pages);
writeFileSync(join(root, "sitemap.xml"), sitemap);
console.log(`Sitemap lists ${sitemap.split("<loc>").length - 1} pages.`);
