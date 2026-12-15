# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, installation chooser, documentation landing page, FAQs and Privacy Notice use HTML source. The renderer inserts the published-image installation selector into the homepage and Installation guide from the same versioned Markdown. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working. The renderer builds a local JSON index from the current guides and FAQ answers; search reads only that index, never sends or stores queries, and has no external service.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses and the guide index is `/documentation/guides/`. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Some feature images in `assets/v2.2/` and `assets/v2.3.1/` are symbolic links to approved original screenshots. The public-copy command follows those links so the deployed site has the images, not the repository links.

## Website Design Standard

Reuse successful shared patterns for new or changed public components. These are CSS pixels; allow at most 1 px rounding for geometry, not for accessibility minimums or contrast. Do not retrofit historical pages.

### Typography

Inter with the existing system fallback; normal body 16/28 px at weight 400; optional lead 17–18 px at approximately 1.75 line height. H1 weight 700: Home 76/82 desktop, 36/39 phone; feature 66/73 and 38/42; guide/FAQ 52/59 and 32/36. Feature H2 36/43 and 25/30; FAQ H2 28/35. Retain heading families and responsive interpolation, with action labels at 650–750. Shorten labels before shrinking type; don’t fix exact line breaks.

### Widths And Gutters

Header/Home wrapper cap 1160 px (1108 px observed inner width); feature frame 1140 px (840 px content, 40 px gap, 260 px sidebar). Reading gutters: 26 px at tablet widths, 20 px at 381–760, 16 px at 380 and below. Long prose target 780 px; no need to shrink the existing readable 788 px guide. Figures, code and tables may use the wider article. Do not run tablet prose to screen edges.

### Spacing, Cards And Buttons

Section vertical spacing 50 px desktop/tablet, 36 px phone. Home feature cards: 24 px grid gap, 18 px radius, 1 px border, padding 22/24/25 top/horizontal/bottom; 19 px on phones. Narrow gaps 16–24 px by component. FAQ: 12 px radius, 1 px border, 18 × 20 px padding, 12 px row gaps. Sidebar: 16 px radius, 24 × 20 px padding. Desktop header CTA about 46.5 px high, 11 × 17 px padding, 11 px radius; hero CTA 50–52 px, 15 × 22 px padding. Primary touch actions and Menu: at least 44 px activation height. No forced card heights or clipped content.

### Header, Breakpoints And Accessibility

Reuse the single-row 84 px header, 51 × 51 px logo, 12 px brand gap and existing 26 px intermediate header inset. Menu at 1100 px and below. Home feature cards: two columns above 760, one at or below 760. Feature article/sidebar: single stream at 700 and below. Preserve focus visibility, reading order, anchor offset beneath sticky navigation, reduced-motion support and non-colour cues. Retain navy #142232, orange #F47B20, dark CTA ink #172331 and existing warm neutrals #F6F4EF, #F8F6F0 and white. Dark ink on orange measures 5.83:1; do not replace it with white (2.73:1). Apply WCAG 2.2 AA contrast where relevant: 4.5:1 normal text; 3:1 qualifying large text and applicable non-text cues. Keep applicable target-size and spacing requirements.

### Website Copy And Capitalisation

Follow the approved writing guide: the [AGENTS.md documentation writing requirements](../AGENTS.md#documentation) and [Coding and Naming Conventions: User-Facing UI Text](../docs/standards/Coding-and-Naming-Conventions.md#user-facing-ui-text). Apply plain British English and consistent product terminology across Home, all Features, FAQs, About, Installation and Documentation, including shared navigation, buttons, headings and metadata. Use Title Case for headings, navigation and controls, and sentence case for paragraphs, instructions, explanatory text and FAQ questions even when they act as disclosure labels. Apply the same distinction to titles and meta descriptions where appropriate. Keep exact control names, brand names, acronyms, approved wording/metadata and documented exceptions; leave commands and historical wording intact. This applies the existing rules, not a separate house style.

### Image Delivery

Keep all approved original artwork, image and screenshot provenance, filenames, existing bookmarks and social-image defaults. Optimise delivery copies from verified originals. Start with the header logo and lazy-loaded portraits. Use 52/104/156 px logo candidates, ~480/960 px portraits without upscaling, and ~480/840/1440 px screenshots only where layout and DPR need them. Reserve dimensions, use responsive sizes and useful alt text, load the first meaningful hero image eagerly and below-fold images lazily. Keep transparency and small UI text legible.

### Image Targets And Evidence

Diagnostic goals: approximately 80 kB logo, 180 kB per portrait at common sizes, 300 kB for a typical feature screenshot. These are optimisation targets, not mandatory limits. Compare bytes and same-view sharpness, colour, transparency and crop; accept a larger copy where required for legibility or fidelity. Preserve the supplied Colin image as the source; if optimised, use a faithful delivery copy. No new dependency without separate approval.

### Documentation Writing

Follow the [Documentation Writing Standard in AGENTS.md](../AGENTS.md#documentation-writing-standard). It applies to public instructions and does not override release-accurate behaviour or the existing safeguards.

### How The Four Standards Fit Together

Application UI Standards govern the application and remain unchanged. Website Design Standards govern public layout, interactions and assets. Documentation Writing Standards govern instructions. SEO Standards govern public metadata and discoverability, within the Website Design Standard. None overrides safeguards, historical records, existing URLs, approved indexing policies or release automation.

### Content And Search Intent

Write for people in plain British English for an international audience. Research the words people actually use, but prioritise their intent, practical outcomes, relevance and release accuracy ahead of search volume. Use terms naturally and avoid stuffing, misleading claims or adding copy merely to meet a target. Follow the agreed capitalisation and preserve exact control names and approved exceptions.

Use these editorial guides, not quotas: Home 600–1,000 words; each feature 400–700; Get Caffoot Lite 200–400; About 400–600; FAQs 800–1,500. Technical documentation takes the space needed to explain the task and its safeguards. Prefer short, direct answers to repetition. Place detailed commands in their authoritative guides rather than duplicating them elsewhere.

Record keyword evidence alongside editorial decisions; distinguish local estimates from measured visits or global demand. Review available Search Console and OpenSEO findings without overstating coverage or spending credits without approval. Aim for no avoidable findings. Retain important terms and accurate claims if a character-count warning is only editorial.

### SEO Standards

One unique, non-empty title and description per indexable page. Aim for 50–60 title characters and 70–160 description characters, where that serves readability and accuracy. Match HTML, Open Graph and Twitter/X title and description text; align the main heading with the page’s purpose. Keep latest-guide titles permanent and versions in release/historical contexts where they matter. Preserve canonicals, redirects, structured data and approved index controls. Treat character counts as editorial prompts only: see Google’s guidance on [title links](https://developers.google.com/search/docs/appearance/title-link) and [snippets](https://developers.google.com/search/docs/appearance/snippet).



### Verification And Acceptance

- **Technical verification (Colin, or Alan when Colin is unavailable):** reuse the renderer, privacy, documentation, security and release checks. Measure responsive components at 1440, 1024, 768, 390 and 320 CSS px and either side of 1100, 760, 700 and 380 CSS px. Check navigation name and expanded state, Escape and focus return, meaningful targets, page overflow, loaded assets, route and fragment integrity, the installation selector, shared commands, copy controls and documentation/FAQ search results. Verify matching canonical, sitemap and llms.txt routes, metadata parity, valid structured data, historical destinations and preview indexing. Confirm the exact approved analytics routes and no localhost requests, even with Allow Analytics on a test-only enabled configuration. New automated checks, dependencies or workflows require separate approval.
- **Independent documentation and visual review (Dave):** check how first-time visitors find their way to installation, backup, upgrade, recovery and priority guide tasks. Review visual hierarchy, screenshot fidelity, copy, British English, terminology and capitalisation across visible content and metadata. Check native Safari, keyboard navigation, actual zoom and reflow, and assistive interaction. Record browser, viewport or zoom, assistive method, results and limitations. Chromium, automated contrast and accessibility tooling do not stand in for those checks.
- **Alan** provides technical oversight and release assurance. **Steve** gives visual acceptance and final approval. Keep outstanding mandatory checks open, regardless of which contributor is available. Keep verification of a prepared package separate from live HTTPS, redirect, indexing and analytics checks after separately authorised deployment.

The website should inspire users to try Caffoot Lite. The application should convince them to stay.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/404.html website/features website/documentation website/faq website/install website/about website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
cp ../caffoot-website-public/assets/favicon.ico ../caffoot-website-public/favicon.ico
```

Keep the published v2.3.1 website and its existing immutable public guide pin in place during v2.3.2 development. Prepare the v2.3.2 localhost preview from the accepted v2.3.2 documentation revision. Use `--private-preview` only for localhost review, never for deployment, and follow the privacy safeguards below. The renderer targets v2.3.2 for offline review, using the accepted guide snapshot. It rejects a public build while the development boundary or the previous public guide pin is in place. Change the public guide pin and switch the website only after verifying v2.3.2 publication and obtaining Steve’s separate website switch approval. Review the public output, including links, images and privacy controls, and run `node --test website/test-privacy-runtime.cjs` if consent behaviour changes. Keep `sitemap.xml`, `llms.txt` and the separately approved analytics route/event list current when public addresses change. A new public URL does not authorise new analytics collection. Never serve the repository source, templates, build scripts or private configuration. The renderer inserts the one shared header into the copied current pages and generated guides; do not serve those unrendered source pages.

## Safari Website Preview

For every release, supply the product owner with the consolidated offline preview ZIP download link, one complete copy-and-paste Terminal command and the Safari URL. The owner downloads the ZIP to `~/Downloads`, stops any previous preview server with Ctrl+C, pastes the supplied command and opens [http://127.0.0.1:8765](http://127.0.0.1:8765) in Safari. No manual extraction, directory navigation or repository checkout is required.

Use the established command below. Replace `EXACT-PREVIEW-FILENAME.zip` with the actual ZIP filename before handing the command to the owner. Verify the archive layout: the example serves a public-only flat archive; if the prepared website is inside `site/`, use `cd "$REVIEW/site"` instead. Serve only the prepared website, never repository source, review materials or private configuration.

```sh
(
  set -e
  REVIEW=$(mktemp -d "$HOME/Downloads/caffoot-review.XXXXXX")
  unzip -q "$HOME/Downloads/EXACT-PREVIEW-FILENAME.zip" -d "$REVIEW"
  cd "$REVIEW"
  python3 -m http.server 8765 --bind 127.0.0.1
)
```

Retain the fresh temporary directory and bind only to `127.0.0.1`. Serve only the prepared website files and never deploy or publicly expose the offline preview. Analytics remain disabled in public GitHub source. A privately prepared localhost preview may retain the verified production analytics configuration and matching Privacy Notice and preference-panel wording together. The existing HTTPS and production-hostname checks prevent collection on localhost. Before handing over such a preview, select Allow Analytics on localhost and verify that navigation and an eligible link send no analytics requests. Keep the preview and any production settings private.

For v2.3.0 and subsequent releases, a Safari preview served only on localhost uses the normal production indexing configuration: do not add temporary `noindex` directives or a disallow-all `robots.txt`. The existing website acceptance, public indexing checks and separate deployment approval still apply.

## Production Hosting

The existing production website uses an Nginx container behind Nginx Proxy Manager. Serve only the prepared public directory from `/usr/share/nginx/html`, and persist the website server configuration at `/etc/nginx/conf.d/default.conf`. Keep host paths, private backups and credentials in the owner's private hosting records.

The verified website server configuration uses these active directives (unused example comments omitted):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name localhost;
    absolute_redirect off;

    location / {
        root /usr/share/nginx/html;
        index index.html index.htm;
    }

    error_page 404 /404.html;
    error_page 500 502 503 504 /50x.html;
    location = /50x.html {
        root /usr/share/nginx/html;
    }
}
```

The relative directory redirect preserves HTTPS through the reverse proxy. Keep the existing public proxy host for `caffoot.co.uk` and `www.caffoot.co.uk`, with its valid TLS certificate and Force SSL setting. The [verified public website Advanced configuration](npm-advanced.conf) contains the canonical hostname redirect, existing security headers and all 58 historical documentation rules. Use it only for this public website host, not the analytics host. The rules cover 28 v2.2 and 30 v2.2.1 pinned documents in their slashless, trailing-slash and index.html forms (174 variants). Keep old hosted directories out of the public tree. The configuration requires Nginx support for `add_header_inherit merge`; check compatibility and run `nginx -t` before applying any restoration. Do not overwrite unrelated generated proxy settings.

Umami runs without published host ports. Keep its administration interface restricted by the existing HTTPS local-only access list, with the separately approved public collector access and local IP exclusion intact. Keep private proxy settings, access-list addresses, collector configuration and credentials outside GitHub. Do not turn the collector into a public administration interface. Umami's default recognised-bot exclusion from analytics is retained (no `DISABLE_BOT_CHECK` override); this is not a block on search-engine crawling. The owner manually clears individual analytics records at intervals not exceeding 90 days. No automated deletion is configured or required by this procedure.

## Publishing Updates

Obtain separate approval before merging or deploying. Verify that the application release and public image are available before switching the site. Analytics activation still requires separate approval; do not disable and re-enable an already approved configuration simply to deploy.

### 1. Back Up The Live Website Privately

Keep a private copy of the last known-good public files, including the approved live analytics settings and their matching Privacy Notice and preference-panel wording. Keep it outside the public directory, verify it is readable and record the rollback location and source revision. Do not begin the switch without a usable backup.

### 2. Verify And Publish The Approved Package

Check the package checksum and file manifest against the approved production build. Verify the existing Nginx public bind mount for `/usr/share/nginx/html`, review the dry run where needed and publish only the approved public files to that mount. Where safe, use one copy-and-paste command for private preparation, package checks, mount checks, backup, any dry run and promotion. Check the inputs and backup before any live copy, and stop if any check fails or an unexpected change appears. No separate staging server, repeated Safari acceptance or additional handover is needed for an unchanged, accepted build.

Check that public files use `0644` and public directories use `0755` before and after the copy, and that Nginx can read them. Do not apply public permissions to private settings or backups. Do not copy repository source, private settings backups or old hosted documentation into the public directory. Preserve the existing HTTPS/TLS settings, HTTPS-preserving directory redirects, approved historical redirects and `error_page 404 /404.html;` configuration. Do not replace the proxy configuration.

Keep analytics disabled in source. When already authorised for production, carry forward the verified production-only settings and matching active Privacy Notice and preference-panel wording together. Apply the settings to the current script; do not replace its route, event or consent logic with an old script. Preserve worldwide explicit opt-in, valid Declines, renewal where a previous Allow is invalid, six-month choices, Do Not Track and cross-tab withdrawal. Retain the recognised-bot exclusion, local-only administration and the existing manual deletion procedure. If the verified settings or matching wording are unavailable, stop and report it. Never commit live settings.

### 3. Verify The Live Website And Analytics

Check from outside the hosting network:

- Compare live content and screenshots with the accepted production package. Check the homepage, Installation and other priority pages, release and package links, clean HTTPS URLs, canonical and indexing directives, sitemap and `llms.txt`. A production site must not carry private-preview banners or indexing blocks.
- Check that the Service Desk ticket-update screenshot loads, both favicons return HTTP 200 and are identical, and an unknown URL returns HTTP 404 with Spiky’s custom page and a working homepage link.
- Check that representative slashless current URLs stay on HTTPS. For each historical version, check trailing-slash, slashless and `index.html` variants against the approved direct HTTP 301 targets, and follow a bookmarked heading to GitHub. Recheck all 174 variants only if the proxy or historical routing changes.
- For authorised analytics, verify the live Privacy Notice and preferences. Use an approved human test to confirm no collection before consent, after Decline or withdrawal, or with Do Not Track enabled. Confirm an opted-in page view and approved release-click event in the correct Umami site, then restore Decline. Verify recognised-bot exclusion, private administration and the 90-day deletion limit separately; distinguish settings or owner confirmation from actual behaviour. Offline tests do not prove live collection or retention.

Record actual results and limitations before calling the release complete. If a required check fails, report it and use the agreed rollback: restore the previous public files and their matching approved settings and privacy wording together. If analytics verification fails or consent cannot be assured, use the existing approved inactive analytics script and matching inactive Privacy Notice and preference wording, and verify that no analytics requests are sent. Do not restore an active configuration that could compromise consent. No separate inactive fallback ZIP is needed. Do not change the proxy or collector during rollback.
