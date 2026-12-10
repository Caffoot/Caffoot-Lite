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

Apply the same approved design principles, terminology and labels throughout the light and dark interfaces.

## Everyday Tasks And Error Feedback

Steve approved these principles under [#576](https://github.com/Caffoot/Caffoot-Lite/issues/576#issuecomment-7596738559). Apply them within each specifically approved change; they do not authorise a global redesign.

Lead with the everyday task. Show essential fields before optional specialist details, use current-purpose wording and reuse existing working controls. Distinguish an organisational Network Group from a containing CIDR IP Address Block and from actual address allocation.

Give each validation error a clear action beside the correct field, with a text cue and accessible association. On attempted Save, focus the first invalid field in reading order and reveal its section. Keep entered values. Use one useful summary for several errors or a failure without a specific field; do not repeat field messages in a toast. Keep meaningful permission, conflict, retry and unexpected-failure feedback, unobtrusive success notices and genuine destructive/security/privacy/integrity/recovery confirmations. Verify focus and contrast in both themes and affected viewport sizes.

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
