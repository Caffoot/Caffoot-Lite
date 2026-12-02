# Website Content

Caffoot Lite is the authoritative source of product facts, version-specific instructions, release information and approved screenshots used by the Caffoot website. Maintain website-facing content alongside the applicable application release. Do not duplicate product facts in the website templates.

## Versioned Content

Each release has its own directory, for example `v2.2/`. Preserve previous versions and their instructions. The initial contract uses four JSON documents:

| File | Responsibility |
| --- | --- |
| `release.json` | Product identity, release status, approved links, platforms, limitations, official stack reference and supported feature IDs. |
| `homepage.json` | Homepage and shared navigation/footer copy, SEO metadata, installation information, FAQ and legacy backup view. |
| `features.json` | Feature-page summaries and detailed explanations, guide references and the approved image catalogue. |
| `documentation.json` | Documentation landing, versions, ordered categories, guide metadata and canonical route mapping. |

Each object includes `schemaVersion` (initially integer 1) and `version` (such as `"2.2"`). Use stable identifiers and ordered presentation lists. Keep plain text and constrained Markdown; do not embed executable or raw HTML in JSON. Resolve references to approved content rather than duplicating release details or guide bodies. The maintained version-specific Markdown guides, genuine approved screenshot originals and official version-specific configuration remain authoritative by reference.

Read the [v2.2.1 guide index](../how-tos/features-and-instructions/v2.2.1/README.md) for the current release and the [v2.2 guide index](../how-tos/features-and-instructions/v2.2/README.md) for the previous release. Each guide keeps its own website address.

## Maintaining Content

1. Start from the approved target-version source and its actual verified behaviour. Use clear British English, consistent product terminology, Title Case headings and labels, and natural sentence case prose. Explain prerequisites, limitations and relevant permissions accurately.
2. Review affected text, links, screenshots, captions and metadata when a product fact or procedure changes. Reuse the authoritative guide body rather than copying it into JSON. Preserve original image provenance, approved usage and historical evidence.
3. Keep candidate content marked draft. While a release is unreleased, its public release URL is null, and its installation stack or download must not be offered as publicly available. Never use private review image names, credentials, private addresses or development-only instructions as public installation guidance.
4. Review the content change in a scoped pull request. Build from the reviewed repository revision. Do not overwrite prior version directories or silently modify published release guidance.

## Synchronisation And Publication

The [website build instructions](../../website/README.md) explain how to generate the static website from one clean checkout. The build reads these JSON files, existing guides and approved screenshots directly. It checks content and links, preserves the approved design, and writes only public website files to a new directory outside the repository. Invalid inputs stop the build.

Only approved public-safe output may be served. Do not publish repository working instructions, development evidence directories, private manifests, test artefacts or credentials. Keep draft content private until publication. The public site remains on its published version until the new application release has actually been verified and the final generated website has received separate merge and manual deployment approval.

The application executable, dependencies, configuration and data are outside this content maintenance scope. Building the website does not grant authority to alter application behaviour, merge branches, deploy software or activate analytics.
