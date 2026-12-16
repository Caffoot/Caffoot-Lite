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

Use the stable filename `caffoot-website-preview.zip`. This private ZIP contains the prepared `site/` tree and `site.sha256` outside it. Verify the ZIP and manifest before handing it over. Serve only `site/`, never repository source, review materials or private configuration.

```sh
(
  set -e
  REVIEW=$(mktemp -d "$HOME/Downloads/caffoot-review.XXXXXX")
  unzip -q "$HOME/Downloads/caffoot-website-preview.zip" -d "$REVIEW"
  cd "$REVIEW/site"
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

The [tested publisher](publish-website.sh) uses the same offline command for a full application release and a website-only correction. It does not build or fetch the website, contact GitHub, or submit URLs. Retain the existing TLS, HTTPS redirects, historical redirects and `error_page 404 /404.html;` configuration.

#### Prepare The Production Package

Dave supplies **one** private `caffoot-website.zip` containing `site/`, `site.sha256` and `previous-site.sha256`. Only `site/` is deployable. Both manifests cover every regular file in their respective trees. Use one line per file: lowercase SHA-256, two spaces, then its path relative to the website root, sorted by path with a final line feed. Use the independently verified previous production manifest; do not regenerate it from unverified live files. The ZIP contains no scripts outside the public tree, source, symlinks, separate active configuration or rollback files. The preview ZIP is not deployable.

Dave supplies one copyable, single-line JSON approval alongside the normal review handover, **not inside the ZIP**. Alan verifies the exact package, website and guide revisions, script and target binding, delta and privacy evidence before Steve explicitly approves that line. Its fields are:

- `format` (integer `1`), `approval` (a unique reference), `expires` (UTC Unix time in seconds) and `version` (the public release).
- `source`, `guides` and `script_revision` (full Git revisions), `script_sha256` (installed launcher and publisher bundle checksum), `target` (approved target alias) and `target_sha256` (exact private target profile bytes).
- `zip_sha256`, `site_sha256`, `previous_sha256` and `changes_sha256`. The change digest covers a compact ASCII JSON object with keys `add`, `remove` and `update` in alphabetical order, each containing a sorted list of relative paths.
- `privacy` (`unchanged` or `mixed-reviewed`) and `privacy_evidence` (SHA-256 of the distinctly reviewed evidence). To select `mixed-reviewed`, verify that intermediate old/new assets remain consent-safe in both directions, including cached startup code, assets and saved preferences, and tie the evidence to the exact pair of manifests. Alan must independently verify this evidence before Steve accepts the line. Keep the approval and evidence private. Never put active analytics settings or production-only wording into public approval records or artefacts. Without that evidence, stop and agree a safe transfer plan. The script allows `unchanged` only for crawl-file-only changes. It checks the operator-approved disposition; it does not run a browser or independently authenticate a claim made by the operator.

The bundle checksum is the SHA-256 of two ASCII checksum lines, in order: the shell file digest, two spaces, the installed shell filename and a line feed; then the Python file digest, two spaces, the installed Python filename and a line feed. Use the checksum verified during one-time setup; no per-release transcription on the host is needed.

Steve copies the line from the independently reviewed, authenticated handover while the approval is current. Do not trust a line supplied by the package, reuse a withdrawn approval or type the JSON at a shell prompt. The offline script cannot check GitHub or detect a remote withdrawal.

#### One-Time Host Setup

Do not run setup without Steve's separate host installation approval. Keep the existing administrator account, Nginx container, read-only bind and proxy configuration unchanged. There is no new service, remote access, sudo policy or Docker access for the publisher. Use the existing supported Linux tools (Python 3.11 or newer, local rsync, Docker CLI and standard account utilities).

1. Alan independently verifies the three files from the exact reviewed source revision: [permanent command](publish-website.sh), [publisher and fixed verifier](website_publication.py), and [one-time setup](setup_website_publication.py). Keep them together in a protected administrator-owned directory before running setup. Alan records the exact reviewed source commit and independently read SHA-256 for the setup script in the handover; Steve checks the same file before running it. The private plan binds that checksum separately from the installed bundle. Do not take executable code or its expected checksum from a production ZIP.
2. In that protected location prepare the private plan and original public manifest as administrator-owned mode 0600 files. The plan must bind the reviewed public tree and running container, not a path or manifest taken from an unverified live directory. Keep the actual configuration and raw checks private. Use the exact original manifest bytes supplied and independently reviewed for the accepted deployment.
3. Run setup once from an already authorised administrator session:

   ~~~sh
   /usr/bin/python3 -I /path/to/reviewed/setup_website_publication.py setup \
     /path/to/private-plan.json /path/to/previous-site.sha256
   ~~~

   The command checks the complete public tree, mount, read-only container bind and effective Nginx readability. It creates or verifies the locked, non-interactive publisher identity with an exclusive primary group, prepares private state and records every original owner, group, mode and file identity outside the web root. Only then does it transfer ownership of the verified website entries. It does not change their bytes or modes. Setup verifies the actual non-root read, write/search and filesystem sync prerequisites and the full Nginx-readable tree before enabling the permanent command.
4. During separately authorised host setup, confirm the operator's existing non-interactive policy for the exact fixed command shown below, or use an already authorised administrator session. A policy listing alone does not prove that invocation works without a prompt. Verify the fixed launcher separately by stopping at the approval prompt without pasting an approval. Do not change sudo policy or add a rule for an interpreter, wildcard arguments, rsync or Docker. If the existing authorisation cannot launch the exact command without another prompt, stop and return to Steve and Alan. Compare the installed bundle checksum and full private target profile checksum with the independently reviewed handover binding.

   ~~~sh
   /usr/bin/sudo -n -l -- /usr/bin/python3 -I /usr/local/libexec/caffoot-website/website_publication.py
   ~~~

   This lists policy only for the administrator-side command. The dedicated publisher never runs that command or receives sudo privileges. The installed shell refuses arguments and checks the fixed files and all parent directories for root ownership, links and write access by others before starting the administrator-side Python code.

The private plan has these fields:

| Field | Meaning |
| --- | --- |
| `target` | The approved target alias. |
| `live` | Canonical host directory for the public website content only. |
| `container` | Full running website container ID. |
| `mount` | Host mount point, major:minor device number, filesystem root, filesystem type and source, in that order, from the effective Linux mount entry. |
| `operator_uid` | The existing authorised uploader's numeric UID. |
| `nginx_user` | The independently verified effective worker UID and GID, as `UID:GID`. |
| `script_revision` | The full immutable reviewed source commit. |
| `launcher_sha256`, `publisher_sha256`, `setup_sha256` | Exact independently verified byte checksums of the reviewed shell, Python publisher and one-time setup files. |

Setup adds the fixed publisher UID and GID to the installed private profile. The publisher receives only that profile, its private working directory and the private upload location. The administrator-side launcher drops the child to the dedicated account, clears supplementary groups, and disables privilege gain before it can open the ZIP, process the approval, or run ordinary rsync. The separate verifier lasts only as long as the launcher and accepts one fixed read-only request over a private inherited connection, never commands, paths or Docker arguments from the publisher. It runs only fixed inspection and Nginx worker read checks. The verifier checks that the effective worker can list and search every directory, including the root and empty nested directories. The publisher compares the complete file and directory lists against the verified manifest. No publisher-controlled code runs as root.

The installed `publish-website.sh` and publisher remain administrator-owned outside the web root. Keep the upload directory private; the existing operator can put files into it and only the dedicated publisher group can read them. Transfer the fixed ZIP with mode 0640 as part of the same upload (for a local file, `install -m 0640` to the fixed intake filename), not as a second approval or configuration step. The dedicated publisher alone owns its mode 0700 work directory and private backups. An upload, a root-owned installer or a passing test does not confer permission to deploy.

##### Interrupted Setup Or Ownership Recovery

Setup first writes a private, durable provisioning record bound to the exact reviewed scripts, private plan and previous manifest. Only the empty administrator-owned installation directory and its lock can be created before that record. If interrupted before the ownership journal exists, keep the records and rerun the **same** setup command with the **same** reviewed files. No public ownership has changed. Setup resumes only known provisioning steps, validates any partial account or directory state, and never overwrites a different trusted file or existing publication state. If it rejects account, ownership, permissions or file drift, stop for Alan's review. Do not delete or recreate the account or records to bypass the check.

Once the ownership journal exists, do not rerun setup. This applies even if the interruption was before the blocking marker was written, or after the installed phase was recorded but before the marker was removed. Keep the journal and backups. Before the first publication only, use the separately reviewed `recover` operation from the same trusted setup script after Steve's approval. It restores only the recorded owners and groups of the original website entries, then verifies their identities, modes, bytes and Nginx readability. If the baseline, bind, file identities or unrelated ownership have changed, stop for independent review. Once publication has begun, use publication recovery instead. Never clear a marker, reset publication state or delete the records to get past a rejection.

#### Publish An Approved Package

1. Put the approved `caffoot-website.zip` in the fixed private `intake/` location.
2. In the installed command directory run `./publish-website.sh`.
3. Paste the **one** approved line from the authenticated handover. Check that the approval is current and has not been withdrawn.
4. Review the actual dry run. Type `DEPLOY` to authorise the displayed plan. Any other response cancels. The script repeats its critical checks before writing. It verifies public bytes, `0644` files, `0755` directories, and effective Nginx readability before recording a verified publication. The private backup stays outside the web root.

#### If Publication Stops

| Exit | Meaning |
| --- | --- |
| `0` | The host copy and complete read-back passed. Continue with the separate live checks below. |
| `2` | Rejected before copying, for example stale approval, drift, privilege, ZIP, backup or dry-run failure. |
| `3` | Cancelled. Check the private state after an interruption. |
| `4` | Publication failed; the previous website was restored and verified. Record both results. |
| `5` | Recovery required. Do not run another publication or clear the state or unresolved-copy marker; retain the backup. An interrupted process may not return a code, but its unresolved state still blocks a normal run. |

The bind mount is not a site-wide atomic switch. Restore only against the verified original destination and backup, and only when privacy remains safe. If the target changed, the rollback failed, or consent cannot be assured, stop and use the existing operator-led recovery below. Do not repeat a failed write with the same approval line.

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
