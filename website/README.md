# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, documentation landing page, FAQs and Privacy Notice are ordinary HTML. Edit them directly. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses and the guide index is `/documentation/guides/`. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Feature-image links in `assets/v2.2/` point to approved original screenshots in the repository; they are not copies.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/index.html website/404.html website/features website/documentation website/faq website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
cp ../caffoot-website-public/assets/favicon.ico ../caffoot-website-public/favicon.ico
```

Set the renderer’s public guide revision only after confirming the approved guide snapshot and verified publication. For private offline review use `--private-preview`, keep indexing disabled across the output, and do not deploy it. Review the public output, including links, images and privacy controls, and run `node --test website/test_privacy_runtime.cjs` if consent behaviour changes. Keep `sitemap.xml`, `llms.txt` and the approved analytics route/event list current when public addresses change. Never serve the repository source, template, scripts or private configuration.

## Publishing Updates

Obtain the owner’s approval before merging or deploying. Analytics activation requires separate approval. Keep a private copy of the last known-good public files, the approved live analytics settings and matching Privacy Notice and preference-panel wording. Record the source revision being published. Use the existing hosting arrangement; do not copy repository source, private settings backups or old hosted documentation into the public directory.

Before publishing, check permissions on the fresh public output and on the deployed copy. Set public files to `0644` and public directories to `0755`, and verify that Nginx can read the files and traverse the directories. Apply these permissions only to the public website files and directories, never to private configuration or backups.

Keep the existing HTTPS/TLS settings, HTTPS-preserving directory redirects, approved historical redirect rules and Nginx `error_page 404 /404.html;` configuration. Do not replace the proxy configuration or reintroduce old hosted guides. The approved historical URLs go directly to their pinned GitHub documents; the current documentation keeps its clean URLs.

Keep analytics disabled in source. When analytics are authorised for production, carry forward the verified production-only settings and the matching approved active Privacy Notice and preference-panel wording together in the staged public output. Apply the settings to the current script; do not copy an old script over its current route, event or consent logic. Preserve worldwide explicit opt-in, valid Declines, renewal of consent where previous Allow is not valid, six-month choices, Do Not Track and cross-tab withdrawal. Leave bot filtering, private administration and the maximum 90-day retention unchanged. If the known-good settings or matching wording cannot be verified, stop and tell the owner. Do not silently switch an active site to the disabled source defaults or activate analytics without approval. Never commit live settings.

After publication, verify the site from outside the hosting network:

1. Check that the homepage, Installation and the other priority pages show the approved wording and release information. Check the package link, clean HTTPS URLs, canonicals, indexing directives, sitemap and `llms.txt`. A production site must not carry private-preview banners or indexing blocks.
2. Check that the Service Desk ticket-update screenshot loads and that `/favicon.ico` and `/assets/favicon.ico` both return HTTP 200 and are identical. Check that an unknown URL returns HTTP 404 with Spiky’s custom page and that its homepage link works.
3. Check that representative slashless current URLs stay on HTTPS. For each historical version, check trailing-slash, slashless and `index.html` variants against the approved direct HTTP 301 targets, and follow a bookmarked heading to GitHub. Recheck all 174 variants if the proxy or historical routing changes; otherwise retain the verified full mapping and spot-check it.
4. If analytics activation has been separately approved, verify the live notice and preferences, then use an approved human test to confirm no collection before consent, after Decline or withdrawal, or with Do Not Track enabled. Confirm an opted-in visit and an approved release-click event appear in the correct Umami site. Check bot filtering, private administration and the retention limit separately. Offline privacy tests do not prove live collection or retention.

Record the results before calling publication complete. If live analytics verification fails, disable analytics and restore the matching inactive Privacy Notice and preference-panel wording. Never restore an active configuration that could compromise consent. Report the failure to the owner and verify that no analytics requests are sent.

If another required check fails, report it to the owner and use the agreed website rollback. Restore the previous website and its matching approved analytics settings and privacy wording as a pair, except where analytics verification failed or consent cannot be assured: in that case, keep analytics disabled with the matching inactive wording. Do not change the proxy or collector as part of a website rollback.
