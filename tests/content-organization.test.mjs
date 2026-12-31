import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { questionnaire } from "../src/data/questionnaire.ts";
import { homeAnnouncement } from "../src/data/announcements.ts";
import { annualReports } from "../src/data/annualReports.ts";
import { annualReportYear, reportPlaces } from "../src/lib/annualReports.ts";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("events own their declared documents and no longer reference legacy collections", () => {
  const folders = readdirSync(new URL("src/content/events/", root), {
    withFileTypes: true,
  });
  for (const folder of folders) {
    assert.ok(folder.isDirectory(), folder.name);
    const path = `src/content/events/${folder.name}/`;
    const event = JSON.parse(read(path + "event.json"));
    for (const kind of ["recap", "invitation"]) {
      if (!event[kind]) continue;
      assert.equal(event[kind], true);
      assert.ok(
        ["md", "mdx"].some((extension) =>
          existsSync(new URL(path + `${kind}.en.${extension}`, root))),
        `${folder.name}/${kind}`,
      );
    }
  }
  const schema = read("src/content.config.ts");
  assert.match(schema, /reference\("publications"\)/);
  assert.match(
    schema,
    /collections = \{\s*people,\s*stories,\s*storyDocuments,\s*events,\s*eventDocuments,\s*publications,?\s*\}/,
  );
  assert.doesNotMatch(
    schema,
    /reference\("(?:work|projects)"\)|isDraft|sidebarFee/,
  );
  for (const path of [
    "src/content/work",
    "src/content/projects",
    "src/layouts/ProjectLayout.astro",
  ])
    assert.equal(existsSync(new URL(path, root)), false, path);
  assert.doesNotMatch(schema, /getPublicationSample|components\/previews/);
});

test("the singleton questionnaire retains bilingual invitations and the existing external form", () => {
  assert.equal(questionnaire.href, "https://forms.gle/hFKwvqhVKRjT4yfL6");
  assert.deepEqual(Object.keys(questionnaire.content), ["en", "id"]);
  for (const content of Object.values(questionnaire.content)) {
    assert.equal(content.objectives.items.length, 3);
    assert.equal(content.facts.length, 3);
    assert.ok(content.body.includes("/images/projects/tna-champs.webp"));
    assert.ok(content.body.includes("20"));
  }
  const route = read("src/pages/[...lang]/questionnaire.astro");
  assert.match(route, /href=\{questionnaire.href\}/);
  assert.doesNotMatch(route, /<form|<iframe|ProjectLayout/);
  assert.doesNotMatch(read("src/data/announcements.ts"), /\/projects\//);
});

test("the menu button and popup open the annual report on its own page, in both languages", () => {
  // This address was shared, so it must stay.
  const path = "/publications/annual-report-2026";
  assert.match(
    read("src/navigation.ts"),
    new RegExp(`callToAction: \\{[^}]*getLocalizedPath\\("${path}", lang\\)`),
  );
  for (const { action } of Object.values(homeAnnouncement.content))
    assert.equal(action.href, path);
  for (const lang of ["en", "id"]) {
    const record = read(`src/content/publications/${lang}/annual-report-2026.mdx`);
    assert.match(record, /^translationKey: annual-report-2026$/m);
    assert.match(record, /^pdf: \/publications\/annual-report-2026\.pdf$/m);
    assert.equal(record.match(/^## /gm).length, 5);
    assert.match(record, /total=\{18\}/);
  }
});

test("the annual report's contents fit its page pictures and its PDF is ready to download", () => {
  const [pages, small] = ["large", "small"].map((size) =>
    readdirSync(new URL(`src/assets/publications/annual-report-2026/${size}`, root)).sort(),
  );
  // The file from the team has 97 pages. The last five are leftovers from its design.
  assert.equal(pages.length, 92);
  assert.deepEqual(small, pages);
  const { contents, highlights } = annualReports[2026];
  for (const lang of ["en", "id"]) {
    const places = reportPlaces(contents, lang, pages.length);
    const numbers = places.map((place) => place.page);
    assert.deepEqual(numbers, [...new Set(numbers)].sort((a, b) => a - b));
    assert.ok(places.every((place) => place.title && place.end >= place.page && place.end <= pages.length));
    assert.ok(highlights.every(({ page }) => numbers.includes(page)));
  }
  assert.equal(annualReportYear("annual-report-2026"), "2026");
  assert.equal(annualReportYear("annual-report"), undefined);
  // GitHub warns above 50 MB and refuses files over 100 MB.
  const pdf = statSync(new URL("public/publications/annual-report-2026.pdf", root));
  assert.ok(pdf.size > 1e6 && pdf.size < 50e6);
  // The site prefetches links on hover, which must never fetch the whole PDF.
  for (const file of [
    "src/pages/[...lang]/publications/annual-report-[year].astro",
    "src/components/content-page/mdx/ReportNumbers.astro",
    "src/components/annual-report/ReportActions.astro",
    "src/components/annual-report/ReportReader.astro",
  ]) {
    const source = read(file);
    assert.equal(
      source.match(/href=\{(?:pdf|`\$\{(?:source\.)?pdf\}[^`]*`)\}/g).length,
      source.match(/data-astro-prefetch="false"/g).length,
      file,
    );
  }
});
