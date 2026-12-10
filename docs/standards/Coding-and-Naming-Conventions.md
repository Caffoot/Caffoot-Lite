# Coding And Naming Conventions

## In Simple Terms

A contributor should be able to search for an identifier and understand what it does. **Meaningful names, consistent UI wording and accurate documentation are mandatory contribution standards for all future Caffoot Lite development**, whether a change comes from the product team or the community. See [CONTRIBUTING.md](../../CONTRIBUTING.md) and the [source-pinned Function Index](../technical-details/Function-Index.md).

The patterns below describe the maintained Docker/SQLite source. See [Development Status](../development-guide/Development-Status.md) for version information and release evidence. Existing historical names are not endorsements of opaque or version-based naming. **Clarity and maintainability are valid reasons to rename code** during approved work.

## JavaScript And HTML

| Kind | Naming rule | Examples |
| --- | --- | --- |
| Functions | Descriptive lower `camelCase`; prefer action + domain noun | `getDeviceById`, `renderDevicesHTML`, `validateRackPlacement` |
| Reading and display | `get…` / `render…`; distinguish data access from markup | `getDeviceById`, `renderDevicesHTML` |
| Checking and planning | `validate…` / `plan…` before applying changes | `validateRackPlacement` |
| Changing state | `save…` / `apply…`; make side effects clear | `applyAllowedControls` |
| Variables | Descriptive lower `camelCase` | `activeSettingsSection`, `selectedRackId` |
| Constants | Established `UPPER_SNAKE_CASE` for shared immutable configuration | `STORAGE_KEY` (historical example) |
| HTML IDs and action hooks | Descriptive semantic `kebab-case`; match all event consumers | `device-detail-panel`, `data-action` |
| CSS classes | Descriptive semantic `kebab-case` naming component and purpose | `rack-accessory-item`, `rack-accessory-port` |

Avoid placeholders such as `phase3Thing`, `tempHandler2`, `newFeature` or version labels masquerading as explanations. Some current functions and hooks still contain historical `next` or `v13` prefixes. Review these deliberately during approved clean-up; replace them consistently, including callers, DOM selectors, tests and docs.

## Python

Use descriptive `snake_case` for functions, variables and module names, `PascalCase` for classes and exceptions, and `UPPER_SNAKE_CASE` for constants. Existing examples: `initialise_database`, `reconstruct_inventory`, `save_reserved_device`, `set_permission`, `SCHEMA_VERSION`, `SESSION_SECONDS`, `Handler`, `ImportDrafts`.

Follow established responsibility boundaries: `server.py` handles requests, `permissions.py` determines access, `device_saves.py` handles device writes and `schema.py` defines SQLite migrations. Avoid extra layers without an approved need.

## Repository Folder Names

Use **lowercase `kebab-case`** for new and renamed repository directories: descriptive words separated by hyphens, with no spaces, apostrophes, mixed capitals or temporary development-stage labels. For example, `docs/development-guide/`, `docs/historical/release-notes/` and `docs/how-tos/features-and-instructions/`.

This directory convention is different from **Title Case in the user interface** and language-specific source naming. Keep established filenames such as `README.md`, `INSTALLATION.md` and `Dockerfile`, and keep Python modules in `snake_case`.

Before renaming a directory, review all Markdown links, GitHub issue and pull-request templates, workflow paths, application help URLs, tests and external website references. Update them together and verify that **existing published installations still work**. In the approved v2.0.3 tidy-up, `docs/how-tos/features-and-instructions/` becomes the official guide location. Published v2.0.2 installations still link to `docs/How To's/Features and Instructions/`, so all eight filenames remain there as identical version-specific compatibility notices, matching the official legacy path. Both indexes link to the v2.2 guides and link clearly to the complete v2.1 archive. The `release-documentation` check protects both locations. Removing the old path in a later release would need a separately approved plan to protect links embedded in existing installations.

## User-Facing UI Text

Use **Title Case** consistently for navigation, page headings, tabs, buttons, form labels, table headings and brief statuses: **Add User**, **Back To All Users**, **No Access**, **Read Only**, **MFA Enrolled**. Keep technical acronyms correctly capitalised: IPAM, MFA, VLAN, LDAP, SQLite. Use ordinary sentence case for help text, instructions, error details and paragraphs, prioritising readability and accessibility.

Use the same term for the same action or record across navigation, screens, notifications and guides. Use straightforward British English. In everyday screens, describe the current task rather than a development phase, former release or internal implementation. Keep useful version information, historical records and compatibility guidance where they belong.

## Application Design

**Powerful when needed, simple by default.** Design for small businesses with up to 50 employees and for home labs. These principles apply across the application and to all future development.

- Organise navigation and actions around tasks people recognise. Make the ordinary path clear from first use to completion. Put essential information and controls first; keep optional specialist details available without making everyone work through them.
- Put a clear, actionable error next to the field it concerns. Say what needs correcting, for example, “Enter a device name.” Keep the user's entries and move focus to the first invalid field when submission fails. Make errors available to assistive technology and do not rely on colour alone.
- Do not repeat the same field error in a toast or summary. A short summary can help people find multiple errors. Give a clear message and next step when a save fails for a reason that is not tied to a field. Keep success feedback unobtrusive and retain warnings or confirmations where they prevent real harm.
- Keep terminology, layout and interaction consistent and accessible in Light and Dark Mode and on smaller screens. Check complete journeys, including empty states, validation and recovery from errors, using the relevant roles. Reuse the [existing verification guidance](Testing-and-Maintenance.md#rendered-accessibility-checks).
- Preserve security, permissions, privacy, data integrity and recovery safeguards. Simplify how users encounter these controls without weakening them. Changes to accepted behaviour or workflows still require Steve's explicit approval.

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

**Keep the documentation accurate as you work.** When functions are added, deleted, moved or renamed, regenerate and review [`Function-Index.md`](../technical-details/Function-Index.md) in the **same PR**, with the correct source snapshot, function links and reference locations. The retained index has no reference counts and does not establish whether a function is used. Documentation for interfaces, components, configuration, security, user workflows and data relationships belongs in the relevant guides too; not every individual line requires an index entry.

Apply the public-facing comment standard above to source comments and docstrings. Correct stale descriptions when the source shows that a module serves live requests.

## Shared Styling And Theme States

Use semantic component and state names and existing shared classes and theme tokens. Keep specialist layout rules in their owning stylesheet. Preserve readable labels, ordinary and selected controls, hover and keyboard focus in Light and Dark Mode. Do not rely on colour alone or override the approved IPAM and rack palettes as a side effect of a shared rule. See [Rendered Accessibility Checks](Testing-and-Maintenance.md#rendered-accessibility-checks) for measurement and evidence.

## Acceptance And Review

Contributions that do not meet these standards **must not be merged** until corrected, or a strictly necessary compatibility exception is explicitly documented and approved. Apply a proportionate combination of automated checks and human review; automated naming patterns alone cannot judge descriptive quality.

Before implementing, check the current main-branch source, the relevant approved specification and tests, and the [Function And Code Reference](../technical-details/Function-and-Code-Reference.md). [#215](https://github.com/Caffoot/Caffoot-Lite/issues/215) and [#218](https://github.com/Caffoot/Caffoot-Lite/issues/218) remain important **historical** implementation records, but do not govern future releases. [Future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) are proposals, not permission to start a feature.
