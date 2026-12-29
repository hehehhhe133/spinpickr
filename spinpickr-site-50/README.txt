SpinPickr — Master UI, Wheel Studio, Tools & Keyword Architecture (GitHub Pages Ready)
====================================================================================

A complete no-build static website. Plain HTML + CSS + JavaScript; no Node build, database,
login, API key or backend required. All 121 original public URLs remain unchanged.

1. Deploy on GitHub Pages
-------------------------
1. Extract this ZIP and upload ALL contents to the ROOT of your GitHub repository
   (index.html, CNAME, .nojekyll and folders must sit at repository root, not inside a subfolder).
2. GitHub repository -> Settings -> Pages -> "Deploy from a branch" -> main / (root) -> Save.
3. CNAME currently contains spinpickr.com. Keep it only if that domain is yours and points to
   GitHub Pages. If you change domains, update CNAME plus canonical/og:url URLs, robots.txt and
   sitemap.xml. A quick find-and-replace of https://spinpickr.com works across HTML and JS files.
4. Verify https://spinpickr.com/, /robots.txt and /sitemap.xml load over HTTPS. Add the property
   in Google Search Console and submit https://spinpickr.com/sitemap.xml.
5. Use Search Console Performance reports to track real impressions, queries and clicks over time.
   The keyword map is intent research/architecture, not a guarantee of volume or rankings.

2. What was upgraded
--------------------
UI / brand direction ("tactile game studio"):
- Warm paper canvas, bold ink outlines, extruded 3D press buttons, editorial serif + Space Grotesk
  UI type + Space Mono labels, rotating-color sticker badges and high-contrast wheel labels.
- Tool-first homepage and compact wheel heroes keep the wheel and SPIN control above the fold.
- Sticky global header with mobile drawer, Ctrl+K / "/" command-palette search across all wheels
  and tools, rich multi-column footer and unified accessible accordion FAQs.
- PWA manifest, custom icons, social OG card, install button, offline-capable core asset cache and
  network-first HTML service worker so new versions/rollbacks show immediately.

Wheel studio (shared across all 108 wheel pages):
- Unbiased CSPRNG outcome selection (crypto.getRandomValues + rejection sampling) chosen before
  animation, with target angle placed strictly inside that exact winning slice.
- High-DPI canvas rendering, physical pegs and spring-like pointer flapper, 3 Web Audio tick presets,
  fanfare, confetti and optional spoken winner announcements.
- Up to 10,000 non-empty lines per wheel (up to 1,000 drawn on the wheel face; larger pools are
  sampled fairly so every active entry retains its exact probability).
- Text editor + per-slice editor (color, label, weight, remove), Weights mode (Label | weight),
  shuffle, sort, reverse, dedupe, clear with Undo, TXT/CSV import and export, single-entry add.
- Normal, Elimination (auto-remove winner), and Scoreboard modes; per-slice restore-removed pool.
- Mystery wheel ("?"), Mystery result (tap-to-reveal), custom winner heading, custom center text or
  uploaded center logo, 8 color themes, 6-color custom palette, stable slice colors, stage color,
  dark presentation stage and spin-duration slider.
- Four multi-wheel tabs plus "Spin all wheels in sequence" with a combined results/CSV summary.
- Instant multi-pick dialog (draw up to 100 winners at once without repeats, dedupe option).
- Results History + Scoreboard tabs, filtering, CSV export, copy and clear-with-Undo.
- Winner modal actions: Spin again, Remove & spin, Remove winner, Read aloud, Copy, Save result PNG
  card and native Share.
- Full-screen presentation stage (Full-screen API + CSS fallback for iPhone/browser limits),
  keyboard shortcuts (Space, Ctrl+Enter, F, Esc, Ctrl+K, Ctrl+Z) and iFrame embed + postMessage API
  ({name:'spin'}, {name:'setEntries'}, {name:'closeWinnerDialog'}, {name:'removeWinner'},
  {name:'removeWinnerAll'}). Embedded pages emit {spinResult:{text,spinId}} to the parent frame;
  parent pages should verify event.origin.
- 10,000-spin Fairness Lab with chi-square/degrees-of-freedom summary and visual distribution bars.

Save, share and storage behavior (honest model):
- Draft wheels and named saved wheels are stored in localStorage in THIS browser on THIS device.
  They are never uploaded and do NOT sync automatically to another phone/computer. Clearing site
  data removes them; visitors can export/import a .spinpickr file for backups or cross-device moves.
- Share links encode entries and settings directly in the URL hash (#w=...), not in a database.
  Very long links (>~7,000 characters) may be truncated by messaging apps; use .spinpickr file export
  for very large lists. Recommended shareable public origin on spinpickr.com is automatic when hosted
  there (the current origin is used when testing locally).

New SEO landing pages (no keyword cannibalization with homepage):
- /wheel-of-names/ -> exact-match "wheel of names" intent with dedicated copy and roster presets.
- /spin-the-wheel/ -> exact-match "spin the wheel" intent with game/decision presets.

Random tools (/tools/ hub now lists 13 tools):
Existing 5 upgraded: Random Team Generator, Random Pair Generator, List Randomizer, Random Number
Generator, Random Date Generator (CSV import/export, sample lists, validation, richer controls).
New 8:
- /tools/random-name-picker/ (instant 1–100 winners, weights, dedupe, JSON draw record + SHA-256)
- /tools/giveaway-winner-picker/ (keyword filters, dedupe, backups, exclusions, PNG winner card)
- /tools/random-letter-generator/ (A–Z, vowels, consonants, range/custom, link to letter wheel)
- /tools/random-color-generator/ (moods, harmonies, HEX/RGB/HSL, locks, contrast, PNG export)
- /tools/coin-flip/ (animated coin, batch flips, live tally and streaks, custom labels)
- /tools/dice-roller/ (d4–d100/custom dice, modifiers, advantage/disadvantage, totals)
- /tools/random-password-generator/ (CSPRNG passwords and passphrases, entropy/strength estimate)
- /tools/random-image-picker/ (local files, drag/drop/paste, URLs, no-repeat picks)

3. Keyword & SEO system
-----------------------
See keyword-map.csv (also provided as a separate download) for the URL-by-keyword intent map.
- Primary head terms, tool-intent keywords and long-tail semantic phrases are mapped one primary
  intent per URL to prevent doorway/cannibalization overlap.
- meta keywords tag is intentionally omitted: Google has long ignored it for ranking. Keywords are
  placed naturally in unique <title>s, meta descriptions, H1/opening copy, H2/H3 sections, FAQs,
  image alt text, structured data and descriptive internal anchor links.
- All 108 wheel pages and 13 tools are linked in crawlable HTML on the homepage and/or category
  hubs (not hidden behind JS-only search), and all indexable URLs are in sitemap.xml with lastmod.
- Canonical tags are single and self-referencing; 404.html is noindex,follow and excluded from sitemap.
- Structured data uses Schema.org WebApplication, BreadcrumbList, CollectionPage/ItemList and
  FAQPage generated from visible page content. No fake ratings or reviews are claimed.
- Important SEO truth: technical and keyword work makes pages eligible and competitive; rankings
  above established sites still depend on crawl/index time, backlinks, user satisfaction and content
  freshness. Track real queries in Google Search Console and refine pages that get impressions.

4. Files & customization
------------------------
- style.css: global design tokens, header/footer, typography, grids, tools, forms, toasts, modals.
- wheel.css: studio split layout, canvas stage, editor/results tabs, winner popup, fullscreen.
- site.js: global search palette, directory filters, toasts, install prompt, service worker register.
- wheel.js: complete wheel studio engine and studio dialogs.
- tools.js: shared CSPRNG/shuffle/CSV helpers and all 13 tool implementations.
- search-data.js: prebuilt client-side index for Ctrl+K search (regenerate if adding pages).
- manifest.webmanifest, sw.js, icon-*.png: installable PWA support.

5. Verification performed
-------------------------
- Technical SEO scanner: 14/14 checks pass across 130 indexable pages (0 broken internal links,
  valid robots.txt and sitemap, single canonicals, unique titles/descriptions, H1s, OG tags).
- Manual static checks: 0 href="#" placeholders, 0 unbound-looking buttons, 0 duplicate canonicals.
- Playwright Chromium tests (53 checks across two suites): wheel spins, elimination, weights,
  share-link round-trip, local library, fairness lab, templates, multi-wheel sequence, 3,000-entry
  pool, embed postMessage round-trip, all 13 tools and CSV/JSON downloads, PWA manifest + SW, and
  375px / 768px / 1440px horizontal-overflow checks. Screenshots reviewed on desktop and mobile.
