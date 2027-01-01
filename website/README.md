# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, installation chooser, documentation landing page, FAQs and Privacy Notice use HTML source. The renderer inserts the published-image installation selector into the homepage and Installation guide from the same versioned Markdown. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working. The renderer builds a local JSON index from the current guides and FAQ answers; search reads only that index, never sends or stores queries, and has no external service.

The renderer inserts the shared header and footer at their source markers. The single analytics invitation in `site-analytics.html` is inserted at the same source marker by the existing header renderer, preserving relative logo paths and early script placement. Shared feature spacing and focus rules belong to `assets/site-common.css`; feature pages load it after their feature stylesheet. Keep the footer links and analytics controls in `site-footer.html`; the homepage keeps its existing dynamic copyright year. The standalone 404 stays independent. Use the existing shared navigation, footer and page styles and the synchronous local disclosure script where already used. Preserve source order, breakpoints and no-JavaScript navigation.

The renderer's accepted application release input, `CURRENT`, supplies current public version labels, SoftwareApplication version, current release and Portainer links, and `llms.txt` release facts. Use explicit build-time substitutions, not runtime requests or the development target. Keep screenshots, immutable guide pins, historical references, release checks and application-release discovery independent of these substitutions.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses with the Documentation Centre at `/documentation/`. The former guide index at `/documentation/guides/` remains available for old links and bookmarks. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published guide image URLs and section bookmarks remain available; the accepted historical guide sources remain linked at their immutable revisions. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Some feature images in `assets/v2.2/` and `assets/v2.3.1/` are symbolic links to approved original screenshots. The public-copy command follows those links so the deployed site has the images, not the repository links.

Follow the [Website Design And SEO Standards](../docs/standards/Website-Design-and-SEO-Standards.md) for all public website work.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/404.html website/features website/documentation website/faq website/install website/about website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
cp ../caffoot-website-public/assets/favicon.ico ../caffoot-website-public/favicon.ico
```

Website v1.1.0 uses the published v2.3.4 application and its accepted immutable guide revision. The previously published v1.0.1 package retains its v2.3.3 references until the new package is verified and deployment authorised. Prepare the localhost preview from the accepted documentation revision. Use `--private-preview` only for localhost review, never for deployment. The renderer can rebuild the already accepted public baseline using its immutable guide pin. Rendering alone does not publish a website. Switch the public pin only after verifying application publication and obtaining Steve’s separate website switch approval. Update `sitemap.xml`, `llms.txt` and the approved analytics route and event list only as authorised. A new public URL does not authorise new collection. Never serve repository source, templates, build scripts or private configuration. Use the renderer to insert the shared header into the copied pages and generated guides; do not serve the unrendered source.

The renderer prints the decoded meta description character count for each sitemap page. Review entries flagged outside 70–160 characters as editorial advice, not a publication gate. Keep descriptions accurate, unique and consistent across HTML, Open Graph and Twitter/X.

<a id="safari-website-preview"></a>

## Offline Website Preview

For each website release, give Steve the offline preview ZIP download link, one complete Terminal command to paste and the preview URL. Steve downloads the ZIP to `~/Downloads`, stops any previous preview server with Ctrl+C, pastes the supplied command and opens [http://127.0.0.1:8765](http://127.0.0.1:8765) in a browser. Safari can be used, but it is not a separate acceptance requirement. No manual extraction, directory navigation or repository checkout is required.

Use the established command below. Replace `EXACT-PREVIEW-FILENAME.zip` with the actual ZIP filename before giving the command to Steve. Verify the archive layout: the example serves a public-only flat archive; if the prepared website is inside `site/`, use `cd "$REVIEW/site"` instead. Serve only the prepared website, never repository source, review materials or private configuration.

```sh
(
  set -e
  REVIEW=$(mktemp -d "$HOME/Downloads/caffoot-review.XXXXXX")
  unzip -q "$HOME/Downloads/EXACT-PREVIEW-FILENAME.zip" -d "$REVIEW"
  cd "$REVIEW"
  python3 -m http.server 8765 --bind 127.0.0.1
)
```

Retain the fresh temporary directory and bind only to `127.0.0.1`. Serve only the prepared website files and never deploy or publicly expose the offline preview. The approved production analytics configuration and its matching wording are in source; there is nothing to activate when preparing the website. The HTTPS, exact production hostname and standard port checks prevent ordinary localhost and preview collection. Before handover, select Allow Analytics on localhost and verify that navigation and an eligible link send no analytics requests. Keep private previews and non-public hosting, administration and collector settings private.

For v2.3.0 and subsequent releases, an offline preview served only on localhost uses the normal production indexing configuration: do not add temporary `noindex` directives or a disallow-all `robots.txt`. The existing website acceptance, public indexing checks and separate deployment approval still apply.

## Production Hosting

The existing production website uses an Nginx container behind Nginx Proxy Manager. Serve only the prepared public directory from `/usr/share/nginx/html`, and persist the website server configuration at `/etc/nginx/conf.d/default.conf`. Keep host paths, private backups and credentials in Steve’s private hosting records.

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

Umami runs without published host ports. Keep its administration interface restricted by the existing HTTPS local-only access list, with the separately approved public collector access and local IP exclusion intact. Keep private proxy settings, access-list addresses, collector configuration and credentials outside GitHub. Do not turn the collector into a public administration interface. Umami's default recognised-bot exclusion from analytics is retained (no `DISABLE_BOT_CHECK` override); this is not a block on search-engine crawling. Steve manually clears individual analytics records at intervals not exceeding 90 days. No automated deletion is configured or required by this procedure.

## Publishing Updates

Use this procedure for every website release. Merge, GitHub package publication, installation of the publisher and production deployment are separate approvals. The application release workflow, image and public guide-pin rules remain unchanged.

### Prepare And Approve The Website

1. Dave prepares the website from the accepted immutable guides and reviews the generated site, visual layout, standards, links, metadata, screenshots and privacy behaviour. Compare the old and new versions for new, changed, redirected and removed URLs. Review editorial metadata warnings without treating character counts as gates.
2. Alan reviews the exact revision and evidence; Steve accepts the offline website preview. Do not repeat accepted checks without a relevant change. Keep source limited to the already approved browser-public analytics configuration and matching active wording; no deployment-time substitutions, credentials or private host settings.
3. After an authorised merge, Steve dispatches **Website Publish** from protected `main` with the full accepted revision. This is approval to replace the downloadable ZIP only. The workflow checks the exact revision, builds and verifies only the public tree, runs the existing security gate and reads back the uploaded bytes before promotion. Preserve the required repository checks and do not run unrelated application suites.
4. The permanent download is [caffoot-website.zip](https://github.com/Caffoot/Caffoot-Lite/releases/download/website/caffoot-website.zip). The `website` release is marked non-latest; it is not an application release. Confirm both [website publication gates](#website-publication-gates) before asking Steve to approve deployment. Never use `--clobber` or weaken immutable-release policy.

### Website Publication Gates

- **Publication verified:** After promotion the workflow reads the canonical ZIP through the authenticated GitHub API by exact asset ID. It verifies the approved checksum, size, manifest, revision and release title, and confirms that the latest application release has not changed.
- **Public download ready:** The anonymous permanent URL must serve that exact ZIP. If it still serves the exact verified outgoing package, the workflow reports **Published, download pending** and retains both packages. Unrecognised bytes, HTTP errors or ambiguous metadata are not ready. Do not rerun publication or change assets to wait out caching. A successful workflow reporting pending is not approval to deploy.

For a pending publication, Dave or Alan can run this read-only check from the reviewed checkout, away from the Pi, with existing GitHub read access. Copy the full revision, numeric asset ID, SHA-256 without the `sha256:` prefix and website version from the logged **Publication verified** result:

```text
python3 website/promote_website_release.py REVISION --check-ready ASSET_ID SHA256 WEBSITE_VERSION
```

Exit status 0 means ready, 2 means pending, and other non-zero results mean stop and review. Record the exact identity checked. Only Steve can authorise deployment after the matching public download passes. The Pi still verifies what it receives before touching the site; it cannot identify an entirely stale metadata-and-download pair on its own.

GitHub cannot atomically swap the filename and title, so the permanent URL may briefly be unavailable. A valid authenticated canonical package is not renamed or rolled back because anonymous delivery is stale. Retain the previous package and block any new publication until the current canonical ZIP passes public readiness. The read-only command does not remove assets; an authorised publication removes the superseded backup only after public verification. If the canonical name is missing after an interruption, the approved recovery restores the verified previous asset and its title. If the authenticated state is ambiguous, stop and retain the recoverable assets for Alan.

### Website Version

The website has its own release version, starting at `v1.0.0` in the non-public source file `website-version.txt`. Use a patch release for maintenance, content and application-release updates; minor for significant approved website functionality; and major only for a separately approved major redesign or structural change. Bump for a new accepted publication, not for each commit or an unchanged retry. Rollback restores the previous verified package with its own version; it does not renumber history.

The same source value supplies the footer, the format-2 ZIP manifest and the dedicated website release title. The `website` tag, permanent `caffoot-website.zip` download and non-latest prerelease status do not change. Publication verifies the candidate before replacing the asset and confirms that the release title matches the verified canonical ZIP before removing the previous copy. GitHub does not replace the asset and title atomically. The approved replacement window remains; an interrupted run reconciles the title and retained assets from verified bytes on retry.

### One-Time Setup

Only after Steve explicitly approves installation, verify the reviewed revision and exact file checksums from GitHub. Put `publish-website.sh` in the existing administrator’s home directory, executable only by that account. Copy the reviewed `publish_website.py` and `website_package.py` into `~/.caffoot-website-tools/`, protected from other users. Set up `~/.caffoot-website-target.json` privately (mode `0600`), with `public_directory` (canonical existing host directory), `website_container` (existing Nginx container) and `website_worker` (verified numeric Nginx worker UID:GID). Do not guess the values or commit the file.

Before the first format-2 deployment, obtain separate approval for a one-time verified update of both installed Python publisher files from the reviewed revision. Retain the existing launcher, private configuration, paths and access. The updated publisher reads the exact legacy format-1 manifests for existing packages and backups as well as the exact format-2 manifests containing `website_version`. It retains a website version only when the verified package matches the backed-up bytes; it does not label legacy or unbound backups with an invented version. Do not use the old publisher with format-2 packages.

Before the first package containing the approved IN PLACE film, separately approve the verified publisher update using the same one-time procedure. Only `assets/film/in-place.mp4` and `assets/film/in-place.vtt` are permitted as public film and caption files. Earlier validators reject those paths. Retain the launcher, target, private configuration and two retained ZIPs. Check that the website server serves MP4 as `video/mp4`, WebVTT as `text/vtt` and honours video byte-range requests; if its current configuration does not support these, stop and agree the smallest correction before deployment. The normal publish and rollback commands do not change.

Verify the existing Docker read-only bind, Nginx worker identity and readability, existing administrator access including non-interactive access where needed, the host’s existing Python 3.12 or 3.13 (verified with Python 3.13.5), curl and rsync with `--fsync`, free space for staging and backup, and the supported HTTPS download path. Use the existing authorised access only. Do not change account privileges, file ownership rules, Docker, Nginx, TLS, proxy redirects or collector configuration. If any prerequisite fails, stop; do not loosen permissions or fall back to a different target.

<a id="1-back-up-the-live-website-privately"></a>
<a id="2-verify-and-publish-the-approved-package"></a>

### Deploy The Approved Package

From the existing account’s home directory, Steve runs:

```sh
./publish-website.sh
```

Running the command authorises deployment, not IndexNow submission. The script verifies the fixed target and the ZIP digest from GitHub, validates its exact manifest and safe paths, verifies a private backup of the actual current site, performs a non-interactive dry run, copies the verified files, and checks the public bytes, modes and Nginx readability. It stops before copying on download, package, permission or backup failure. No ZIP transfer, per-release edit, approval paste or additional prompt is needed.

After a successful switch, the only retained normal ZIPs are `~/Caffoot Live Website/caffoot-website.zip` and `~/Caffoot Website Backups/caffoot-website-backup.zip`. Both directories are private. A failed copy restores the verified original site and leaves the previous retained ZIPs unchanged. After a hard interruption, the next invocation recovers the interrupted operation before allowing another publication. If recovery cannot be verified, stop and retain the private recovery files for Alan; do not clear the recovery state by hand.

To restore the previous verified website without downloading from GitHub, Steve runs `./publish-website.sh --rollback`. Successful rollback swaps the local ZIP roles, so the current ZIP always describes the site now served. The publisher restores the complete verified package, including its matching privacy script and wording. Review any changes to consent behaviour during normal website development and verify the existing safeguards before approving the package.

<a id="3-verify-the-live-website-and-analytics"></a>

<a id="6-live-verification"></a>

### Live Verification

Dave checks the website from outside the hosting network:

- Compare the live pages and screenshots with the accepted package. Check clean HTTPS URLs, canonical and indexing directives, sitemap, `robots.txt` and `llms.txt`, including the homepage, Installation and other priority pages. Verify the installation, release and package links. Production must not have private-preview banners or indexing blocks.
- Confirm that the Service Desk ticket-update screenshot loads, both favicon URLs return HTTP 200 with identical files, and an unknown URL returns actual HTTP 404 with Spiky’s approved page and a working homepage link.
- Check that representative slashless current URLs stay on HTTPS. For each historical version covered by the proxy, check trailing-slash, slashless and `index.html` variants against the approved direct HTTP 301 targets and follow a bookmarked heading to GitHub. Reuse the full historical redirect evidence unless routing changes; then recheck the complete mapping.

<a id="7-analytics-verification"></a>

### Analytics Verification

Dave verifies the live Privacy Notice, preferences and authorised collection, using valid previous evidence for unchanged behaviour. Retain worldwide explicit opt-in, valid Declines, renewal where a previous Allow is invalid, six-month choices, Do Not Track and cross-tab withdrawal. Verify no collection before consent, after Decline or withdrawal, or with Do Not Track enabled even after Allow. Verify an opted-in page view in the correct Umami site. If the website has a repository link already marked for tracking, verify the approved GitHub repository click there as well. Release and download links are not tracked. Record GMT timestamps and restore Decline after testing.

Separately verify recognised-bot exclusion, restricted administration and the manual process for clearing individual records within 90 days. Distinguish observed live behaviour from settings, approved policy and Steve’s confirmation. An offline test or a successful navigation alone is not proof of live collection, suppression or retention. Keep non-public hosting and analytics administration settings, credentials and private evidence out of public records.

<a id="8-search-engine-notification"></a>

### Search Engine Notification

Dave verifies the deployed sitemap and handles Google Search Console resubmission where appropriate as a separate process. Review the live OpenSEO audit and add only eligible new priority URLs to its existing curated key pages after checking for duplicates. Sitemap discovery does not automatically add a monitored key page; monitoring is not proof of indexing. For IndexNow, compare the previous and new verified versions. Record only the new, updated, redirected and removed public URLs; use the original affected address for redirects and removals. Exclude unchanged URLs, preview URLs and the key file.

Verify the deployed website and the exact public HTTPS key as described in the [Website Design And SEO Standards](../docs/standards/Website-Design-and-SEO-Standards.md#indexnow-verification-and-submission). Obtain Steve’s explicit approval for the affected URLs before submitting them through the existing no-credit OpenSEO integration. Record the submitted URLs, per-host results and any failures in the release test record. An accepted submission does not confirm indexing. Do not trigger IndexNow submission from Website Publish.

<a id="9-completion"></a>

### Completion

Dave consolidates actual results and any unresolved limitations in the existing release test record. Alan completes technical review and Steve gives final acceptance. Do not record a required check as passed without the evidence.

If a required check fails, stop progression, record the failure and follow the approved recovery procedure. For a failed or unsafe live switch, restore the previous public files and their matching approved analytics settings and privacy wording together. If analytics verification fails or consent cannot be assured, use the existing approved inactive script and matching Privacy Notice and preference wording, then verify that no analytics requests are sent. Do not restore an active configuration that could compromise consent. Do not create extra permanent ZIPs or change the proxy or collector during rollback.
