# Technical design

How the CHAMPS UI website works end to end: what runs where, how content becomes
pages, and which rules hold the parts together. It describes the code at commit
`88a73fc` plus the `site` setting, the link-preview and search-engine metadata and the
daily rebuild that followed, checked against a production build and the live site on
24 December 2026.

Start here, then use the document that owns the detail:

| Question                                                | Document                                     |
| ------------------------------------------------------- | -------------------------------------------- |
| Which folder or component owns this?                    | [architecture.md](architecture.md)           |
| What should it look like, and which component do I use? | [design-system.md](design-system.md)         |
| How do I add or edit content?                           | [content-authoring.md](content-authoring.md) |
| How do I configure a searchable listing?                | [content-directory.md](content-directory.md) |
| How does an event page change over time?                | [event-content-map.md](event-content-map.md) |
| How do I set up the contact database and email?         | [form-submissions.md](form-submissions.md)   |

## 1. Scope

The site is the public website of the Center for Health Administration and Policy
Studies, Universitas Indonesia. In English and Indonesian, it presents the center's
expertise, stories, events, publications and people, and it receives enquiries.

It deliberately does not include:

- a CMS or admin area: content is edited in Git, and enquiries are read in Neon;
- accounts, payments or event registration: registration links go to external forms;
- survey collection: `/questionnaire` is an invitation that links to a Google Form.

## 2. Principles

These rules explain most of the code's less obvious choices.

1. **Static first.** Every page is prerendered. Only `/api/contact` and the
   scheduled `/api/rebuild` run project code on a server.
2. **HTML first.** Pages are complete before JavaScript runs. Scripts add filtering,
   tabs and galleries to markup that is already readable.
3. **Never invent content.** Missing dates, recaps, translations and files stay
   missing or are labelled. Declared content that cannot be found fails the build.
4. **Writers decide structure.** A record's content plan declares its sections and
   tabs. The renderer never infers them.
5. **Both languages together.** Interface copy exists in English and Indonesian.
   Untranslated documents fall back to the original with a visible notice.
6. **Save before notifying.** An enquiry is stored before any email is attempted.

## 3. System overview

```mermaid
flowchart LR
  subgraph repo["Git repository"]
    content["Content<br/>src/content, src/data"]
    code["Pages, layouts, components<br/>src/"]
    images["Images<br/>src/assets, public/"]
  end

  subgraph build["pnpm build"]
    astro["Astro 7<br/>validate, render, optimize"]
    pagefind["Pagefind<br/>index the HTML"]
  end

  subgraph vercel["Vercel"]
    static["Static files<br/>HTML, CSS, JS, images, search index"]
    fn["Functions<br/>/api/contact, /api/rebuild"]
  end

  content --> astro
  code --> astro
  images --> astro
  astro --> pagefind
  pagefind --> static
  astro --> fn

  browser["Visitor's browser"] --> static
  browser -->|"vercel mode"| fn
  browser -->|"legacy mode"| gas["Google Apps Script<br/>and reCAPTCHA"]
  fn --> neon[("Neon PostgreSQL")]
  fn --> resend["Resend email"]
```

| Concern         | Choice                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| Framework       | Astro 7 with the Vercel adapter; Node 22.12 or later                      |
| Styling         | Tailwind CSS 4, configured in CSS (`src/styles/`)                         |
| Interactivity   | Vanilla TypeScript custom elements, plus Bejamas dialog and marquee       |
| React           | Build time only, to render icons to SVG. There are no hydrated components |
| Content         | Astro content collections (JSON, Markdown, MDX), validated with Zod       |
| Search          | Pagefind, built from the generated HTML and run in the browser            |
| Contact storage | Neon PostgreSQL through its serverless driver                             |
| Contact email   | Resend HTTP API                                                           |
| Fonts           | Lexend, Libron and Cinzel, self-hosted through Astro's Fonts API          |

## 4. Build and delivery

`pnpm build` runs three steps:

1. `astro build` validates every record, renders the pages, resizes imported images
   with `sharp`, and writes static files plus one function to `.vercel/output/`.
2. `scripts/build-sitemap.ts` reads that HTML and writes `sitemap.xml` beside it.
3. `pagefind` reads the same HTML and writes the search index.

The current build produces 152 HTML files. The sitemap and the search index each cover
142 of them. The other ten are four redirect pages, four unlisted preview pages and the
two 404 pages.

Because pages are static, some facts are fixed at build time. **Rebuild when:**

- content changes;
- a scheduled event passes, so that it moves from upcoming to past (done daily);
- `CONTACT_FORM_BACKEND` changes, because the flag is compiled into the form;
- the year changes, for the footer copyright.

Registration deadlines and fee periods are the exception. They are checked again in
the browser, so an old build cannot keep offering an expired registration.

**Daily rebuild.** `vercel.json` asks Vercel to call `/api/rebuild` at 17:00 UTC, which is
midnight in Jakarta; on the Hobby plan the call can come at any point in that hour. The
endpoint checks `CRON_SECRET`, then posts to the private address in `DEPLOY_HOOK_URL`,
which rebuilds `main`. Both are set in Vercel for Production, and changing either needs a
new deployment. Until both exist, the endpoint refuses every call. Vercel does not retry a
failed call, so a missed night is corrected by the next one. To check it, look for a
deployment each morning, or for `daily_rebuild_failed` in the logs.

There is no CI workflow. Other deployment settings live in the Vercel project and are not
recorded here.

## 5. Routes and localization

English lives at the root and Indonesian under `/id`. Apart from the 404 pages, every
route under `src/pages/[...lang]/` generates both.

| Path                                        | Source of the page                                      |
| ------------------------------------------- | ------------------------------------------------------- |
| `/`                                         | Homepage sections, latest activities, announcement      |
| `/about`, `/about/people`, `/about/experts` | `i18n/about.ts`, `people` collection                    |
| `/about/people/[single]`                    | `people`; each language has its own file                |
| `/about/mission`, `/about/values`           | Redirects to sections of `/about`                       |
| `/what-we-do`                               | `data/programmes.ts`, stories and selected event recaps |
| `/what-we-do/[single]`                      | `stories` and `storyDocuments`                          |
| `/what-we-do/archive`                       | `data/experiences.en.ts`, `data/experiences.id.ts`      |
| `/what-we-do/partners`                      | Logo files in `public/images/partners/`                 |
| `/events`, `/events/[single]`               | `events` and `eventDocuments`                           |
| `/publications`, `/publications/[single]`   | `publications`, addressed by `translationKey`           |
| `/publications/annual-report-[year]`        | `publications`, `data/annualReports.ts`, page pictures  |
| `/questionnaire`                            | `data/questionnaire.ts`                                 |
| `/contact`                                  | `i18n/ui.ts` and the contact form                       |
| `/api/contact`                              | Vercel function, `POST` only                            |
| `/api/rebuild`                              | Vercel function for the daily rebuild, `GET` only       |

Slugs are the same in both languages. Redirects are static pages with a meta
refresh, not HTTP 301 responses.

**Language selection.** Ordinary pages call `getLocaleStaticPaths()` and validate the
parameter with `getPageLanguage()`. Build links with `getTranslatedPath()` for named
routes or `getLocalizedPath()` for any path. Do not concatenate `/id` by hand.

**Addresses for search engines.** Pages answer with or without a trailing slash, so
`lib/seo.ts` chooses one public form: no trailing slash, except the bare origin of the
English homepage. `Base` uses it for the canonical link, `og:url` and the `hreflang` pair
that joins both languages. The sitemap copies the canonical links from the built HTML.
Pages marked `noindex` get no `hreflang` and stay out of the sitemap. The build stops if a
listed page has no translation, or if two pages share a canonical link.

**Where copy lives.** Shared interface text is in `i18n/ui.ts`. Text belonging to one
section has its own module, such as `i18n/publications.ts` or a `Copy.ts` file beside
the component. TypeScript or a test checks that both languages have the same keys in
most of these modules.

**Document fallback.** Stories and events use the requested language, then English,
with a notice. Publications use the requested language, then whichever one exists.

## 6. Content model

`src/content.config.ts` is the source of truth. A folder holds one story or event:
its JSON record and the Markdown or MDX documents that the record names.

```mermaid
flowchart TB
  story["stories<br/>story.json"] -->|"content plan"| sdoc["storyDocuments<br/>article.en.md"]
  event["events<br/>event.json"] -->|"content plan"| edoc["eventDocuments<br/>recap, invitation, details"]
  story -.->|"authors"| people["people<br/>one file per language"]
  edoc -.->|"authors"| people
  pub["publications<br/>one file per language"] -.->|"optional author profile"| people
  story -.->|"references"| pub
  event -.->|"references"| pub
  story --> activities["What We Do and homepage cards"]
  edoc -->|"recaps only"| activities
```

**The content plan** in each record is either an `article` with ordered sections, or
`tabs` with ordered views. Section IDs resolve to files: `recap` means `recap.id.md`,
then `recap.en.md`. A missing file stops the build.

The schema also enforces rules that keep records honest:

- an event needs supplied content, or must be marked `listingOnly`;
- a `listingOnly` event cannot have registration, resources or a plan;
- declared recaps, invitations and resources must appear in the plan;
- an event's month must match its start date, and its end cannot precede its start;
- a fee period must close after it opens;
- a published work may have only one record per language (checked in
  `lib/publications.ts`).

**Event status** combines an editorial fact and the calendar. `completed` and
`cancelled` are always written by an editor. A `scheduled` event becomes `past`, never
`completed`, once its last day ends in Jakarta time. See `lib/eventDates.ts`.

**Visibility flags:**

| Flag                         | Effect in production                                      |
| ---------------------------- | --------------------------------------------------------- |
| `draft`                      | Excluded everywhere                                       |
| `previewOnly` (story, event) | Page is public but unlisted, `noindex` and not searchable |
| `previewOnly` (publication)  | No page at all; visible only during `pnpm dev`            |
| `listingOnly` (event)        | Appears in the events list without its own page           |

There are no real publication records yet, so production shows an empty state.

**Data access.** Pages use the helpers in `src/lib/` rather than querying collections
for listings. `contentCatalog.ts` covers stories and events, and
`publicationCatalog.ts` covers publications. Selection rules such as
`featuredStory.ts`, `eventDates.ts` and `workPeriods.ts` have no Astro runtime
dependency, so they can be tested directly.

## 7. Page composition

```text
Page (route, metadata, data)
└─ Base                    document, SEO, header, footer, search, theme
   ├─ directory page       PageHero + ContentDirectory + CallToAction + KeepExploring
   ├─ ContentLayout        header, article or tabs, sidebar, gallery, sharing
   └─ SectionLayout        side navigation (only Partners uses it now)
```

Three import rules are enforced by `tests/component-organization.test.mjs`:

- `components/directories/` and `components/content-page/` never import each other;
- `components/shared/` imports neither of them;
- component modules use PascalCase names with exact-case imports, because Vercel's
  Linux file system is case-sensitive.

## 8. Browser behaviour

Astro's `ClientRouter` swaps pages without a full reload, so scripts must survive
navigation. Most interactive features are custom elements that follow one contract:

- `connectedCallback` aborts any earlier run, then binds listeners to an
  `AbortController` signal;
- `disconnectedCallback` aborts and clears timers and observers;
- registration is guarded with `customElements.get()`.

| Element                    | Adds                                      | Without JavaScript                      |
| -------------------------- | ----------------------------------------- | --------------------------------------- |
| `content-directory`        | Search, filters, sorting, paging          | Every record is listed                  |
| `expertise-navigation`     | Expertise tabs                            | All four areas in order                 |
| `body-tabs`                | Tabs for a record's declared views        | All views in order, as when printing    |
| `photo-gallery`            | One item at a time, with thumbnails       | All photos; see gap 2 for people        |
| `profile-biography`        | Collapses long biographies                | Full biography                          |
| `sidebar-sticky`           | Sticky sidebar sized to the viewport      | Ordinary sidebar                        |
| `event-registration`       | Hides the button at the deadline          | State at build time                     |
| `event-fees`               | Refreshes fee availability                | State at build time                     |
| `partner-marquee`          | Constant scrolling speed                  | Estimated speed                         |
| `site-search`              | Search dialog                             | No search                               |
| `site-mobile-navigation`   | Closes the full-screen menu correctly     | Menu does not open; footer links remain |
| `site-announcement-banner` | Opens the campaign popup once per session | Popup stays closed                      |

**Search.** Pagefind loads on first use. `Base` tags each page as `stories`, `events`,
`publications`, `people` or `pages`, and the dialog filters on that tag. The index
exists only after a build, so search reports an error under `pnpm dev`.

**Browser storage.** Two entries, both functional: `theme` in `localStorage` and
`champs:announcement:<id>:dismissed` in `sessionStorage`. The project's code sets no
cookies and includes no analytics.

## 9. Contact enquiries

`CONTACT_FORM_BACKEND` selects one of two paths at build time:

- `legacy` posts to an existing Google Apps Script, with reCAPTCHA. Its server code is
  outside this repository. **The live site used this mode on 24 December 2026.**
- `vercel` posts to `/api/contact`, described below. Without complete configuration,
  the endpoint returns 503 rather than accepting messages it cannot store.

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as /api/contact
  participant N as Neon
  participant R as Resend
  B->>F: POST form and submission UUID
  F->>F: Check origin, size, honeypot, fields
  F->>N: Look up the UUID
  alt Already stored with the same content
    F-->>B: 200 received, no second email
  else New enquiry
    F->>N: Count against rate limits
    F->>N: Insert the message as pending
    F->>R: Send one notification
    alt Email accepted
      F->>N: Mark as sent
    else Email failed or budget used
      F->>F: Leave as pending for manual retry
    end
    F-->>B: 200 received
  end
```

Checks run in this order, and the first failure answers the request:

| Condition                                       | Response             |
| ----------------------------------------------- | -------------------- |
| Not a `POST`                                    | 405                  |
| `Origin` differs from the site                  | 403 `INVALID_ORIGIN` |
| Body unreadable or over 64 KiB                  | 400 `INVALID_FIELDS` |
| Honeypot filled in                              | 200, nothing stored  |
| Invalid name, email, message or UUID            | 400 `INVALID_FIELDS` |
| Backend not configured                          | 503 `UNAVAILABLE`    |
| UUID already used with different content        | 409 `ID_CONFLICT`    |
| Over 5 per hour per IP or email, or 100 per day | 429 `RATE_LIMITED`   |
| Database failure                                | 503 `UNAVAILABLE`    |
| Stored, whether or not the email was sent       | 200 `RECEIVED`       |

`contact_messages` holds enquiries and their notification state.
`contact_rate_limits` holds counters under HMAC-hashed keys, so raw IP addresses are
never stored. Notifications stop at 90 a day to stay under the email provider's
allowance. Operators send the remainder with `pnpm contact:retry`, which sends real
email.

`src/server/contact.ts` takes its store and mailer as arguments, so its tests cover
these paths without a database or network.

## 10. Security and privacy

- Secrets are read on the server with `getSecret()`. None use a `PUBLIC_` prefix.
- SQL uses bound parameters. Logs contain an event name and message UUID, never the
  sender's details or message.
- Personal data is limited to the name, email address and message in Neon and the
  notification email. In legacy mode it goes to the Apps Script instead.
- Third-party content loads only on the contact page (Google Maps, and reCAPTCHA when
  a legacy form is submitted) and in the homepage video (YouTube's no-cookie player,
  after the visitor opens it).
- MDX and `set:html` render repository content as trusted markup. Do not pass visitor
  input to either.

## 11. Testing

`pnpm test` runs Node's built-in test runner and takes about a second; all 129 tests
pass. They cover:

- **behaviour**: dates, fees, featured selection, publications, search-engine
  addresses, sticky positioning, the contact handler and the daily rebuild;
- **content**: declared files exist and translations have matching keys;
- **structure**: import boundaries, naming, and markup that must not regress.

Structural tests match source text, and 23 of the 30 test files read source or content
files. A refactor can therefore fail a test without changing behaviour. Update the
test when the rule it protects still holds.

There are no automated browser tests. Check keyboard use, client navigation, dark mode
and small screens by hand. Use `pnpm build` to catch content and rendering errors.

## 12. Decisions

Reasons come from existing documentation and code comments.

| Decision                                        | Reason                                                           | Consequence                                  |
| ----------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| Prerender everything except two small endpoints | Only enquiries and the rebuild trigger need a server             | Time-based listings need a daily rebuild     |
| One URL per event, before and after             | A recap continues the event record rather than competing with it | The layout adapts to the event's state       |
| Recaps are linked from What We Do, not copied   | Avoids duplicate articles                                        | Activity cards combine two collections       |
| Explicit content plans                          | Tabs are a writer's choice, not a result of content length       | Every new document must be added to the plan |
| Save the enquiry, then send email               | An email failure must not lose or repeat an enquiry              | Pending notifications need a manual retry    |
| Questionnaire stays external                    | The site should not hold survey responses                        | No response data or validation on the site   |
| Old News, Experiences and project URLs removed  | Requested by the site owner                                      | Old links return 404                         |
| Fonts self-hosted                               | Metric-matched fallbacks, served from the site itself            | Subsets are maintained in the repository     |

## 13. Known gaps

Found while writing this document, most important first.

1. **Indonesian 404 pages do not work.** Unmatched URLs always serve the English page,
   and `/id/404` contains English text.
2. **Team lists need JavaScript below the `xl` breakpoint.** `PeopleStage` hides
   everyone but the first person in each group in the server-rendered HTML.
3. **Some Indonesian pages contain English.** Profile roles ("Experts", "The Team") and
   the theme and language switcher labels are not translated.
4. **Landmarks need attention.** The contact and profile pages nest a second `<main>`
   inside the one from `Base`, and there is no skip link.
5. **Type checking is unavailable.** `pnpm astro check` needs `@astrojs/check` and
   `typescript`, which are not installed. No CI runs tests or builds.
6. **No retention period is defined** for stored enquiries. Decide this before
   switching to `vercel` mode.
7. **Few security headers.** The live site sends HSTS, but no content security policy
   or framing rule.
8. **Unused code remains.** This includes `canvas-confetti`, `date-fns`,
   `PageHeader.astro`, `BreadCrumbs.astro`, six entries in `SETTINGS`, and a second
   copy of `plainify` in `lib/utils.ts`.

Visual and contrast issues are listed in
[design-system.md](design-system.md#11-known-inconsistencies).

## 14. Extending the site

**Add a story, event or publication.** Follow
[content-authoring.md](content-authoring.md). No code changes are needed.

**Add a page.**

1. Create it under `src/pages/[...lang]/` with `getLocaleStaticPaths()`.
2. Add its key to both languages in `i18n/routes.ts`, and to `navigation.ts` if listed.
3. Write both languages' copy in an `i18n/` module.
4. Leave the canonical and `hreflang` links to `Base`. Pass `noindex` if the page should
   stay out of search engines and site search.
5. If it needs its own search filter, extend the page types in `Base` and `Search`.

**Add browser behaviour.** Render the complete content first. Then add a
`Name.client.ts` custom element beside the component, following section 8.

**Add another form.** Reuse the validation, storage and email pattern in `src/server/`,
with its own endpoint and table. Do not store registrations in `contact_messages`.

**Add a language.** This is a larger change. Locales are declared separately in
`astro.config.mjs`, `src/config.ts` and `i18n/ui.ts`. The content schema, copy modules,
some path patterns and a database constraint also assume exactly `en` and `id`.
