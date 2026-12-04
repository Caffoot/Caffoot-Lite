# Caffoot Lite — Public Roadmap

**v2.2.2 maintenance release (published 4 December 2026):** Unsaved work protection, Rack controls, physical-host deletion and attachment downloads. See the [release notes](docs/historical/release-notes/Release-Notes-v2.2.2.md) and [Development Status](docs/development-guide/Development-Status.md) for the scope and verification. New work requires separate approval.

Caffoot Lite starts with everyday IT management. Our long-term aim is a complete, simple, self-hosted business management system that connects the work of several departments. Departmental features are optional, so organisations can use only the areas they need.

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

- [02 — Connected Infrastructure & Customers](https://github.com/Caffoot/Caffoot-Lite/milestone/21)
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
| v2.3.0 | Infrastructure & Technical Improvements | [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537), [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521), [#312](https://github.com/Caffoot/Caffoot-Lite/issues/312) |
| v2.3.1 | Sales & Customer Foundations | [#432](https://github.com/Caffoot/Caffoot-Lite/issues/432), [#307](https://github.com/Caffoot/Caffoot-Lite/issues/307), [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339) |
| v2.3.2 | Advanced Networking | [#231](https://github.com/Caffoot/Caffoot-Lite/issues/231), [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535), [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319), [#291](https://github.com/Caffoot/Caffoot-Lite/issues/291) |
| v2.3.3 | General Improvements | [#473](https://github.com/Caffoot/Caffoot-Lite/issues/473), [#502](https://github.com/Caffoot/Caffoot-Lite/issues/502), [#487](https://github.com/Caffoot/Caffoot-Lite/issues/487), [#474](https://github.com/Caffoot/Caffoot-Lite/issues/474) |
| v2.3.4 | Everyday Productivity | [#289](https://github.com/Caffoot/Caffoot-Lite/issues/289), [#241](https://github.com/Caffoot/Caffoot-Lite/issues/241) |
| v2.3.5 | Connected Infrastructure | [#235](https://github.com/Caffoot/Caffoot-Lite/issues/235), [#315](https://github.com/Caffoot/Caffoot-Lite/issues/315), [#314](https://github.com/Caffoot/Caffoot-Lite/issues/314), [#313](https://github.com/Caffoot/Caffoot-Lite/issues/313) |

The version numbers and groupings are provisional, not delivery commitments. Bug fixes, security updates or changes in customer priorities may change which version includes a piece of work and shift subsequent version numbers. We’ll keep the existing three-part version numbering.

### Customer and Departmental Work

The proposed first step for [Sales CRM and external customers](https://github.com/Caffoot/Caffoot-Lite/issues/432) is to record customer organisations and contacts. The full CRM proposal extends beyond v2.3.1. A later customer workspace could let external account holders raise sales enquiries, quality complaints and product technical support requests. Requests would go to the appropriate department, with external customers kept separate from internal business information.

[Broader departmental work](https://github.com/Caffoot/Caffoot-Lite/issues/353) and [Technical & Quality](https://github.com/Caffoot/Caffoot-Lite/issues/434) are examples of how the system could grow across departments. These are planning directions only; the detailed designs, access safeguards and implementation require separate approval.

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

*Updated: 4 December 2026.*
