# Caffoot Lite v2.3.0: Colour Contrast Verification

**Scope:** This record covers sampled application colour contrast in the unreleased v2.3.0 candidate. All 18 follow-up live correction groups passed their targeted rendered checks. The dormant Planned status was assessed by calculation only. This is not a full WCAG compliance assessment, and functional browser results are separate.

## Baseline and Method

The original audit recorded 238 snapshots, 119 per theme, using Playwright 1.56.1, Chromium 155.0.8059.79 and axe-core 4.14.0. It used disposable fixtures and a desktop viewport of 1440 × 950. The audit used axe’s text-contrast rule and inspected computed styles on rendered elements, including representative placeholders, enabled control boundaries, focus, hover and selected states.

The audit found low-contrast secondary text and control boundaries in Light Mode and missing theme-specific treatments in Dark Mode. The corrections reused existing palette colours and shared styles for secondary text, enabled control borders, placeholders, and warning and success text. Dark Mode fixes also covered selected states and components that retained Light Mode styling. The approach preserved existing semantic colours and did not redesign the controls.

The relevant [WCAG 2.2 text threshold](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) is 4.5:1 for normal text and 3:1 for qualifying large text. The [non-text threshold](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) is 3:1 against adjacent colours for visual information needed to identify enabled controls, states or meaningful graphics. A calculation on two named solid colours does not verify the colours actually painted by the browser. Incomplete axe results are not passes.

## Public Checkpoints

### Partial Re-audit

At [`12bc261`](https://github.com/Caffoot/Caffoot-Lite/commit/12bc261ffb95bf741dc0b1e729414a163de0f4a0), the re-audit captured 184 screenshots, including repeats. Axe-core was unavailable for this pass. Rendered inspection identified 15 remaining shared-rule failure groups.

### Shared-rule Corrections

At [`0dc5f3b`](https://github.com/Caffoot/Caffoot-Lite/commit/0dc5f3b6be7ede3cd17487443233300fc4e241d8), all 15 corrected groups passed targeted rendered verification. Values are contrast ratios to 1.

| Theme | Group | Before | After |
| --- | --- | ---: | ---: |
| Light | Device eyebrow | 3.537939 | 5.341 |
| Light | Device subtitle | 3.764251 | 5.735 |
| Light | Inactive Device tabs | 3.176566 | 5.735 |
| Light | Device panel paragraphs | 3.549610 | 5.735 |
| Light | Device field hints | 3.320691 | 5.735 |
| Light | Checkbox hints | 3.545707 | 5.735 |
| Light | IPAM explanation | 3.982288 | 5.381 |
| Light | IPAM notes | 3.251669 | 5.735 |
| Light | Rack descriptions | 3.925115 | 5.735 |
| Light | Rack information | 3.869956 | 5.377 |
| Light | Staff Optional label | 2.900362 | 5.735 |
| Light | Optional Features descriptions | 3.810852 | 5.735 |
| Light | Recovery feedback | 3.331980 | 5.735 |
| Dark | Rack eyebrow | 3.944622 | 7.455 |
| Dark | Service Desk required markers | 2.284308 | 7.455 |

The 110 axe scans (55 per theme) returned one Light Mode violation and no Dark Mode violations, with 157 Light Mode and 106 Dark Mode incomplete node results, including repeated elements. A further 56 rendered element comparisons confirmed preservation of sampled selected, warning, error and rack-face treatments. Three additional live text findings were identified.

### Final Live Text Corrections

At [`4f3d8fc`](https://github.com/Caffoot/Caffoot-Lite/commit/4f3d8fc103f6887149325da445d2a0188480b457), the three additional findings passed targeted rendered verification:

| Element | Light before | Light after | Dark |
| --- | ---: | ---: | ---: |
| Disabled status | 3.10 | 5.150 | 5.844 |
| Header account initial | 4.016 | 4.954 | 5.844 |
| Rack specification warning | 4.488 | 5.043 | 8.817 |

Four targeted axe scans reported zero violations and zero incomplete results for the affected live content. Dark Mode treatments and the Enabled status treatment remained unchanged. This targeted result does not resolve all incomplete results from the wider scan.

### Dormant Planned Status: Calculation Only

A temporary diagnostic found that the dormant Planned status measured 4.474:1 in Light Mode. The current renderer does not emit this status. At [`3b2b79f`](https://github.com/Caffoot/Caffoot-Lite/commit/3b2b79fc7c654dbc1ceaeb57d05371090618fad0) the Light Mode warning-text fallback in the Planned rule was changed to the existing `#ad5010` colour. The calculated result is 4.893:1 against `#fff4dd`; there was no rendered final result for this dormant state. [Documentation](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47897838984) and [Security Checks](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47897838882) passed at this revision. Neither check measures contrast.

## Coverage Limits

- The recorded checks used Chromium and sparse fixtures. Mobile coverage was limited. Contrast was not verified in Firefox or WebKit. External fonts and CDN resources were blocked in the original environment, so it used the local font fallback and did not comprehensively cover CDN-dependent icons.
- Populated, specialist and nested states were sampled, not exhausted. Gaps include MFA enrolment, recovery-code confirmation and reset branches, security confirmation and destructive recovery/proof dialogues, DHCP editing, existing Service Desk ticket editing and conversation/history states, Stock transactions and statuses, Supplier edit/detail, nested Settings editors, and Audit details and event-badge variants. Legacy import preview was sampled without confirming replacement.
- Representative keyboard focus, hover, selected, dropdown and calendar states were checked, not every interaction. Chart labels were sampled; segment-to-segment contrast, all indicators, hover tooltips and icon states were not covered. Some gradient or background-image text and other axe-incomplete nodes remain unresolved. Hidden content, decorative items and inactive controls were outside the ordinary contrast-failure assessment.
- The separate functional regression checks establish only the behaviour exercised. The contrast results neither certify an entire section nor establish full WCAG compliance, release acceptance or publication.
