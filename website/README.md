# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). The homepage, feature pages, documentation landing page, FAQs and Privacy Notice are ordinary HTML. Edit them directly. CSS and JavaScript are in `assets/`. Keep the existing layout, links and privacy choices working.

The [versioned Markdown guides](../docs/how-tos/features-and-instructions/) are authoritative. `render_guides.py` converts them into the existing reading layout in `guide.html`, retaining screenshots and the existing version-specific source. Current guides use permanent `/documentation/<guide>/` addresses and the guide index is `/documentation/guides/`. Current public page links use trailing slashes rather than `index.html`. Only the current guides are rendered. Previously published v2.2 and v2.2.1 addresses use the separately approved proxy redirect mapping to their pinned GitHub versions, including slashless and index.html forms. Preserve existing clean URLs and heading aliases. [Guide navigation metadata](../docs/website-content/README.md) supplies existing guide routes, labels and categories. Feature-image links in `assets/v2.2/` point to approved original screenshots in the repository; they are not copies.

## Prepare The Public Website

For maintainers using an environment with the existing [Markdown dependency](requirements.txt), run from the repository root. Use a new directory outside the checkout:

```sh
mkdir ../caffoot-website-public
cp -RL website/index.html website/404.html website/features website/documentation website/faq website/privacy website/assets website/robots.txt website/sitemap.xml website/llms.txt ../caffoot-website-public/
python -B website/render_guides.py --output ../caffoot-website-public
```

Set the renderer’s public guide revision only after confirming the approved guide snapshot and verified publication. For private offline review use `--private-preview`, keep indexing disabled across the output, and do not deploy it. Review the public output, including links, images and privacy controls, and run `node --test website/test_privacy_runtime.cjs` if consent behaviour changes. Keep `sitemap.xml`, `llms.txt` and the approved analytics route/event list current when public addresses change. Never serve the repository source, template, scripts or private configuration.

## Publishing Updates

Obtain the owner's acceptance before merging or deploying. Publish only the prepared public files through the existing hosting arrangement. Ensure the public HTML and image files are readable by Nginx (0644). Retain the persistent Nginx `error_page 404 /404.html;` configuration and verify that an unknown URL returns HTTP 404 with the custom page. The source analytics configuration remains disabled; preserve the separately approved live consent configuration and privacy notice during the separate deployment step. Never commit live analytics settings.
