# Dependencies And Licences

[Check the runtime](#application-runtime) · [Find browser libraries](#browser-components) · [Check optional services](#installation-and-optional-services) · [Find development tools](#build-test-and-maintenance-tools)

Caffoot Lite is released under the [MIT licence](../../LICENSE). This page explains the main software and services the project uses, why they are needed and how their versions are determined. It distinguishes installed application components from tools used only to build the website or test and release the software.

## Application Runtime

The [published v2.3.4 build](https://github.com/Caffoot/Caffoot-Lite/actions/runs/53196632433) produced [image index](https://github.com/Caffoot/Caffoot-Lite/pkgs/container/caffoot-lite) `sha256:708b8bc540dd2a16e44aed8faa995091f4f1fbd0c17ec89c6ee43bb437e9ade3` from `c7a59e9de4a2992606f550cc30d6701b0ac42d0c`, for Linux AMD64 and ARM64. [Independent anonymous full-image pulls](https://github.com/Caffoot/Caffoot-Lite/pull/640#issuecomment-8290864465) verified both platforms, manifest and configuration digests, layer identities and exact embedded source revision. [Alan reviewed the evidence](https://github.com/Caffoot/Caffoot-Lite/pull/640#issuecomment-8290894120). Direct runtime package inspection remains outstanding; this is not a package inventory or SBOM.

The [published v2.3.3 build](https://github.com/Caffoot/Caffoot-Lite/actions/runs/51343407426) produced [image index](https://github.com/Caffoot/Caffoot-Lite/pkgs/container/caffoot-lite) `sha256:8ab1ec08cd01efa1c0f187e10ec64321556d92e07e1c0ce1e67082a715d396ec` from `eb17bc1d2029c1a37d1e59c9efce7b0287a301fb`, with Linux AMD64 and ARM64 images. Anonymous manifest access passed during publication on 23 December 2026 ([publication job](https://github.com/Caffoot/Caffoot-Lite/actions/runs/51343407426/job/158639814769)). [Subsequent anonymous full-image pulls](https://github.com/Caffoot/Caffoot-Lite/pull/634#issuecomment-7995903939) passed on both architectures, with all layers checked and embedded revision labels matching the published source. Direct runtime package inspection remains outstanding; this evidence is not a package inventory or SBOM.

The [published v2.3.2 build](https://github.com/Caffoot/Caffoot-Lite/actions/runs/49789019029) produced [image index](https://github.com/Caffoot/Caffoot-Lite/pkgs/container/caffoot-lite) `sha256:6f7be7affec5a006ca23222cae8a1ff73c430e80526f60cc999a07648b05cfba` with Linux AMD64 and ARM64 images. Anonymous registry access to the index was verified on 17 December 2026. The index confirms availability and platform metadata, not exact runtime package versions or a complete inventory.

The [published v2.3.1 build](https://github.com/Caffoot/Caffoot-Lite/actions/runs/48577444037) verified anonymous access and AMD64 and ARM64 availability for image index `sha256:afe5e94b5618be9a559653207b51f14d88417fb404f7f551193a50f698518ff3`. The build logged OpenSSL 3.5.10-r0 and 39 Alpine packages on each architecture; that is not a complete runtime inspection, package inventory or SBOM.

The v2.3.0 published-image digest, platform-specific runtime versions and package inventory must be recorded from the exact published images when verified. The measurements below apply only to the versions named.

The published Caffoot Lite v2.2.2 image was built from [`c5ee2656fdccd849033e2f9be1a07ad2d90cabcd`](https://github.com/Caffoot/Caffoot-Lite/commit/c5ee2656fdccd849033e2f9be1a07ad2d90cabcd) in [Publish Release #561](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47376259070). Its [image index](https://github.com/Caffoot/Caffoot-Lite/pkgs/container/caffoot-lite) is `sha256:09f764f532fedc0e276b944b26c62384bb62a2068ded7dae9b63a13440774130`. Both AMD64 and ARM64 were published, and unauthenticated registry manifest access was verified.

The [Dockerfile](../../Dockerfile) starts from the official `python:3.12-alpine` image and adds OpenSSL and time-zone data. The application runs as a non-root user and stores its data separately in `/data`. It does not install Python packages with pip or require a Node.js server. A review of explicit imports in all 89 backend Python files at the v2.2.1 source baseline found only standard-library and project-local modules. This is a source dependency review, not a complete inventory of every package in the image.

### Published v2.2.2

Steve inspected the exact published ARM64 image on a Raspberry Pi on 4 December 2026. Alan reviewed the inspection output.

| Component | Verified in the published ARM64 image |
| --- | --- |
| Python | 3.12.16 |
| Alpine Linux | 3.24.4 |
| SQLite | 3.53.4 |
| `sqlite-libs` | 3.53.4-r0 |
| `openssl`, `libssl3` and `libcrypto3` | 3.5.10-r0 |
| `tzdata` | 2026f-r0 |
| Installed Alpine packages | 39 |

These inspected versions match v2.2.1. The v2.2.2 publication logs report `openssl`, `libssl3` and `libcrypto3` at 3.5.10-r0 and 39 Alpine packages on both architectures. **Direct AMD64 runtime inspection remains outstanding.** The package count is not a full inventory or an SBOM. The source base tag and Alpine packages can resolve to different versions on a later build.

### Published v2.2.1 (Historical)

| Component | Verified in published v2.2.1 (AMD64 and ARM64) | Purpose | Licence and source |
| --- | --- | --- | --- |
| Python | 3.12.16 | HTTPS server, authentication, database access and application logic | [Python Software Foundation licence and included notices](https://docs.python.org/3.12/license.html) |
| Alpine Linux | 3.24.4 | Container operating system and system libraries | [Alpine packages](https://pkgs.alpinelinux.org/packages); individual packages have their own licences |
| SQLite | 3.53.4; `sqlite-libs` 3.53.4-r0 | Persistent inventory, accounts and application data | [SQLite public domain](https://www.sqlite.org/copyright.html) |
| OpenSSL | 3.5.10-r0 for `openssl`, `libssl3` and `libcrypto3` | Local TLS certificate creation; OpenSSL libraries also support encrypted connections | [OpenSSL Apache 2.0](https://www.openssl.org/source/license.html) |
| Time-zone data (tzdata) | 2026f-r0 | Named time zones and Service Desk working-time calculations | [IANA time-zone database](https://www.iana.org/time-zones/tz-link), public-domain upstream data/code with package-specific notices |

The v2.2.1 [release build log](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46912977148/job/143586019452) identifies source revision `b4eca7245ed958d8b59d42ad5efdddee8a18c4dc`. Both platform builds resolved the base image index `sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89`, installed OpenSSL 3.5.10-r0 and upgraded libssl3 and libcrypto3 to 3.5.10-r0. The build reported 39 Alpine packages on each platform. The published image index digest is `sha256:4893f1583657e2f5c249abfde36648d43a520be0fab7f4f9c6c0bb2cfb05d007`.

Steve inspected the platform images from that exact published index on a Raspberry Pi (ARM64) on 2 December 2026 and a native Intel Docker host (AMD64) on 4 December 2026. Both inspections used temporary read-only containers without network access or mounted application data. The core runtime and package versions in the table match across both architectures. The AMD64 Alpine package inventory was obtained. On 4 December 2026 Steve supplied all 39 ARM64 installed Alpine package entries from the same published image, with architecture, image ID and index digest confirmed by read-only inspection. See the [exact package list and inspection evidence](https://github.com/Caffoot/Caffoot-Lite/pull/536#issuecomment-7414321691). The base tag and Alpine packages are not pinned to those exact versions, so a later image build can resolve different versions.

## Browser Components

The application uses HTML, CSS and JavaScript without a frontend framework server or npm runtime installation.

| Component | Version Or Source | Purpose | Licence |
| --- | --- | --- | --- |
| Tailwind CSS | 3.4.17; local CSS banners in `assets/tailwind.css` and `interface/styles/utilities.css` | Interface styling | [MIT](../../licenses/TAILWIND-CSS-3.4.17.txt) |
| QRCode.js | Local script; code matches [upstream revision 04f46c6](https://github.com/davidshimjs/qrcodejs/blob/04f46c6a0708418cb7b96fc563eacae0fbf77674/qrcode.min.js) apart from the local licence notice and surrounding whitespace; no separate release number established | Generates authenticator enrolment QR codes locally | [MIT](../../licenses/qrcodejs-MIT.txt) |
| Font Awesome Free | 6.4.0, loaded from cdnjs by the inventory page | Interface icons | [CC BY 4.0 icons, SIL OFL 1.1 fonts and MIT code](../../licenses/FONT-AWESOME-6.4.0.txt) |
| Inter | Loaded from Google Fonts by the inventory and setup pages; exact font release not pinned | Typography | [SIL Open Font Licence 1.1](https://github.com/rsms/inter/blob/master/LICENSE.txt) |

The Font Awesome and Inter requests go to external browser resource providers. They are not application database or account services. The local QR code script does not require an external QR service. Do not describe the application as entirely offline while these external font and icon requests remain.

## Installation And Optional Services

Docker Engine and the Compose plugin, or Portainer with Docker, are host-side deployment requirements, not libraries shipped in Caffoot Lite. For v2.3.4, follow the [installation guide](../how-tos/features-and-instructions/v2.3.4/Installation.md) after verifying the release image is available for your host. GitHub’s source archives are not required for installation. Docker Engine and Compose have upstream Apache 2.0 projects ([Engine](https://github.com/moby/moby), [Compose](https://github.com/docker/compose)); Portainer is a separate product with edition-specific terms ([Portainer](https://www.portainer.io/)). The user's chosen host versions are not pinned here.

An administrator may configure an external SMTP mail service for verification, account security messages and Service Desk notifications. The application uses Python's standard-library SMTP and TLS support, not an installed third-party mail package. The selected mail service has its own configuration, version and terms.

The public website optionally uses a separately operated self-hosted Umami analytics service. It is not an application dependency. The website source includes the approved production analytics configuration. Collection requires valid opt-in consent and the approved production origin; the deployed service version is not established by this repository. See the [website maintenance instructions](../../website/README.md) and [privacy notice](https://caffoot.co.uk/privacy/).

## Build, Test And Maintenance Tools

These tools are used by maintainers and GitHub Actions, not installed as Caffoot Lite application dependencies.

| Tool | Configured Version | Purpose | Licence And Source |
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

A release-specific software bill of materials (SBOM) would list the contents of each actual published image, including inherited and transitive packages. The existing Docker Buildx release tooling can support SBOM attestations in principle, but completeness and attachment to both published platforms have not been verified here. No new SBOM tooling is introduced. The v2.2.1 Alpine inventories for both platforms are not complete SBOMs. Complete SBOM verification remains unverified and formal SBOM work is deferred by Steve. Record future results against the exact image digests, not current upstream tags.
