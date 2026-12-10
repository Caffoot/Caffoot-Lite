# Caffoot Lite — Public Roadmap

**v2.3.1 — IT Infrastructure Consolidation & General Improvements:** improved DHCP pool review, Device hardware records, Rack accessories, equipment identification and Audit Trail presentation. See the [v2.3.1 release notes](docs/historical/release-notes/Release-Notes-v2.3.1.md) and verify the public release and Docker image before installing.

**v2.3.0 — Infrastructure and technical improvements:** clearer Device and VM records, shared Locations, Device mounting and storage, Rack placement and DHCP documentation. See the [release notes](docs/historical/release-notes/Release-Notes-v2.3.0.md) and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability.

**v2.2.2 maintenance release (published 4 December 2026):** Unsaved work protection, Rack controls, physical-host deletion and attachment downloads. See the [release notes](docs/historical/release-notes/Release-Notes-v2.2.2.md) and [Development Status](docs/development-guide/Development-Status.md) for the scope and verification. New work requires separate approval.

Caffoot Lite starts with everyday IT management. Our long-term aim is a complete, simple, self-hosted business management system that connects the work of several departments. Departmental features are optional, so organisations can use only the areas they need. For small businesses with up to 50 employees and home labs, the guiding principle is **powerful when needed, simple by default**. Apply the standing [product direction](CONTRIBUTING.md#who-is-caffoot-lite-for) to every future proposal. Large enterprises and data centres are not our target market. Existing provisional roadmap entries, including those for larger organisations, must be reassessed against this direction before detailed design; they are retained for review, not approved for implementation.

This page helps visitors see what is available, what is being developed and which ideas are being considered. **An idea is not a promised feature or release date.** The product owner decides priorities and approves changes before development.

## v2.2 — Everyday IT Management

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

## What Comes Next

We plan to build useful pieces across departments rather than finish one department before starting another. Each milestone can span several smaller releases, so useful improvements can ship without waiting for the entire milestone. The [approved milestone redistribution](https://github.com/Caffoot/Caffoot-Lite/issues/353#issuecomment-7425520616) explains how the issues are grouped.

- [02 — Connected Infrastructure](https://github.com/Caffoot/Caffoot-Lite/milestone/21)
- [03 — Connected Departments](https://github.com/Caffoot/Caffoot-Lite/milestone/22)
- [04 — Business Operations](https://github.com/Caffoot/Caffoot-Lite/milestone/23)
- [05 — Business Intelligence & People](https://github.com/Caffoot/Caffoot-Lite/milestone/24)
- [06 — Advanced Infrastructure & Larger Organisations](https://github.com/Caffoot/Caffoot-Lite/milestone/25)
- [07 — Identity & Access](https://github.com/Caffoot/Caffoot-Lite/milestone/26)
- [08 — Advanced IT Operations](https://github.com/Caffoot/Caffoot-Lite/milestone/27)

The former [Milestone 09](https://github.com/Caffoot/Caffoot-Lite/milestone/28) and [Milestone 10](https://github.com/Caffoot/Caffoot-Lite/milestone/29) are superseded. Both are closed on GitHub with no issues assigned. Their records remain available.

### Provisional Milestone 02 Release Plan

| Version | Release focus | GitHub issues |
| --- | --- | --- |
| v2.3.0 | Infrastructure & Technical Improvements | [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537), [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521), [#312](https://github.com/Caffoot/Caffoot-Lite/issues/312), [#554](https://github.com/Caffoot/Caffoot-Lite/issues/554), [#557](https://github.com/Caffoot/Caffoot-Lite/issues/557), [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535) (record DHCP-assigned devices), [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319) (document subnet DHCP pools only) |
| v2.3.1 | IT Infrastructure Consolidation & General Improvements | [#307](https://github.com/Caffoot/Caffoot-Lite/issues/307), [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339), [#566](https://github.com/Caffoot/Caffoot-Lite/issues/566) (public website reconciliation and verification), [#487](https://github.com/Caffoot/Caffoot-Lite/issues/487), [#562](https://github.com/Caffoot/Caffoot-Lite/issues/562), [#569](https://github.com/Caffoot/Caffoot-Lite/issues/569) (Device storage form spacing), [#570](https://github.com/Caffoot/Caffoot-Lite/issues/570) (Device Software & Firmware layout and software/service entry), [#571](https://github.com/Caffoot/Caffoot-Lite/issues/571) (physical Switch, Layer 3 Switch, Router and Firewall PoE output capability), [#572](https://github.com/Caffoot/Caffoot-Lite/issues/572) (DHCP reservations and clearer address statuses), [#573](https://github.com/Caffoot/Caffoot-Lite/issues/573) (hardware specifications and vertical PDU placement); [#502](https://github.com/Caffoot/Caffoot-Lite/issues/502), [#473](https://github.com/Caffoot/Caffoot-Lite/issues/473), [#474](https://github.com/Caffoot/Caffoot-Lite/issues/474) (IT Asset identification, profile photographs and Audit Trail history layout) |
| v2.3.2 | Advanced Networking & Inventory | [#576](https://github.com/Caffoot/Caffoot-Lite/issues/576) (whole-application simplicity and usability review first), [#231](https://github.com/Caffoot/Caffoot-Lite/issues/231), [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319) (remaining DNS/DHCP server documentation and honeypot proposals), [#558](https://github.com/Caffoot/Caffoot-Lite/issues/558), [#291](https://github.com/Caffoot/Caffoot-Lite/issues/291), [#289](https://github.com/Caffoot/Caffoot-Lite/issues/289), [#241](https://github.com/Caffoot/Caffoot-Lite/issues/241), [#346](https://github.com/Caffoot/Caffoot-Lite/issues/346) (provisional) |
| v2.3.3 | Connected Infrastructure | [#235](https://github.com/Caffoot/Caffoot-Lite/issues/235), [#315](https://github.com/Caffoot/Caffoot-Lite/issues/315), [#314](https://github.com/Caffoot/Caffoot-Lite/issues/314), [#313](https://github.com/Caffoot/Caffoot-Lite/issues/313) |

[Steve approved the three-release regrouping](https://github.com/Caffoot/Caffoot-Lite/pull/568#issuecomment-7550053052); the former v2.3.4 and v2.3.5 groupings are superseded. Treat the inventory completeness findings as research for review, not new release requirements. Steve accepted the v2.3.1 application, documentation and offline website within the [recorded evidence and limits](docs/historical/development-handovers/v2.3.1.md). Publication and live website verification are separate; the wider inventory research is not implementation scope. Coordinate the shared connectivity, VLAN and dependency models before detailed design for v2.3.3.

The version numbers and groupings are provisional, not delivery commitments. Scheduling does not approve detailed design or implementation. Bug fixes, security updates or changes in customer priorities may change which version includes a piece of work and shift subsequent version numbers. We’ll keep the existing three-part version numbering.

For **v2.3.0**, Device mounting improvements ([#554](https://github.com/Caffoot/Caffoot-Lite/issues/554)) and Device storage simplification ([#557](https://github.com/Caffoot/Caffoot-Lite/issues/557)) are separate items. The v2.3.0 work records boot and additional storage details, including an existing ZFS pool where applicable; it does not configure physical storage. For **v2.3.2**, after repository preparation, Alan’s technical review and Steve’s explicit readiness approval, the first substantive application activity is the [whole-application simplicity and usability review (#576)](https://github.com/Caffoot/Caffoot-Lite/issues/576#issuecomment-7580661242). Complete the review and present its findings and proposed changes to Steve for approval before designing or implementing new features. This does not authorise application changes or alter the planned scope or release gates. Then establish the interface and addressing model before designing configuration import or the portable inventory format. Investigate offline IPAM network configuration import ([#558](https://github.com/Caffoot/Caffoot-Lite/issues/558)), with a preview and authorised confirmation before any records are saved.

**Provisional for v2.3.2:** bring forward portable, versioned JSON inventory export and investigate compatible import through the existing import workflow ([#346](https://github.com/Caffoot/Caffoot-Lite/issues/346)). Keep #346's existing Milestone 05 assignment pending a separate decision. Supported formats and source versions require verification. CSV work ([#288](https://github.com/Caffoot/Caffoot-Lite/issues/288)) stays in its existing Milestone 05 plan. Inventory JSON is not a complete installation backup.

Website maintenance [#575](https://github.com/Caffoot/Caffoot-Lite/issues/575) is separate, after v2.3.2 publication and before v2.3.3. This is scheduling only, not implementation or deployment approval. Deployment and private acceptance research [#580](https://github.com/Caffoot/Caffoot-Lite/issues/580) is separate and does not authorise implementation or changes to infrastructure.

### Customer and Departmental Work

[Steve approved moving the first Sales & CRM delivery to v2.4.0, Milestone 03](https://github.com/Caffoot/Caffoot-Lite/issues/432#issuecomment-7549895198). The agreed scope is unchanged: Customers, multiple customer locations, Contacts, Opportunities, Sales Activities, Customer Quotations and an actionable Sales Pipeline dashboard. Milestone 02 focuses on consolidating the existing IT platform and completing approved infrastructure work. Detailed CRM design and implementation require separate approval. A later customer workspace could let external account holders raise sales enquiries, quality complaints and product technical support requests. Requests would go to the appropriate department, with external customers kept separate from internal business information.

[Broader departmental work](https://github.com/Caffoot/Caffoot-Lite/issues/353) and [Technical & Quality](https://github.com/Caffoot/Caffoot-Lite/issues/434) are examples of how the system could grow across departments. These are planning directions only; the detailed designs, access safeguards and implementation require separate approval.

### Provisional Release Plans for Milestones 03–08

These groups are for discussion, not delivery commitments. Later work can move or split as scope and customer needs become clearer. Detailed design and implementation require separate approval. Cross-milestone entries are later parts of existing proposals, not issue reassignments.

#### 03 — Connected Departments (v2.4.x)

| Version | Provisional focus | GitHub issues |
| --- | --- | --- |
| v2.4.0 | Initial Sales & CRM delivery (full agreed first-release scope above) | [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432) |
| v2.4.1 | Engineering and Facilities requests and repair history | [#353](https://github.com/Caffoot/Caffoot-Lite/issues/353) |
| v2.4.2 | Internal Technical & Quality intake and investigation | [#434](https://github.com/Caffoot/Caffoot-Lite/issues/434) |
| v2.4.3 | External Customer Workspace, subject to security acceptance | [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432), [#434](https://github.com/Caffoot/Caffoot-Lite/issues/434) |
| v2.4.4 | IT documents and version history, followed by a small departmental trial | [#237](https://github.com/Caffoot/Caffoot-Lite/issues/237), [#436](https://github.com/Caffoot/Caffoot-Lite/issues/436) |
| v2.4.5 | Independent Staff record deletion and review of v2.1 guide links | [#471](https://github.com/Caffoot/Caffoot-Lite/issues/471), [#495](https://github.com/Caffoot/Caffoot-Lite/issues/495) |
| v2.4.6 | Regional date formatting, independent of the deployment time zone | [#430](https://github.com/Caffoot/Caffoot-Lite/issues/430) |

The Customer Workspace is provisionally next after Sales, Engineering and Technical & Quality. It must pass security design and acceptance checks for customer isolation, server-side permissions, account recovery, attachments and private notes. Sales enquiries go to Sales and quality complaints to Quality; product technical support routing and authorised transfers need separate design. If the safeguards aren’t ready, move the workspace rather than weaken them. Existing v2.1 links remain in place unless a separate review approves a transition.

#### 04 — Business Operations (v2.5.x)

| Version | Provisional focus | GitHub issues |
| --- | --- | --- |
| v2.5.0 | Supplier quotations using the existing Supplier catalogue | [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370) |
| v2.5.1 | Basic Production job tracking | [#433](https://github.com/Caffoot/Caffoot-Lite/issues/433) |
| v2.5.2 | Purchase Orders, with Goods In designed separately | [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370) |
| v2.5.3 | Product testing and inspection linked to a product or job | [#434](https://github.com/Caffoot/Caffoot-Lite/issues/434), [#433](https://github.com/Caffoot/Caffoot-Lite/issues/433) |
| v2.5.4 | Planned machinery servicing | [#353](https://github.com/Caffoot/Caffoot-Lite/issues/353) |
| Later v2.5.x | Goods In, separate from Supplier Quotations and Purchase Orders | [#370](https://github.com/Caffoot/Caffoot-Lite/issues/370) |

The first Customer Quotations delivery is planned for v2.4.0 ([#432](https://github.com/Caffoot/Caffoot-Lite/issues/432)). Keep it distinct from Supplier Quotations. Any later customer orders or quotation enhancements are provisional and require separate approval. Reuse relevant receipt safeguards without duplicating IT stock workflows. Start with practical job tracking rather than a full Production ERP or accounting suite.

#### 05 — Business Intelligence & People (v2.6.x)

| Version | Provisional focus | GitHub issues |
| --- | --- | --- |
| v2.6.0 | Full, filtered and single-device print/PDF reports | [#290](https://github.com/Caffoot/Caffoot-Lite/issues/290) |
| v2.6.1 | Permission-filtered CSV exports | [#288](https://github.com/Caffoot/Caffoot-Lite/issues/288) |
| v2.6.2 | One practical HR workflow, using existing Staff identities | [#435](https://github.com/Caffoot/Caffoot-Lite/issues/435) |
| v2.6.3 | Asset labels with stable device links and normal access checks | [#287](https://github.com/Caffoot/Caffoot-Lite/issues/287) |
| v2.6.4 | Optional, resumable physical stocktakes without automatic inventory changes | [#322](https://github.com/Caffoot/Caffoot-Lite/issues/322) |
| v2.6.5 | CSV import and updates with preview, validation and all-or-nothing writes | [#288](https://github.com/Caffoot/Caffoot-Lite/issues/288) |
| v2.6.6 | On-demand audit reports first; scheduled delivery as a separate increment | [#340](https://github.com/Caffoot/Caffoot-Lite/issues/340), [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339) |

Inventory reports will not include the Caffoot Lite application version; whether to show report generation timestamps remains a design decision. HR needs separate, restricted access, not the Staff directory’s visibility. Inventory exports are not backups. Accounting integration ([#370](https://github.com/Caffoot/Caffoot-Lite/issues/370)) remains optional exploration; no provider or native accounting system is selected.

#### 06 — Advanced Infrastructure & Larger Organisations (v2.7.x)

| Version | Provisional focus | GitHub issues |
| --- | --- | --- |
| v2.7.0 | Optional availability monitoring for known devices | [#236](https://github.com/Caffoot/Caffoot-Lite/issues/236) |
| v2.7.1 | Explicitly scoped, read-only inventory discovery with review before import | [#320](https://github.com/Caffoot/Caffoot-Lite/issues/320) |
| Later v2.7.x | MSP customer isolation and overlapping networks, subject to security and upgrade design | [#234](https://github.com/Caffoot/Caffoot-Lite/issues/234) |

Keep monitoring, discovery and MSP isolation separate. Before reusing an IP block structure for another customer, prove end-to-end isolation and preserve single-organisation upgrades. Never copy live customer data.

#### 07 — Identity & Access (v2.8.x)

- **v2.8.0 · Optional sign-in for Caffoot Lite.** Investigate integrating with an established identity provider, including whether direct directory sign-in ([#240](https://github.com/Caffoot/Caffoot-Lite/issues/240)) solves a need it does not cover. Preserve MFA, local administrator recovery and Caffoot Lite’s access controls.
- **Later investigation · Single sign-on for other business applications.** Retain [#297](https://github.com/Caffoot/Caffoot-Lite/issues/297)’s separate possibility of Caffoot Lite providing single sign-on to other applications. Neither an identity architecture nor a provider has been selected.

#### 08 — Advanced IT Operations (v2.9.x)

- **v2.9.0 · Managed inventory, if justified.** Start by assessing a read-only connection to an established endpoint tool ([#293](https://github.com/Caffoot/Caffoot-Lite/issues/293)).
- **Later exploration.** Assess existing tools for patch visibility ([#294](https://github.com/Caffoot/Caffoot-Lite/issues/294)) and consent-based remote assistance ([#295](https://github.com/Caffoot/Caffoot-Lite/issues/295)) before considering native capabilities. Prefer established solutions for automation as well ([#296](https://github.com/Caffoot/Caffoot-Lite/issues/296)).
- **Unnumbered for now.** Native endpoint management, patch deployment, remote control and automation, domainless sign-in ([#298](https://github.com/Caffoot/Caffoot-Lite/issues/298)) and trusted-device access ([#299](https://github.com/Caffoot/Caffoot-Lite/issues/299)) need clear customer demand and demonstrated technical and security feasibility before receiving release numbers.

## Ideas Under Consideration — Not Yet Scheduled

Explore [future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) for other ideas. Placement in a milestone is not approval to build a feature or a promise to deliver it.

Earlier release chronology and instructions remain in [version history](https://github.com/Caffoot/Caffoot-Lite/releases) and the [documentation archive](docs/historical/README.md).

## Help Shape Caffoot Lite

You don't need to write code to contribute. Share your experience, tell us what was difficult or suggest something useful.

- **[Suggest a feature or report a bug](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose)** — use one issue per suggestion, so decisions remain easy to follow.
- **[Find ways to contribute](docs/Community-Participation.md)** — testing, documentation and practical feedback are welcome.
- **[Read the contribution guide](CONTRIBUTING.md)** — our shared standards for welcoming and constructive participation.

Please [report security vulnerabilities privately](SECURITY.md), not in public issues.

---

*Updated: 7 December 2026.*
