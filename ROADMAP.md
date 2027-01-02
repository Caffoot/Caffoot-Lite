# Caffoot Lite Roadmap

<a id="caffoot-lite--public-roadmap"></a>

Caffoot Lite aims to be the best free, open-source, self-hosted IT management platform for small businesses with up to 50 employees and home lab enthusiasts. It connects infrastructure, equipment, stock, suppliers and IT support without requiring a hosted service. **Powerful when needed, simple by default. Simplicity in everything. Your infrastructure. Your users. Your data.** Apply the [product direction](CONTRIBUTING.md#who-is-caffoot-lite-for) to future proposals. Optional integrations must not become prerequisites for everyday IT work.

[Available Now](#available-now) · [In Development](#in-development) · [Coming Next](#coming-next) · [Future Ideas](#future-ideas) · [Release History](#release-history)

## Available Now

[v2.3.4 was published on 1 January 2027](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.4). AMD64 and ARM64 image availability has been verified.

<a id="v234"></a>

<a id="v234--connected-infrastructure"></a>

### v2.3.4 — Completion Of Milestone 02

See [Development Status](docs/development-guide/Development-Status.md#current-boundary--v234) and the [Milestone 02 plan (#638)](https://github.com/Caffoot/Caffoot-Lite/issues/638). The twelve planned application issues are complete, including the Device catalogue, Device images and forms, numbered ports, connectivity, Topology, power, dependencies, VLAN membership and [Server Health](https://github.com/Caffoot/Caffoot-Lite/issues/632). The final audit identified an [approved corrective batch](https://github.com/Caffoot/Caffoot-Lite/issues/686). The earlier corrective increment and desktop designs are integrated at [checkpoint 13](https://github.com/Caffoot/Caffoot-Lite/tree/1e7c03f3ce41c599f39d1fa78ed4dc17ee2c6a6e). The twelve private acceptance corrections and the accepted guide updates in [#689](https://github.com/Caffoot/Caffoot-Lite/pull/689) are integrated at [checkpoint 14](https://github.com/Caffoot/Caffoot-Lite/tree/797b6e4d9c067a034ba261b619c167460596da74). [Steve approved the three corrections](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8254422589) from the [Final Application Standards Review](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8254253223). These cover IPAM validation, Staff and Department conflicts and long selections. [Steve accepted the reviewed #691 corrections](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8259838897), and [Alan verified their integration](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8259864699) at [`a4f09693`](https://github.com/Caffoot/Caffoot-Lite/commit/a4f0969355a5558f0f74c4a2665a3f5152346347). [Checkpoint 15 and guarded cleanup were independently verified](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8260322285). [Steve accepted #694](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8265297832), including the connection, port and hardware changes for #686 and #692. [Integration, checkpoint 16 and branch cleanup were verified](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8265535489).

The [full audit of checkpoint 16](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8265857293) led to [accepted and integrated corrections in #695](https://github.com/Caffoot/Caffoot-Lite/issues/686#issuecomment-8275671785) at checkpoint 17, including physical Ethernet eligibility and office IP Phones. Software phones use Installed Software on the host Device. Historical phone records remain preserved. The private installation runs the checkpoint 17 application. [Checkpoint 18](https://github.com/Caffoot/Caffoot-Lite/tree/65c5e53588538067bb5b27f3528af5c4c982324b) preserves the corrected recovery tests. The [recovery rehearsal](https://github.com/Caffoot/Caffoot-Lite/actions/runs/53125677000) passed. See the [current test evidence and limitations](https://github.com/Caffoot/Caffoot-Lite/blob/1dacf8beffaa75a6f8dc610a4485dfedb25516f3/docs/development-handovers/v2.3.4-Tests.md#final-application-verification--1-january-2027). Steve accepted the application and documentation at [checkpoint 19](https://github.com/Caffoot/Caffoot-Lite/tree/74b1f602b7cf004d49dd7bf3982d152cfb5ff3d8). Steve accepted the [complete offline website and film](https://github.com/Caffoot/Caffoot-Lite/pull/701#issuecomment-8289013532), and [checkpoint 20 and branch cleanup were independently verified](https://github.com/Caffoot/Caffoot-Lite/pull/640#issuecomment-8290092336). Use the [v2.3.4 guides](docs/how-tos/features-and-instructions/v2.3.4/README.md), [release notes](docs/historical/release-notes/Release-Notes-v2.3.4.md) and [historical acceptance record](docs/historical/development-handovers/v2.3.4.md). Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and confirm matching image availability before installing or upgrading.

## In Development

No new application development is authorised. Caffoot Lite v2.3.4 and the [website v1.1.0](https://caffoot.co.uk/) were published on 1 January 2027. Steve accepted the deployed website after live verification. See the [release acceptance and publication record](docs/historical/development-handovers/v2.3.4.md#publication-and-live-website-verification--1-january-2027) and [Development Status](docs/development-guide/Development-Status.md) for the remaining repository housekeeping.

<a id="what-comes-next"></a>

## Coming Next

Steve [brought #692 forward into v2.3.4](https://github.com/Caffoot/Caffoot-Lite/issues/638#issuecomment-8261102966). Its earlier next-release priority is superseded. After v2.3.4 release closure, [#693](https://github.com/Caffoot/Caffoot-Lite/issues/693) will investigate contributor coordination before the next development cycle. The next release version and detailed application designs still need agreement.

### v2.4.0

The proposed feature focus is stable, printable equipment labels and authorised lookup ([#287](https://github.com/Caffoot/Caffoot-Lite/issues/287)), under [Milestone 03 — Inventory, Equipment & Lifecycle](#03--connected-departments-v24x). Labels must not bypass access controls.

The version numbers and groupings are provisional, not delivery commitments. Scheduling does not approve detailed design or implementation. Bug fixes, security updates or changes in customer priorities may change which version includes a piece of work and shift subsequent version numbers. We’ll keep the existing three-part version numbering.

## Future Ideas

After Connected Infrastructure, improve everyday equipment work before expanding optional IT support and integrations. Each milestone can span several small, useful releases. Use the current milestone assignments below; historical issue discussions retain earlier planning decisions.

- [02 — Connected Infrastructure](https://github.com/Caffoot/Caffoot-Lite/milestone/21)
- [03 — Inventory, Equipment & Lifecycle](https://github.com/Caffoot/Caffoot-Lite/milestone/22)
- [04 — IT Customers, Support & Purchasing](https://github.com/Caffoot/Caffoot-Lite/milestone/23)
- [05 — Data, Reporting & Assurance](https://github.com/Caffoot/Caffoot-Lite/milestone/24)
- [06 — Monitoring & Network Visibility](https://github.com/Caffoot/Caffoot-Lite/milestone/25)
- [07 — Identity & Access](https://github.com/Caffoot/Caffoot-Lite/milestone/26)
- [08 — Advanced IT Operations](https://github.com/Caffoot/Caffoot-Lite/milestone/27)

The former [Milestone 09](https://github.com/Caffoot/Caffoot-Lite/milestone/28) and [Milestone 10](https://github.com/Caffoot/Caffoot-Lite/milestone/29) are superseded. Both are closed on GitHub with no issues assigned. Their records remain available.

<a id="customer-and-departmental-work"></a>

### Optional Customers And External IT Support

[Steve replaced the earlier v2.4.0 full Sales CRM schedule with an IT-focused plan](https://github.com/Caffoot/Caffoot-Lite/issues/432#issuecomment-7613544897). In the proposed v2.5.0 increment, **Customers is optional and off by default**, for businesses and individuals receiving IT support, including family members in a home lab. The proposed records cover locations, contacts and notes or contact history. Proposed v2.5.1 is a separate increment for customers to sign in and raise or follow authorised **IT support** tickets. Reuse the existing Service Desk where appropriate. Keep one customer's information separate from other customers and internal records, notes and attachments. Agree the account, permissions, recovery and acceptance design before enabling external access. The existing employee and Department equipment-linked ticket rules remain unchanged.

Supported equipment, support agreements and IT customer quotations remain separate investigations. No general Sales pipeline, marketing, native accounts or invoicing is planned for the initial increments. Investigate optional accounting integration or future invoicing only if later demand warrants it and Steve approves. No provider or detailed design is selected. The original proposals and research remain in [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432) and [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370).

### Provisional Release Plans For Milestones 03–08

The milestones and issue assignments reflect the agreed IT direction. Version groupings are planning, not delivery commitments or implementation approval. Small, independently useful increments can move if dependencies or acceptance are not ready.

<a id="03--connected-departments-v24x"></a>

#### 03 — Inventory, Equipment & Lifecycle (v2.4.x)

| Version | Provisional Focus | GitHub Issues |
| --- | --- | --- |
| v2.4.0 | Stable, printable equipment labels and authorised lookup | [#287](https://github.com/Caffoot/Caffoot-Lite/issues/287) |
| v2.4.1 | Optional resumable stocktakes without automatic inventory changes | [#322](https://github.com/Caffoot/Caffoot-Lite/issues/322) |
| v2.4.2 | IT documents and version history, starting with equipment or a runbook | [#237](https://github.com/Caffoot/Caffoot-Lite/issues/237) |
| Later, separately reviewed | IT equipment maintenance and dependencies; independent Staff record deletion; site locale separate from time zone; legacy guide compatibility review | [#353](https://github.com/Caffoot/Caffoot-Lite/issues/353), [#471](https://github.com/Caffoot/Caffoot-Lite/issues/471), [#430](https://github.com/Caffoot/Caffoot-Lite/issues/430), [#495](https://github.com/Caffoot/Caffoot-Lite/issues/495) |

Labels do not bypass access controls; stocktakes can work without an in-app scanner and do not treat unchecked records as missing. Reuse Equipment Lifecycle and Service Desk where they meet the IT maintenance need. Preserve existing Staff, equipment, support and audit records. Retain legacy guide links unless a separately approved transition protects existing installations.

<a id="04--business-operations-v25x"></a>

#### 04 — IT Customers, Support & Purchasing (v2.5.x)

| Version | Provisional Focus | GitHub Issues |
| --- | --- | --- |
| v2.5.0 | Optional IT support customer records | [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432) |
| v2.5.1 | External IT support requests, subject to security design and acceptance | [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432) |
| Later, separately reviewed | IT supplier quotations, then purchase orders and linkage to existing stock receipt if justified | [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370) |
| Unnumbered research | Optional scanning for Service Desk attachments | [#360](https://github.com/Caffoot/Caffoot-Lite/issues/360) |

Reuse the existing Supplier catalogue and Receive Stock workflow rather than duplicating records or receipts. Supplier quotations received are distinct from any future IT quotations sent to customers. Attachment scanning, if selected and enabled, must not allow pending or failed scans to be downloaded; it does not replace existing upload safeguards.

<a id="05--business-intelligence--people-v26x"></a>

#### 05 — Data, Reporting & Assurance (v2.6.x)

| Version | Provisional Focus | GitHub Issues |
| --- | --- | --- |
| v2.6.0 | Full, filtered and individual-Device print/PDF reports | [#290](https://github.com/Caffoot/Caffoot-Lite/issues/290) |
| v2.6.1 | Permission-filtered CSV export | [#288](https://github.com/Caffoot/Caffoot-Lite/issues/288) |
| v2.6.2 | CSV import and updates with preview, validation and all-or-nothing writes | [#288](https://github.com/Caffoot/Caffoot-Lite/issues/288) |
| v2.6.3 | On-demand reports of Audit Trail events actually recorded | [#340](https://github.com/Caffoot/Caffoot-Lite/issues/340), [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339) |
| Later, separately reviewed | Scheduled audit report delivery; release-specific SBOM research | [#340](https://github.com/Caffoot/Caffoot-Lite/issues/340), [#545](https://github.com/Caffoot/Caffoot-Lite/issues/545) |

Reports must respect access permissions. Inventory reports do not include the Caffoot Lite version; a generation timestamp remains a design decision. Inventory exports are not full backups.

##### Portable JSON Export & Import

Steve moved [#346](https://github.com/Caffoot/Caffoot-Lite/issues/346) out of the provisional v2.3.2 scope into a dedicated future development increment in Milestone 05. No release number or date is assigned, and the detailed technical contract still needs approval. See [Steve’s decision](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7691383330).

Preserve the legacy v1.3.3 import path. The agreed direction covers inventory and its relationships, Service Desk tickets, conversations, attachments and history, but excludes authentication secrets. A portable export is not a complete installation backup. Manual backup and restore, scheduled backups and retention, and administrator-initiated updates remain separate decisions. The CSV work above stays in its existing plan.

<a id="06--advanced-infrastructure--larger-organisations-v27x"></a>

#### 06 — Monitoring & Network Visibility (v2.7.x)

| Version | Provisional Focus | GitHub Issues |
| --- | --- | --- |
| v2.7.0 | Optional read-only status for known Devices, after reviewing established tools | [#236](https://github.com/Caffoot/Caffoot-Lite/issues/236) |
| v2.7.1 | Explicitly scoped, read-only discovery with review before import, if justified | [#320](https://github.com/Caffoot/Caffoot-Lite/issues/320) |
| Unnumbered research | Small-MSP customer isolation and overlapping networks | [#234](https://github.com/Caffoot/Caffoot-Lite/issues/234) |

Keep manually recorded data separate from observations. No automatic overwrite, broad discovery by default or network configuration. MSP isolation remains an independent design decision: prove data and permissions separation through normal workflows and recovery, and preserve single-organisation upgrades. Do not copy live customer data when reusing an address-block structure.

#### 07 — Identity & Access (v2.8.x)

- **v2.8.0 planning:** investigate optional sign-in to Caffoot Lite through an established identity provider, including whether directory sign-in ([#240](https://github.com/Caffoot/Caffoot-Lite/issues/240)) meets a need the provider does not. Preserve MFA, local administrator recovery and application permissions.
- **Unnumbered research:** retain the separate possibility of Caffoot Lite providing single sign-on for other applications ([#297](https://github.com/Caffoot/Caffoot-Lite/issues/297)). No architecture or provider has been selected.

#### 08 — Advanced IT Operations (v2.9.x)

- **Conditional, not assigned individual releases:** investigate read-only endpoint information ([#293](https://github.com/Caffoot/Caffoot-Lite/issues/293)) before patch status ([#294](https://github.com/Caffoot/Caffoot-Lite/issues/294)). Consider consent-based remote assistance ([#295](https://github.com/Caffoot/Caffoot-Lite/issues/295)) separately through an established tool.
- **Unnumbered research:** retain the original native endpoint management, patch deployment and remote control proposals, plus automation ([#296](https://github.com/Caffoot/Caffoot-Lite/issues/296)), domainless sign-in ([#298](https://github.com/Caffoot/Caffoot-Lite/issues/298)) and trusted-device access ([#299](https://github.com/Caffoot/Caffoot-Lite/issues/299)). Consider only after demonstrated demand, proportionate maintenance and approved technical/security design.

### Historical Business Proposals

Production ERP ([#433](https://github.com/Caffoot/Caffoot-Lite/issues/433)), general product Quality ([#434](https://github.com/Caffoot/Caffoot-Lite/issues/434)), HR ([#435](https://github.com/Caffoot/Caffoot-Lite/issues/435)) and general departmental document management ([#436](https://github.com/Caffoot/Caffoot-Lite/issues/436)) were closed as Not Planned. Their records remain available. The IT parts of [#353](https://github.com/Caffoot/Caffoot-Lite/issues/353) and [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370) stay in scope for future design; general facilities, machinery servicing and company-wide purchasing or accounts are not part of the current plan.

## Ideas Under Consideration — Not Yet Scheduled

- Offline network configuration import ([#558](https://github.com/Caffoot/Caffoot-Lite/issues/558)) is deferred beyond Milestone 02 with no release scheduled. Retain the research; do not resume it without a separate decision.
- The agreed sequence after portable data export and import is manual Backup & Restore to a configured destination, then scheduled backups and retention, then administrator-initiated updates with a verified backup and rollback ([#583](https://github.com/Caffoot/Caffoot-Lite/issues/583)). These later steps are research only, with no release assigned. The current stopped-volume backup and matching-image recovery procedure remains authoritative.

Explore [future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) for other ideas. Placement in a milestone is not approval to build a feature or a promise to deliver it.

Earlier release chronology and instructions remain in [version history](https://github.com/Caffoot/Caffoot-Lite/releases) and the [documentation archive](docs/historical/README.md).

## Release History

### v2.3.3 — Bug Fixes And Corrections

Use the [v2.3.3 guides](docs/how-tos/features-and-instructions/v2.3.3/README.md), [installation instructions](docs/how-tos/features-and-instructions/v2.3.3/Installation.md) and [release notes](docs/historical/release-notes/Release-Notes-v2.3.3.md). Verify the release on [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and confirm image availability for your host architecture before installing or upgrading. The release notes describe what is included; roadmap proposals do not establish delivery.

<a id="provisional-milestone-02-release-plan"></a>

### v2.3.2 — Advanced Networking & Inventory

**Published 16 December 2026.** This release simplifies everyday work and improves network and equipment records. See the [GitHub release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.2), [release notes](docs/historical/release-notes/Release-Notes-v2.3.2.md) and [Development Status](docs/development-guide/Development-Status.md). The Docker image is available for AMD64 and ARM64. Use the [v2.3.2 installation guide](docs/how-tos/features-and-instructions/v2.3.2/Installation.md) for Portainer, Docker Compose or Docker CLI, and check your host architecture before installing or upgrading.

The [website and documentation improvements (#584)](https://github.com/Caffoot/Caffoot-Lite/issues/584) were published separately from the application. See [#575](https://github.com/Caffoot/Caffoot-Lite/issues/575) for the independent website maintenance and its verification.

- [#576](https://github.com/Caffoot/Caffoot-Lite/issues/576) (simplicity improvements, First-Run Onboarding and General IT Requests)
- [#231](https://github.com/Caffoot/Caffoot-Lite/issues/231) (multiple interfaces and addresses)
- [#574](https://github.com/Caffoot/Caffoot-Lite/issues/574) (multiple VM drives)
- [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319) (DNS, DHCP server and honeypot documentation)
- [#291](https://github.com/Caffoot/Caffoot-Lite/issues/291) (Inventory Completeness)
- [#289](https://github.com/Caffoot/Caffoot-Lite/issues/289) (multiple-device duplication)
- [#241](https://github.com/Caffoot/Caffoot-Lite/issues/241) (Personal Saved Inventory Views)

**Earlier planning decisions:** Steve required the [whole-application simplicity and usability review (#576)](https://github.com/Caffoot/Caffoot-Lite/issues/576#issuecomment-7580661242) as the first substantive application activity, after repository preparation, Alan’s technical review and Steve’s explicit readiness approval. The review and proposed changes were to go to Steve before new features were designed or implemented. First-Run Onboarding and internal General IT Requests were included in the release plan but were outside the original A–D implementation approval; separately approved #576 work followed its own sequence. The original networking and inventory entries recorded product direction, not implementation specifications. The interface and addressing model was to be established before finalising related DHCP/DNS references or the portable data format. See the [corrective implementation checkpoint](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7690648141) and [Alan’s verification record](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7690896218) for earlier evidence. The [affected checks at that checkpoint](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7693918431) were recorded in PR #581. These milestones and checkpoints do not replace final approval or release safeguards.

[Website maintenance #575](https://github.com/Caffoot/Caffoot-Lite/issues/575) was scheduled separately between v2.3.2 and v2.3.3. [#580](https://github.com/Caffoot/Caffoot-Lite/issues/580) closed as not planned. The existing [private application acceptance procedure](docs/development-guide/Private-Raspberry-Pi-Acceptance.md) remains in force; website publication was handled separately in [#597](https://github.com/Caffoot/Caffoot-Lite/issues/597).

**v2.3.1 — IT Infrastructure Consolidation & General Improvements:** improved DHCP pool review, Device hardware records, Rack accessories, equipment identification and Audit Trail presentation. See the [v2.3.1 release notes](docs/historical/release-notes/Release-Notes-v2.3.1.md) and [installation guide](docs/how-tos/features-and-instructions/v2.3.1/Installation.md).

**v2.3.0 — Infrastructure and technical improvements:** clearer Device and VM records, shared Locations, Device mounting and storage, Rack placement and DHCP documentation. See the [release notes](docs/historical/release-notes/Release-Notes-v2.3.0.md) and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability.

**v2.2.2 maintenance release (published 4 December 2026):** Unsaved work protection, Rack controls, physical-host deletion and attachment downloads. See the [release notes](docs/historical/release-notes/Release-Notes-v2.2.2.md) and [Development Status](docs/development-guide/Development-Status.md) for the scope and verification. New work requires separate approval.

[Steve approved the three-release regrouping](https://github.com/Caffoot/Caffoot-Lite/pull/568#issuecomment-7550053052); the former v2.3.4 and v2.3.5 groupings are superseded. Treat the inventory completeness findings as research for review, not new release requirements. Steve accepted the v2.3.1 application, documentation and offline website within the [recorded evidence and limits](docs/historical/development-handovers/v2.3.1.md). Publication and live website verification are separate; the wider inventory research is not implementation scope. The regrouping called for coordinating the shared connectivity, VLAN and dependency models before detailed v2.3.3 design.

### Original Published Milestone 02 Groupings

These are historical records, not work awaiting implementation.

#### v2.3.0 — Infrastructure & Technical Improvements

- [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537)
- [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521)
- [#312](https://github.com/Caffoot/Caffoot-Lite/issues/312)
- [#554](https://github.com/Caffoot/Caffoot-Lite/issues/554)
- [#557](https://github.com/Caffoot/Caffoot-Lite/issues/557)
- [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535) (record DHCP-assigned devices)
- [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319) (document subnet DHCP pools only)

For **v2.3.0**, Device mounting improvements ([#554](https://github.com/Caffoot/Caffoot-Lite/issues/554)) and Device storage simplification ([#557](https://github.com/Caffoot/Caffoot-Lite/issues/557)) are separate items. The v2.3.0 work records boot and additional storage details, including an existing ZFS pool where applicable; it does not configure physical storage.

#### v2.3.1 — IT Infrastructure Consolidation & General Improvements

- [#307](https://github.com/Caffoot/Caffoot-Lite/issues/307)
- [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339)
- [#566](https://github.com/Caffoot/Caffoot-Lite/issues/566) (public website reconciliation and verification)
- [#487](https://github.com/Caffoot/Caffoot-Lite/issues/487)
- [#562](https://github.com/Caffoot/Caffoot-Lite/issues/562)
- [#569](https://github.com/Caffoot/Caffoot-Lite/issues/569) (Device storage form spacing)
- [#570](https://github.com/Caffoot/Caffoot-Lite/issues/570) (Device Software & Firmware layout and software/service entry)
- [#571](https://github.com/Caffoot/Caffoot-Lite/issues/571) (physical Switch, Layer 3 Switch, Router and Firewall PoE output capability)
- [#572](https://github.com/Caffoot/Caffoot-Lite/issues/572) (DHCP reservations and clearer address statuses)
- [#573](https://github.com/Caffoot/Caffoot-Lite/issues/573) (hardware specifications and vertical PDU placement)
- [#502](https://github.com/Caffoot/Caffoot-Lite/issues/502)
- [#473](https://github.com/Caffoot/Caffoot-Lite/issues/473)
- [#474](https://github.com/Caffoot/Caffoot-Lite/issues/474) (IT Asset identification, profile photographs and Audit Trail history layout)

<a id="v22--everyday-it-management"></a>

### v2.2 — Everyday IT Management

<a id="in-development--v22-not-published"></a>

**[Milestone 01 — Everyday IT Management](https://github.com/Caffoot/Caffoot-Lite/milestone/20)** is complete and delivered v2.2. Its features include:

- Device inventory with improved physical-server and virtual-machine forms.
- Subnet-first IP address management (IPAM), optional VLANs and guided bulk subnet planning.
- Network rack documentation, front/rear views and equipment placement.
- Multi-user access, administrator-managed permissions, MFA, account/email workflows and Audit Trail.
- A modern, responsive light/dark interface and Docker/SQLite deployment with persistent data.
- Shared roles, individual permissions, MFA and optional-feature controls.
- Staff Members, Departments, equipment assignments and My Equipment.
- Optional IT Assets for receipt, preparation, issue, return, Device registration/reissue, associated accessories, handover, quantity corrections and stock reporting.
- Suppliers, Supplier Issues, Purchasing, equipment-supplier associations and Equipment Lifecycle.
- Employee and technician Service Desk workflows, shared-equipment privacy, unread replies, working-time reporting, notification templates and company branding.
- Protected legacy inventory import, unified Staff/login administration and more readable Audit Trail details.

See the release notes for accepted verification and recovery limits. Verify the release image and your own installation before deployment.

Read the [v2.2 guides](docs/how-tos/features-and-instructions/v2.2/README.md) and [release notes](docs/historical/release-notes/Release-Notes-v2.2.md). The [GitHub milestones](https://github.com/Caffoot/Caffoot-Lite/milestones) organise longer-term proposals; proposals require their own agreed scope before development.

## Help Shape Caffoot Lite

You don't need to write code to contribute. Share your experience, tell us what was difficult or suggest something useful.

- **[Suggest A Feature Or Report A Bug](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose)** — use one issue per suggestion, so decisions remain easy to follow.
- **[Find Ways To Contribute](docs/Community-Participation.md)** — testing, documentation and practical feedback are welcome.
- **[Read The Contribution Guide](CONTRIBUTING.md)** — our shared standards for welcoming and constructive participation.

Please [report security vulnerabilities privately](SECURITY.md), not in public issues.

---

*Updated: 1 January 2027.*
