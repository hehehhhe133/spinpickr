# SpinPickr — Google Indexing & Traffic Action Guide (Honest, 2026)

This guide ships inside the ZIP so it is not publicly linked or indexed on your site.

## 1. Deploy cleanly first
1. Upload all files in this ZIP to the root of your GitHub repository.
2. Keep `CNAME` = `spinpickr.com` and keep `.nojekyll` in the root.
3. In GitHub → Settings → Pages: Source = Deploy from branch, Branch = `main` / `(root)`.
4. Enable **Enforce HTTPS** once DNS resolves (required for `crypto.subtle` SHA-256 proofs and Service Worker PWA).
5. Verify `https://spinpickr.com/sitemap.xml`, `https://spinpickr.com/robots.txt` and `https://spinpickr.com/llms.txt` return HTTP 200.

## 2. What Google actually supports for indexing (and what it does NOT)
- **Google Indexing API does NOT support general web pages.** As of 2026, Google officially restricts the Indexing API to `JobPosting` pages and `BroadcastEvent` inside `VideoObject`. Using it for wheel pages violates guidelines and does nothing for indexing. Do not buy "instant Google indexing API" scripts for this site.
- **Google Search Console URL Inspection** is the legitimate manual submission route (limited quota — prioritize homepage, `/spin-the-wheel/`, `/tools/multi-wheel-spinner/`, `/tools/provably-fair-verifier/`, `/tools/secret-santa-generator/`, `/tools/twitch-giveaway-picker/`, `/random-challenges/`, then category hubs).
- **XML Sitemaps** (`https://spinpickr.com/sitemap.xml`) are submitted once in Google Search Console and Bing Webmaster Tools. Google re-crawls sitemap URLs on its own schedule.
- **Bing IndexNow** works for Bing/Yandex (NOT Google). Use `seo-tools/indexnow_submit.py` below.
- **Never use** keyword stuffing, meta keywords tags, fake review ratings in schema, or mass near-duplicate doorway pages. All 148 indexable pages here have distinct H1s, meta descriptions and functional/copy differences — keep it that way when editing.

## 3. Fast indexing & ranking checklist for SpinPickr
1. **Search Console property:** add `https://spinpickr.com` (Domain property via DNS TXT is strongest). Submit `/sitemap.xml` under Sitemaps.
2. **Inspect & request indexing** (10–12 URLs/day quota typical): homepage → core money pages → new tools → new sport wheels → category hubs.
3. **Bing + IndexNow:**
   - Generate a random hex key (e.g. `python3 -c "import secrets; print(secrets.token_hex(16))"`).
   - Save it as `<key>.txt` in the repo root containing only `<key>`, and commit + upload.
   - Run locally: `python3 seo-tools/indexnow_submit.py <key> https://spinpickr.com` (uses Python standard library only).
4. **Earn initial discovery links:** internal links are already strong (header, footer, homepage catalog, cross-links inside articles). Add a few real external links from places you control: your GitHub README (with full URL `https://spinpickr.com`), Product Hunt / alternative-to directories, relevant Reddit communities (helpful answer first, link second), Quora/teacher forum posts where the tool genuinely solves the thread.
5. **Create link-worthy assets:** publish short demo clips (use the built-in Save video feature!) showing Provably Fair verification — "Prove your giveaway wasn't rigged" is a genuinely unique angle against randomspinwheel, pickerwheel and wheelofnames.
6. **Measure weekly in Search Console → Performance → Search results:** sort by Impressions (not just clicks) after 4–6 weeks to find queries with high impressions and position 8–20, then expand the visible copy/FAQ on that exact existing URL. Do not change URLs — all 121 original URLs must stay put.

## 4. Content & schema safeguards already built in
- Canonical tag on every page (exactly one per page), self-referencing.
- Open Graph title/description/url/image on every page.
- JSON-LD `WebApplication` (with free Offer), `BreadcrumbList`, `FAQPage` matching visible `<details class="faq-item">` Q&A, and `ItemList` on hubs. No fake aggregateRating or review markup.
- `robots.txt` allows Googlebot, Bingbot and AI crawlers (GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot) explicitly and references the sitemap.
- `404.html` has `noindex` and is excluded from `sitemap.xml` and `search-data.js`.
