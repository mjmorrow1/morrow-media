# t445u Phase 2 snapshot (6 Dec 2026)

These files were published to the live Cloudflare Worker `morrow-media`, KV `morrow-media-site`, and D1 `site_overrides` on 6 Dec 2026. They are a snapshot of the live pages at publish time. The GitHub `main` branch is older than the live site and was not overwritten.

What shipped:
- New page `/influencer-marketing` and 301 from `/brands`
- Title and meta updates (St. Pete / Tampa Bay kept)
- JSON-LD additions (BreadcrumbList, Service, ContactPage)
- robots.txt Disallow /admin and /api/; sitemap lastmod 2026-12-06 (KV is updated; a cache purge is still needed for those two files at the edge)
- llms.txt Brands line retargeted; "best company" wording kept
- Design-tell cleanup (01/02 numbers, button arrows, interpunct dots) and "real reach" wording on /sponsorships and home

Worker: new version `a0657fcb-51a1-48bd-ab0c-9970c1775355`. Rollback: see ROLLBACK.md.
