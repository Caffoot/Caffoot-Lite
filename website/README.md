# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, documentation landing page, FAQs and Privacy Notice use HTML source. The renderer inserts the published-image installation selector into the homepage and Installation guide from the same versioned Markdown. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses and the guide index is `/documentation/guides/`. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Feature-image links in `assets/v2.2/` point to approved original screenshots in the repository; they are not copies.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/404.html website/features website/documentation website/faq website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
cp ../caffoot-website-public/assets/favicon.ico ../caffoot-website-public/favicon.ico
```

Set the renderer’s public guide revision only after confirming the approved guide snapshot and verified publication. The v2.3.1 localhost preview uses the accepted documentation revision. The public pin stays unset in the preview batch until release verification and Steve’s separate website switch approval. Until then, keep the published v2.3.0 website in place. Use `--private-preview` only for localhost review, never for deployment. Do not switch versions or deploy until publication has been verified and the owner has separately approved the website switch. Review the public output, including links, images and privacy controls, and run `node --test website/test_privacy_runtime.cjs` if consent behaviour changes. Keep `sitemap.xml`, `llms.txt` and the approved analytics route/event list current when public addresses change. Never serve the repository source, template, scripts or private configuration.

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

Obtain the owner’s approval before merging or deploying. Analytics activation requires separate approval. Keep a private copy of the last known-good public files, the approved live analytics settings and matching Privacy Notice and preference-panel wording. Record the source revision being published. Use the existing hosting arrangement; do not copy repository source, private settings backups or old hosted documentation into the public directory.

Before publishing, check permissions on the fresh public output and on the deployed copy. Set public files to `0644` and public directories to `0755`, and verify that Nginx can read the files and traverse the directories. Apply these permissions only to the public website files and directories, never to private configuration or backups.

Keep the existing HTTPS/TLS settings, HTTPS-preserving directory redirects, approved historical redirect rules and Nginx `error_page 404 /404.html;` configuration. Do not replace the proxy configuration or reintroduce old hosted guides. The approved historical URLs go directly to their pinned GitHub documents; the current documentation keeps its clean URLs.

Keep analytics disabled in source. When analytics are authorised for production, carry forward the verified production-only settings and the matching approved active Privacy Notice and preference-panel wording together through private preparation and staging. Retain that verified pair rather than disabling and re-enabling analytics between preview and deployment. New activation still requires separate approval, and live verification remains mandatory. Apply the settings to the current script; do not copy an old script over its current route, event or consent logic. Preserve worldwide explicit opt-in, valid Declines, renewal of consent where previous Allow is not valid, six-month choices, Do Not Track and cross-tab withdrawal. Retain Umami's default recognised-bot exclusion, local-only administration and the owner's manual deletion procedure described above. If the known-good settings or matching wording cannot be verified, stop and tell the owner. Do not silently switch an active site to the disabled source defaults or activate analytics without approval. Never commit live settings.

After publication, verify the site from outside the hosting network:

1. Check that the homepage, Installation and the other priority pages show the approved wording and release information. Check the package link, clean HTTPS URLs, canonicals, indexing directives, sitemap and `llms.txt`. A production site must not carry private-preview banners or indexing blocks.
2. Check that the Service Desk ticket-update screenshot loads and that `/favicon.ico` and `/assets/favicon.ico` both return HTTP 200 and are identical. Check that an unknown URL returns HTTP 404 with Spiky’s custom page and that its homepage link works.
3. Check that representative slashless current URLs stay on HTTPS. For each historical version, check trailing-slash, slashless and `index.html` variants against the approved direct HTTP 301 targets, and follow a bookmarked heading to GitHub. Recheck all 174 variants if the proxy or historical routing changes; otherwise retain the verified full mapping and spot-check it.
4. If analytics activation has been separately approved, verify the live notice and preferences, then use an approved human test to confirm no collection before consent, after Decline or withdrawal, or with Do Not Track enabled. Confirm an opted-in visit and an approved release-click event appear in the correct Umami site. Confirm the existing recognised-bot exclusion setting, restricted administration and owner-managed 90-day deletion procedure separately; distinguish configuration checks and owner confirmation from live behaviour tests. Offline privacy tests do not prove live collection or retention.

Record the results before calling publication complete. If live analytics verification fails, disable analytics and restore the matching inactive Privacy Notice and preference-panel wording. Never restore an active configuration that could compromise consent. Report the failure to the owner and verify that no analytics requests are sent.

If another required check fails, report it to the owner and use the agreed website rollback. Restore the previous website and its matching approved analytics settings and privacy wording as a pair, except where analytics verification failed or consent cannot be assured: in that case, keep analytics disabled with the matching inactive wording. Do not change the proxy or collector as part of a website rollback.
