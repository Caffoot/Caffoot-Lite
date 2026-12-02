# Caffoot Lite — Long-Term Planning Milestones

> **Current direction:** v2.2.1 maintenance preparation retains the v2.2 feature set and schema 32. B3 content is owner-accepted; B4 final verification, independent final-head review, final B4 acceptance, required CI and verified publication remain pending. These dated proposals do not authorise new features; see [Development Status](../development-guide/Development-Status.md) and the [roadmap](../../ROADMAP.md).

## Where We Are Today

**Published:** v2.2 provides the connected everyday IT workflows described in the [release notes](../historical/release-notes/Release-Notes-v2.2.md). Existing future requests, planned improvements and unresolved bugs remain open for discussion and prioritisation.

## Established Planning Milestones

GitHub Milestones #20–#25 group future requests by the **benefit to users**, not by a chosen technology. Their existence does not approve any individual implementation, and priorities or boundaries may change after discussion.

### Milestone 01 (#20) — Everyday IT Management

**Outcome:** An IT team can record equipment and stock, manage suppliers and staff, assign equipment, handle returns and support users through a connected, straightforward experience.

These capabilities were delivered in v2.2. Completed planning and decisions remain in [milestone #351](https://github.com/Caffoot/Caffoot-Lite/issues/351) and Git history. Any further improvement needs its own agreed task; this completed milestone does not authorise new development.

### Milestone 02 (#21) — Connected Infrastructure

**Outcome:** Users can see not only what equipment exists but also how it is connected and addressed.

Existing proposals (unchanged):
- [Multiple interfaces, IP addresses and IPv6 — #231](https://github.com/Caffoot/Caffoot-Lite/issues/231).
- [Switch ports, patch panels, cabling, topology diagrams and connection tracing — #235](https://github.com/Caffoot/Caffoot-Lite/issues/235).
- [IP Address Block organisation after import — #312](https://github.com/Caffoot/Caffoot-Lite/issues/312).
- [Documented UPS/PDU power dependencies and impact view — #313](https://github.com/Caffoot/Caffoot-Lite/issues/313).
- [Equipment relationships and dependency impact view — #314](https://github.com/Caffoot/Caffoot-Lite/issues/314).
- [VLAN membership across devices and ports — #315](https://github.com/Caffoot/Caffoot-Lite/issues/315).
- [Optional DNS/DHCP service documentation for each network — #319](https://github.com/Caffoot/Caffoot-Lite/issues/319).

**To decide:** How connections and dependencies should be recorded, what diagrams and tracing can accurately show from entered data, which IPAM/DNS/DHCP fields already exist, and how existing inventory is preserved. No active scanning or network discovery is part of this milestone.

### Milestone 03 (#22) — Inventory Tools, Reporting & Verification

**Outcome:** Build on the connected everyday IT management foundations with faster inventory operations, clear documentation, accurate verification and practical reporting.

Future proposals:
- [Saved views and remembered inventory filters — #241](https://github.com/Caffoot/Caffoot-Lite/issues/241).
- [QR labels linking to authorised asset records — #287](https://github.com/Caffoot/Caffoot-Lite/issues/287).
- [CSV import/export and safe bulk updates — #288](https://github.com/Caffoot/Caffoot-Lite/issues/288).
- [Safe multiple-device duplication — #289](https://github.com/Caffoot/Caffoot-Lite/issues/289). The older issue title refers to reusable templates, but the owner rejected templates during later planning; follow the issue's latest approved decisions.
- [Inventory reports — #290](https://github.com/Caffoot/Caffoot-Lite/issues/290).
- [Data Quality and inventory completeness — #291](https://github.com/Caffoot/Caffoot-Lite/issues/291).
- [Optional stocktakes and asset verification — #322](https://github.com/Caffoot/Caffoot-Lite/issues/322).
- [Audit & Report Delivery — #340](https://github.com/Caffoot/Caffoot-Lite/issues/340).
- [Portable JSON inventory export — #346](https://github.com/Caffoot/Caffoot-Lite/issues/346).
- [In-app IT documentation and revision history — #237](https://github.com/Caffoot/Caffoot-Lite/issues/237).

**To decide:** How tools operate on both Devices and Assets where relevant, safe imports/exports and bulk changes, QR and stocktake identity, report scope, permission checks and lightweight documentation. Although #291 is grouped here, any existing missing-IP behaviour conflicting with Milestone 01's non-networked asset requirements must be handled explicitly during earlier design, not postponed blindly.

### Milestone 04 (#23) — Add Optional IT Operations Capabilities

**Outcome:** Teams can spot and respond to real infrastructure problems without making inventory complicated for everyone.

Existing proposals and possible extensions:
- [Monitoring, alerts and status history — #236](https://github.com/Caffoot/Caffoot-Lite/issues/236).
- Explore endpoint management, patching, automation and authorised remote support **only after separate discussion**.
- [Optional application sections — #238](https://github.com/Caffoot/Caffoot-Lite/issues/238).
- [Optional network discovery and SNMP-assisted inventory feasibility — #320](https://github.com/Caffoot/Caffoot-Lite/issues/320), separately investigated and off by default.

**To decide:** The operational cost, lightweight deployment options, permissions and what happens when a managed device is offline. No device agent or monitoring architecture has been chosen.

### Milestone 05 (#24) — Offer Genuine Identity And Access Choice

**Outcome:** Organisations can manage access through a self-hosted platform, with a long-term route towards domainless computer sign-in and application SSO.

Potential stages to explore:
- [Optional LDAP, LLDAP and Active Directory integration — #240](https://github.com/Caffoot/Caffoot-Lite/issues/240), preserving local administrator recovery.
- Investigate standards-based self-hosted identity services for supported applications.
- Investigate domainless sign-in for supported computers, alongside optional traditional directory integration.
- Work out device enrolment, access removal, offline sign-in, emergency recovery and auditability.
- [Complete account, permission and sign-in audit event coverage — #339](https://github.com/Caffoot/Caffoot-Lite/issues/339), subject to separate approval.

**To decide:** Identity models, supported operating systems, security architecture and recovery design. **Do not build a new authentication protocol or promise an Active Directory replacement before those decisions and independent security validation.**

Identity work may require multiple substantial releases. It must not be bundled casually with an unrelated feature.

### Milestone 06 (#25) — Support Larger And More Varied Organisations

**Outcome:** Growing businesses and service providers can manage more complex environments without compromising the experience of existing users.

Potential directions:
- [MSP customer separation and overlapping networks — #234](https://github.com/Caffoot/Caffoot-Lite/issues/234).
- Safe permissions and data isolation across organisations or customers.
- Practical deployment, backup, recovery and maintenance at different scales.
- [Adoption, tutorials and community feedback — #239](https://github.com/Caffoot/Caffoot-Lite/issues/239).

**To decide:** Whether customer separation is needed in the core experience, and how existing single-organisation installations would migrate safely.

## Future Departmental Asset Direction — Not Scheduled

[Issue #353](https://github.com/Caffoot/Caffoot-Lite/issues/353) records possible future Maintenance, Facilities and Production asset management, such as manufacturing machinery and service schedules. It has **no assigned milestone or implementation approval**. The current independently optional IT Assets direction [#352](https://github.com/Caffoot/Caffoot-Lite/issues/352) remains **IT-focused**, without unnecessary assumptions that would prevent later, separately approved departmental uses. Department membership does not replace [#350](https://github.com/Caffoot/Caffoot-Lite/issues/350) permissions.

## What Must Remain True At Every Stage

- The normal inventory experience stays simple.
- Additional capabilities are not silently enabled for people who do not need them.
- Existing data, permissions and supported upgrade paths are protected.
- Security and recovery are designed alongside features, not left until release day.
- Each milestone can be broken into independently useful, reviewable improvements.
- No feature is called delivered until it is implemented, verified and released.

## How Ideas Become Approved Work

1. Discuss the user problem in plain language.
2. Check whether an [existing future request](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) already covers it.
3. Agree the smallest useful behaviour, dependencies, risks and acceptance checks.
4. Record the product owner's explicit approval in a specific GitHub issue.
5. Only then assign a release target or begin development.

The [public roadmap](../../ROADMAP.md) should list only released work, genuinely active approved work and clearly labelled ideas. These milestones must not be presented as a delivery promise.

## Deliberately Left For Later

- Release numbers beyond published v2.2.
- Delivery dates or estimates.
- A decision to implement all of these possibilities.
- Authentication, device-agent or modular-architecture choices.
- Reopening the completed v2.1 integration recorded in [issue #282](https://github.com/Caffoot/Caffoot-Lite/issues/282) without new evidence and approval.

Those require future discussion and explicit approval.
