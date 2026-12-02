# Caffoot Lite Website

The website is built from the same repository as the application. Its text, user guides, installation examples and approved screenshots come from [docs](../docs/). This folder contains only the website templates, branding assets, privacy controls and build code. The templates are inputs, not finished pages.

## Build The Website

Use a clean Git checkout containing the published v2.2.1 tag and current documentation. Python 3.10 or later is required. From the repository root:

```sh
python3 -m venv ../caffoot-website-venv
../caffoot-website-venv/bin/python -m pip install --require-hashes --only-binary=:all: -r website/tools/website-sync/requirements.txt
../caffoot-website-venv/bin/python -B website/tools/website-sync/build.py --output ../caffoot-website-public
```

Choose a new output directory for each build. The build checks the published release, installation stack, content, screenshot hashes, guide links, page inventory and privacy controls before writing the 71 static pages and their assets. It also generates the sitemap and llms.txt. It does not change the application or deploy anything.

Review the generated site before publishing it. Only the contents of the output directory belong on the web server. Do not upload this source folder.

## Check The Build Code

The existing focused tests cover input handling, guide conversion, screenshot checks and consent behaviour. From the repository root, use the same Python environment and Node.js (for the consent tests):

```sh
../caffoot-website-venv/bin/python -B -m unittest discover -s website/tools/website-sync -p 'test_*.py'
node --test website/tools/website-sync/test_privacy_runtime.cjs
```

## Updating Content

Update product text and versioned information in [docs/website-content](../docs/website-content/README.md), instructions in the appropriate versioned guide, and screenshots in their existing approved locations. The two image mapping files in the build folder preserve approved historical screenshot addresses and checksums. They do not contain copies of the images. Older v2.2 guides and their addresses remain available.

## Privacy And Deployment

The generated site has optional analytics disabled by default. Keep the separately approved live consent settings, analytics configuration and accurate privacy notice when preparing a deployment. Do not store live configuration in this repository. Obtain the owner's approval before publishing through the existing hosting arrangement. See the root [working instructions](../AGENTS.md) and [contribution guide](../CONTRIBUTING.md).
