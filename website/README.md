# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, installation chooser, documentation landing page, FAQs and Privacy Notice use HTML source. The renderer inserts the published-image installation selector into the homepage and Installation guide from the same versioned Markdown. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working. The renderer builds a local JSON index from the current guides and FAQ answers; search reads only that index, never sends or stores queries, and has no external service.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses with the Documentation Centre at `/documentation/`. The former guide index at `/documentation/guides/` remains available for old links and bookmarks. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Some feature images in `assets/v2.2/` and `assets/v2.3.1/` are symbolic links to approved original screenshots. The public-copy command follows those links so the deployed site has the images, not the repository links.

Follow the [Website Design and SEO Standards](../docs/standards/Website-Design-and-SEO-Standards.md) for all public website work.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/404.html website/features website/documentation website/faq website/install website/about website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
cp ../caffoot-website-public/assets/favicon.ico ../caffoot-website-public/favicon.ico
```

Keep the currently published website and its immutable public guide pin in place while developing the next release. Prepare the localhost preview from the accepted documentation revision. Use `--private-preview` only for localhost review, never for deployment. The renderer rejects a public build while the development boundary or previous guide pin is in place. Switch the public pin only after verifying application publication and obtaining Steve’s separate website switch approval. Update `sitemap.xml`, `llms.txt` and the approved analytics route and event list only as authorised. A new public URL does not authorise new collection. Never serve repository source, templates, build scripts or private configuration. Use the renderer to insert the shared header into the copied pages and generated guides; do not serve the unrendered source.

The renderer prints the decoded meta description character count for each sitemap page. Review entries flagged outside 70–160 characters as editorial advice, not a publication gate. Keep descriptions accurate, unique and consistent across HTML, Open Graph and Twitter/X.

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

Use this procedure for every website release. Prepare and review offline where possible. Verify the published application release and public image before switching the site. Approval to merge, approval to deploy and approval to activate analytics are separate. Do not disable and re-enable an already approved analytics configuration just to deploy.

Dave performs the technical checks, using his browser where it can provide the evidence. Reuse valid existing verification and involve Steve only for acceptance, execution on the hosting server or evidence that requires his access. Keep results and limitations in the existing release test record; do not create a parallel checklist or require a new staging server, repeat Safari acceptance or another handover for an unchanged, accepted build.

### 1. Preparation

Dave generates the website from the accepted immutable documentation revision. Update the approved release references, sitemap, SEO metadata and crawl files. Preserve permanent URLs, approved historical redirects, screenshots and privacy safeguards. Keep active analytics settings out of source. Where analytics are already authorised in production, preserve the verified active settings and matching Privacy Notice and preference-panel wording for private packaging. Apply the settings to the current script, not an old copy of its route, event or consent logic. Keep the current Privacy Notice’s description of what is collected when pairing it with active production wording. Stop if the verified settings and matching wording are unavailable.

### 2. Verification

Dave verifies the package against the accepted preview. Check links, installation destinations, screenshots, responsive presentation, crawl files and privacy behaviour. Verify the ZIP checksum and public file manifest, and check that only deployable site files will be copied to the public directory. Do not include source, private backups or old hosted documentation. Confirm that the approved IndexNow key has the exact filename and bytes in the build. Keep offline checks distinct from live results.

### 3. Technical Review

Alan independently reviews the exact package, verification evidence and any limitations. Resolve discrepancies before presenting the package for acceptance.

### 4. Acceptance

Steve reviews the website appearance and explicitly approves deployment of the reviewed package. A merge, an earlier approval or a passing check does not authorise deployment. Do not repeat an accepted visual check unless the affected output has changed.

<a id="1-back-up-the-live-website-privately"></a>
<a id="2-verify-and-publish-the-approved-package"></a>

### 5. Deployment

Dave prepares one complete copy-and-paste deployment command. Steve executes it on the existing hosting server. The command must:

1. Verify the checksum, manifest and actual Nginx public bind mount for `/usr/share/nginx/html`. Before any live copy, verify that the identity running the command can write to the required destination directories, including existing directories that the sync must update. If permission or scope is uncertain, stop; do not apply broad permission changes or silently elevate privileges.
2. Create and verify a readable last-known-good backup outside the public directory, including the approved live analytics settings and their matching Privacy Notice and preference-panel wording. Record the rollback location and source revision privately. Do not proceed without a usable backup or apply public permissions to that backup.
3. Show the dry run and stop on unexpected changes. Publish only the approved public files after Steve confirms the dry run. Keep the existing TLS configuration, HTTPS-preserving directory redirects, historical redirects and `error_page 404 /404.html;` directive. Do not replace proxy or collector configuration.
4. Check the deployed files against the approved manifest. Confirm `0644` for public files and `0755` for public directories as applicable before and after copying, and verify that Nginx can read them. Report any failure and retain the private backup for recovery.

<a id="3-verify-the-live-website-and-analytics"></a>

### 6. Live Verification

Dave checks the website from outside the hosting network:

- Compare the live pages and screenshots with the accepted package. Check clean HTTPS URLs, canonical and indexing directives, sitemap, `robots.txt` and `llms.txt`, including the homepage, Installation and other priority pages. Verify the installation, release and package links. Production must not have private-preview banners or indexing blocks.
- Confirm that the Service Desk ticket-update screenshot loads, both favicon URLs return HTTP 200 with identical files, and an unknown URL returns actual HTTP 404 with Spiky’s approved page and a working homepage link.
- Check that representative slashless current URLs stay on HTTPS. For each historical version covered by the proxy, check trailing-slash, slashless and `index.html` variants against the approved direct HTTP 301 targets and follow a bookmarked heading to GitHub. Reuse the full historical redirect evidence unless routing changes; then recheck the complete mapping.

### 7. Analytics Verification

Dave verifies the live Privacy Notice, preferences and authorised collection, using valid previous evidence for unchanged behaviour. Retain worldwide explicit opt-in, valid Declines, renewal where a previous Allow is invalid, six-month choices, Do Not Track and cross-tab withdrawal. Verify no collection before consent, after Decline or withdrawal, or with Do Not Track enabled even after Allow. Verify an opted-in page view in the correct Umami site. If the website has a repository link already marked for tracking, verify the approved GitHub repository click there as well. Release and download links are not tracked. Record GMT timestamps and restore Decline after testing.

Separately verify recognised-bot exclusion, restricted administration and the manual process for clearing individual records within 90 days. Distinguish observed live behaviour from settings, approved policy and Steve’s confirmation. An offline test or a successful navigation alone is not proof of live collection, suppression or retention. Keep production settings and private evidence out of public records.

### 8. Search Engine Notification

Dave verifies the deployed sitemap, and handles Google Search Console resubmission where appropriate as a separate process. For IndexNow, compare the previous and new verified versions. Record only the new, updated, redirected and removed public URLs; use the original affected address for redirects and removals. Exclude unchanged URLs, preview URLs and the key file.

Verify the deployed website and the exact public HTTPS key as described in the [Website Design and SEO Standards](../docs/standards/Website-Design-and-SEO-Standards.md#indexnow-verification-and-submission). Obtain explicit Product Owner approval for the affected URLs before submitting them through the existing no-credit OpenSEO integration. Record the submitted URLs, per-host results and any failures in the release test record. An accepted submission does not confirm indexing. Do not add an automated publishing or submission workflow as part of this procedure.

### 9. Completion

Dave consolidates actual results and any unresolved limitations in the existing release test record. Alan completes technical review and Steve gives final acceptance. Do not record a required check as passed without the evidence.

If a required check fails, stop progression, record the failure and follow the approved recovery procedure. For a failed or unsafe live switch, restore the previous public files and their matching approved analytics settings and privacy wording together. If analytics verification fails or consent cannot be assured, use the existing approved inactive script and matching Privacy Notice and preference wording, then verify that no analytics requests are sent. Do not restore an active configuration that could compromise consent. No separate fallback ZIP is needed. Do not change the proxy or collector during rollback.
