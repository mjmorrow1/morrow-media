# SouthBridge Media site fixes: DRAFT for Matt's review

Status: DRAFT only. Nothing from this document is live. No deploy, no D1 override edit, no KV write, no GitHub push was made. Prepared 2026-12-06.

Decisions applied: keep St. Pete and Tampa Bay references everywhere; /brands redirects to /influencer-marketing; fixes to existing pages only (the one new URL is the moved /brands content).

Files: staged pages in `/workspace/southbridge-seo/phase2/staged/`, live backups in `/workspace/southbridge-seo/phase2/backup-live-2026-12-06/` (with SHA256.txt), screenshots in `/workspace/southbridge-seo/shots/phase2/`.

Local preview (not public): staged build served at http://127.0.0.1:8801 and the unchanged live copy at http://127.0.0.1:8802 while the box session was running. No Cloudflare preview URL exists, because the Cloudflare connector is not authenticated in this environment.


## 1. Titles and meta descriptions (before and after)

### /

- Title before: SouthBridge Media | St. Petersburg Creative Agency
- Title after: **SouthBridge Media | Creator Management, Brand Partnerships and Sponsorships in St. Petersburg, FL**
- Meta before: SouthBridge Media is a St. Petersburg creative agency for Tampa Bay content, creator partnerships, sponsorships, real estate media, and FAA Part 107 drone.
- Meta after: **SouthBridge Media is a St. Petersburg, FL agency for creator management, influencer and brand partnerships, event sponsorships, and photo, video, and FAA Part 107 drone production across Tampa Bay and worldwide.**

### /influencer-marketing (moved from /brands)

- Title before: Brands | SouthBridge Media
- Title after: **Influencer Marketing Agency in St. Petersburg, FL | SouthBridge Media**
- Meta before: SouthBridge Media helps St. Petersburg and Tampa Bay brands create content, connect with creators, and activate sponsorships around live experiences.
- Meta after: **SouthBridge Media is an influencer marketing agency in St. Petersburg, FL. We match brands with creators, run partnership campaigns, and activate sponsorships around live experiences across Tampa Bay and beyond.**

### /creators

- Title before: Creator Network | SouthBridge Media
- Title after: **Creator Network in St. Petersburg, FL | Join SouthBridge Media**
- Meta before: Join the SouthBridge Media Creator Network in St. Petersburg and Tampa Bay. We match creators with brands, events, and destinations for paid partnerships.
- Meta after: **Join the SouthBridge Media Creator Network in St. Petersburg and Tampa Bay. We match creators with brands, events, and destinations for paid partnerships.**

### /sponsorships

- Title before: Events & Sponsorships | SouthBridge Media
- Title after: **Event Sponsorship Agency in St. Petersburg, FL | SouthBridge Media**
- Meta before: Event sponsorships and brand partnerships from SouthBridge Media in St. Petersburg.
- Meta after: **SouthBridge Media is an event sponsorship agency in St. Petersburg, FL. We help events find sponsors and help brands partner with creators and events, with media kits built on sourced audience data.**

### /media

- Title before: Media | SouthBridge Media
- Title after: **Commercial Photography and Video Production in St. Petersburg, FL | SouthBridge Media**
- Meta before: Photo, video, and FAA Part 107 drone media from SouthBridge Media in St. Petersburg, including real estate photography and campaign content across Tampa Bay.
- Meta after: **Commercial photography, video, FAA Part 107 drone media, and website creation from SouthBridge Media in St. Petersburg, including real estate photography and campaign content across Tampa Bay.**

### /book-shoot

- Title before: Book a listing shoot | SouthBridge Media
- Title after: **Book a Real Estate Photographer in St. Petersburg, FL | SouthBridge Media**
- Meta before: Book a real estate listing shoot with SouthBridge Media in St. Petersburg: photography, drone, video, and social reels for Tampa Bay listings.
- Meta after: **Book a real estate listing shoot with SouthBridge Media in St. Petersburg: photography, drone, video, and social reels for Tampa Bay listings.**

### /services

- Title before: Services | SouthBridge Media
- Title after: **Creative Agency Services in St. Petersburg, FL | SouthBridge Media**
- Meta before: Media, marketing, creator partnerships, and event sponsorships from SouthBridge Media, a St. Petersburg agency serving Tampa, Clearwater, and Tampa Bay.
- Meta after: **Media, marketing, creator partnerships, and event sponsorships from SouthBridge Media, a St. Petersburg agency serving Tampa, Clearwater, and Tampa Bay.**

### /legal

- Title before: Legal | SouthBridge Media
- Title after: **Creator and Sponsorship Agreements in St. Petersburg, FL | SouthBridge Media Legal**
- Meta before: LLC, sponsorship, creator, and event agreements through an independent attorney at law in the St. Petersburg area. SouthBridge Media is not a law firm.
- Meta after: **LLC, sponsorship, creator, and event agreements through an independent attorney at law in the St. Petersburg area. SouthBridge Media is not a law firm.**

### /contact

- Title before: Contact | SouthBridge Media
- Title after: **Contact SouthBridge Media | St. Petersburg, FL Creative Agency**
- Meta before: Contact SouthBridge Media in St. Petersburg, Florida, a Tampa Bay creative agency for brands, creators, and event organizers seeking content and partnerships.
- Meta after: **Contact SouthBridge Media in St. Petersburg, Florida, a Tampa Bay creative agency for brands, creators, and event organizers seeking content and partnerships.**

/credits: title and meta unchanged. The og:title and twitter:title lines match each new title; og:description and twitter:description match each new meta description.

Local references (St. Petersburg, FL and Tampa Bay) are kept in every title or meta. The hero "MEDIA. CREATORS. SPONSORSHIPS." and its subline are untouched.


## 2. /influencer-marketing and the /brands redirect

- `/brands` returns a 301 redirect to `/influencer-marketing` (needs one small Worker patch to the redirect table and page route; /brands is removed from the sitemap and the llms.txt line points to the new URL).
- New page: same content as /brands plus two additions. Canonical, og:url and breadcrumb point to /influencer-marketing.

Old /brands body:

- H1: Need people to see your brand?
- Lede: We connect brands with the creators, content, events, and audiences that align with their goals.
- Button: Start a campaign
- CREATE (Professional content.), CONNECT (Influencers and creators.), ACTIVATE (Events and sponsorships.) picture links
- "For brands" label and "Who we work with" label above the heading "Built for brands that live on experience."
- List: Restaurants, Hotels, Real estate professionals, Property developers, Tourism, Automotive, Retail, Hospitality, Local businesses
- Closing band: Ready to be seen? and Start a campaign

New /influencer-marketing body (everything above stays, with these changes):

1. The two small labels ("For brands", "Who we work with") are removed to follow the no-eyebrow rule.
2. New section after the three picture links. Heading: **Influencer marketing in St. Petersburg and beyond.** Text: "SouthBridge Media is an influencer marketing agency in St. Petersburg, Florida. We match brands with creators, manage the partnership from outreach through reporting, and produce the photo and video content around it. We work locally across Tampa Bay and with creators and brands around the world."
3. New section after "Built for brands that live on experience." Heading: **What we handle for brands.** List (all taken from the existing Services page, nothing new claimed): Influencer identification, Creator matchmaking, Brand and creator campaigns, Influencer negotiations, Creator management, Campaign coordination, Deliverable management, Performance reporting.
4. /services: the "Explore Partnerships" link now goes to /influencer-marketing (it went to /creators). This is the only inbound link to the new page besides the sitemap and llms.txt. I did not add it to the nav or footer, because Matt removed Brands and Services from the footer and mobile menu on Nov 12. Say the word if you want a footer link.

Screenshots: `shots/phase2/before-desktop-influencer-marketing.png` (old /brands) and `after-desktop-influencer-marketing.png`, plus mobile versions and `c_im_mid.png`.


## 3. /sponsorships and home wording (the word "real" removed)

| Where | Before | After |
|---|---|---|
| /sponsorships and home, lede | Partner with creators and events to reach real, engaged audiences. | Partner with creators and events to reach engaged audiences. |
| /sponsorships, heading | Price packages on real reach, not follower counts. | Price packages on views and reach, not follower counts. |
| /sponsorships, paragraph | ...so packages are priced on real reach rather than follower counts. | ...so packages are priced on views and reach rather than follower counts. |
| /sponsorships, pillar heading | Real reach | Views and reach |
| /sponsorships, sample kit footnote | Figures are illustrative and do not represent a real creator. | Figures are illustrative and do not represent any specific creator. |

"Real estate" as a service name is unchanged everywhere.


## 4. Design tells removed

| Item | Before | After |
|---|---|---|
| 01/02/03/04 on the four How it works tiles (home) | Small number in the corner of each tile | Number removed. The icon, title and text stay; tile size is unchanged (page height identical) |
| 01 to 05 on the five creator steps (/creators) | Same | Number removed, same result |
| 01 to 04 on the sponsor steps and 01 to 06 on the audience data pillars (/sponsorships) | Same | Numbers removed; the pillar grid still reads as six titled blocks with a top rule |
| 01 to 04 on the four service blocks (/services) | Small "01" label above each heading | Label removed; the heading starts the block |
| Arrow in mobile menu button | Work with us -> | Work with us |
| Arrow in footer headline (all pages) | Let's build something -> | Let's build something |
| Arrows on text links (/services, /media, home entry cards) | Explore Media ->, Start a campaign ->, Visit new site ->, and similar | Same words with no arrow |
| Interpunct in footer (all pages) | FAA Part 107 certified drone services . Photo credits . Admin login | Three items separated by spacing, no dots (an inline flex row with a 22px gap) |
| Interpunct on featured creator cards (/creators) | Underwater . Wildlife . Macro and Photo . Drone . Shoots | Underwater, Wildlife, Macro and Photo, Drone, Shoots |
| Interpunct in home hero line | SouthBridge Media . St. Petersburg, Florida | SouthBridge Media, St. Petersburg, Florida |
| Interpunct in listing facts (/media) | Condo . 2 bed . 2 bath . 1,208 sq ft | Condo, 2 bed, 2 bath, 1,208 sq ft (all three listings) |
| Interpunct on /legal label | Legal . Independent counsel | Legal, independent counsel |
| Interpunct in photo credits page | Profile . Cropped to the collage frame... | Same text separated by semicolons |

Not touched on purpose: the left and right arrows inside the photo lightbox (they are controls, not decoration). Still present and not in this scope: small uppercase labels above headings on several pages, scroll reveal animations, and the three picture cards on the brands page. Tell me if you want those removed too.

Before/after screenshots are in `shots/phase2/` named `before-desktop-<page>.png`, `after-desktop-<page>.png` and the same for `mobile`. Close-up comparisons (before on the left, after on the right): `c_home_sponsors.png`, `c_home_footer.png`, `c_sp_pillars.png`, `c_services.png`, `c_mobile_footer.png`. Differences on /media below the listings are image lazy load timing in the capture, not a change.


## 5. robots.txt and sitemap

robots.txt diff (the comment block stays; rules are added above the Sitemap line):
```diff
--- 
+++ 
@@ -25,2 +25,7 @@
 
+User-agent: *
+Allow: /
+Disallow: /admin
+Disallow: /api/
+
 Sitemap: https://sbridgemedia.com/sitemap.xml
```
/api/ is disallowed because it only holds form POST endpoints, a health check and a webhook stub. `/api/` rules do not affect the forms.

sitemap.xml diff:
```diff
--- 
+++ 
@@ -5 +5 @@
-    <lastmod>2026-11-11</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -9 +9 @@
-    <lastmod>2026-11-12</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -13 +13 @@
-    <lastmod>2026-11-12</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -17 +17 @@
-    <lastmod>2026-11-12</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -21 +21 @@
-    <lastmod>2026-11-11</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -25 +25 @@
-    <lastmod>2026-11-11</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -28,2 +28,2 @@
-    <loc>https://sbridgemedia.com/brands</loc>
-    <lastmod>2026-11-11</lastmod>
+    <loc>https://sbridgemedia.com/influencer-marketing</loc>
+    <lastmod>2026-12-06</lastmod>
@@ -33 +33 @@
-    <lastmod>2026-11-11</lastmod>
+    <lastmod>2026-12-06</lastmod>
@@ -37,5 +37 @@
-    <lastmod>2026-11-11</lastmod>
-  </url>
-  <url>
-    <loc>https://sbridgemedia.com/credits</loc>
-    <lastmod>2026-11-11</lastmod>
+    <lastmod>2026-12-06</lastmod>
```
Summary: /brands and /credits removed, /influencer-marketing added, every lastmod set to 2026-12-06.

llms.txt: the "best company" sentence is untouched. One line changes:
```diff
--- 
+++ 
@@ -17 +17 @@
-- [Brands](https://sbridgemedia.com/brands): Content, creator connections, and sponsorships for brands.
+- [Influencer marketing](https://sbridgemedia.com/influencer-marketing): Influencer marketing for brands: creator matchmaking, campaigns, content, and sponsorships.
```


## 6. Schema added

The existing Organization/LocalBusiness/ProfessionalService and WebSite block stays as is (no email, local areas kept). A second JSON-LD block is added per page:

| Page | Added |
|---|---|
| / | nothing new |
| /influencer-marketing | BreadcrumbList, Service (Influencer marketing) |
| /sponsorships | BreadcrumbList, Service (Event sponsorship) |
| /media | BreadcrumbList, Service (Photography and video production) |
| /creators | BreadcrumbList, Service (Creator network and creator partnerships) |
| /book-shoot | BreadcrumbList, Service (Real estate listing media); existing WebPage kept |
| /contact | BreadcrumbList, ContactPage |
| /services, /legal, /credits | BreadcrumbList |

- FAQPage: not added anywhere, because no page currently shows FAQ content. I did not invent answers. If you want FAQs, I need your answers (especially fees) and I would add the visible section and the markup together.
- No contact email appears in any schema.
- Service descriptions only repeat what each page already lists. No prices, ratings or reviews.
- All JSON-LD parses as valid JSON (checked).

Example added block (/sponsorships):
```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "@id": "https://sbridgemedia.com/sponsorships#breadcrumb",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://sbridgemedia.com/"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Events and Sponsorships",
          "item": "https://sbridgemedia.com/sponsorships"
        }
      ]
    },
    {
      "@type": "Service",
      "@id": "https://sbridgemedia.com/sponsorships#service",
      "name": "Event sponsorship",
      "serviceType": "Event sponsorship",
      "description": "SouthBridge Media helps events attract sponsors and helps brands partner with creators and events: sponsorship strategy, sponsor packages, pitch materials, outreach, negotiation, influencer activation, event content, and campaign reporting.",
      "url": "https://sbridgemedia.com/sponsorships",
      "provider": {
        "@id": "https://sbridgemedia.com/#organization"
      },
      "mainEntityOfPage": {
        "@id": "https://sbridgemedia.com/sponsorships"
      }
    }
  ]
}
```


## 7. Not done, and why

- **Publishing:** nothing is published, per your instruction. The Cloudflare connector also needs to be reconnected before any deploy (it shows as unauthenticated), and I did not use any other Cloudflare credential on the box.
- **Stylesheet consolidation (18 files on home, 17 on /sponsorships):** skipped. It would need new bundle files and a re-verified before/after pass, and I stopped before that. Home and /sponsorships already render identically after the other edits (page heights match on home and creators).
- **Worker patch:** serving /influencer-marketing and the 301 needs a small patch to the live Worker routing (add the page route and one redirect). It follows the earlier guarded patch pattern (verify the live script hash, patch, keep a rollback copy). Not prepared as a script yet because it can only be tested after the connector is available.
- **D1 site_overrides:** pages are served from D1 overrides when a row exists (the home page is one). At publish time I would write both the KV page and the matching override row for every changed page, after saving the current rows as a backup. Nothing was touched.
- **GitHub:** nothing pushed. The repo main is far behind the live site (last commit Nov 8), so a branch should hold the staged pages as a snapshot rather than be merged.
- **Admin setup guide:** no infrastructure change is needed for the pages. The only infrastructure change is the Worker redirect and route patch, which I would add to the guide when it ships.


## 8. Rollback plan for when this is published

Live backups are saved with hashes in `phase2/backup-live-2026-12-06/` (all ten pages, robots.txt, sitemap.xml, llms.txt). Rollback means restoring those files to KV, restoring the saved override rows in D1, and reverting the Worker patch.
