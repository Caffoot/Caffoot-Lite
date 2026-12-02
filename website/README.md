# Caffoot Lite Website

This folder contains the source for [caffoot.co.uk](https://caffoot.co.uk). It is maintained as part of Caffoot Lite, not as a separate product.

## Updating The Website

Update product information in [docs/website-content](../docs/website-content/README.md) and use the existing versioned guides and approved screenshots in `docs/`. Keep earlier guide addresses working. The website templates and branding are held here; the documentation and screenshots are not duplicated.

## Building The Website

For maintainers, use a clean checkout with the published v2.2.1 tag and a Python 3.10 or later environment containing the [required packages](tools/website-sync/requirements.txt). Run from the repository root:

```sh
python -B website/tools/website-sync/build.py --output ../caffoot-website-public
```

Choose a new output directory each time. The build checks content, links and approved images and generates the static pages and discovery files. If the build code changes, run its existing Python and Node.js tests before publishing.

## Publishing Updates

Review the generated website and obtain the owner's approval. Publish only the generated files through the existing hosting arrangement. Preserve the live analytics consent settings and privacy notice; generated analytics are disabled by default. Never commit live analytics configuration or upload this source folder.
