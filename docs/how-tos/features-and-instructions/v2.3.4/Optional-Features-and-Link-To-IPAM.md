<a id="optional-features-basic-ipv4-and-link-to-ipam"></a>

# Optional Features, Basic IPv4 And IPv6, And Link To IPAM

## Choose The Features Your Organisation Uses

If you only need a list of equipment, you can use **Devices** on its own. You can also manage IP addresses without a Device inventory or document **Network Racks** independently. **IT Assets** controls stock and circulation. **Suppliers** controls Supplier Management. Switching a feature off keeps its records for later.

- **Setting up Caffoot Lite?** [Choose your first features](#first-run-onboarding) or [enable another feature later](#enable-a-feature). You need an administrator account to change these choices for everyone.
- **Recording an address?** [Compare basic and managed addresses](#understand-basic-and-managed-ip-addresses) before you [link a saved address to IPAM](#deliberately-link-a-saved-basic-address).

An **optional feature** is an organisation-wide choice. A **permission** decides what a particular account may read or change. Both must allow the action. For example, enabling IPAM does not give a Staff Member access to it, and a saved IPAM Edit permission cannot override the organisation's decision to disable IPAM.

### First-Run Onboarding

A new installation offers **Welcome / Choose Your Features** after the administrator signs in with MFA. **Devices**, **IP Address Management**, **Network Racks**, **Suppliers**, **Equipment Lifecycle** and **IT Assets** all start off. Choose any combination, including none, and select **Save & Continue**. This saves the organisation's choices, not your personal preferences.

Before saving, choose **Reload Saved Choices** beside **Save & Continue** to read the organisation’s saved choices again. This replaces the selections you were reviewing; new selections made while the read is in progress are kept. If the read fails, check your connection and select **Reload Saved Choices** again. Reloading does not save or enable features.

With all six off, the administrator Dashboard shows **Your Workspace** without disabled inventory statistics. Staff Members, Departments, Service Desk and My Account remain available to eligible users. You can change individual choices later in **Settings & Data → Optional Features**. Upgraded installations do not show the one-time form and keep their saved choices.

![The Your Workspace dashboard with Staff Members, Departments and Service Desk after leaving optional features off.](../v2.3.2/screenshots/first-run-onboarding/workspace-desktop-light.png)

*An administrator can use Your Workspace without setting up any inventory features.*


### Before You Start

- To change feature switches, sign in as an active **Administrator** and complete the required MFA verification. MFA is the additional authenticator check used to protect privileged access.
- To use an enabled area, your account needs its relevant section permission and must satisfy the account's MFA requirements. Read access allows inspection; Edit access allows permitted changes.
- To create a Device or edit an ordinary Device field, you need **Devices Edit**. Adding a Device without an IP address does not require IPAM Edit.
- To link a basic Device address to managed IPAM, both Devices and IPAM must be enabled, and you need **Devices Edit and IPAM Edit**.
- To change Rack placement, Network Racks must be enabled and you need the appropriate Rack permissions. Devices Edit alone does not grant permission to move equipment in a rack.

Ask your administrator about a missing area or unavailable action. Do not change an organisation-wide switch merely to work around your own account permissions. [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) explains access in detail.

### Find And Read The Feature Cards

Open **Settings & Data → Optional Features**. The cards are grouped as follows:

| Group | Card | What It Controls |
| --- | --- | --- |
| Infrastructure | **Devices** | The Device inventory and its permitted workflows, including optional basic IP information |
| Infrastructure | **IP Address Management** | IPAM subnets, address allocations and VLANs |
| Infrastructure | **Network Racks** | Rack records, accessories and permitted placement workflows |
| Additional Features | **Suppliers** | Company records, categories, locations, contacts and notes in [Supplier Management](Supplier-Management.md) |
| Additional Features | **Equipment Lifecycle** | Physical Device dates, warranty and replacement warnings and lifespan settings in [Equipment Lifecycle](Equipment-Lifecycle.md) |
| Additional Features | **IT Assets** | Stock receipts, inventory, readiness checks, equipment issue and return, write-offs and related stock reporting |

![Optional Features showing Devices, IP Address Management, Network Racks, Suppliers, Equipment Lifecycle and IT Assets enabled.](../v2.2/screenshots/batch-7a/optional-six-feature-cards.png)

*All six Optional Features are enabled in this fictional example; enabling a feature does not grant account permissions.*

### Feature Access And Retained Information

The six switches do not create six new permission roles. Check the appropriate effective grant independently:

| Switch | Access When Enabled | What Turning It Off Preserves |
| --- | --- | --- |
| Devices | Devices Read to inspect; Devices Edit for ordinary permitted changes | Permanent Device identity, details, custody/stock references and history; other features do not gain general Device access |
| IP Address Management | IPAM Read/Edit; related Device edits and explicit linking have their additional requirements | Subnets, VLANs, address notes, allocations and managed/basic distinctions; saved managed Device IPs become protected from editing |
| Network Racks | Racks Read/Edit; linked Device operations still require Devices enabled and applicable access | Enclosures, accessories, faces/U spans and shelf associations; protected mounted/shelf Device location survives unrelated edits |
| Suppliers | Suppliers Read/Edit; viewing/associating equipment also respects Devices or IT Assets access and action-specific administrator restrictions | Companies, categories, contacts, locations, notes, Issues and saved equipment/receipt associations |
| Equipment Lifecycle | Devices Read for permitted physical Device lifecycle information; Devices Edit to change ordinary lifecycle dates; administrator for Lifecycle Settings and manual replacement overrides | Recorded dates, lifespan configuration, warning periods and manual overrides; it has no independent section-permission column |
| IT Assets | IT Assets Read/Edit; registering/reissuing a Device also requires its relevant Devices rights | Receipts, stock units, movements, readiness, issue/return/write-off records, associations and individual Device references |

Equipment Lifecycle can be enabled independently, but it does not make hidden Devices readable. Supplier/stock work also does not reveal hidden equipment merely because its own switch is enabled. [Equipment Supplier Integration](Equipment-Supplier-Integration.md) and [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) give the precise cross-section procedures.

An available card shows **Enabled** or **Disabled**. A disabled card has an **Enable Feature** switch; an enabled card's switch is labelled **Enabled**. The switch's accessible name identifies the feature being enabled or disabled.

**Staff Members** and **Departments** are core areas, subject to their permissions. They have no Optional Features switch and do not have to be populated. **Settings & Data**, account administration and **My Account** remain available under their respective authorisation rules even if every optional area is off. This does not give ordinary users administrator access. **Service Desk has no separate Optional Features switch.** Technicians need the relevant **Service Desk** permission. Equipment-linked tickets also require access to the relevant enabled equipment area. General IT Requests do not require Devices or IT Assets. **My Tickets** is available to an account linked to an active Staff Member, even with both features off. **My Equipment** also needs Devices or IT Assets enabled. Neither personal view grants inventory access. See [Service Desk Tickets](Service-Desk-Tickets.md) and [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md).

An administrator can still open **Dashboard** with every optional feature off. **Your Workspace** shows the core areas without inventory summaries. Other users only see the Dashboard when their existing workspace access allows it. **Audit Trail** navigation still requires readable inventory access; it is not shown in the all-off workspace. The authorised administrator's account, role and security history summaries remain available to the underlying history API; this is not a promise that an all-off Audit Trail screen is available. See [Read The Audit Trail](Audit-Trail.md) for the normal authorised screen workflow.

### Enable A Feature

1. Open **Settings & Data → Optional Features** as an administrator.
2. Find the relevant card, for example **Devices** under **Infrastructure**.
3. Turn on its **Enable Feature** switch.
4. Wait for the save to finish. The interface reports **Optional feature setting saved.** and the card displays **Enabled**. There is no separate page-wide Save button. When Equipment Lifecycle is enabled, its card also offers **Lifecycle Settings**; enabling the card alone does not configure warranty or replacement warning periods.
5. Open the feature from the navigation and check that the intended accounts have the necessary section permissions. To change permissions for one account, an administrator opens **Staff → Staff Members**, opens **Staff Details** for the person and selects **Manage Permissions**.

The switches are unavailable while a change is being saved. If you see an error, check the card’s current **Enabled** or **Disabled** status before trying again.

### Disable Or Re-Enable A Feature

1. Before disabling, tell affected colleagues which area will become unavailable and finish any work that depends on it.
2. Open **Settings & Data → Optional Features** and turn off the enabled feature's switch.
3. Read the confirmation that saved data and permissions will be retained. Choose **Cancel** to leave the feature enabled without saving a change, or confirm to disable it.
4. Wait for the saved **Disabled** state. The section's navigation and feature-specific actions disappear, and its operations are blocked on the server as well as in the interface. A previously opened page does not bypass this restriction.
5. To restore access later, enable the same card. The retained records and saved permissions apply again; colleagues still need the required account access and MFA verification.

For example, disabling Network Racks asks **“Disable Network Racks? Saved data and permissions will be retained.”** Read it before choosing Cancel or confirming.

Disabling does not delete inventory, stock, placements, address relationships or history. Successful setting changes are recorded with the administrator and previous/new state. Turning off IT Assets also hides its stock information in related views; it does not turn managed Devices into anonymous stock or erase their identity.

### Defaults And Independent Use

A new installation starts with all six switches off until the first administrator makes a choice. If a save is rejected and the saved choices have not changed, your selections stay in the form so you can try again. If someone else changed the saved choices, review the current settings before continuing. When feature settings were introduced in schema 13, that migration enabled Devices, IPAM and Network Racks for existing installations, even if the inventory was empty. Current upgrades preserve the choices already saved, including features you turned off; they do not repeat those old defaults or ask you to go through first-run onboarding again. For an existing installation, use the isolated [upgrade guidance](Legacy-Import-and-Docker-Upgrade.md); verify your own isolated upgrade and matching-image recovery before changing production. The recorded recovery tests cover local AMD64 source builds, not Raspberry Pi, Portainer or ARM64 recovery.

| Intended Use | Feature Choices And Practical Effect |
| --- | --- |
| Record equipment without managing networks | Enable Devices; IPAM and Network Racks may remain off. Devices may have no IP, or you can save basic IPv4 and IPv6 addresses without an IPAM allocation. |
| Manage address space alone | Enable IPAM. Subnet and independent allocation work remains available with IPAM permissions; Device access is not granted. |
| Document rack enclosures and accessories | Enable Network Racks. Independent rack operations use Rack permissions; operations involving Devices still require the Devices feature to be enabled. |
| Manage stock without a general Device inventory | Enable IT Assets. Stock workflows use IT Assets permissions; registering or changing an individual Device record also needs the applicable Devices access. |
| Record Devices without stock management | Enable Devices and leave IT Assets off. The ordinary Add Device route remains available. |

Enabling one area never silently enables another. Some linked operations need both areas, while their independent records remain usable. Import and Clean Start have their own existing safeguards, including the required enabled inventory sections; they are not ways to bypass a disabled feature. Use the relevant maintained procedure before attempting either operation.

### Worked Example: Independent Infrastructure

A fictional training team wants to record printers and enclosures without managing addresses. Enable Devices and Network Racks, leaving IPAM off. Give its inventory editor Devices Edit and Racks Edit through the separate permission workflow. Record an address-free printer and an actual shelf association. Enabling IPAM later will not create subnets or link any basic addresses; an IPAM editor must prepare the networks and a user with both Edit grants must deliberately link a saved basic address.

For a lifecycle review, enable Equipment Lifecycle and use **Lifecycle Settings** to open its administrator configuration. Follow [Equipment Lifecycle](Equipment-Lifecycle.md) for warning periods/lifespans, physical Device dates, manual override permissions and Save/Cancel behaviour. Enabling the switch does not fill missing dates or automatically retire, return or replace equipment. While Lifecycle is off, authorised stock transactions still capture eligible first-service dates; the switch hides lifecycle controls/warnings while retaining that first-service information.

## Understand Basic And Managed IP Addresses

An IPv4 address is a four-part number such as the fictional `192.0.2.10`. An IPv6 address can look like `2001:db8:20::43`. A **subnet** is a managed network range, such as `192.0.2.0/24` or `2001:db8:20::/64`; the prefix describes the size of that range. A **basic address** records a Device's IP without creating an IPAM allocation. A **managed address** has the normal IPAM relationship and allocation safeguards.

| Device Address State | What You Can Do |
| --- | --- |
| No primary IP | Save the Device without an address, with IPAM on or off. |
| Basic, with IPAM off | Enter or change an optional valid IPv4 or IPv6 address using Devices Edit, without configuring a subnet. Use the address-family choice in Networking for IPv6. |
| Basic, with IPAM on | Continue editing the same basic address using Devices Edit. A normal Save does not link it, even if a matching subnet now exists. |
| Managed, with IPAM off | Read the existing address on the Device. It is protected from editing and its allocation is retained. |
| Managed, with IPAM on | Use the established managed-IP controls and required IPAM Edit permission for address changes. |

Basic does not mean unchecked. The address must be valid and unique, and must not conflict with another Device, a reservation or a protected gateway. The server checks retained information even where you cannot view all of it. Do not use an error as evidence that an address is free.

### Save A Device With No IP

An offline printer awaiting network configuration is a useful example. All names and networks in this guide are fictional; use your organisation's approved records when working on real equipment.

1. With **Devices** enabled and Devices Edit, open **Devices → Add Device**. To amend an existing address-free Device, open its details and choose **Edit Device**. Clearing an existing managed address is a managed-IP change and also requires enabled IPAM and IPAM Edit.
2. Complete the required identity and hardware fields for that Device type.
3. Open **Networking** and leave **IP Address** empty. No subnet is needed for an address-free Device.
4. Select **Save Device** and reopen the Device to check its details. Saving an empty address creates no IPAM allocation.

Leave the form without saving to discard your edits, confirming any unsaved-change prompt. Existing-Device editing uses **Back To Details**; the Add Device form provides **Cancel**. A validation rejection means you should correct the stated fields and save again, rather than assume part of the Device was recorded.

### Enter A Basic IPv4 Address

Use this workflow when your organisation deliberately records Device IPs without using IPAM. Creating a new basic address requires IPAM to be off; merely lacking IPAM permission does not select basic mode.

1. Ask an administrator to open **Settings & Data → Optional Features**, disable **IP Address Management** and confirm. This affects everyone using IPAM, so agree the change first.
2. With Devices Edit, open **Devices → Add Device**, or edit a Device that has no address or is already basic.
3. Open **Networking** and enter an unused valid address in **IP Address**, for example `192.0.2.10`. The form explains **Optional basic IPv4. No subnet or allocation is created.**
4. Complete the remaining required Device fields, then select **Save Device**.
5. Reopen **Device Details → Network** and check the saved **Primary IP**. The subnet is **Not Linked**.
6. If an administrator later re-enables IPAM, reopen the Device and confirm that the address remains recorded. It stays basic until an authorised user deliberately links it.

To record more than one address, use [Add IP Address on Networking](Devices.md#add-multiple-ip-addresses). Recording a basic IPv4 or IPv6 address does not create an allocation. IPv6 addresses are shown as individual recorded entries, not as an address grid.

An existing managed address does not become basic when IPAM is disabled. Its address field remains read-only. Re-enable IPAM and use the authorised managed-address workflow if it needs changing.

A previously basic address remains editable after IPAM is enabled. You may change it to another valid unused address or clear it; its basic mode is retained until explicit linking. Saving Device notes, restarting the application or using an inventory check does not create a subnet or silently allocate the address.

### Read Basic IPs Outside Subnets

Open **IPAM → Overview → Basic IPs Outside Subnets**. This count shows saved basic Device addresses that fall outside all configured managed subnets. It excludes Devices with no IP and basic addresses already inside an existing managed network.

For example, a basic `192.0.2.10` counts when no managed subnet contains it. After an authorised editor creates the fictional `192.0.2.0/24` subnet, the count falls even though the Device is still basic. A lower count therefore does not prove that linking has happened. Check the Device's association and IPAM allocation separately.

The card requires effective Devices Read **and** IPAM Read. It is hidden if either feature or permission is unavailable, rather than revealing a Device-derived total to an IPAM-only viewer. Next-available IP suggestions avoid known basic addresses, but this does not convert them into managed allocations. An IPAM address card can remain **Available** until explicit linking, so inspect the saved Device as well before allocating an address.

## Deliberately Link A Saved Basic Address

Linking connects one existing basic address to an existing managed subnet. It preserves the Device's identity and changes how that address is managed. The control is labelled **Link To IPAM**.

1. Ensure **Devices** and **IP Address Management** are enabled and your account has both Devices Edit and IPAM Edit. Finish or cancel any open edit of this Device first.
2. Open **Devices**, open the Device's read-only **Details** view, then select **Network**. This is **Device Details → Network**, not **Edit Device → Networking**.
3. Under **Network Identity → IPAM Association**, select **Link To IPAM**. Check that the displayed Device name and exact saved address are correct.
4. Review **Existing Subnet**. Only existing managed subnets containing that address are offered. An IP Address Block alone is not an addressable subnet.
5. If the dialogue says **No suitable existing subnet**, submission is disabled. Select **Cancel**. An authorised IPAM editor must create the correct subnet separately using IPAM's existing subnet controls, then reopen this workflow. Nothing is created automatically.
6. Before confirming, recheck the exact address under **IPAM → IP Addresses**. Investigate any assignment, reservation, gateway restriction or other conflict. Do not release another allocation to force this Device into it.
7. Choose the matching **Existing Subnet**, for example **Office LAN** with address range `10.0.0.0/24` for the fictional Device Basic Inside at `10.0.0.20`. Check the complete selected name and CIDR in the wrapping text beneath the selector, then select **Link To IPAM**.
8. After **Device address linked to IPAM.**, check **Device Details → Network** for the managed subnet. Check **IPAM → IP Addresses**: the address shows **Static Address** for the correct Device.

The Device association and IPAM allocation save together. Before saving, **Cancel** or Escape returns to **Network** and the action for that exact address. Neither changes any records. If another person changes the Device or allocation before you confirm, or the Device has an active edit, the server rejects the request without a partial link. Cancel, refresh the relevant records, resolve the stated problem and begin again. Retrying the same dialogue will not pick up the latest changes. Reopen it from the current Device record.

After successful linking, the existing managed-IP permissions apply. Disabling IPAM later preserves the managed relationship and makes its address read-only; it does not unlink it or turn it back into basic mode.

![Link To IPAM showing Basic Inside, address 10.0.0.20, and Office LAN, 10.0.0.0/24, selected.](../v2.3.3/screenshots/device-link-basic-address-current.png)

*Check the full name and range beneath Existing Subnet before choosing Link To IPAM. Nothing has been linked yet.*

*A [saved managed-address example](../v2.3.3/screenshots/device-network-managed-current.png) shows how the result differs from the chooser.*

## Preserve Devices When Network Racks Is Off

Turning off Network Racks hides Rack-specific controls while retaining the saved placement. Ordinary, type-appropriate non-Rack mounting choices remain available for equipment without a protected Rack placement.

For a fictional switch already mounted in **Training Rack**, an authorised Devices editor can update an unrelated field while Network Racks is off:

1. Open the Device's **Details**, then **Edit Device**.
2. Change the intended ordinary field, such as **Notes**.
3. Leave the protected mounting and location information alone. Existing Rack-mounted or shelf-associated equipment has its placement controls hidden and its saved **Location** protected while Racks is disabled.
4. Select **Save Device** and confirm the intended ordinary change.
5. When the administrator re-enables Network Racks, reopen the Device and rack to verify the retained placement.

The saved mount type, Rack reference, U position/span, face, shelf association and ordinary Location text remain unchanged by that unrelated edit. The server preserves omitted hidden values and rejects attempts to change protected placement. A hidden Rack is not a missing record, and disabling the feature is not an unmounting operation.

When Rack information is unavailable, related views may show **Rack information is not available with your current access.** Do not recreate a rack or shelf merely because its details are hidden. To deliberately move or unmount equipment, re-enable Network Racks and use the existing placement workflow with the required permissions.

![Edit Device for Core-Switch-01 with its protected Server Room Location visible and Rack placement controls hidden.](../v2.3.2/screenshots/device-location-with-racks-disabled-desktop-light.png)

*With Network Racks off, the saved Rack relationship protects Location during unrelated Device editing. Hidden controls do not mean the Device has been detached.*

*Related views: [the matching saved shelf Location](../v2.2/screenshots/batch-7a/devices-details-shelf-location.png) and [Training Rack Front elevation](../v2.2/screenshots/batch-7a/racks-front-read-only.png) show the saved shelf relationship. To see the elevation, re-enable Network Racks and use an account with access to that rack. A Device linked to a rack shelf displays **On A Shelf**.*

## Troubleshooting And Safe Recovery

| Problem | What To Check Or Do |
| --- | --- |
| A feature is enabled but absent from my navigation | Check your section permission, MFA and account status with an administrator. Enabling a feature grants no account access. |
| I cannot change Optional Features | The controls require an active, MFA-verified administrator. Ordinary section Edit rights are insufficient. |
| Suppliers is missing | Check the Suppliers switch and effective section access. |
| A feature switch appears to revert | Wait for the pending save, read its error and check the reloaded saved state. Verify your session before trying again. |
| I cannot edit the Device's IP | Determine whether it is managed. Managed changes require enabled IPAM and IPAM Edit; turning IPAM off preserves the address read-only. |
| I cannot start a new basic address with IPAM on | The basic entry route starts with IPAM disabled. A previously basic Device remains editable after re-enabling; a new managed address uses the normal subnet workflow. |
| **Link To IPAM** is absent | Check for an eligible saved basic address, enabled Devices and IPAM, and both Edit permissions. The repeatable address workflow can link an eligible IPv4 or IPv6 entry to an existing managed network of the same address family. Already managed addresses and Devices without an address do not qualify. |
| The dialogue has no suitable subnet | Create an appropriate managed subnet separately through authorised IPAM controls. An organisational address block does not substitute for it. |
| Linking reports a changed Device or active edit | Finish or cancel the edit, refresh Details and reopen the dialogue. Recheck the current saved address before confirming. |
| An address is rejected although I cannot see its owner | Ask an authorised administrator to investigate. Hidden records still protect uniqueness and reservations; do not bypass the conflict. |
| The out-of-subnet count is zero but the Device is not linked | A basic address inside a configured subnet is excluded from that count. Use the explicit link workflow. |
| Rack or shelf details disappear | Check the feature switch and Rack permissions. The saved relationship is retained; do not create replacements for hidden data. |
| An action fails after an area was disabled | Its access is checked again when saving. Re-enable only if the organisation intends to use it, then reopen the workflow and review the current records. |

Feature and permission restrictions apply to direct requests as well as visible controls. Hidden stock, Rack and subnet collections are not made available merely by opening a linked Device. A Device's own saved primary address may remain visible as Device information; that does not grant access to the wider IPAM inventory. IPAM-only views also avoid exposing Device-derived names without Device access.

## Related Guides

- [Devices](Devices.md), [IPAM](IPAM.md) and [Network Racks](Racks.md): complete infrastructure procedures.

- [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md): account access, overrides and authenticator requirements.
- [Receive Stock And Stock Inventory](IT-Assets-Stock-Intake.md): configure and receive equipment with IT Assets enabled.
- [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md): circulate equipment and preserve stock history.
- [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md): when stock work also needs access to individual Device records.

[← Guide Index](README.md)
