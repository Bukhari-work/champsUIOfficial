# Design system

The visual and interaction rules used across the CHAMPS UI website. Use this when
building or reviewing a page. It describes the code at commit `88a73fc`; hex values and
contrast ratios were calculated from the theme's OKLCH tokens.

| What                   | Source of truth                                      |
| ---------------------- | ---------------------------------------------------- |
| Colours, radius, fonts | `src/styles/theme.css`, `astro.config.mjs`           |
| Base and shared styles | `src/styles/global.css`, `src/styles/components.css` |
| Keyframes              | `src/styles/animations.css`                          |
| Button styles          | `src/components/ui/button/Variants.ts`               |
| Component ownership    | [architecture.md](architecture.md)                   |

No external brand guideline is recorded in the repository. If CHAMPS or the university
supplies one, it takes precedence over the values below.

## 1. Character

The site should feel like an academic institution that works with real people:

- **Photographs of actual work** carry the emotion. The interface around them is quiet.
- **Serif headings, plain sans-serif text.** Headings speak; everything else informs.
- **One accent colour at a time**: purple on light backgrounds, yellow on dark.
- **Thin borders and soft tints** separate content. Shadows are for floating elements.
- **Honest states.** Show "not recorded" or an empty state instead of filler.

## 2. Colour

Use semantic tokens such as `bg-background` and `text-primary`, not raw Tailwind
colours. Tokens switch with the `.dark` class, so most components need no `dark:` rule.

| Token                | Light      | Dark      | Use                                     |
| -------------------- | ---------- | --------- | --------------------------------------- |
| `background`         | `#ffffff`  | `#000b18` | Page and card surfaces                  |
| `foreground`         | `#0a0a0a`  | `#fafafa` | Main text                               |
| `muted-foreground`   | `#737373`  | `#a1a1a1` | Summaries, captions, metadata           |
| `primary`            | `#552e6a`  | `#f7dc07` | Actions, links, eyebrows, active states |
| `primary-foreground` | `#fafafa`  | `#171717` | Text on `primary`                       |
| `border`             | purple 10% | white 10% | Dividers and card outlines              |
| `destructive`        | `#e7000b`  | `#ff6467` | Errors and cancelled events             |
| `popover`            | `#ffffff`  | `#171717` | Search dialog and site tools            |

**`primary` changes hue between themes**, from purple (_ungu_) to yellow (_kuning_).
Never describe it as "the purple" in code or copy. For an accent that must stay yellow,
as over the homepage photo, use `kuning`.

**`bg-primary-soft`** is the standard tinted surface: 5% `primary` over an opaque
background, giving `#f7f5f8` in light mode and `#0c1517` in dark. Use it for panels,
calls to action and hover states. Unlike `bg-primary/5`, nothing shows through it.

Contrast, where small text needs 4.5:1:

| Pair                                    | Light    | Dark |
| --------------------------------------- | -------- | ---- |
| `foreground` on `background`            | 19.8     | 19.0 |
| `muted-foreground` on `background`      | 4.7      | 7.6  |
| `muted-foreground` on `bg-primary-soft` | **4.35** | 7.1  |
| `primary` on `background`               | 10.5     | 14.4 |
| `primary` on `bg-primary-soft`          | 9.7      | 13.4 |
| `primary-foreground` on `primary`       | 10.1     | 13.0 |

## 3. Typography

| Family      | Class         | Use                                               |
| ----------- | ------------- | ------------------------------------------------- |
| Libron      | `font-libron` | All headings, applied automatically to `h1`–`h6`  |
| Lexend      | `font-lexend` | Body, navigation, controls; inherited from `body` |
| Cinzel      | `font-cinzel` | Side navigation title only                        |
| System mono | `font-mono`   | Eyebrows, dates and index numbers                 |

Sizes by role:

| Role                              | Classes                                                      |
| --------------------------------- | ------------------------------------------------------------ |
| Directory page title              | `text-3xl sm:text-5xl lg:text-6xl`                           |
| About and contact title           | `text-4xl sm:text-6xl leading-tight`                         |
| Homepage title                    | `text-3xl sm:text-4xl lg:text-5xl`                           |
| Story, event or publication title | `text-2xl sm:text-4xl leading-tight`                         |
| Section heading                   | `text-2xl sm:text-3xl`; up to `lg:text-4xl` on the homepage  |
| Heading inside an article         | `text-xl sm:text-2xl`                                        |
| Introduction                      | `text-sm sm:text-base leading-relaxed text-muted-foreground` |
| Card and panel text               | `text-sm leading-relaxed`                                    |
| Metadata                          | `text-xs`                                                    |
| Eyebrow                           | `font-mono text-xs uppercase text-primary`                   |

- Add `text-balance` to large headings and `wrap-anywhere` to names, titles and URLs
  supplied by content.
- Wrap long-form content in `prose dark:prose-invert max-w-prose`.
- Choose heading levels for the document outline, then set the size separately. Shared
  components accept `headingLevel` for this reason.

## 4. Layout

Breakpoints are Tailwind's defaults. Design for a phone first.

| Container     | Width   | Used by                                                 |
| ------------- | ------- | ------------------------------------------------------- |
| `max-w-400`   | 1600 px | What We Do, Events, Publications and About pages        |
| `max-w-7xl`   | 1280 px | Contact, profiles, sections within About                |
| `max-w-304`   | 1216 px | Header and homepage hero                                |
| `max-w-6xl`   | 1152 px | Homepage sections, archive, detail pages with a sidebar |
| `max-w-3xl`   | 768 px  | Detail pages without a sidebar, photo galleries         |
| `max-w-prose` | 65 ch   | Reading text                                            |

- `Base` supplies the outer margins, thin side borders and `mt-24` that clears the
  floating header. Full-bleed pages override these through `mainClass`.
- Page containers use `px-5 sm:px-8`. Major sections are separated by `mt-12 sm:mt-16`,
  or `py-14 sm:py-20` on the homepage.
- Detail pages use a 12-column grid: eight for reading, four for the sidebar. On small
  screens the sidebar follows the introduction.
- Cards that appear in containers of different widths use container queries (`@container`,
  `cqi`), so they respond to their own space rather than the viewport.
- Anchor targets need `scroll-mt-28` or `scroll-mt-32` to clear the header.

## 5. Shape and depth

| Element                                   | Treatment                                              |
| ----------------------------------------- | ------------------------------------------------------ |
| Panels, heroes, sidebars, calls to action | `rounded-2xl border`                                   |
| Cards                                     | `rounded-xl border-2`; small cards `rounded-lg border` |
| Inputs, filter buttons                    | `rounded-lg border`                                    |
| Buttons                                   | `rounded-md`                                           |
| Status labels, tags, round controls       | `rounded-full`                                         |
| Important panels                          | Add `border-t-4 border-t-primary`                      |

Reserve shadows for things above the page: header, menus, popovers and dialogs. The
4-pixel top border marks a sidebar, call to action or key collection. Use it once per
area, or it stops meaning anything.

## 6. Motion

Motion confirms an action. It should never delay reading.

- Linked cards lift by 4 px over 150 ms.
- Menus and dialogs fade in over 300 ms and out over 150 ms.
- Photo and partner strips scroll slowly and pause on hover.
- Homepage statistics fade in once, on medium screens and larger.

Use `motion-safe:` for added movement or `motion-reduce:` to remove it. Content must be
visible without animation.

## 7. Icons and images

**Icons** come from `DynamicIcon`, using names such as `LuCalendarDays` (Lucide),
`FaWhatsapp` (Font Awesome 6) or `IoMail` (Ionicons 5). Prefer Lucide. They render to
SVG at build time and add no JavaScript. An unknown name prints "Icon not found".

- Hide decorative icons with `aria-hidden="true"`.
- Give icon-only controls an accessible label.

**Images** use Astro's `Image`, or `ContentPhoto` for paths supplied by content.

- Supply `widths` and `sizes` that match the rendered layout.
- Load only the main image above the fold eagerly.
- Story cards crop to 16:9 and people to a square. Galleries, flyers and QR codes are
  never cropped.
- Describe the photo in `alt`. Use an empty `alt` when it is decorative. A caption adds
  information and does not replace `alt`.

## 8. Components

Look here before creating something new.

| Need                                    | Use                              |
| --------------------------------------- | -------------------------------- |
| An action or button-styled link         | `ui/button` → `Button`           |
| A button look inside a linked card      | `buttonVariants()` on a `span`   |
| A story, event or publication in a grid | `ContentCard`, `PublicationCard` |
| A person                                | `PersonCard`                     |
| Another kind of card                    | `Card` with its slots            |
| A listing with search and filters       | `ContentDirectory` with a preset |
| The opening of a listing page           | `PageHero`                       |
| One highlighted record                  | `FeaturedContent`                |
| Facts and actions beside an article     | `SidebarCard`                    |
| The closing invitation on a page        | `CallToAction`                   |
| Two onward links                        | `KeepExploring`                  |
| A numbered homepage or About section    | `SectionHeading`                 |
| A photo gallery                         | `PhotoStage`                     |
| A modal                                 | `ui/dialog`                      |
| Speakers, objectives, topics inside MDX | `content-page/mdx/`              |

**Buttons**

| Variant                                     | Use                                     |
| ------------------------------------------- | --------------------------------------- |
| `default`                                   | The main action in an area; aim for one |
| `outline`                                   | Secondary actions                       |
| `destructive`, `secondary`, `ghost`, `link` | Available, but not used on the site yet |

- Button sizes are compact (32–40 px). Add `min-h-11` for a comfortable touch target.
- Add `h-auto whitespace-normal` where Indonesian labels may wrap.
- Passing `href` renders a link. Without it, the component renders a button.

**Arrows.** Text links end in `→` for the same tab or `↗` for a new tab, supplied by
`getLinkBehavior()`. Button-style actions normally have no arrow.

## 9. Page patterns

**Listing page** (What We Do, Events, Publications): `PageHero`, optional highlight,
filterable directory, `CallToAction`, `KeepExploring`.

**Detail page** (story, event, publication): breadcrumb, title, summary and metadata;
sidebar of facts; article or tabs; gallery; next step; sharing tools. The order stays
the same across content types so visitors learn it once.

**Homepage**: full-screen photo, the approach band, then numbered chapters 01–05.

**Empty state**: say plainly what is missing, then offer one useful action. Omit an
optional section entirely when it has no content.

## 10. Accessibility and language

- Every control works by keyboard and shows visible focus. Use
  `focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2`.
- Interactive targets are at least 44 px high (`min-h-11`).
- A card has one link that covers its surface. Secondary links sit above it with
  `relative z-10`, and links are never nested.
- Do not rely on colour alone. Selected tabs and filters also use a border, fill or
  `aria-pressed`, `aria-selected` or `aria-current`.
- Announce changing results with `role="status"` and `aria-live="polite"`.
- Return focus somewhere sensible after filtering, paging or closing a dialog.
- Write both languages together, including `aria-label` text. Mark fallback text with
  its real language, using `lang`.
- Check Indonesian at 390 px wide.

**Before merging a visual change**, check light and dark themes, both languages, 390 px
and 1440 px widths, keyboard use, reduced motion, and the page with JavaScript off.

## 11. Known inconsistencies

These are current departures from the rules above. Avoid copying them.

1. **Low contrast on tinted panels.** `muted-foreground` on `bg-primary-soft` is 4.35:1
   in light mode, just under the 4.5:1 minimum for small text. It affects most tinted
   panels. Darkening the light `muted-foreground` token slightly fixes them all.
2. **Weak button focus.** `Button` uses a half-transparent grey ring at about 1.5:1 in
   light mode, below the 3:1 expected for focus indicators. Other controls use the clear
   `primary` outline.
3. **Outline button hover.** Its text drops to about 3.5:1 in light mode. Several callers
   already override the hover with `bg-primary-soft` and `text-primary`.
4. **Simulated bold headings.** Libron is supplied in regular weight only, so
   `font-semibold` and heavier headings are thickened by the browser. Either use regular
   weight, as the About pages do, or add a real bold file.
5. **Tight listing titles.** `PageHero` inherits a line height of 1 from `sm` up, so
   two-line titles nearly touch. `leading-tight` matches the other pages.
6. **Blue input focus.** `components.css` adds a `blue-500` ring to every input. It is
   the only blue in the interface and appears alongside the `primary` outline.
7. **Two eyebrow styles.** The homepage uses wide-spaced Lexend, while other pages use
   the monospaced style.
8. **Partner logos are unnamed.** Their alternative text is "Partner Image 1", "Partner
   Image 2" and so on, in both languages.
9. **Unused tokens.** The `chart-*` and `sidebar-*` colours came with the original theme
   and are not used.
