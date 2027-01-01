# Coding And Naming Conventions

[Name JavaScript and HTML elements](#javascript-and-html) · [Name Python code](#python) · [Write interface text](#user-facing-ui-text) · [Check forms](#form-layout-and-responsive-behaviour) · [Update the references](#documentation-and-function-index)

## In Simple Terms

A contributor should be able to search for an identifier and understand what it does. **Meaningful names, consistent UI wording and accurate documentation are mandatory contribution standards for all future Caffoot Lite development**, whether a change comes from the product team or the community. See [CONTRIBUTING.md](../../CONTRIBUTING.md) and the [source-pinned Function Index](../technical-details/Function-Index.md).

The patterns below describe the maintained Docker/SQLite source. See [Development Status](../development-guide/Development-Status.md) for version information and release evidence. A name retained for historical reasons is not an example to copy if it obscures what the code does or merely names a release. **Clarity and maintainability are valid reasons to rename code** during approved work.

## JavaScript And HTML

| Kind | Naming Rule | Examples |
| --- | --- | --- |
| Functions | Descriptive lower `camelCase`; prefer action + domain noun | `getDeviceById`, `renderDevicesHTML`, `validateRackPlacement` |
| Reading and display | `get…` / `render…`; distinguish data access from markup | `getDeviceById`, `renderDevicesHTML` |
| Checking and planning | `validate…` / `plan…` before applying changes | `validateRackPlacement` |
| Changing state | `save…` / `apply…`; make side effects clear | `applyAllowedControls` |
| Variables | Descriptive lower `camelCase` | `activeSettingsSection`, `selectedRackId` |
| Constants | Established `UPPER_SNAKE_CASE` for shared immutable configuration | `STORAGE_KEY` (historical example) |
| HTML IDs and action hooks | Descriptive semantic `kebab-case`; keep names consistent in all code that handles their events | `device-detail-panel`, `data-action` |
| CSS classes | Descriptive semantic `kebab-case` naming component and purpose | `rack-accessory-item`, `rack-accessory-port` |

Avoid placeholders such as `phase3Thing`, `tempHandler2`, `newFeature` or version labels that do not describe what the code does. Some current functions and hooks still contain historical `next` or `v13` prefixes. Review these deliberately during approved clean-up; replace them consistently, including callers, DOM selectors, tests and docs.

## Python

Use descriptive `snake_case` for functions, variables and module names, `PascalCase` for classes and exceptions, and `UPPER_SNAKE_CASE` for constants. Existing examples: `initialise_database`, `reconstruct_inventory`, `save_reserved_device`, `set_permission`, `SCHEMA_VERSION`, `SESSION_SECONDS`, `Handler`, `ImportDrafts`.

Follow established responsibility boundaries: `server.py` handles requests, `permissions.py` determines access, `device_saves.py` handles device writes and `schema.py` defines SQLite migrations. Avoid extra layers without an approved need.

## Repository Folder Names

Use **lower-case `kebab-case`** for new and renamed repository directories: descriptive words separated by hyphens, with no spaces, apostrophes, mixed capitals or temporary development-stage labels. For example, `docs/development-guide/`, `docs/historical/release-notes/` and `docs/how-tos/features-and-instructions/`.

This directory convention is different from **Title Case in the user interface** and language-specific source naming. Keep established filenames such as `README.md`, `INSTALLATION.md` and `Dockerfile`, and keep Python modules in `snake_case`.

Before renaming a directory, review all Markdown links, GitHub issue and pull-request templates, workflow paths, application help URLs, tests and external website references. Update them together and verify that **existing published installations still work**. In the approved v2.0.3 tidy-up, `docs/how-tos/features-and-instructions/` becomes the official guide location. Published v2.0.2 installations still link to `docs/How To's/Features and Instructions/`, so all eight filenames remain there as identical version-specific compatibility notices, matching the official legacy path. Both indexes link to the v2.2 guides and link clearly to the complete v2.1 archive. The `release-documentation` check protects both locations. Removing the old path in a later release would need a separately approved plan to protect links embedded in existing installations.

## User-Facing UI Text

Use **Title Case** consistently for navigation, page headings, tabs, buttons, form labels, table headings and brief statuses: **Add User**, **Back To All Users**, **No Access**, **Read Only**, **MFA Enrolled**. Keep technical acronyms correctly capitalised: IPAM, MFA, VLAN, LDAP, SQLite. Use ordinary sentence case for help text, instructions, error details and paragraphs, prioritising readability and accessibility.

Use the same term for the same action or record across navigation, screens, notifications and guides. Use straightforward British English. In everyday screens, describe the current task rather than a development phase, former release or internal implementation. Keep useful version information, historical records and compatibility guidance where they belong.

## Application Design

**Powerful when needed, simple by default.** Design for small businesses with up to 50 employees and for home labs. Put essential information and ordinary actions first. Keep optional specialist information available without making every user work through it. Use the current task and approved vocabulary in screens, feedback and guides. Remove obsolete development wording, not useful warnings, version information or historical records.

Reuse existing controls and patterns. Preserve approved navigation, tabs, destinations, workflows and behaviour. Apply shared conventions within the agreed design; they do not authorise a redesign, a change in meaning, or a blanket resize. Agree exceptions and further changes with Steve. Preserve permissions, privacy, security, data integrity and recovery safeguards, including validation and confirmations that prevent genuine harm.

### Form Layout And Responsive Behaviour

Use these shared desktop editor widths. They are **maximums in CSS pixels**, not fixed widths or new breakpoints:

| Width | Maximum | When To Use It |
| --- | ---: | --- |
| Large | 1320px | Complex editors with related groups or tabs, such as the approved Add/Edit Device shell. |
| Standard | 1030px | Ordinary record editors, such as Supplier details or the main Service Desk ticket editor. |
| Compact | 580px | Short forms, such as Rack creation or the Add/Manage Department editor. |

Brief confirmations may be narrower. In-page forms and cards keep widths appropriate to their workspace, rather than inheriting modal caps. Preserve existing approved widths, responsive gutters, control sizing and narrower/mobile behaviour until any change is agreed. Keep a tabbed editor's shell stable where approved. Group related fields in reading and keyboard order; use space horizontally only when labels and controls fit, then reduce columns as needed. Do not squeeze long content, hide actions behind horizontal scrolling or disturb surrounding cards.

**Simplicity In Everything — Form Design.** Apply the following principles to all forms, including Add/Edit pairs and repeated entries:

- Size fields for their contents, rather than automatically giving each field the entire form width. Group related fields in compact desktop rows where their labels, values and controls remain legible. Reduce columns and stack fields as space becomes constrained.
- Put essential controls first; group optional or specialist controls in useful disclosures where appropriate. Keep concise guidance next to the relevant fields, and hide empty sections only when they contain no applicable information or action.
- Arrange repeated entries in compact, consistently aligned rows with their applicable actions. Use consistent button sizes, spacing and alignment, and the same layout for equivalent Add and Edit tasks.
- Reduce unnecessary scrolling, clicks and wasted space without sacrificing readability, access to applicable controls, functionality, validation, permissions, data protection or keyboard and responsive behaviour. Use existing shared styles and approved widths rather than inventing a new visual system.

Review existing forms against these principles using current evidence and the existing form coverage register. Record specific departures and proposed layouts for Steve’s approval before implementation. This standard governs new and changed forms; it is not blanket approval to redesign existing forms or to change their behaviour. Verify approved corrections using the existing affected layout and functional checks, including relevant conditional and repeated states, without weakening assertions or repeating unrelated valid checks.

Use consistent headings, label alignment, control heights and spacing, required/optional wording and Save/Cancel placement. Keep conditional fields near the choice that controls them. Use accurate labels for what an action actually saves or closes; avoid redundant headings and messages. Preserve readable contrast and visible focus in Light and Dark Mode, keyboard operation, logical tab order and sensible focus return. Check representative desktop and smaller viewports, the relevant roles and complete journeys, including empty, populated and error states. Reuse the [existing verification guidance](Testing-and-Maintenance.md#rendered-accessibility-checks).

### Validation And Feedback

- Show **one persistent, actionable error** beside each invalid field or related control group. Explain how to correct it in plain English. Associate the message with its control for assistive technology and do not rely on colour alone. On failed submission, select the existing tab and reveal authorised conditional fields if needed, then focus the first invalid visible control, including its interactive control where a select is enhanced.
- Preserve authorised non-sensitive draft values. Keep the error until its own cause is corrected or revalidated; do not clear it on unrelated input. Keep existing secret-handling, retention, redaction, and authentication/recovery disclosure rules. Do not retain, echo or log passwords, codes or other secrets just to preserve a draft or clarify an error.
- Do not duplicate field or group errors in a toast, footer or summary. A short overview may point users to multiple invalid fields without repeating their text. Use **one clear form-level message** for a genuine record-wide failure, such as an unsuccessful save; give an appropriate next step without disclosing restricted information. Preserve meaningful success feedback, backend validation and necessary confirmations for security or destructive actions.

## Refactoring And Compatibility

Renaming existing identifiers for contributor clarity is welcome **when the change has been approved**; it is not limited to cases where the original identifier caused a bug. However, a source-level refactor must be complete and verified. Search for dynamic references, event handlers, selectors, inline attributes, tests and documentation as well as direct function calls.

Preserve published inventory record fields such as `rackAccessories`, `ipAllocations`, `primaryIp`, `rackId`, `deviceId` and `virtualHostId` unless a separately approved compatibility plan intentionally changes their public meaning or representation. Python/SQL names such as `record_json` and `base_revision` must also remain compatible. An API payload key must match both frontend and backend, and cannot be renamed casually.

## Code Comments And Docstrings — Written For Everyone

**Source comments are public-facing documentation for the Caffoot Lite community.** Write them in clear **British English** for a reader who is learning to code or has no programming background. The intended audience is a person trying to understand the application, **not a professional developer or an AI tool**.

For comments in JavaScript, Python, HTML, CSS and other project-owned code:

- Explain **what the code does** in ordinary words. Where helpful, also explain **why it does it**, what may change and what problem it prevents.
- Use short, complete, accurate explanations and define specialist terminology when it is necessary.
- Make important security, data-protection, compatibility or unusual behaviour understandable without assuming prior knowledge.
- Avoid unexplained acronyms, dense jargon, AI-facing prompts, personal shorthand, phase/stage labels and temporary development notes.
- Do not comment on every self-explanatory statement; unnecessary comments can make code harder to understand.
- Keep comments in step with the code. Update or remove a comment when its explanation becomes inaccurate.

For example, prefer:

```javascript
// Stop another user from editing this device while someone else is saving changes.
// This prevents one person's work from accidentally replacing another person's work.
```

over a cryptic note such as `// lock CAS v2, retry handler`.

Names and comments work together: use descriptive identifiers, then use plain-language comments to clarify the behaviour or reasoning that the name alone cannot convey. Longer explanations belong in maintained guides, with clear links from the relevant code.

## Documentation And Function Index

Refer to Steve by name when describing his personal or formal Caffoot Lite responsibilities in active documentation. Follow the [repository naming convention](../../AGENTS.md); leave immutable published wording, historical evidence and unrelated references to ownership unchanged.

**Keep the documentation accurate as you work.** When functions are added, deleted, moved or renamed, regenerate and review [`Function-Index.md`](../technical-details/Function-Index.md) in the **same PR**, with the correct source snapshot, function links and reference locations. The retained index has no reference counts and does not establish whether a function is used. Documentation for interfaces, components, configuration, security, user workflows and data relationships belongs in the relevant guides too; not every individual line requires an index entry.

Apply the public-facing comment standard above to source comments and docstrings. Correct stale descriptions when the source shows that a module serves live requests.

## Shared Styling And Theme States

Use semantic component and state names and existing shared classes and theme tokens. Keep specialist layout rules in their owning stylesheet. Preserve readable labels, ordinary and selected controls, hover and keyboard focus in Light and Dark Mode. Do not rely on colour alone or override the approved IPAM and rack palettes as a side effect of a shared rule. See [Rendered Accessibility Checks](Testing-and-Maintenance.md#rendered-accessibility-checks) for measurement and evidence.

## Acceptance And Review

Use one proportionate development process. Coordinate application and documentation work in the focused issue PR targeting the authorised version-named release branch. Normally work on one issue branch at a time. Agree who owns overlapping files before making changes. Use the existing issue and its PR; link the single release test record and final release PR rather than duplicate evidence.

1. **Review & Agree.** Review the existing behaviour, affected source, data, permissions, documentation and tests. Reuse the approved specification and record only new findings, dependencies, blockers and the proposed scope. Obtain Steve's explicit implementation approval before starting. Return for approval if scope, behaviour or safeguards would change.
2. **Develop & Test.** Develop in small, coherent blocks on the authorised temporary issue branch. Update affected documentation and run proportionate checks, reusing valid evidence. **As soon as each coherent change or work block is completed, commit it AND push it to GitHub before starting the next block.** This is mandatory for all Codex tasks and applies to those developing on the authorised branch. Do not wait for the full task, final CI, handover or allowance exhaustion. A local commit alone is not a checkpoint. If a push fails, stop and report it; do not continue on an unpushed checkpoint or bypass branch protection. Do not push directly to main, include unrelated files or commit secrets.
3. **Review & Accept.** Use one coordinated technical review, applicable verification and Steve's acceptance of the exact revision. Update the existing issue or PR with the result and remaining limitations. This process does not replace mandatory documentation, security, release, native/private, recovery or other existing checks and approval gates. Merging, publication and deployment still require separate approval.

For each checkpoint, record the exact remote commit SHA, completed scope, actual test results (including pending, failed, skipped or not run), outstanding work, blockers and next step in the existing issue or PR. Before handover or approaching an allowance limit, save recoverable progress on the authorised branch and clearly identify incomplete work. Never claim that an unfinished or unverified check passed. Preserve secret scanning, permissions and branch protections throughout.

Contributions that do not meet these standards **must not be merged** until corrected, or a strictly necessary compatibility exception is explicitly documented and approved. Apply a proportionate combination of automated checks and human review; automated naming patterns alone cannot judge descriptive quality.

Before implementing, check the current main-branch source, the relevant approved specification and tests, and the [Function And Code Reference](../technical-details/Function-and-Code-Reference.md). [#215](https://github.com/Caffoot/Caffoot-Lite/issues/215) and [#218](https://github.com/Caffoot/Caffoot-Lite/issues/218) remain important **historical** implementation records, but do not govern future releases. [Future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) are proposals, not permission to start a feature.
