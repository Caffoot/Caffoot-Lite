# Development Status

<a id="current-boundary--30-november-2026"></a>

<a id="current-boundary--2-december-2026"></a>

<a id="v222-candidate"></a>

## Current Boundary — v2.3.3

Steve approved repository preparation for v2.3.3 (Connected Infrastructure) and [accepted repository readiness](https://github.com/Caffoot/Caffoot-Lite/pull/604#issuecomment-7813011538). v2.3.2 remains the published application and website baseline; the independent website version is v1.0.0. The v2.3.3 image and release are not yet available. Verify both before promoting or using the installation examples.

The branch starts from protected main at [`da13c00`](https://github.com/Caffoot/Caffoot-Lite/commit/da13c007cc7c19e8ea944cf3cb04a87502ca2eb3) and retains schema 37. The [v2.3.3 test record](../development-handovers/v2.3.3-Tests.md) starts empty. The [consolidated design](#v233-design--connected-infrastructure) records decisions for Alan’s review and Steve’s final approval. Application development still requires explicit approval. Update this status to published only once v2.3.3 publication has been verified. Final documentation acceptance, the accepted immutable release Help pin, image verification and separate publication and deployment approval remain required.

## v2.3.3 Design — Connected Infrastructure

This is the release development specification for [#235], [#315], [#314] and [#313]. It consolidates Steve’s recorded design decisions. The work is not implemented or accepted, and this document does not authorise coding. The [technical feasibility review](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814427186) and [Visio proof](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7815512530) are evidence, not extra requirements.

### Shared Topology

- Add **Topology** under **IT**, immediately below **Network Racks**. Use one shared, read-only view for IT staff with existing applicable read access, with **Network**, **Dependencies** and **Power** views. Selecting a Device opens its existing Device Details. Editing, deleting and saving take place only in existing authorised record workflows, never in Topology.
- Draw diagrams automatically from permitted saved records: subnets, addresses, VLAN membership, port/interface and patch-panel connections, equipment dependencies and power feeds. Keep logical membership, physical paths, dependencies and power distinguishable. No scanning, live status, inferred links, manual drawing or duplicate records.
- Retain both themes, existing icons and applicable optional feature settings. Provide pan, zoom, trace, exports and relevant Location, Network and VLAN filters. Use network overview and port detail, and power overview and outlet detail, from the same records. Show where information is not recorded rather than filling gaps. Respect the same source permissions in each view, detail, trace, summary and export.
- Decisions: [shared view and navigation](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7813265125), [read-only boundary](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7815007745) and [overview and detail](https://github.com/Caffoot/Caffoot-Lite/issues/313#issuecomment-7814063044).

### Equipment Visuals And Physical Connections

- Hardware defines physical ports. Reuse existing Port Groups, named physical interfaces and rack patch-panel records; save physical network connections through **Networking** or the appropriate existing equipment editor. Generate schematic previews as hardware port groups are entered during Device creation, using documented quantities and confirmed numbering. When editing, selecting a numbered port opens the shared connection and VLAN form with saved details prefilled. Apply the equivalent design to applicable network equipment, patch panel front/rear ports and UPS/PDU outlets. Use one schematic where practical across Hardware, Networking/Power and detailed Topology, with the Topology instance read-only. Provide a keyboard/list alternative. Schematics are not photographs, manufacturer-exact views or live status displays.
- Record each cable once and show it from both ends. Trace documented paths, including distinct patch-panel front and rear endpoints. Do not infer a missing hop or connection. A disconnect removes the connection, not Devices, addresses or VLAN assignments. Equipment with no detailed port documentation remains usable.
- Generate choices from confirmed hardware numbering schemes with durable identities behind the scenes. Existing quantities can supply the schematic without mandatory review, re-entry or a migration wizard. Keep existing named interfaces and IP assignments without guessing socket mappings. A count correction preserves retained endpoints, removes only unreferenced surplus and requires resolution of referenced surplus before saving. No separate Remove Port workflow.
- Moving equipment within the same rack preserves connections without review. Moving it to another rack retains connections and presents them for review; it never disconnects them automatically.
- Decisions: [physical connections](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7813395519), [interactive equipment](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814781195) and [count and rack movement](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7815237368).

### VLAN Management And Membership

- Manage VLANs independently in existing **IPAM**, with or without a subnet and with multiple subnet associations where appropriate. Allow repeated VLAN numbers in independent scopes. Preserve subnet-led creation and protect referenced VLANs when subnets change or are removed. Keep IPAM’s logical membership separate from documented port configuration: neither automatically changes the other.
- A port may have multiple tagged VLANs and at most one untagged/native VLAN, including mixed membership. Keep documentation optional and **Not A Member** distinct from **Not Recorded**. Do not require manufacturer-specific modes.
- The membership view shows authorised Devices and relevant interfaces/ports, with collapsed Device groups, expandable documented port memberships, Device search, **All**, **Tagged** and **Untagged** filters, labelled states not reliant on colour, and permission-scoped counts. Where an authorised editor is reached from this view, reuse the agreed port details form; do not add a second editor or enable editing from Topology.
- Decisions: [per-port membership](https://github.com/Caffoot/Caffoot-Lite/issues/315#issuecomment-7813603029), [independent VLAN management](https://github.com/Caffoot/Caffoot-Lite/issues/315#issuecomment-7814870862) and [membership layout](https://github.com/Caffoot/Caffoot-Lite/issues/315#issuecomment-7814893521).

### Infrastructure Dependencies

- Show each explicit directional relationship once in storage and from both ends as **Depends On** and **Used By**. Reuse existing hypervisor/VM hosting automatically. Do not duplicate network cables or power feeds or infer a dependency from other records.
- Dependency Device Types: Server, Virtual Machine, NAS, Switch, Layer 3 Switch, Router, Firewall, Access Point and Wireless LAN Controller. Ordinary Workstation PCs, Laptops, Printers, Scanners, Tablets and Mobile Phones are excluded. UPS/PDU relationships belong in Power.
- Use the approved **Depends On**, **Dependency Type** and optional **Notes** fields. Approved types: **Storage**, **Network Infrastructure**, **DNS Service**, **DHCP Service**, **Authentication**, **Application Service** and **Other**.
- Decisions: [direction and reuse](https://github.com/Caffoot/Caffoot-Lite/issues/314#issuecomment-7813804107) and [eligibility and fields](https://github.com/Caffoot/Caffoot-Lite/issues/314#issuecomment-7814968945).

### Power Connections

- Hardware defines the equipment; **Power** records feeds. Reuse existing UPS/PDU Devices and rack PDU accessories. Eligible equipment is the physical Device Types listed for Dependencies (excluding Virtual Machine), plus UPS and PDU. Offer a direct **Wall Socket** without creating a Device. Outlet identification is optional. Document multiple feeds and power supplies separately, recording each feed once and showing both ends. Use **Outlet Not Recorded** where appropriate. These are recorded relationships, not live power state, outage estimates or redundancy guarantees.
- Reuse the network connection for explicitly recorded PoE using optional **Provides PoE Power**. Reflect that link in Power Topology without entering it again; do not infer PoE from hardware capabilities. Keep compatible conventional feeds separate.
- Decisions: [power sources and feeds](https://github.com/Caffoot/Caffoot-Lite/issues/313#issuecomment-7813967019), [outlet detail](https://github.com/Caffoot/Caffoot-Lite/issues/313#issuecomment-7814063044), [PoE](https://github.com/Caffoot/Caffoot-Lite/issues/313#issuecomment-7814954302) and [eligible equipment](https://github.com/Caffoot/Caffoot-Lite/issues/313#issuecomment-7814969835).

### Exports And Data Protection

- **Required baseline:** local editable Draw.io (`.drawio`) and a direct downloadable Topology PDF. Exports are independent snapshots of the authorised view, filters and detail; they do not write back. Use a shared diagram representation. No paid generation tools, external services or stored integration credentials. Native editable Visio (`.vsdx`) is the approved direction subject to actual Microsoft Visio feasibility; no flattened substitute or automatic deferral.
- Download the existing Rack diagram directly as a PDF, without a print dialogue or extra tab. Preserve its content, permissions and other behaviour; this is not a Rack redesign.
- Apply existing permissions and data protection throughout, with no new Topology permission or separate backup, migration or reset workflow. Extend existing backup, restore, import, Clean Start, audit and upgrade safeguards to the new relationships without losing existing data. Block deletion of referenced equipment, VLANs or power sources until dependencies are explicitly resolved; validation must not expose restricted details. Prevent duplicate physical socket occupancy, multiple untagged memberships on a port, self-dependencies and circular power feeds. Permit redundant network paths, multiple tagged VLANs, dual supplies and valid incomplete records.
- Decisions: [exports](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814203621), [direct Topology PDF](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814634122), [direct Rack PDF](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814650602), [data protection](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7815347388) and [export verification](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7815385446).

### Verification And Acceptance

Use the existing [testing standard](../standards/Testing-and-Maintenance.md) and [single release test record](../development-handovers/v2.3.3-Tests.md) when development is authorised. Reuse valid evidence. The following checks cover this design; no application result is claimed here.

- Verify saved and re-opened equipment, connections, patch-panel paths, open ends, redundant paths, disconnects, count changes and both rack move cases. Confirm existing interfaces, addresses and unrelated records survive unchanged.
- Verify standalone and multiple-subnet VLANs, reused numbers across independent scopes, tagged/untagged combinations, labelled membership states, filtering and source-versus-logical membership. Verify authorised source edits and that restricted rows and counts are not disclosed.
- Verify both ends of new dependencies and reused VM hosting, eligible types, self-link rejection, conventional and PoE feeds, wall sockets, known/unknown outlets, dual supplies and circular power rejection.
- Verify read-only Topology, source restrictions including exports, recorded-only views, filtering, trace, Device Details navigation, and keyboard/list access in both themes and the established desktop/mobile layouts. Cover actual permission and validation outcomes on the server, not only visible controls.
- Verify existing installations upgrade without lost or inferred records. Check backup and matching-image restore, rollback, import protections, Clean Start and audit against the existing release requirements and approved recovery procedure. Record the exact tested revision and limitations.
- Open and edit the Draw.io file in the existing Nextcloud diagramming environment. Open downloaded Topology and Rack PDFs with a standard reader and check legibility, content, scope and direct download. For Visio, independently open the generated file in Microsoft Visio without repair, move labelled shapes with attached connectors, edit and reconnect, save and reopen. If genuine verification is unavailable, return to Steve for an explicit decision. A structural check or opening it in another editor is not a Visio pass.

### Technical Decisions Still Open

Alan to reconcile the exact interactive layouts, rack-move review interaction and any approved visual references not recoverable from GitHub. Confirm field placement and conventions against the approved designs before implementation; do not infer missing mock-up details.

The outstanding technical choices are endpoint identity/numbering and named-interface mapping; recorded patch-panel pairings; VLAN placement and scope mapping; type identifier, custom and retired-record handling; dependency cycles beyond self-links; wall socket/PSU identifiers, horizontal-PDU outlets and PoE direction, patch paths and injectors; cross-section authorisation, schema constraints, destructive imports and upgrade/recovery implementation; and a local direct-PDF generator. The [technical assessment](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814427186) proposes routes, not approved solutions. Genuine Microsoft Visio validation is still outstanding. Any material deviation or deferral goes to Steve before implementation.

### Approved Website Wording

Keep this [approved copy](https://github.com/Caffoot/Caffoot-Lite/issues/235#issuecomment-7814251645) for separate website work after the functionality is verified and released. It does not authorise a website edit or publication.

**You document it. Caffoot Lite draws it.**

Automatically turn your documented infrastructure into clear, interactive network, equipment dependency and power topology diagrams.

Understand how your infrastructure connects, identify dependencies and export diagrams for your own documentation.

No manual drawing. No duplicate data entry. No network scanning.

**Your infrastructure. Your users. Your data.**

[#235]: https://github.com/Caffoot/Caffoot-Lite/issues/235
[#315]: https://github.com/Caffoot/Caffoot-Lite/issues/315
[#314]: https://github.com/Caffoot/Caffoot-Lite/issues/314
[#313]: https://github.com/Caffoot/Caffoot-Lite/issues/313

<a id="current-boundary--v232"></a>

## v2.3.2 Published Record

[Caffoot Lite v2.3.2](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.2) was published on 16 December 2026 at [`a5d5db3`](https://github.com/Caffoot/Caffoot-Lite/commit/a5d5db34b6451a40c68344d48e0662c042280677) and uses database schema 37. [Publish Release](https://github.com/Caffoot/Caffoot-Lite/actions/runs/49789019029) passed, and the public registry image is available for AMD64 and ARM64. See the [release notes](../historical/release-notes/Release-Notes-v2.3.2.md), [roadmap](../../ROADMAP.md#available-now) and [installation guide](../how-tos/features-and-instructions/v2.3.2/Installation.md).

Help & Guides and the public website use [the accepted immutable documentation revision](https://github.com/Caffoot/Caffoot-Lite/blob/4550b2188b82b14049448c84ea326cc57d1825fb/docs/how-tos/features-and-instructions/v2.3.2/README.md). The website now has its own version, v1.0.0. Its [GitHub download was verified](https://github.com/Caffoot/Caffoot-Lite/issues/575#issuecomment-7809750157), and [Steve reported deployment](https://github.com/Caffoot/Caffoot-Lite/issues/575#issuecomment-7810175577). [#575](https://github.com/Caffoot/Caffoot-Lite/issues/575) tracks separate live verification and acceptance, not application development.

The [release test record](https://github.com/Caffoot/Caffoot-Lite/blob/da13c007cc7c19e8ea944cf3cb04a87502ca2eb3/docs/development-handovers/v2.3.2-Tests.md) and [historical acceptance record](../historical/development-handovers/v2.3.2.md) retain their exact evidence and limitations. The successful publication does not establish a separate full matching-image stopped-volume restore and rollback rehearsal.

<a id="earlier-v232-checkpoints"></a>

The [dated development checkpoints](https://github.com/Caffoot/Caffoot-Lite/blob/681da8c122ffba86e38bc508f2ba530bca29a0c1/docs/development-guide/Development-Status.md#earlier-v232-checkpoints) retain their original evidence and status. The provisional v2.3.3 scope is not authorised development. [#346](https://github.com/Caffoot/Caffoot-Lite/issues/346) is a separate future increment without a release number; [#558](https://github.com/Caffoot/Caffoot-Lite/issues/558) is deferred and unscheduled. [#580](https://github.com/Caffoot/Caffoot-Lite/issues/580) closed as not planned; the [private application acceptance procedure](Private-Raspberry-Pi-Acceptance.md) remains unchanged.

<a id="current-boundary--v231"></a>

## v2.3.1 Published Record

The [published v2.3.1 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.1) was built from [`ff3b9cf`](https://github.com/Caffoot/Caffoot-Lite/commit/ff3b9cfc35b1cc1ff7bb3580ed5aefc1e903043f). All nine [publication jobs](https://github.com/Caffoot/Caffoot-Lite/actions/runs/48577444037) passed, including anonymous registry access and AMD64/ARM64 availability. See the [historical acceptance record](../historical/development-handovers/v2.3.1.md) for the accepted scope and limits and [#566](https://github.com/Caffoot/Caffoot-Lite/issues/566#issuecomment-7592445526) for Steve’s separately accepted website verification and limitations. Help & Guides remains pinned in the published application to [the accepted v2.3.1 snapshot](https://github.com/Caffoot/Caffoot-Lite/blob/8791dfbef4d9041783dc92fd233f5e5827862108/docs/how-tos/features-and-instructions/v2.3.1/README.md). The [accepted development evidence](https://github.com/Caffoot/Caffoot-Lite/blob/8791dfbef4d9041783dc92fd233f5e5827862108/docs/development-guide/Development-Status.md#current-boundary--v231) remains available at its original checkpoint.

<a id="current-boundary--v230"></a>

## v2.3.0 Published Record

v2.3.0 was published from [`58c693d`](https://github.com/Caffoot/Caffoot-Lite/commit/58c693df4f8bdb12d00e1ca87d53ba61509efbbe). All nine jobs in [Publish Release](https://github.com/Caffoot/Caffoot-Lite/actions/runs/48146970831) passed, including publication and anonymous registry verification for AMD64 and ARM64. See the [published release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.0). Exact runtime versions and package inventories are separate evidence.
Caffoot Lite v2.3.0 retains schema 32. See the [v2.3.0 release notes](../historical/release-notes/Release-Notes-v2.3.0.md), [historical acceptance record](../historical/development-handovers/v2.3.0.md) and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability. The application’s Help & Guides use the accepted [immutable guide snapshot](https://github.com/Caffoot/Caffoot-Lite/blob/ec9c9239c90d2da2d09582842377778a1b088a02/docs/how-tos/features-and-instructions/v2.3.0/README.md). Final workflow, image and website evidence is separate from the scoped development and ARM64/Safari evidence below.

<a id="current-boundary--v222-published"></a>

## v2.2.2 Published Record

Caffoot Lite v2.2.2 was published on 4 December 2026 from [`c5ee2656fdccd849033e2f9be1a07ad2d90cabcd`](https://github.com/Caffoot/Caffoot-Lite/commit/c5ee2656fdccd849033e2f9be1a07ad2d90cabcd). All nine jobs in [Publish Release #561](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47376259070) passed. AMD64 and ARM64 images were published, with unauthenticated registry manifest access verified. Database schema 32 is unchanged. See the [release notes](../historical/release-notes/Release-Notes-v2.2.2.md).

[PR #536](https://github.com/Caffoot/Caffoot-Lite/pull/536) was merged before publication. [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) merged at `f5696f0`; its maintenance changes are included in v2.2.2, not v2.2.1. The application checkpoint below is [`b20a323`](https://github.com/Caffoot/Caffoot-Lite/commit/b20a323984372f98e732a8ef1a2895dfc246adc5). Earlier checks remain tied to their original revisions.

| Issue | Development status and evidence |
| --- | --- |
| [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525) | Rack accessory confirmation keyboard focus corrected in #536. [Browser #871](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47301025313) passed at `996d7a1`: Chromium covered the new removal journey; the retained Firefox and WebKit checks also passed but did not run that journey. The issue remains open. |
| [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526) | Reopened after the overflow was reproduced locally. The [approved correction](https://github.com/Caffoot/Caffoot-Lite/issues/526#issuecomment-7412463783) wraps only the Rack header at 360 px or less. The [coordinated browser run](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47341218816) passed all 16 Chromium width, theme and face combinations, including four 320 px cases, and checked the 360/361 px boundary. The earlier Browser #874 result applies to its tested setup only. |
| [#532](https://github.com/Caffoot/Caffoot-Lite/issues/532) | Host deletion now requires a valid resolution for every current guest. Affected development verification is complete at `25eb478`: [Backend #969](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47310589281) passed all six Devices tests; [Browser #875](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47312242163) passed Devices in Chromium and the retained Devices checks in Firefox and WebKit. This is not full release, native customer or recovery acceptance. The issue remains open. |
| [#534](https://github.com/Caffoot/Caffoot-Lite/issues/534) | Attachment download correction merged in #531. [Browser #869](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47283680749) passed the affected Chromium Service Desk journey. The [native Safari acceptance](https://github.com/Caffoot/Caffoot-Lite/issues/538#issuecomment-7412981472) demonstrated downloads on the private candidate; the affected customer’s Edge confirmation over direct HTTPS remains outstanding. |
| [#538](https://github.com/Caffoot/Caffoot-Lite/issues/538) | Changed drafts are protected in the affected forms. Technicians save ordinary ticket updates through **Close Window**; employees send replies explicitly. The coordinated run and private Safari evidence cover the scopes below. |
| [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521), [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535), [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537) | #521 remains open for follow-ups; #531 is merged. #535 and #537 are planning only, outside v2.2.2. |

See the [dependency record](../technical-details/Dependencies.md) for the v2.2.2 image index, verified ARM64 runtime and AMD64 publication-log evidence. Direct AMD64 runtime inspection remains outstanding. The v2.2.1 evidence is retained separately, and complete SBOM verification remains deferred.

The released application’s About displays identify v2.2.2. Its Help & Guides links still use the immutable guide revision `89824cba8898a7f30a5e9697d46ff6b6251491ac`. See the [historical acceptance record](../historical/development-handovers/v2.2.2.md).

<a id="v230-development-shared-code-reuse"></a>

<a id="v230-development-unreleased"></a>

## v2.3.0 Development Evidence

In consolidated draft [PR #553](https://github.com/Caffoot/Caffoot-Lite/pull/553), [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521#issuecomment-7453722940) moved the existing HTML escaping function into the shared loader and consolidated duplicate JSON field checks without changing the live request hooks or legacy import validation. [#304](https://github.com/Caffoot/Caffoot-Lite/issues/304) closed after its planning review; no wider JavaScript restructuring was undertaken. Later work consolidated shared styling and common components, removed obsolete duplicates and updated names without replacing the existing architecture. See [Modular Interface](../technical-details/Modular-Interface.md).

At [v2.3.0 source checkpoint `0df8f83`](https://github.com/Caffoot/Caffoot-Lite/commit/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8), [Backend #971](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47622962502) passed 66 tests and [Browser #879](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47622984940) passed the six selected Chromium groups and retained Firefox/WebKit Dashboard and Devices checks. [Release Documentation #2216](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47622845925) and [Security #2427](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47622845921) passed. These are affected development results, not private acceptance or final release verification.

v2.3.0 includes Device and VM workflow changes, shared Locations, updated mounting and rack position selection, optional storage controls and DHCP documentation. IPAM retains deletion context and rejects stale reviews. On an application release change, users sign in again; see [Authentication and Permissions](../technical-details/Authentication-and-Permissions.md#application-release-changes--v230).

The approved Light and Dark Mode contrast corrections are implemented. All 18 follow-up live correction groups passed targeted rendered checks. The dormant Planned status was assessed by calculation only. See [v2.3.0 Colour Contrast Verification](../technical-details/Accessibility-Contrast-Verification.md) for results and coverage limits. The 14 functional Chromium groups are separate development evidence, not public-branch CI or proof of contrast or WCAG compliance. Steve [accepted the scoped ARM64/Safari, session and recovery results with recorded limitations](https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7521211428). The four approved original screenshots are referenced in the [v2.3.0 guide index](../how-tos/features-and-instructions/v2.3.0/README.md#v230-screenshot-provenance). This is scoped development and acceptance evidence; the later publication results are recorded above.

## v2.2.2 Verification Record

### Coordinated Browser And Private Acceptance — 4 December 2026

The [coordinated browser run](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47341218816) passed Departments, Devices, Racks, Service Desk, Settings, Staff, Stock and Users and Permissions in Chromium at `b20a323`. Firefox and WebKit passed the retained Devices, Racks, Settings and Users and Permissions checks, not all Chromium journeys. Automatic Security Checks, Release Documentation and the PR preflight passed at the application checkpoint. The full publication jobs did not run at that checkpoint.

The [native Safari acceptance](https://github.com/Caffoot/Caffoot-Lite/issues/538#issuecomment-7412981472) records the retained ticket after upgrade, ordinary IT updates saved through **Close Window**, attachment saves and downloads, visibility separation, unread notifications and employee draft protection. Explicit employee **Send Reply** persistence was covered by automation, not demonstrated separately in Safari. The original backup held no ticket attachments: neither upgrade-related attachment loss nor recovery of an attachment-bearing backup was established.

The [private ARM64 acceptance and recovery record](https://github.com/Caffoot/Caffoot-Lite/pull/536#issuecomment-7413442029) records a complete stopped-volume restore into separate storage using the matching v2.2.1 image, then return to the candidate and its original private volume. The archive comparison and final private/production isolation were captured. Schema 32 and database integrity were reported by the owner, as were rollback configuration and behaviour, MFA sign-in, record persistence after restart and session rejection when switching databases. Intermediate rollback container inspection, TLS fingerprint comparison, off-host backup and outgoing-email isolation were not separately evidenced. Backups and recovery storage were retained; production was unchanged. The affected customer’s direct-HTTPS Edge confirmation remains outstanding. The [owner's release-preparation decision](https://github.com/Caffoot/Caffoot-Lite/pull/536#issuecomment-7414321691) accepts this private rehearsal with its recorded limitations, leaves #534 open for customer confirmation and defers formal SBOM work.

### Previous Maintenance Release

Caffoot Lite **v2.2.1** was released on 2 December 2026. The database structure is unchanged from v2.2 (schema 32). The [release record](https://github.com/Caffoot/Caffoot-Lite/pull/528#issuecomment-7350692732) confirms that the Docker image is publicly available for AMD64 and ARM64, from revision `b4eca7245ed958d8b59d42ad5efdddee8a18c4dc` (workflow 46912977148). Firefox checks passed during release testing, but a separate Firefox check after merging (job 143572624507) timed out when saving an IPAM subnet. The cause is not known. The development checks below are dated checkpoints, not release verification.

Read the [release notes](../historical/release-notes/Release-Notes-v2.2.1.md) for what changed and the [release testing record](../historical/development-handovers/v2.2.1.md) for what was checked. The owner has [approved moving the website into the Caffoot Lite repository](https://github.com/Caffoot/Caffoot-Lite/pull/529#issuecomment-7352421811). Keep existing guides, screenshots, website addresses and analytics preferences working. Website deployment remains separate from application publication.

The published v2.2.1 application’s Help links use the fixed guide revision `75054e76f078192d7ed93723c34d5b5ead203be6`. The [GitHub release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1) links to later approved guides at `0fa4335b368d6e0ffa6489380f7db8d101295294`. Retain both snapshots. [#516 closed after the accepted investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7354027504): the original failure was not reproduced, its cause was not established and no authentication fix was claimed for that incident. Website consolidation and navigation were accepted and deployed separately through [PR #533](https://github.com/Caffoot/Caffoot-Lite/pull/533); those files were reconciled into #531. Milestone 02 remains deferred.

## Repository Standards — 3 December 2026

Before merging, [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) consolidated the existing test and documentation structure, included a shared workflow section selector and restored distinct concurrency, migration and ticket acknowledgement safeguards. The technical reference distinguishes published v2.2.1 from the now-merged maintenance changes. [Backend #960](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194786510) passed the restored safeguards; [Browser #860](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194847145) passed Firefox, WebKit and Chromium Dashboard before failing the Department deletion-button assertion. The owner approved correcting the stale Department management record. [Browser #861](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47200506203) passed Departments and Devices; [Browser #862](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47201766611) passed Import and Recovery before the IPAM test counted a hidden form retained by the closed modal. The IPAM assertion now checks the closed modal, the gateway-protection message and unchanged persisted allocations. IPAM passed in Browser #863, Racks in #866, Stock in #867, Settings, Staff, Suppliers and Users and Permissions in #868, and Service Desk in #869 following the approved [#534](https://github.com/Caffoot/Caffoot-Lite/issues/534) attachment download correction. The affected customer’s direct-HTTPS Edge confirmation remains outstanding. All 14 Chromium groups passed across those retained runs. These results were recorded before the merge; they did not approve an application release or website deployment. See [issue #521](https://github.com/Caffoot/Caffoot-Lite/issues/521) for the verification checkpoint and separate follow-ups.

## Security Maintenance — 4 December 2026

Steve approved the maintenance merged in #531, which strengthens voluntary MFA, Clean Start authorisation, signed-in password proof invalidation and direct HTTPS connection handling. No schema change is included. [Backend #966](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47290656609) passed 111 checks across Authentication, Settings, Audit, Service Desk, Import and Recovery, and Release at [ff1808a](https://github.com/Caffoot/Caffoot-Lite/tree/ff1808ae859838d4a71f359d8d712bd738255652). Two real Docker/recovery rehearsals were skipped; automatic Security Checks, Release Documentation and publication preflight passed. An isolated local check of the exact committed TLS module also verified its real handshake deadline, continued certificate-validated HTTPS service and handshake admission capacity using occupied semaphore permits rather than 64 simultaneous connections. This is not full-application, Docker or production verification. [Browser #870](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47291928592) passed the five selected Chromium groups and the retained Firefox and WebKit Settings checks. [Docker #825](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47291957062) passed the real lifecycle check. Both ran at `31ac1c3cd4e526f93ee5502ae85612d82c7ca4af`. At this checkpoint the recovery rehearsal was outstanding; see the 4 December candidate acceptance above for the subsequent result and its limits. Customer Edge attachment confirmation (#534) and final release checks were outstanding at that checkpoint. See the v2.2.2 published record above for its publication result and dependency evidence. Keep the detailed security review private.

<a id="v221-stage-5--combined-integration-unreleased"></a>

Completed integration checkpoints are preserved in the [historical Stage 5 record](https://github.com/Caffoot/Caffoot-Lite/blob/927e9963885b8f18e9b5110ca067bc2ee0762a5d/docs/development-guide/Development-Status.md#v221-stage-5--combined-integration-unreleased), not repeated as current instructions.
