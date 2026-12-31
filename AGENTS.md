# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack

Astro + TypeScript (strict), Markdown content collections, Pagefind for search, Playwright for browser checks, jimp + canvaskit-wasm for OG cards, KaTeX + Mermaid + custom remark plugins. No test framework. Path alias: `@/*` → `src/*`. Node 22 in CI. Zod schemas import `z` from `astro/zod` (the `astro:content` re-export was deprecated in Astro 6).

## Common commands

```bash
npm run dev          # astro dev (port 4321) — predev runs build-assets
npm run build        # astro build → build-search
npm run preview      # serve dist/
npm run check        # astro check (TypeScript on .astro/.ts/.mts)
npm run check:local  # Before push: source checks, one build, then all browser and quality checks
npm run check:source # Type, CSS, security, GitHub card, build-input, and OG regression checks
npm run check:quality # Existing build: mobile fixes, UI consistency, axe, then Lighthouse
npm run check:css    # custom CSS sanity check (scripts/check-css.mjs)
npm run check:security # reject unsafe link-card URL targets
npm run check:build-inputs # ORCID approved plans, metadata parsing, and bounded icon processing (requires uv)
npm run check:og     # OG painted bounds, overlap, spacing, and clipping checks
npm run check:mobile # All built pages: Chromium/Firefox/WebKit touch, 320/393/430/852px, light/dark, mobile axe
npm run check:interactions # Chromium/Firefox clipboard, search, keyboard, print, and theme checks
npm run check:consistency # All pages: shared control styles in both themes/locales, mobile/desktop
npm run build-assets # rebuild icon, fonts, QR code, GitHub cards, and gallery thumbnails
npm run sync-bibtex    # refresh src/data/bibtex.json from CrossRef
```

There is no test runner, no linter, no formatter. Before pushing code or content changes, run `npm run check:local` with all three Playwright engines installed and `BROWSER_ENGINE` unset. Use `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright` when installing and running repository-local browsers; use uv for Python checks. CI runs only `npm run build` and deployment. CI success is not evidence that local regression checks passed. Documentation-only changes need diff and relevant syntax checks instead of the full local suite.

Docker: `docker compose up dev` (HMR on 4321) or `up prod` (nginx on 8080).

## Architecture

### Bilingual routing with query parameters

Pages use `?lang=en` and `?lang=ja` on the same path; English is the default when the parameter is missing or invalid, except Japanese-only post details. GitHub Pages serves static HTML, so Base selects the document language before painting and LocaleContent installs the matching content before browser modules initialize. JavaScript-disabled browsers and crawlers receive the static fallback: English when supported, otherwise Japanese for post details.

- Create only `src/pages/foo.astro`; shared rendering lives in `src/components/FooPage.astro`.
- Use `getRelativeLocaleUrl` from `src/lib/locale-url.ts` for page links. Language switching preserves other query parameters and fragments; navigation, search, shortcuts, and sharing retain the selected language.
- `getLocaleFileUrl` keeps distinct paths for static OG image assets, since query parameters cannot select different files on GitHub Pages.
- Home contains the profile and CV. Legacy `/ja/` and `/en/` pages redirect to query URLs; old CV routes redirect to the Home CV section. RSS, Atom, JSON Feed, OPML, WebSub, and XML sitemaps are removed; the HTML sitemap remains.
- Pagefind indexes both languages from `search-index.json` via `scripts/build-search.mjs`, using explicit query URLs instead of crawling the English-only static fallback.

UI strings are English-only and live in `src/i18n/ui.ts`; use `tUi(key)` for all visible and accessible interface labels in both routes. `lang` selects content, routes, document language, and locale metadata only. Keep localized prose in content collections or `profile.yaml`, not in the UI dictionary. Render grouped post-list dates as `MM-DD` beneath an ISO year heading, and standalone component dates as `YYYY-MM-DD`.

### Content collections

Defined in `src/content.config.ts`. Five collections:

- `cv` — `src/content/cv/{ja,en}.md`, with no frontmatter metadata. Profile links are ordinary Markdown in the body. The `orcid-cv-sync` skill resolves the ORCID iD from existing content/source or asks the user, then passes it with `--orcid`; the script can also detect an unambiguous ORCID profile link from the CV body. Funding / publication / presentation lists are wrapped in `<!-- cv:section <kind> -->` … `<!-- /cv:section -->` markers, `kind` ∈ `funding` / `peer-reviewed` / `preprints` / `presentations`. Those markers are the **only** contract for "which list is what": `remark-cv-sections` turns them into `data-cv-section` attributes that `CVSection.astro` reads, and the sync script inserts new entries right after the matching start marker. Heading text is free-form — renaming or translating a heading changes nothing.
- `legal` — `src/content/legal/{ja,en}/<slug>.md` with `title` / `description` / `updatedDate` frontmatter. The slug after the locale becomes the URL (`/<slug>?lang=en` and `/<slug>?lang=ja`), so keep it short and stable.
- `contact` — `src/content/contact/{ja,en}.md`, with no frontmatter. Links use `[label](url)` syntax. A single Google Forms link renders only the embedded form; other Markdown renders as contact prose. `en.md` may be a relative symlink when the content is shared. Contact links and optional `mailto:` addresses are read from these files, not `profile.yaml`.
- `profileMeta` — single file `src/content/profile.yaml` for shared settings (site handle, repository, deployment URL, icon, and active integrations). `getProfileMeta(lang)` combines these settings with the CV's first H1 as `name` and its following paragraph as `bio`, preserving Markdown formatting in the page while deriving plain text for metadata, OG cards, search, and JSON Resume. Missing CV or profile content fails the build. `giscus`, `analytics`, `adsense`, and `searchConsole` each accept `enabled` (default `true`); `false` suppresses the integration while preserving its configuration. Required IDs or endpoints must still be present to activate an integration.
- `posts` — Markdown under `src/content/posts/<slug>.md`, with optional co-located images. Required frontmatter `lang: [ja]`, `lang: [en]`, or `lang: [ja, en]` declares the locales in which an entry appears. Archive, search, sitemap, series, adjacent posts, and backlinks honor this list. `entry.id` is the slug directly. This field controls availability; it does not translate the shared body.

The gallery at `/gallery` is **not** a collection — loose images under `src/content/gallery/` are loaded via `import.meta.glob` from `PhotosListPage.astro`.

`getPosts(lang)` filters by declared languages in both development and production; `getPosts()` returns all entries for shared static paths. There is no draft flag or publication-date filter. Every Markdown file under `src/content/posts/` gets a detail route; search, backlinks, and OG images include only supported locales. A detail URL without a valid language uses English when supported, otherwise Japanese. Explicitly requesting an unsupported language redirects to `/posts/?lang=<requested>`; its language-switch link goes there directly.

Browser behavior lives in `src/lib/`: `cv/` separates section discovery, clipboard formatting, action controls, and initialization; `clipboard.ts` shares rich/text/legacy writes with code and share buttons; `search.ts` handles the dialog and loading while `search-fallback.ts` renders fallback results. `Base.astro` marks the main content with `data-pagefind-body` to keep page chrome out of search excerpts.

Tailwind scans `src/` only. `src/styles/global.css` explicitly includes the daisyUI primitives used by the site; add a component there when introducing another daisyUI primitive. Keyboard shortcuts and serialized Mermaid theme rendering live in `src/lib/shortcuts.ts` and `src/lib/mermaid.ts`.

### Static paths pattern

Each page's `getStaticPaths` is evaluated independently by Astro and **must be a top-level `export async function getStaticPaths()`** — arrow functions assigned to `const` are not picked up by Astro's static analyzer and yield `Astro.props === undefined` at render time. Shared bodies live in `src/lib/static-paths.ts` (e.g. `buildPostsDetailPaths()`).

### Build pipeline

`predev` / `prebuild` / `prestart` automatically run `build-assets`, which:
1. `scripts/build-icon.mjs` — fetches `profile.yaml`'s `icon.url`, circle-crops via jimp, writes `public/icon.png`.
2. `scripts/build-fonts.mjs` — populates `public/fonts/`.
3. `scripts/build-qr.mjs` — generates `public/qr.png` from the deployment URL (used in the CV PDF footer / share contexts).
4. `scripts/build-github-og.mjs` — prepares self-hosted GitHub card images under `public/github-og/`.
5. `scripts/build-gallery.mjs` — generates WebP thumbnails for JPEG photos in `.cache/gallery-thumbnails/`. The gallery keeps the originals for slideshow and lightbox views.

Icon inputs support PNG, JPEG, GIF, and BMP, up to 4 MiB, 4096 pixels per edge, and 4 million total pixels. Header and PNG expansion checks run before decoding in a separate process with a 15-second deadline. Unsupported or invalid inputs retain the last usable icon. GitHub card images recover from the ordinary cache or the published site before requesting fresh previews. Fresh previews use the repository page's published `og:image`; the legacy fixed URL is only a fallback when that metadata is unavailable. HTML and image fetches use the bounded public-URL helpers. Historical CI artifacts are not downloaded or extracted.

ORCID sync dry-runs save `.cache/orcid-cv-sync/plan.json` and print its SHA-256 alongside the diff. Applying requires that approved hash and unchanged source CV files; it writes the saved output without refetching metadata. See the `orcid-cv-sync` skill for the exact commands.

`prebuild` additionally runs `sync-bibtex.mjs`, which refreshes `src/data/bibtex.json` from CrossRef. **Commit this JSON file** — it is a fail-soft snapshot (the script preserves existing per-DOI values on fetch errors), so a missing committed snapshot would leave CV BibTeX buttons empty during a CrossRef outage or initial fork build.

`npm run build` then runs `astro build` and `scripts/build-search.mjs` (bilingual Pagefind index with query URLs). Home's CV supports browser printing and copy/BibTeX actions; there is no separate PDF generation step.

OG cards: `src/lib/og-image.ts` composites with `astro-og-canvas` + jimp + canvaskit-wasm. Before compositing, `og-layout.mjs` measures painted pixels and rejects overlap or less than 12px spacing between the title/description and credit layers, as well as content outside the frame's safe area. Layout errors fail the build and are never converted into fallback images. `check:source` runs the separate `check:og` regression fixtures locally. `og-config.ts` uses Mona Sans with 600-weight headings and 400-weight descriptions, matching site typography, with Noto Sans JP and emoji fallbacks. `og-version.ts` gives preview URLs a renderer/font-source hash so social crawlers can fetch updated images.

### Markdown plumbing

Custom remark plugins in `src/plugins/`:
- `remark-twitter-embed` — bare X/Twitter URL → embed
- `remark-github-card` — bare GitHub repo URL → repo card
- `remark-github-permalink` — bare GitHub blob URL `…/blob/<ref>/<path>` (whole file) or with an optional `#L10-L20` line anchor → embedded snippet card (Shiki-highlighted, fixed line-number gutter, capped at 40 lines with a "view more" footer). Build-time fetch from raw.githubusercontent.com, disk-cached; **must run before `remark-link-card`** so the blob URL isn't claimed as a generic link card
- `remark-link-card` — bare URL on its own line → OGP-style link card
- `remark-figure-caption` — image alt text → `<figcaption>`
- `remark-mermaid-block` — `mermaid` code fence → client-rendered diagram
- `remark-callouts` — GitHub-style `> [!NOTE]` blockquotes → `<aside class="callout-…">`
- `remark-profile-vars` — `{{site}}`, `{{siteHandle}}`, `{{repo}}`, and `{{repoUrl}}` tokens → shared settings from `profile.yaml`
- `remark-cv-sections` — consumes the CV's `<!-- cv:section … -->` markers and stamps `data-cv-section` on the lists they wrap; no-op for every other collection

Plus rehype: KaTeX, slug, autolink-headings (prepend `#`), external-links (`target=_blank`). The Shiki transformer in `astro.config.mjs` projects `data-language` and optional `data-filename` (from code-fence meta `title="…"`) onto every `<pre>`, surfaced by `global.css`.


## Critical gotchas (do not relearn the hard way)

1. **Do NOT add `<ClientRouter />`.** It was removed for breaking card hover zoom (a CSS minifier interaction). The site uses regular full-document navigation. See user memory `feedback_card_hover_zoom_minifier_trap.md`.
2. **Do NOT listen for `astro:page-load`.** Without ClientRouter, that event never fires. Use the `onReady(fn)` helper in `src/lib/dom-ready.ts` (DOMContentLoaded + immediate-call branch on `readyState`).
3. **Do NOT add `@view-transition`** in CSS. Cross-document VT caused an unfixable white flash on this site. Page transitions rely on paint-holding only — there is no `<main>` entrance animation (the fade-in/slide keyframe was removed by user request). See user memory `project_view_transitions_color_scheme.md`.
4. **`getStaticPaths` must be `export async function`,** not `export const … = async () => …`.
5. **Image service is `passthroughImageService()`** to avoid sharp's native deps in CI. Don't switch to the default service without first confirming CI compatibility.
6. **Personal content lives in Markdown.** Name, bio, and profile links live in the bilingual CV body; contact links live in `contact/{ja,en}.md`. The CV starts with one H1 and an introductory paragraph; its copy toolbar shares the title row. `profile.yaml` holds shared site settings. Its icon URL is also consumed by `build-icon.mjs` — changing it requires a rebuild. ORCID sync resolves the iD from existing source/content or the user; no CV metadata is required.
7. **Never put an HTML comment on its own line between CV list items.** CommonMark ends the list at the comment and starts a new one, so every entry re-renders as "1." on the page and in the PDF. `cv:section` markers therefore wrap a list from outside; per-entry metadata must use a trailing inline comment or an indented continuation line (that's also why the sync script's missing-author placeholder is plain `[authors — TODO]` text).
8. **Validate mobile behavior for visual and interaction changes.** After building, run `npm run check:mobile` with all three Playwright engines installed. Cover every rendered page in both themes, compact/regular/wide/landscape layouts, and touch navigation, search, copy, theme, locale, and gallery controls. A resized desktop viewport alone is insufficient; report emulation separately from physical-device testing.

## Editing policy

- **Don't mirror ORCID / GitHub.** No `papers`, `works`, or `publications` routes — link out instead. Publications live only in `src/content/cv/{ja,en}.md` (synced via the `orcid-cv-sync` skill).
- **The CV body controls its rendering and sync destinations.** Publication, funding, and presentation lists are declared inside `src/content/cv/{ja,en}.md` with `cv:section` markers. Don't reintroduce heading-text matching (`/論文|Publication/`-style regexes) anywhere; add or move a marker instead. Skills needing an ORCID iD should inspect relevant source/content or ask the user when it cannot be identified; do not require CV metadata.
- **Keep the site forkable.** Editing files under `src/content/` should be enough for anyone to reuse this repo as their own portfolio. Do NOT hardcode personal identity (name, handles, ORCID id, email, GitHub URL, affiliation) in components, scripts, or pages — use the CV/contact Markdown and shared settings through the helpers in `src/lib/content.ts`.

## Project-local skills

`.claude/skills/` ships three skills used in this repo:
- `orcid-cv-sync` — pull new publications and funding from ORCID into `src/content/cv/{ja,en}.md`. Never rewrites an existing entry; its one deletion rule drops a preprint once its peer-reviewed version is listed in the same file (CrossRef `is-preprint-of`, falling back to title match). Trigger when refreshing publications or funding.
- `translate-ja-md-to-en` — produce an English mirror for locale-specific content under `src/content/<collection>/ja/`. Posts are shared and are not translation targets. Slug, frontmatter keys, code blocks, DOIs, and BibTeX are preserved verbatim.
- `commit-push-monitor-ci` — validate completed changes, create a co-authored commit (trailer matches the agent actually running), push to `main`, and monitor every CI workflow for the pushed SHA until it is green. On failure it diagnoses, fixes in-scope, re-pushes, and re-monitors — bounded at 3 attempts, and it stops immediately if the same failure recurs, because every push to `main` is a production deploy.

All three are auto-discoverable; prefer them over hand-rolled equivalents.

## Deployment

GitHub Pages on push to `main` (`.github/workflows/deploy.yml`). The deployment URL is derived from `profile.yaml`. Actions cache npm downloads and GitHub card inputs, build once, upload the Pages artifact, and deploy it. Pull requests use the same build job without uploading or deploying Pages. Branch protection requires `build`; automated dependency updates receive only that build check. Browser installation, type checks, and regression checks stay local.

`npm run check:local` runs source checks, builds once, then validates that fixed build with `check:browsers`. `BROWSER_ENGINE=chromium|firefox|webkit npm run check:browser-engine` selects one engine for focused checks; leave it unset before pushing. `check:quality` runs the mobile fixes, UI consistency, and accessibility scripts in parallel, then Lighthouse after the other browser processes exit. Keep these checks local rather than adding them back to Actions.

For image comparisons, preserve the previous `dist/` under `.cache/` before rebuilding, then run `npm run check:consistency -- --baseline .cache/baseline`. The checker waits for fonts/images, normalizes the gallery's randomized order, and includes diagram fixtures. Screenshots and reports stay under `.cache/`; do not commit them. Never rebuild a directory while browser checks are serving it; `--dist` can select a fixed build snapshot.
