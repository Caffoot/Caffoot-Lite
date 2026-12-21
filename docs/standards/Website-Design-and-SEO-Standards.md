# Website Design And SEO Standards

Reuse successful shared patterns for new or changed public components. These are CSS pixels; allow at most 1 px rounding for geometry, not for accessibility minimums or contrast. Do not retrofit historical pages.

## Typography

Inter with the existing system fallback; normal body 16/28 px at weight 400; optional lead 17–18 px at approximately 1.75 line height. H1 weight 700: Home 76/82 desktop, 36/39 phone; feature 66/73 and 38/42; guide/FAQ 52/59 and 32/36. Feature H2 36/43 and 25/30; FAQ H2 28/35. Retain heading families and responsive interpolation, with action labels at 650–750. Shorten labels before shrinking type; don’t fix exact line breaks.

## Widths And Gutters

Header/Home wrapper cap 1160 px (1108 px observed inner width); feature frame 1140 px (840 px content, 40 px gap, 260 px sidebar). Reading gutters: 26 px at tablet widths, 20 px at 381–760, 16 px at 380 and below. Long prose target 780 px; no need to shrink the existing readable 788 px guide. Figures, code and tables may use the wider article. Do not run tablet prose to screen edges.

## Spacing, Cards And Buttons

Section vertical spacing 50 px desktop/tablet, 36 px phone. Home feature cards: 24 px grid gap, 18 px radius, 1 px border, padding 22/24/25 top/horizontal/bottom; 19 px on phones. Narrow gaps 16–24 px by component. FAQ: 12 px radius, 1 px border, 18 × 20 px padding, 12 px row gaps. Sidebar: 16 px radius, 24 × 20 px padding. Desktop header CTA about 46.5 px high, 11 × 17 px padding, 11 px radius; hero CTA 50–52 px, 15 × 22 px padding. Primary touch actions and Menu: at least 44 px activation height. No forced card heights or clipped content.

## Header, Breakpoints And Accessibility

Reuse the single-row 84 px header, 51 × 51 px logo, 12 px brand gap and existing 26 px intermediate header inset. Menu at 1100 px and below. Home feature cards: two columns above 760, one at or below 760. Feature article/sidebar: single stream at 700 and below. Preserve focus visibility, reading order, anchor offset beneath sticky navigation, reduced-motion support and non-colour cues. Retain navy #142232, orange #F47B20, dark CTA ink #172331 and existing warm neutrals #F6F4EF, #F8F6F0 and white. Dark ink on orange measures 5.83:1; do not replace it with white (2.73:1). Apply WCAG 2.2 AA contrast where relevant: 4.5:1 normal text; 3:1 qualifying large text and applicable non-text cues. Keep applicable target-size and spacing requirements.

## Website Copy And Capitalisation

Follow the approved writing guide: the [AGENTS.md documentation writing requirements](../../AGENTS.md#documentation) and [Coding and Naming Conventions: User-Facing UI Text](Coding-and-Naming-Conventions.md#user-facing-ui-text). Apply plain British English and consistent product terminology across Home, all Features, FAQs, About, Installation and Documentation, including shared navigation, buttons, headings and metadata. Use Title Case for headings, navigation and controls, and sentence case for paragraphs, instructions, explanatory text and FAQ questions even when they act as disclosure labels. Apply the same distinction to titles and meta descriptions where appropriate. Keep exact control names, brand names, acronyms, approved wording/metadata and documented exceptions; leave commands and historical wording intact. This applies the existing rules, not a separate house style.

## Image Delivery

Keep all approved originals, screenshot provenance, existing bookmarks and social-image defaults. Use descriptive, lower-case, hyphen-separated delivery filenames without issue numbers, commits, version numbers or temporary development labels. Use a consistent stem for the original and responsive WebP variants. Preserve version-specific asset directories, historical evidence and published image links; recheck every reference after an approved rename. Write accurate British English alternative text that describes meaningful visible content; do not repeat filenames or add keywords artificially. Optimise delivery copies from verified originals. Start with the header logo and lazy-loaded portraits. Use 52/104/156 px logo candidates, ~480/960 px portraits without upscaling, and ~480/840/1440 px screenshots only where the layout and the display’s pixel density need them. Reserve dimensions, use responsive sizes and useful alt text, load the first meaningful hero image eagerly and below-fold images lazily. Keep transparency and small UI text legible.

## Image Targets And Evidence

Diagnostic goals: approximately 80 kB logo, 180 kB per portrait at common sizes, 300 kB for a typical feature screenshot. These are optimisation targets, not mandatory limits. Compare bytes and same-view sharpness, colour, transparency and crop; accept a larger copy where required for legibility or fidelity. Preserve the supplied Colin image as the source; if optimised, use a faithful delivery copy. No new dependency without separate approval.

## Feature Page Layout
Use the existing feature layout for all nine feature pages. Put the genuine overview screenshot below the introduction, then a second genuine screenshot next to the section it illustrates. Use the shared Get Caffoot Lite and View Documentation actions and descriptive links to the relevant guides. Use approved typography, spacing and responsive behaviour. Capture the accepted application with fictional data and record the exact source and capture conditions. Use the same rack for its front and rear views. Check all public-facing images including responsive sources, not just feature pages.

## Shared Components And Release Metadata

Reuse the renderer's shared header and footer and the existing local responsive scripts and styles. Keep component order, focus behaviour, no-JavaScript navigation, privacy controls and the standalone 404 unchanged when consolidating equivalent code. Generate current application release facts from the renderer's accepted release input; do not derive them from a development target. Use the [independent website version](../../website/README.md#website-version) for the footer, verified package and dedicated website release title. Keep historical links, guide pins and screenshot provenance independent of both version inputs.

## Permanent URLs And Documentation
Use descriptive, version-independent public URLs and trailing slashes. Render only the current release on the website and link to historical version-specific documentation on GitHub from Previous Versions. Keep the Documentation Centre at `/documentation/` as the canonical destination. Keep `/documentation/guides/` as a compatibility page that points canonically to the Documentation Centre. Keep it out of the sitemap and machine-readable canonical list. Preserve published links, old fragments and application Help destinations; keep ordinary links usable without JavaScript. Check coverage of all guides, old fragments and compatibility destinations against the current and historical package.

## Documentation Writing

Follow the [Documentation Writing Standard in AGENTS.md](../../AGENTS.md#documentation-writing-standard). It applies to public instructions and does not override release-accurate behaviour or the existing safeguards.

## How The Four Standards Fit Together

Application UI Standards govern the application and remain unchanged. Website Design Standards govern public layout, interactions and assets. Documentation Writing Standards govern instructions. SEO Standards govern public metadata and discoverability, within the Website Design Standard. None overrides safeguards, historical records, existing URLs, approved indexing policies or release automation.

## Content And Search Intent

Write for people in plain British English for an international audience. Research the words people actually use, but prioritise their intent, practical outcomes, relevance and release accuracy ahead of search volume. Use terms naturally and avoid stuffing, misleading claims or adding copy merely to meet a target. Follow the agreed capitalisation and preserve exact control names and approved exceptions.

Use these editorial guides, not quotas: Home 600–1,000 words; each feature approximately 500–700; Get Caffoot Lite 200–400; About 400–600; FAQs 800–1,500. Technical documentation takes the space needed to explain the task and its safeguards. Prefer short, direct answers to repetition. Place detailed commands in their authoritative guides rather than duplicating them elsewhere.

Record keyword evidence alongside editorial decisions; distinguish local estimates from measured visits or global demand. Review available Search Console and OpenSEO findings without overstating coverage or spending credits without approval. Aim for no avoidable findings. Retain important terms and accurate claims if a character-count warning is only editorial.

## SEO Standards

One unique, non-empty title and description per indexable page. Aim for 50–60 title characters and 70–160 description characters, where that serves readability and accuracy. Match HTML, Open Graph and Twitter/X title and description text; align the main heading with the page’s purpose. Use one descriptive H1 on each page. Use the primary search term in the H1 and opening paragraph wherever natural and accurate. Use relevant secondary terms in H2 and H3 headings where useful. Keep headings in order, links descriptive and keywords natural, without density targets. Validate metadata across the entire generated website before publication. Keep latest-guide titles permanent and versions in release or historical contexts where they matter. Preserve canonicals, redirects, structured data and approved index controls. Treat character counts as editorial prompts only: see Google’s guidance on [title links](https://developers.google.com/search/docs/appearance/title-link) and [snippets](https://developers.google.com/search/docs/appearance/snippet).



### IndexNow Verification And Submission

- Keep the approved public IndexNow verification file in `website/`. The renderer copies it to the generated website root. Before publication, check that the build contains the exact approved filename and bytes, with no extra whitespace or trailing newline. Do not add the verification file to the sitemap or to the URL submission list.
- After successful, separately authorised publication and website deployment, fetch the file from its exact public HTTPS root URL. Confirm HTTP 200 and a byte-for-byte match with the approved source, then confirm key verification in the existing OpenSEO integration. If the file is missing, redirected or wrong, stop and resolve verification before submitting URLs.
- Once the live website and key have been verified, use the existing OpenSEO integration to submit only the public URLs added, changed, redirected or removed by that release. Submit each affected URL once, using the address that changed for a redirect or removal. Do not submit unchanged URLs, the whole sitemap, preview URLs or the key URL. Use the existing no-credit process; no automated workflow is authorised. Record the submitted URLs and result in the release test record. Submission notifies participating search engines; it does not confirm indexing. After live verification, review the existing OpenSEO monitoring list and register genuinely new priority URLs only where supported and authorised. An OpenSEO curated key page, Search Console sitemap discovery and verified indexing are distinct.

## Verification And Acceptance

- **Technical verification (Colin, or Alan when Colin is unavailable):** reuse the renderer, privacy, documentation, security and release checks. Measure responsive components at 1440, 1024, 768, 390 and 320 CSS px and either side of 1100, 760, 700 and 380 CSS px. Check navigation name and expanded state, Escape and focus return, meaningful targets, page overflow, loaded assets, route and fragment integrity, the installation selector, shared commands, copy controls and documentation/FAQ search results. Verify matching canonical, sitemap and llms.txt routes, metadata parity, valid structured data, historical destinations and preview indexing. Confirm the exact approved analytics routes and consented page views. Verify the GitHub repository click event only if the approved public pages explicitly enable it. When no links are marked for that event, verify that repository links do not send it. Release and download links must not send events. Confirm no localhost requests, even with Allow Analytics and the approved production configuration. Use the approved Website Publish checks for the generated HTML, internal links, metadata and exact public ZIP. Further automated checks, dependencies or workflow changes require separate approval.
- **Independent documentation and visual review (Dave):** check how first-time visitors find their way to installation, backup, upgrade, recovery and priority guide tasks. Review visual hierarchy, screenshot fidelity, copy, British English, terminology and capitalisation across visible content and metadata. Check ordinary browser compatibility and keyboard navigation. Record browser, viewport, results and limitations. Actual browser page zoom and reflow testing and VoiceOver screen reader testing are not mandatory acceptance requirements for Caffoot Lite or its website, in any release. Do not add them to required test lists or treat their absence as a blocker. Safari is ordinary browser compatibility testing, not a separate acceptance gate. Retain approved responsive viewport, keyboard, contrast and other existing checks.
- **Alan** provides technical oversight and release assurance. **Steve** gives visual acceptance and final approval. Keep outstanding mandatory checks open, regardless of which contributor is available. Keep verification of a prepared package separate from live HTTPS, redirect, indexing and analytics checks after separately authorised deployment.

The website should inspire users to try Caffoot Lite. The application should convince them to stay.
