# Dependencies And Licences

Caffoot Lite is released under the [MIT licence](../../LICENSE). This page explains the main software and services the project uses, why they are needed and how their versions are determined. It distinguishes installed application components from tools used only to build the website or test and release the software.

## Application Runtime

The [Dockerfile](../../Dockerfile) starts from the official `python:3.12-alpine` image and adds OpenSSL and time-zone data. The application runs as a non-root user and stores its data separately in `/data`. It does not install Python packages with pip or require a Node.js server. A review of explicit imports in all 89 backend Python files at the v2.2.1 source baseline found only standard-library and project-local modules. This is a source dependency review, not a complete inventory of every package in the image.

| Component | Version or constraint | Purpose | Licence and source |
| --- | --- | --- | --- |
| Python | 3.12.16 (ARM64); AMD64 patch not independently verified | HTTPS server, authentication, database access and application logic | [Python Software Foundation licence and included notices](https://docs.python.org/3.12/license.html) |
| Alpine Linux | 3.24.4 (ARM64); AMD64 distribution version and full package inventory not independently verified | Container operating system and system libraries | [Alpine packages](https://pkgs.alpinelinux.org/packages); individual packages have their own licences |
| SQLite | 3.53.4 (ARM64); `sqlite-libs` 3.53.4-r0; AMD64 version not independently verified | Persistent inventory, accounts and application data | [SQLite public domain](https://www.sqlite.org/copyright.html) |
| OpenSSL | 3.5.10-r0 in both release build logs; confirmed installed on ARM64, including libssl3 and libcrypto3 | Local TLS certificate creation; OpenSSL libraries also support encrypted connections | [OpenSSL Apache 2.0](https://www.openssl.org/source/license.html) |
| Time-zone data (tzdata) | 2026f-r0 (ARM64); AMD64 version not independently verified | Named time zones and Service Desk working-time calculations | [IANA time-zone database](https://www.iana.org/time-zones/tz-link), public-domain upstream data/code with package-specific notices |

The v2.2.1 [release build log](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46912977148/job/143586019452) identifies source revision `b4eca7245ed958d8b59d42ad5efdddee8a18c4dc`. Both platform builds resolved the base image index `sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89`, installed OpenSSL 3.5.10-r0 and upgraded libssl3 and libcrypto3 to 3.5.10-r0. The build reported 39 Alpine packages on each platform. The published image index digest recorded by the build is `sha256:4893f1583657e2f5c249abfde36648d43a520be0fab7f4f9c6c0bb2cfb05d007`. These build-log observations establish the OpenSSL package changes for both platforms. On 2 December 2026, the product owner inspected the published image with that same index digest on a Raspberry Pi (ARM64), using a temporary read-only container with no network access or application data mounted. Python reported 3.12.16, its sqlite3 module reported SQLite 3.53.4, `/etc/alpine-release` reported 3.24.4, and the installed package list reported `sqlite-libs` 3.53.4-r0, `tzdata` 2026f-r0 and OpenSSL, libssl3 and libcrypto3 3.5.10-r0. The AMD64 image has not been independently inspected, and this is not a complete package inventory. The base tag and Alpine package selections are not pinned to those exact versions in the Dockerfile, so a later rebuild may resolve different patches.

## Browser Components

The application uses HTML, CSS and JavaScript without a frontend framework server or npm runtime installation.

| Component | Version or source | Purpose | Licence |
| --- | --- | --- | --- |
| Tailwind CSS | 3.4.17; local CSS banners in `assets/tailwind.css` and `interface/styles/utilities.css` | Interface styling | [MIT](../../licenses/TAILWIND-CSS-3.4.17.txt) |
| QRCode.js | Local script; code matches [upstream revision 04f46c6](https://github.com/davidshimjs/qrcodejs/blob/04f46c6a0708418cb7b96fc563eacae0fbf77674/qrcode.min.js) apart from the local licence notice and surrounding whitespace; no separate release number established | Generates authenticator enrolment QR codes locally | [MIT](../../licenses/qrcodejs-MIT.txt) |
| Font Awesome Free | 6.4.0, loaded from cdnjs by the inventory page | Interface icons | [CC BY 4.0 icons, SIL OFL 1.1 fonts and MIT code](../../licenses/FONT-AWESOME-6.4.0.txt) |
| Inter | Loaded from Google Fonts by the inventory and setup pages; exact font release not pinned | Typography | [SIL Open Font Licence 1.1](https://github.com/rsms/inter/blob/master/LICENSE.txt) |

The Font Awesome and Inter requests go to external browser resource providers. They are not application database or account services. The local QR code script does not require an external QR service. Do not describe the application as entirely offline while these external presentation references remain.

## Installation And Optional Services

Docker Engine and the Compose plugin, or Portainer with Docker, are host-side deployment requirements, not libraries shipped in Caffoot Lite. Follow the [installation guide](../../INSTALLATION.md). Docker Engine and Compose have upstream Apache 2.0 projects ([Engine](https://github.com/moby/moby), [Compose](https://github.com/docker/compose)); Portainer is a separate product with edition-specific terms ([Portainer](https://www.portainer.io/)). The user's chosen host versions are not pinned here.

An administrator may configure an external SMTP mail service for verification, account security messages and Service Desk notifications. The application uses Python's standard-library SMTP and TLS support, not an installed third-party mail package. The selected mail service has its own configuration, version and terms.

The public website optionally uses a separately operated self-hosted Umami analytics service. It is not an application dependency. Website analytics are disabled in source and only operate with separately authorised live configuration and valid visitor consent; the deployed service version is not established by this repository. See the [website maintenance instructions](../../website/README.md) and [privacy notice](https://caffoot.co.uk/privacy/).

## Build, Test And Maintenance Tools

These tools are used by maintainers and GitHub Actions, not installed as Caffoot Lite application dependencies.

| Tool | Configured version | Purpose | Licence and source |
| --- | --- | --- | --- |
| Python | 3.12 in application CI | Backend tests and release verification | [PSF licence](https://docs.python.org/3.12/license.html) |
| Node.js | 24 series in browser CI | Runs JavaScript browser tests | [MIT and bundled notices](https://github.com/nodejs/node/blob/v24.0.0/LICENSE) |
| Playwright | 1.56.1 (Chromium) and 1.62.1 (Firefox and WebKit), with matching Noble browser-test images | Chromium, Firefox and WebKit testing | [Apache 2.0](https://github.com/microsoft/playwright) |
| axe-core | 4.14.0 | Automated accessibility checks | [MPL 2.0](https://github.com/dequelabs/axe-core) |
| Gitleaks | 8.24.3 container | Git history secret scanning | [MIT](https://github.com/gitleaks/gitleaks) |
| markdown-it-py | 4.3.0 | Renders versioned Markdown guides for the static website | [MIT](https://pypi.org/project/markdown-it-py/) |
| mdurl | 0.1.2; transitive dependency of markdown-it-py, explicitly pinned | Markdown URL handling | [MIT](https://github.com/executablebooks/mdurl) |

The existing [workflows](../../.github/workflows/) also use GitHub-hosted runners, checkout v4, setup-python v5, setup-node v4, upload-artifact v4 and Docker's QEMU v3, Buildx v3, login v3 and build-push v6 Actions. These are workflow action references, not exact tool or runner package versions. Their source and licence terms are maintained by [GitHub Actions](https://github.com/actions) and [Docker](https://github.com/docker). Browser binaries, Node's transitive npm packages, the CI runner operating systems and Docker build tools have their own dependencies and licences; this table does not enumerate them. The two website Python wheels are pinned with hashes in [website/requirements.txt](../../website/requirements.txt) and are not served as website content.

## Maintenance And Security

Keep the declared versions, upstream sources and licence notices accurate when an agreed change updates a dependency. Review upstream security advisories and release notes, assess the impact on Caffoot Lite, and use the existing review, testing and release procedures. Do not change dependencies or weaken safeguards merely to make an inventory easier to maintain. Report possible security weaknesses through [SECURITY.md](../../SECURITY.md).

A release-specific software bill of materials (SBOM) would list the contents of each actual published image, including inherited and transitive packages. The existing Docker Buildx release tooling can support SBOM attestations in principle, but completeness and attachment to both published platforms have not been verified here. No new SBOM tooling is introduced. The remaining AMD64 package versions, full package inventories and any future SBOM approach require verification against the published image digests rather than guesses based on current upstream tags.
