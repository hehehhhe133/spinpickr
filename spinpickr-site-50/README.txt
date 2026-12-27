SpinPickr — GitHub Pages source
================================

This is a static HTML/CSS/JavaScript site. The interactive wheel is client-side and does not need a build step, server, account, or API key.

Deploy to GitHub Pages
----------------------
1. Upload the contents of this folder to the root of your GitHub repository (not the enclosing ZIP folder).
2. In GitHub, open Settings → Pages, select “Deploy from a branch,” choose your main branch and `/ (root)`, then save.
3. Keep the existing `CNAME` file if the custom domain `spinpickr.com` is still yours and points to GitHub Pages. Otherwise replace/remove it and update canonical URLs, sitemap.xml, and robots.txt to your actual domain before publishing.
4. After DNS and HTTPS are active, open `https://spinpickr.com/`, `/robots.txt`, and `/sitemap.xml` to confirm they load. Then add the domain property in Google Search Console and submit `https://spinpickr.com/sitemap.xml`.
5. Use Search Console's Performance report to review real query impressions, clicks, click-through rate and page rankings over time. The initial new-page targets below are intent-based suggestions, not verified volume claims. Query reporting may omit low-volume/anonymized searches.

What changed
------------
- Added 10 editable, working wheel pages for word, emoji, weekday, season, hobby, book genre, school subject, sport, dance-move, and pet-name picking. Each has distinct introductory copy, FAQs, structured FAQ/breadcrumb data, metadata, presets, and related links.
- Improved the home page's primary wheel-spinner/random-picker phrasing and connected the new pages from the home and category pages.
- Added Twitter title/description tags across pages, refreshed the XML sitemap for all public HTML pages, and added a useful noindex 404 page.
- Kept this as a no-build static site; root-relative asset paths and the custom-domain canonical pattern remain in use.
- Used Search Console impressions/queries to refine the Christmas movie snippet and make the VALORANT wheel load role-specific agent lists with one tap.
- Added five browser-based quick tools for random teams, pairs, full-list order, custom-range numbers, and date ranges, plus a `/tools/` hub. Entries are processed locally and are not uploaded.

New-page search intents
----------------------
These are semantic targets written into the new page titles, descriptions and visible copy. They are not verified search-volume rankings.

| Page | Primary intent | Related intent |
| --- | --- | --- |
| `/fun-wheels/random-word-wheel/` | random word picker | random word wheel, word spinner |
| `/fun-wheels/random-emoji-wheel/` | random emoji picker | emoji wheel, emoji game picker |
| `/fun-wheels/random-weekday-wheel/` | random day picker | day-of-the-week wheel, weekday spinner |
| `/fun-wheels/random-season-wheel/` | random season picker | four-season spinner |
| `/fun-wheels/hobby-picker-wheel/` | hobby picker | new hobby ideas picker |
| `/fun-wheels/book-genre-picker-wheel/` | book genre picker | what-to-read-next wheel |
| `/classroom-wheels/random-school-subject-wheel/` | random subject picker | school subject wheel, study spinner |
| `/fun-wheels/random-sport-picker-wheel/` | random sport picker | choose-a-sport wheel |
| `/fun-wheels/dance-move-picker-wheel/` | dance move picker | dance game wheel |
| `/fun-wheels/pet-name-picker-wheel/` | pet name picker | pet name ideas wheel |

SEO notes
---------
- Page topics are intent-focused, not verified search-volume rankings. The new pair/team utilities also follow this site’s Search Console signals around pair, partner and group picking. Search Console shows this property’s impressions and clicks; it is not a global keyword-volume tool. Search volume changes by country and season.
- The HTML `meta keywords` tag is not used by Google as a ranking signal. The page titles, visible headings, useful on-page copy, crawlable internal links, fast mobile UX, correct canonical URLs, and relevant search snippets matter more. Avoid repeating keywords unnaturally or making traffic guarantees.
- Keep each page useful and accurate. The wheel selects only from its visible list; it does not search a database or guarantee cryptographic/raffle-grade randomness. For regulated giveaways, follow the published rules and use an auditable drawing process.

The site does not contain AdSense credentials or analytics IDs. Add third-party scripts only if you choose to use those services and have reviewed their privacy requirements.
