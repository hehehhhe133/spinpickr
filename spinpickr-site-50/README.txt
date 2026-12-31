SPINPICKR — ULTIMATE PRO WHEEL SPINNER (v4 Instrument Edition)
Static GitHub Pages release · Domain configured in CNAME: spinpickr.com
================================================================================

WHAT THIS ZIP CONTAINS
- Complete static site ready to upload to the ROOT of your GitHub repository
  (the repository used by GitHub Pages with a custom domain spinpickr.com).
- index.html, CNAME and .nojekyll sit at the TOP LEVEL of this zip — do NOT
  nest them inside another folder when uploading to GitHub.
- All 121 original URLs from your uploaded src zip are preserved at the exact
  same paths (zero broken legacy URLs, zero redirect loss).
- Total HTML pages: 149 (148 indexable pages + 1 noindex 404 page).

UPLOAD IN 60 SECONDS (GITHUB PAGES)
1. Unzip this archive.
2. Open your GitHub repository (or create one named spinpickr.github.io).
3. Upload EVERYTHING in the unzipped folder to the repository root — including
   hidden files .nojekyll and (if you use Jekyll-less static serving) CNAME.
4. In GitHub: Settings -> Pages -> Build and deployment:
   Source = "Deploy from a branch", Branch = main / (root), Save.
5. Confirm Settings -> Pages -> Custom domain shows spinpickr.com and enable
   "Enforce HTTPS" (required for Web Crypto provably fair proofs and PWA).
6. Open https://spinpickr.com and hard-refresh once (Ctrl+F5) so the service
   worker updates to v4.

WHAT IS NEW IN v4 (OVER v3 AND COMPETITORS)
UI: Mature "instrument workbench" design — IBM Plex Sans + Instrument Serif +
IBM Plex Mono typography, stone paper (#F3EEE5), dark graphite header/stage
(#141816 / #1B211D), olive bands (#28352C), precision cobalt accent (#3667f6).
No childish pink/yellow cartoon stickers.

PROVABLY FAIR PROTOCOL (built into every wheel studio)
- Pre-spin SHA-256 commitment = SHA256(seedHex + "|" + poolHash), computed and
  displayed BEFORE the wheel spins.
- Outcome = HMAC-SHA-256(key=seedHex, "SpinPickr-V1|clientSeed|nonce") with
  rejection sampling over 2^32 buckets (no modulo bias).
- Winner modal: "Verify & Replay" runs full cryptographic checks and re-enacts
  the committed landing on a replay canvas.
- Public standalone verifier: /tools/provably-fair-verifier/ accepts #proof=
  links, base64 codes or JSON files and self-tests in one click.

STUDIO FEATURES
- Weights (Option | 2), Hidden info (Option :: secret note revealed on win),
  Read Aloud + speak hidden note, per-slice images, bulk image entries,
  per-slice color/text/note/weight rows.
- 8 wheel tabs, sequence spin, up to 10,000 entries per pool (1,000 visual cap
  with fair sampling from the full pool).
- If/then Reaction Rules engine (message, timer, auto-remove, chain to another
  wheel) with templates.
- Manual STOP cruise mode, draw modes (Normal, Eliminate, Accumulate), removed
  ("hidden") tray with individual or bulk restore, Undo stack, dedupe/sort/shuffle.
- Instant multi-pick dialog, scoreboard + CSV/PNG export, PNG result certificate,
  in-browser spin video recording (WebM/MP4 via MediaRecorder; last 5 kept in
  memory until refresh — honest disclosure in UI).
- 8 color themes, spin duration, sound presets, drumroll, confetti, center logo,
  high-contrast mode, full-screen stage (F).
- Presets library, local named Library, auto-save drafts per page, spin-only
  links (?view=1 / #w=...&view=1), share modal with iframe snippet.
- postMessage parent API for embeds/OBS docks: send { name: "spin" },
  { name: "stopSpin" }, { name: "setEntries", entries: [...] },
  { name: "closeWinnerDialog" }, { name: "removeWinner" },
  { name: "removeWinnerAll" }; receive { spinResult: { text, spinId, verifyUrl } }.

NEW PAGES (18 new HTML pages)
- /tools/multi-wheel-spinner/       (2–8 simultaneous wheels board)
- /tools/provably-fair-verifier/     (Independent verifier + canvas replay)
- /tools/secret-santa-generator/    (Private links, exclusions, avoid last year)
- /tools/magic-8-ball/              (Classic 20 answers + custom pool)
- /tools/horse-race-generator/      (Animated 2–12 lane name race)
- /tools/finger-picker/             (Multi-touch picker + click fallback)
- /tools/twitch-giveaway-picker/    (Real public Twitch chat via WebSocket +
                                     explicitly labeled demo mode)
- /tools/bingo-caller/              (75-ball & 90-ball caller with voice/auto)
- /tools/truth-or-dare-generator/   (192 prompts by audience & intensity)
- /random-challenges/               (140 static-HTML safety-screened challenges)
- /embed-wheel/                     (Visual iframe builder + live preview)
- /obs-wheel-overlay/               (Transparent OBS browser source builder)
- /decision-maker/                  (Decision maker / help me decide)
- /fun-wheels/mlb-team-wheel/       (30 MLB + AL/NL filters)
- /fun-wheels/nhl-team-wheel/       (32 NHL + East/West filters)
- /fun-wheels/dog-breed-wheel/      (60 dog breeds)
- /fun-wheels/zodiac-sign-wheel/    (12 signs with hidden info)
- /fun-wheels/greek-letter-wheel/   (24 Greek letters with symbols)
Plus: /tools/ now lists all 22 tools, homepage rebuilt with filterable catalog
of 113 wheel pages, search index covers 148 pages (Ctrl+K or /), llms.txt,
XML sitemap, robots.txt, keyword-map.csv, updated PWA manifest & service worker.

IMPORTANT HONESTY / PRIVACY NOTES
- No fake Instagram/YouTube comment scrapers: platforms require private API
  tokens. Use CSV/paste Giveaway Picker instead. Twitch public chat uses real
  anonymous IRC-over-WebSocket and only sees messages after Connect.
- Local storage is browser-local (no cross-device sync). Clearing browser data
  clears local drafts. Use Share links or Export JSON to back up lists.
- Spin videos live only in memory and disappear on page refresh.
- All brand names (MLB, NHL, NBA, NFL, Twitch, Instagram, etc.) belong to their
  respective owners; pages are independent fan/user tools, not endorsements.
