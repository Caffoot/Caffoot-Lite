# Caffoot Lite — Long-Term Product Vision

> **Agreed long-term product direction — 5 November 2026.** The vision and motto are established; individual future capabilities remain proposals and are not approved development work. The [public roadmap](../../ROADMAP.md) remains the source for released and currently approved work.

> **Simplicity in everything. Your infrastructure. Your users. Your data.**

<a id="brand-wording--product-owner-decision-6-november-2026"></a>

### Brand Wording — Steve’s Decision, 6 November 2026

**Primary brand tagline:** **Simplicity in everything. Your infrastructure. Your users. Your data.**

The first sentence describes how Caffoot Lite should work: easy to install, understand and use. The second expresses the control people should have over their infrastructure, users and information. It reflects the longer-term direction, not a claim that every future capability is available today.

**Short description:** Keep **Infrastructure, Simplified.** wherever shorter wording is more appropriate, rather than removing it from every existing location.

**Current placements:** the repository README and Sign In/About screens carry the approved wording. Any website use or further design changes need separate review and approval. This brand decision is not permission to change the released application or website without approval.


This is our long-term product motto: simplicity in how Caffoot Lite works, and control over the infrastructure, identities and information an organisation manages. It expresses the direction we're working towards, not a claim that every planned capability is available today.

## Why Caffoot Lite Exists

**A self-hosted IT management and identity platform that puts businesses back in control of their infrastructure, their users and their data.**

That is the long-term ambition for Caffoot Lite.

We started with Devices, IP Address Management (IPAM) and Network Racks because every useful IT management platform needs a clear picture of what an organisation owns and operates. Those are the starting point, not the limit of what Caffoot Lite could become.

Many small businesses need capable IT tools but do not have dedicated specialists for every system. The software should help them manage their IT without requiring them to understand the underlying technical details just to perform an everyday task.

## What “Lite” Means

**Simple to use, not simplistic in what it can do.**

“Lite” is a design philosophy, not a promise that the product will always have few features. It means:

- **Straightforward to start:** clear installation, setup and maintenance guidance, with sensible defaults.
- **Understandable to use:** familiar language, consistent navigation and everyday tasks that do not require specialist knowledge.
- **Complexity kept out of the way:** show advanced options only when they are needed, without hiding important safety information.
- **Choice without clutter:** organisations use the capabilities they need without having to configure everything else.
- **Clear control:** administrators understand where their data is, who can access it and how to recover it.

The engineering behind the software may become sophisticated. That complexity should not be unnecessarily passed on to the people using it.

## Who It Is For

**Small Businesses, IT Teams and Home Labs** are our audience today and remain central to the long-term direction.

A home-lab user should be able to document a handful of devices without setting up a helpdesk or identity service. A growing business should be able to expand into more capable management without starting over with another product.

## The Long-Term Direction

These are areas to explore, **not commitments to build every capability**.

### Infrastructure And Assets

Keep an accurate record of devices, IP addresses, racks and their connections. Explore equipment lifecycle, warranties, assigned assets, reporting, network interfaces and visual topology.

### People And IT Support

Explore employee and department records, equipment assignment, a practical service desk and clear documentation linked to the people and systems concerned.

### Monitoring And Operations

Explore optional infrastructure and device monitoring, meaningful alerts, endpoint management, patching and authorised remote support. The smallest useful experience should come before enterprise-scale complexity.

### Identity And Access

The eventual ambition is **domainless computer sign-in and access management**, with a self-hosted identity service that can serve organisations without requiring a traditional Windows Active Directory domain.

**Working alongside existing directories is also important.** Organisations should have a choice: integrate existing directory services where appropriate or, in the longer term, explore managing supported identities and devices without a traditional domain.

Computer sign-in, application single sign-on and directory integration are different technical capabilities. Any implementation will need separately approved designs, secure standards-based components, independent security review and reliable recovery arrangements. We must not assume that current Caffoot Lite user accounts can already sign users into computers.

## Data Sovereignty By Design

Our goal is to let organisations retain practical control over their information and the services they rely on:

- Run the platform on infrastructure they control, without a mandatory vendor-hosted management account.
- Know where data is stored and how to export, back up, restore and migrate it.
- Control administrators, permissions and security policies.
- Choose integrations rather than being required to use an external cloud service for ordinary operation.
- Allow authorised people to work securely from outside the building, without treating direct public exposure as a safe default.
- Plan for failures: loss of internet, power or an identity server must not turn recoverable problems into unnecessary lockouts.

**Self-hosted does not automatically mean secure, private or highly available.** Those outcomes require careful engineering, deployment choices, updates, tested recovery and honest guidance.

## How This Vision Guides Decisions

When considering a feature, ask:

1. What everyday problem will this solve, and who needs it?
2. Can someone understand the workflow without knowing the technology underneath?
3. Can it be introduced without making existing simple tasks harder?
4. Does it preserve control over data, access and recovery?
5. Can it be optional or introduced in smaller, useful steps?
6. What security, maintenance and compatibility responsibilities does it create?

Features should earn their place by making the product more useful, not by making a longer feature list.

## v2.2 — Everyday IT Management

This section describes the historical Milestone 01 baseline. See [Available Now](../../ROADMAP.md#available-now) for the published release.

Caffoot Lite v2.2.1 builds on v2.2 with improvements to saving personal details, temporary sign-in messages and network rack controls. Read the [v2.2.1 guides](../how-tos/features-and-instructions/v2.2.1/README.md) and [release notes](../historical/release-notes/Release-Notes-v2.2.1.md).

See the [roadmap](../../ROADMAP.md) for maintenance scope. Broader product proposals are not part of the maintenance release.

<a id="current-development-target--unreleased-v22"></a>

Caffoot Lite provides self-hosted device inventory, subnet-first IPv4 IPAM, rack documentation, Audit Trail, a refreshed interface, a central SQLite database, permissions, multi-user access and multi-factor authentication.

[Issue #282](https://github.com/Caffoot/Caffoot-Lite/issues/282) preserves the original interface integration requirements and development history.

**v2.2 — Everyday IT Management** extends that foundation with Staff Members and Departments, roles and optional features, equipment stock/custody and handovers, Suppliers and Lifecycle, and employee/technician Service Desk with email and reporting. These workflows are implemented; see the installation and recovery guidance for verification and limits. See the [v2.2 guides](../how-tos/features-and-instructions/v2.2/README.md).

**Domainless computer sign-in, SSO, remote management and monitoring remain future proposals.** They require their own approved requirements, security review and implementation. The Service Desk is part of v2.2, rather than an unimplemented long-term idea.

## From Vision To Work

Milestone 01 delivered v2.2. Its functionality and accepted verification limits are described in the [v2.2 release notes](../historical/release-notes/Release-Notes-v2.2.md). [Development Status](../development-guide/Development-Status.md) identifies the published baseline. This does not change the long-term vision or make future capabilities published features.

[GitHub milestones](https://github.com/Caffoot/Caffoot-Lite/milestones) group possible future work into understandable outcomes. The groupings do not authorise development, assign release numbers or promise dates. The [original feature brainstorm](https://github.com/Caffoot/Caffoot-Lite/blob/e1e474b4f971abf940ba6a016680c77a9c04a1a6/docs/product-direction/FEATURE-BRAINSTORM.md) and [original milestone planning](https://github.com/Caffoot/Caffoot-Lite/blob/e1e474b4f971abf940ba6a016680c77a9c04a1a6/docs/product-direction/PROPOSED-MILESTONES.md) remain available as historical context, not current requirements.

Individual feature discussions and decisions belong in [GitHub Issues labelled `future request`](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request). The product owner approves scope before implementation.
