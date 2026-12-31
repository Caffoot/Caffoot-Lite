# IPAM: Subnets, VLANs And Individual Addresses

<a id="ipam--subnets-vlans-and-individual-addresses"></a>

[← All Feature Guides](README.md)

## Start With A Task

IP address management (IPAM) records your networks and address allocations. It does not scan the network or configure your equipment.

- [Add one subnet](#worked-example-add-one-subnet) or [generate several subnets](#add-multiple-subnets).
- [Reserve a spare address](#reserve-and-release-a-spare-address) or [assign an address to a Device](#give-an-address-to-a-device).
- [Document DHCP and DNS servers](#document-dhcp-and-dns-servers). DHCP supplies settings such as IP addresses to equipment as it joins a network. DNS translates names to addresses.
- [Define a VLAN](#define-a-vlan-and-assign-ports), [assign it to ports](#choose-the-ports) or [check what deletion will change](#delete-a-vlan).
- [Check before deleting a subnet or block](#delete-a-subnet-or-block-safely).

## Before You Start And Find Your Networks

Use IPAM to check recorded addresses before assigning a new one. IPAM does not scan your network, configure routers, provide DHCP or tell you whether a device is online.

- An administrator must enable **IP Address Management** in [Optional Features](Optional-Features-and-Link-To-IPAM.md). You need IPAM Read to inspect it and IPAM Edit to change its records, with the account's required MFA verification.
- Devices and Network Racks are independent features. IPAM alone supports subnets and independent allocations. Device information and Device actions require the corresponding enabled feature/access; IPAM access does not grant general Device editing.
- Agree the real network plan before saving. Documentation examples must not be copied onto equipment without checking your actual network.

1. Open **IT → IPAM**. **Overview** shows inventory-wide counts for **IP Address Blocks**, **Networks**, **Usable IPv4 Addresses** and **Available IPv4 Addresses In Recorded Inventory**. Select an address-block card to inspect its networks.
2. Open **Organise Networks**. Choose **Network Groups** or **IP Address Blocks** to view the same subnet records organised in two different ways.
   - **Browse IP Addresses** opens one network's addresses; **Edit Subnet** and **Edit Block** open their respective editors when authorised. A block filter can be cleared with **Show All IP Address Blocks**.
3. Open **IP Addresses** and select the required network. Check its CIDR, VLAN, gateway and usable range before editing.
   - For IPv4, search by address or saved hostname and filter the status. A /24 has range controls; other supported prefixes use pages of up to 32 usable addresses. Search/status filters apply to the displayed range or page, so check the other pages if a record seems missing.
4. Use **Next Available: [address]** to open the suggested address, when one is offered. This suggestion does not reserve it. Another editor may use it before you save.

**CIDR** combines a network address and prefix length. For example, `192.0.2.0/24` has usable host addresses `192.0.2.1`–`192.0.2.254`; the network and broadcast boundaries are not usable hosts.

A **gateway** is the router address for that network. A **VLAN** is a numbered logical network association, not an address pool by itself. Use **Add Subnet** to record a network with individual IPs. Use **Create IP Address Block** to organise subnets within a larger address range, or **Create Network Group** to organise networks by place or purpose.

## Understand The Records

Start with a **Subnet / Network** if you want to record addresses. Give it a name and a range in CIDR notation, such as `192.168.10.0/24`. Open it to see a grid of IPv4 addresses or a list of the IPv6 addresses you’ve recorded.

Two optional ways to organise networks serve different purposes.

- Use a **Network Group** such as Head Office or Home Lab to keep networks together even if their ranges are unrelated. The group has no CIDR, gateway or VLAN.
- Use an **IP Address Block** to contain smaller networks within one larger range. Give the block a name and CIDR. It has no gateway, VLAN or addresses of its own to assign. You can put a subnet inside a block or use it on its own.

For each new subnet, choose a purpose (**LAN**, **Management** or **VPN**). A VLAN is optional. For all three purposes, select **Gateway Configured**, **No Gateway** or **Not Yet Known** under **Default Gateway**. There is no default selection. You can still edit older subnets that show **Not Assigned** without choosing a purpose.

The address grid shows **Available**, **Static Address**, **Reserved**, **DHCP Pool** and **DHCP Reservation**. You can add a hostname and **IPAM Notes**. Keep the notes about the address itself so they still make sense if another Device uses it later.

If Caffoot Lite cannot confirm an individual address change, check the saved address or its history before trying again. This also applies when you change only the notes on a Device’s address.

You need **IPAM Edit** to create/update networks or change independent address allocations. A Devices editor with only IPAM Read cannot change a managed primary IP through the Device form. They can still update an existing basic address where the Devices editor permits it.

## Worked Example: Add One Subnet

<a id="worked-example--add-one-subnet"></a>

Use your own network plan. This example records a fictional **Lab Network** on `192.0.2.0/24` with gateway `192.0.2.1` and optional VLAN 50.

1. Open **IT → IPAM** and select **Add Subnet** in the header. The form opens directly for a network.
2. Under **Subnet Details**, enter **Subnet Name**, for example *Lab Network*, and **Network Range (CIDR)**, for example `192.0.2.0/24`. Addressable IPv4 prefixes are /23–/30. For IPv6, use [Record Individual IPv6 Addresses](#record-individual-ipv6-addresses). Names must be unique ignoring case and outer spaces; historical duplicates remain usable until deliberately renamed.
3. Explicitly select **LAN**, **Management** or **VPN** in **Subnet Purpose**.
4. In **Default Gateway**, choose **Gateway Configured** for this example and enter `192.0.2.1` in **Gateway IP**. A suggestion is guidance, not a saved address: enter and check the actual usable host address. For an isolated network choose **No Gateway**; if you have not established its gateway, choose **Not Yet Known** and read the uncertainty guidance.
5. Open **Optional Details** only when needed. Leave **VLAN ID** blank or enter 1–4094; 0 does not mean unassigned.
   - Optionally select a **Network Group**, a containing **Parent IP Address Block**, or enter a **Description**. Open **DHCP And DNS Servers** underneath to document services or a pool. **No Network Group** and **No IP Address Block** are valid independent choices.
6. Select **Save Subnet**. In **Organise Networks**, find Lab Network under **Ungrouped Networks** in Network Groups or **Unassigned Networks** in IP Address Blocks. Use **Browse IP Addresses** to inspect its saved details. **Cancel** abandons the draft; if prompted, **Keep Editing** returns to it and **Discard Changes** leaves saved inventory unchanged.

### If A Subnet Does Not Save

If validation fails, correct each field beside its message. Focus moves to the first invalid visible control; entered values remain. The Network Range message identifies the CIDR problem and clears when the value is valid. Correcting it does not remove an unrelated Gateway IP or other field error. A permission, conflict or save failure appears in the form without a duplicate toast. After a connection failure, check saved inventory before retrying rather than creating another network.

If **Network Group** is no longer available, choose another group or **No Network Group** and select **Save Subnet** again. If the message appears beside **Parent IP Address Block**, [check that the subnet fits inside the block](#fix-a-subnet-containment-error).

![Add Subnet with network name and CIDR fields.](screenshots/add-a-subnet.png)

*This form shows a separate network. For Lab Network, check that the range is 192.0.2.0/24 before saving.*

### Create An IP Address Block

1. With IPAM Edit, open **Organise Networks → Create IP Address Block**.
2. Enter **IP Address Block Name**, for example *Lab Address Space*, and an aligned **IP Address Block CIDR**. Use `192.0.2.0/23` for this example. It contains all of Lab Network (`192.0.2.0/24`) and is strictly larger. A block with the same range as the subnet is invalid. An IPv4 block can be broader than the addressable IPv4 /23–/30 sizes.
3. Under **Optional Details**, leave **Parent IP Address Block** at **No IP Address Block**, or choose a strictly larger containing block. Optionally enter a Description. Blocks have no gateway, VLAN or Network Group membership.
4. Choose **Save IP Address Block**, then select the **IP Address Blocks** view. The new block starts with no linked subnets or smaller blocks. Lab Network stays under **Unassigned Networks** until you select the block in **Edit Subnet** and save. Existing networks within its address range are not linked automatically. **Cancel** leaves inventory unchanged.

### Choose And Change The Gateway State

| Default Gateway | What To Record |
| --- | --- |
| Gateway Configured | Enter the actual usable Gateway IP inside this subnet. Existing address-ownership and conflict checks apply. |
| No Gateway | Confirm that this network has no gateway. Gateway IP is hidden and no implicit gateway exclusion is created. |
| Not Yet Known | Record incomplete documentation. Gateway IP is hidden. Known addresses and DHCP pools can still be documented, but availability reflects recorded inventory only. Verify the real network before using an address. |

An existing valid gateway is shown as **Gateway Configured**. An older permitted blank VPN gateway is **Not Yet Known**, not confirmed absence. Opening a record does not rewrite it; an explicit edit records your chosen state. Existing invalid records still need investigation.

To change a gateway, open **Edit Subnet**, choose the state and actual address if configured, and select **Save Subnet**. Removing or changing an existing configured gateway requires confirmation before its implicit protection is released. Real Device records, saved allocations and address notes are retained. A conflicting new gateway is rejected.

If the change alters effective DHCP eligibility, **Review Affected Addresses** is required even when the pool settings are unchanged. Review every affected address and confirm its type before saving; if the details have changed since you reviewed them, nothing is saved. Cancelling either review leaves the saved subnet unchanged.

## Worked Example: Record A Management Network

Use a separate subnet record if your organisation already has a network for managing switches, access points or other infrastructure. This records the network and its addresses in Caffoot Lite; it does not create the VLAN, configure the gateway or change the equipment.

1. Select **Add Subnet**. For this fictional example, enter **203.0.113.64/27** as **Network Range (CIDR)** and **Training Management** as **Subnet Name**.
2. Set the purpose to **Management**, choose **Gateway Configured** and set **Gateway IP** to **203.0.113.65**. Under **Optional Details**, enter a **VLAN ID** only if the actual network plan specifies one. Leave **Parent IP Address Block** at **No IP Address Block**.
3. Choose **Save Subnet**. Under **Unassigned Networks**, select **Browse IP Addresses** for Training Management. A /27 has 32 addresses here: `203.0.113.64` is the network address and `203.0.113.95` is the broadcast address. The 30 usable host addresses run from `203.0.113.65` to `203.0.113.94`; the gateway at `.65` is already protected.

For an individual switch address, continue to [Give An Address To A Device](#give-an-address-to-a-device). Use the real network's CIDR, gateway and available address in your own inventory, not these documentation examples.

## Fix A Subnet Containment Error

If the form says the subnet must be **strictly inside** the selected Address Block, check both CIDRs. The entire subnet, including network and broadcast boundaries, must fit in the block, and the block must cover more addresses than the subnet.

- **Fits:** `203.0.113.64/27` fits inside `203.0.113.0/24`.
- **Does not fit:** `203.0.113.128/26` is a larger range than a /27, but in a different part of the /24. It cannot be the parent of `203.0.113.64/27`.
- **Same size:** A block with exactly the same `203.0.113.64/27` range cannot be its parent. The same CIDR cannot be saved twice.

Choose a containing block or set **Parent IP Address Block** to **No IP Address Block** if no grouping is needed. Clearing the parent does not waive overlap or duplicate checks. A standalone subnet may sit entirely inside a broader block without being linked to it; it cannot overlap another addressable subnet. If the CIDR is wrong, check the real network plan before correcting it. Do not widen the subnet, change its gateway or delete existing records merely to clear the error.

## Read Address States And Totals

| Status | What It Means |
| --- | --- |
| Available | No managed allocation is recorded outside the DHCP pool. Check the real network before using it. |
| Static Address | A Device's managed primary IP or an independent static address. An independent hostname does not create a Device relationship. |
| Reserved | An ordinary address held for a purpose or a Device. This is not a DHCP reservation. |
| DHCP Pool | An address in the documented DHCP range without an individual managed allocation. It is not proof of an active lease. |
| DHCP Reservation | A fixed address delivered by the real DHCP service, recorded inside the documented pool. It can stand alone or belong to a Device. |

A configured gateway is protected and shown separately. **No Gateway** means its absence has been confirmed; **Not Yet Known** means the documentation is incomplete. Neither state fabricates a reserved address. For an unknown gateway, recorded availability and pool counts are not proof that an address is safe: verify the real gateway and DHCP configuration before use.

Usable capacity excludes the network and broadcast addresses. The configured pool size includes the full documented range, while the **DHCP Pool** count excludes individually recorded addresses.

A basic Device IP is not a managed allocation, but can be excluded from **Next Available**. Review any flagged historical records rather than treating them as free.

The IPAM overview counts all recorded networks, including IPv6 records. Usable and available address totals cover supported IPv4 subnets only; they do not estimate IPv6 capacity.

On the Dashboard, **Network Allocation Overview** and **IP Address Utilisation** use the same recorded states as IPAM: **Static Address**, **Reserved**, **DHCP Pool**, **DHCP Reservation** and **Available**. Utilisation counts static addresses, ordinary reservations and fixed DHCP reservations. The documented dynamic range is not a live lease count. Historical addresses that need review are shown separately when present and are not counted as available or used.

IP Address Blocks are for planning. They do not add to the Dashboard subnet count or available addresses, and they are not rows in **Network Reports** or the **IPAM CSV**. The reports list recorded IPv6 subnets without calculating their utilisation.

## Read The Active Subnet And Address Status

In **IP Addresses**, select **Active Subnet**. If the selected name is shortened, open the list to check the full name and CIDR. In a searchable list, type part of the name or address to narrow the choices. The subnet summary includes CIDR, VLAN, Purpose, Gateway, IP Address Block, Subnet Mask and Usable Range. Use the **Allocation Status** filter and text labels to check each address. Available is neutral, Static Address purple, Reserved amber, DHCP Pool blue and DHCP Reservation teal. These figures describe the saved inventory.

![IP Addresses view with the subnet and address controls.](screenshots/ipam-addresses.png)

*Check which network you are viewing before opening an address.*

A **DHCP Pool** card uses **Dynamic Range** for a slot with no individual allocation. A fixed **DHCP Reservation** without a saved hostname can show **No Hostname Recorded**; this does not make the address available. Review any **Address Requires Review** or **Missing Reserved Device** message before changing the allocation.

## Document A DHCP Pool

You need **IPAM Edit**. Check the real gateway and DHCP range first. Leave out the network and broadcast addresses and any configured gateway. You can document a known pool with the gateway **Not Yet Known**. Verify the real network before using those addresses.

Open **Add Subnet** or **Edit Subnet**. Expand **Optional Details → DHCP And DNS Servers**. Tick **DHCP Enabled** in **DHCP Servers**. Choose **All Eligible Host Addresses** or enter both ends of a **Custom DHCP Range** inside the subnet.

For example, in a fictional `192.0.2.0/24` lab with gateway `192.0.2.1`, the range `192.0.2.100` to `192.0.2.110` includes 11 addresses.

### Review The Addresses Before Saving

1. Check the range and select **Save Subnet**. If the change affects saved allocations, **Review Affected Addresses** lists each IP, Device or independent allocation, current status and reason. The review keeps the same addresses and ownership. No types are preselected. Resolve blocked rows, such as conflicting ownership, before saving. If the review is refused because you cannot access affected Devices, ask someone with the appropriate access.
2. Choose a **Confirmed Type** per row. For an address joining the pool, choose **Statically Assigned** or **DHCP Reservation**. For example, set one training device to **Statically Assigned** and a printer to **DHCP Reservation**. An address leaving the pool cannot remain a **DHCP Reservation** there; choose the available **Static Address** or **Reserved** option as appropriate.
3. For several addresses of the same type, tick individual rows or **Select All Unconfirmed**, then use **Set Selected To Static** or **Set Selected To DHCP**. A bulk button is available only when its type is valid for every selected row. It never overwrites individual confirmations. For a mixed pool, confirm exceptions individually first, then apply a bulk action to the remaining rows where appropriate.
4. Review the totals and select **Save Changes** when all affected rows have a valid choice. A static choice inside the pool shows one advisory, not a checkbox: ensure those addresses are excluded from dynamic allocation on your actual DHCP server. Caffoot Lite does not verify or change the server. If you cancel, nothing is saved; if you change the range, review the affected records again.
5. Check the saved labels and totals. **Statically Assigned** is the choice when an address enters the pool. The grid, filter and **Configure IP** call the saved state **Static Address**. One fixed reservation and one static exception in the example 11-address pool leave nine **DHCP Pool** addresses; the configured pool size stays 11.

![The DHCP reservation review for a range with different address states.](screenshots/dhcp-reservation-review.png)

*Check the affected addresses and the ones that must be left alone.*

### Record A Fixed Reservation

To record a standalone fixed reservation, open an eligible address in the pool, select **DHCP Reservation** and enter the optional hostname or address notes. The Device editor can link an eligible standalone reservation after you review its recorded details. A Device-linked allocation is edited through its Device. A reviewed release returns an address to **DHCP Pool** or **Available**, as applicable; it does not silently create another allocation. Address notes belong to the IP and are not Device notes.

### Record Dynamic Use

Use [DHCP Assigned](Devices.md#record-a-dhcp-assigned-device) when a Device uses dynamic DHCP and has no fixed address to record. It does not occupy an individual IP in Caffoot Lite. A pool describes the real configuration but never writes to a router or DHCP server. When shortening or removing a pool, deal with affected fixed allocations in the review rather than assuming they will survive unchanged.

Document pools through individual subnet editing. An IP Address Block has no DHCP pool. Legacy JSON import is not a complete transfer method for DHCP configuration; keep a matching stopped-volume backup.

## Add Multiple Subnets

1. To add IPv4 subnets in bulk, select **Add Multiple Subnets**. Under **Create Your Subnets**, enter **Starting Network Address**, **Subnet Size (/Prefix)** (/23–/30) and **Number Of Subnets** (1–50). For **Suggested Gateway**, choose **First Usable IP**, **Last Usable IP** or **No Suggestion**.
2. Under **Subnet Spacing**, leave **Consecutive** for adjacent ranges, choose **Every 10th Subnet** for ten subnet-sized steps (for /24: .10, .20, .30), or choose **Custom CIDRs** to edit each range in the preview. Guidance accounts for the Every 10th span. Custom ranges are checked individually.
3. If needed, open **Address Block & Private Range Planning (Optional)** below the main fields. Choose an existing or a new block, use **Private Range Quick-Fill (Optional)**, or select one **Network Group (Optional)**. A group is independent of the block. The planner starts collapsed and nothing is created until Save.
   - Capacity guidance shows how many equal-sized ranges fit a parent and can suggest a prefix without changing it. A broader /16 block is different from an addressable child prefix. Theoretical capacity does not mean those ranges are free: check the starting address, containment and existing inventory.
4. Select **Preview Subnets**. Give every row a unique name, explicitly selected purpose and **Default Gateway** state. VLAN and Description are optional. Gateway IP is shown only for **Gateway Configured**; an optional convention suggests a value after that explicit choice. Check or override it for each row. **No Gateway** and **Not Yet Known** apply to every purpose. Custom IPv4 CIDRs must be aligned /23–/30 ranges without overlaps.
5. Correct the visible field/row errors. Back lets you revise generation settings; manual gateways remain and are rechecked. Custom CIDRs survive Back with the same start/prefix/mode; changing those generation settings explicitly recalculates ranges.
6. Review the entire set and select **Save [number] Subnets** (or the singular equivalent). The optional new parent and all subnets save together, or none save. A failed row is never skipped silently. **Cancel** discards the unsaved batch.

If the save is rejected, read the reason and correct the preview. If Caffoot Lite cannot confirm the result, check the saved subnets or their history before trying again. The preview stays open in either case.

For a small fictional example, generate two consecutive /26 networks starting at `198.51.100.0`: `198.51.100.0/26` and `198.51.100.64/26`. Name them *Training A* and *Training B*, explicitly choose LAN and Gateway Configured, and enter or review the first usable gateways `.1` and `.65`. They may be standalone, or explicitly linked to the broader `198.51.100.0/24` block. This example creates 62 usable addresses per child, not 254.

### Check Block Membership

If **Preview Subnets** highlights **Existing IP Address Block**, check the range of every proposed subnet. Choose a block that contains them all, or correct the starting address, size, spacing or number of subnets. Select **Preview Subnets** again. No networks are saved at this step.

An Address Block can contain the entire range of an independent subnet without making it a member of that block. The subnet stays independent, with its name, VLAN, allocations and devices unchanged. It remains under **Unassigned Networks**. Any new subnet linked to the block must avoid every existing network. Caffoot Lite rejects equal or partially overlapping ranges, overlaps with unrelated blocks and conflicting ownership. Editing or deleting a block never adds or deletes independent networks. A block with explicitly linked subnets cannot be deleted.

The preview scrolls independently with Back/Cancel/Save visible, and rows stack on mobile. Fifty is the limit for **one operation**, not your installation: further batches into the same block are permitted when ranges and other rules are valid. Audit Trail reports the actual count while retaining the existing bounded detailed history.

Names/descriptions can explain a real VPN range, for example *London ↔ Bristol VPN*. A tunnel which only routes existing LANs does not need a fictional extra subnet. Tunnel relationships, public-IP/WAN and customer-isolated overlapping ranges are outside this workflow.

![Add Multiple Subnets with the planning controls.](screenshots/add-multiple-subnets.png)

*Check the proposed range and size before reviewing the individual networks.*

![Review Subnets showing two proposed networks in the selected block.](screenshots/review-subnet-plan.png)

*Review every row before creating the networks.*

## Edit An Individual IP

1. Open **IP Addresses** for the right subnet and select an address card. The dialogue is **Configure IP: [address]**.
2. Check whether the address is Device-owned or in the documented DHCP pool. For an independent address, choose its **Status**:

   | Address | Status Choices |
   | --- | --- |
   | Outside the pool | **Available**, **Static Address** or **Reserved**. |
   | Inside the pool | **Available (release to DHCP Pool)**, **Static Address** or **DHCP Reservation**. |

3. For an independent address, add or amend the optional **Hostname** and **IPAM Notes**, then select **Save IP**. Review the confirmation for an in-pool change. Only keep a **Static Address** inside the pool if the real DHCP server excludes it from dynamic assignment. Use **DHCP Reservation** only for a genuine fixed reservation on the real DHCP server. Caffoot Lite records the decision; it does not contact the server.
4. For a Device-owned address, **Status** and **Hostname** are protected here. Edit **IPAM Notes** here, or use the Device editor to change or release a managed address assigned to the Device. The gateway is also protected from ordinary editing.
5. Reopen the card to check the saved result. Releasing an in-pool claim returns it to **DHCP Pool**, not to the static **Available** list. **Cancel** leaves the address unchanged. If a save is rejected, read the reason and reopen the card if the saved record changed.

IPAM Notes belong to the address, not the Device. Never try to bypass Device ownership by changing a status.

![Configure IP for 10.0.10.40.](screenshots/configure-ip-address.png)

*Check the address and its current use before changing its status.*

![Configure IP showing 10.0.10.20 assigned to Hypervisor-01.](screenshots/device-owned-address.png)

*Edit the device to change ownership. IPAM notes remain separate.*

## Reserve And Release A Spare Address

For an independent address outside the DHCP pool, select **Reserved**, optionally note why and choose **Save IP**. To free it later, reopen it, select **Available** and save when permitted. For a fixed reservation inside the pool, follow **Configure IP** above instead.

An orphaned reservation is a reference to a Device that is no longer present. Ordinary Hostname or Notes edits keep that reference. Use **Release Historical Reservation When Saving** only after investigating it, then select **Save IP**. A live Device reservation is not an orphan and cannot be claimed for another Device.

## Give An Address To A Device

1. Ensure Devices and IPAM are enabled. For new managed-IP Device creation, you need Devices Edit and IPAM Edit. Open **Devices → Add Device** or the saved Device's editor.
2. On **Networking → Network Identity**, choose the subnet by name and CIDR.
   - If it is missing, use [**Show All Networks**](Devices.md#find-or-create-a-missing-subnet), or clear **Filter By IP Address Block (Optional)** with **All Address Blocks / Standalone Subnets**. To see only standalone choices, select **Networks Without An IP Address Block**.
   - If you need a new subnet and have permission, choose **Create Subnet In IPAM** below **VLAN**. A block groups the choices; you cannot assign an address from a block alone. The read-only **VLAN** comes from the selected subnet or shows **Not Assigned**.
3. Under **IP Addresses**, use **Available IPs**, or enter the exact address in **IP Address**. Both fill the same address field. Nothing is recorded until you save the Device. Only a usable host in the selected subnet is accepted. A subnet gateway can belong only to an eligible Firewall, Router or Layer 3 Switch; it is protected from ordinary allocation.
4. For the fictional Training Management subnet above, choose or enter **203.0.113.70** for **training-mgmt-switch-01**, provided the address is available and matches the switch's configuration. Do not choose the gateway, an address in the DHCP pool or someone else's allocation. Complete the other Device fields and choose **Save Device**.
5. Reopen **Device Details → Network** and the subnet's **IP Addresses** grid. Check the saved subnet and that `.70` shows **Static Address** for the Device. If you reserve that same Device IP, it shows **Reserved** instead. Cancelling or discarding unsaved changes leaves both saved records unchanged.

Marking an address **Static Address** in **Configure IP** can record independent use; typing the Device's name there does not link the address to its Device record. Use the Device editor to make that link.

A managed-IP change requires IPAM Edit even if started in Devices. The established IPAM-owned edit route does not grant permission to change unrelated Device properties. If IPAM is disabled or your account lacks IPAM Edit, existing managed addresses are protected; ordinary unrelated Device edits may still be saved. See [Devices](Devices.md) for its full editor, duplicate, protected identity and cancellation procedures.

### Reserve The Same Managed Primary IP

1. In the authorised Device editor's **Networking** tab, keep the intended managed primary IP and choose **Reserved** under **Reservation**.
2. Select **Save Device** and reopen IPAM. The same address remains linked to the same Device, but displays **Reserved** instead of **Static Address**. This does not request a second IP address or make it available to somebody else.
3. To return that same allocation to **Static Address**, choose **None** under **Reservation** in the authorised Device editor and save. To release/change the primary address, change or clear it there with IPAM Edit and enabled IPAM, then save and check both records. Cancel/discard leaves the existing allocation unchanged.

Changing or clearing a managed primary IP releases its previous Device ownership and clears the Device-derived hostname when saved; address-specific IPAM Notes are retained. A separately retained reservation/reference still needs investigation. This differs from changing an independent spare address's status in Configure IP, and is not available for a basic IPv4 record.

### Basic Addresses And Explicit Linking

A Device can have no primary IP. A new basic IPv4 address is entered with IPAM off and Devices Edit; it has no allocation or subnet link. An existing basic record stays basic after enabling IPAM, even inside a newly created subnet. Ordinary Device Save never converts it.

Before you [link a saved basic address](Optional-Features-and-Link-To-IPAM.md#deliberately-link-a-saved-basic-address), finish or cancel any Device edit. Enable both features and check you have Devices Edit and IPAM Edit.

1. Open **Device Details → Network → Network Identity → IPAM Association → Link To IPAM**.
2. Select a managed subnet that contains the address. Without a suitable existing subnet you cannot submit the change.
3. Check for conflicts before confirming. **Cancel** keeps the address basic.

The Device link and **Static Address** allocation save together. The address keeps its notes. If the address or Device has changed, someone is editing the Device or the allocation conflicts, neither change saves.

**Basic IPs Outside Subnets** on **IPAM → Overview** is visible only with both Devices Read and IPAM Read. It counts non-empty basic addresses outside all managed network ranges. A basic address inside a network is excluded; an Address Block alone is not a managed network.

Zero does not mean all addresses are linked. Network/broadcast boundaries count as inside for this statistic even though they are unusable for managed linking. Inspect the exact association instead of treating the count as a conversion tool.

![IPAM Overview with Add Subnet and Add Multiple Subnets.](screenshots/ipam-network-overview.png)

*Use the appropriate action for a single network or a batch.*

After linking, reopen **Device Details → Network** and check the address and managed subnet together.

## Record Individual IPv6 Addresses

Create a subnet using an IPv6 prefix, for example `2001:db8:20::/64`. In **IP Addresses**, select that subnet and enter an address such as `2001:db8:20::43`, then select **Record Address**. IPv6 shows recorded addresses in a list, not a grid of every possible address. Use the IPv4 workflow for IPv4 DHCP pools and bulk address operations. Document IPv6 link-local addresses on their particular Device interface instead of creating a shared IPAM network for them.

![The IPv6 address entry controls in IPAM.](screenshots/record-ipv6-address.png)

*Check the address against the intended network before saving.*

## Document DHCP And DNS Servers

You need **IPAM Edit** to change the subnet. Your Devices access determines whether you can choose or see linked equipment details. You can record a DHCP server even if the DHCP pool is off.

1. Edit the subnet and expand **Optional Details → DHCP And DNS Servers**. **DHCP Servers** and the pool settings appear on the left and **DNS Servers** on the right. On narrow screens one list follows the other.
2. Select **Add DHCP Server** or **Add DNS Server** in the appropriate list.
3. If the service runs on recorded equipment, choose **Device Address** and select its saved address. It can be on a different subnet. For an outside service, choose **External** and enter a name or IP address. Notes are optional.
4. Use **Move Up** or **Move Down** to put each list in order. Correct invalid addresses. Give any empty external row a name or IP address, or remove it before saving.
5. After saving, open **Organise Networks** and expand the subnet’s DHCP or DNS count to check the order. **Browse IP Addresses** shows the same details without expanding a list.

These entries document existing services. They do not deploy or change DHCP or DNS, and do not replace the subnet's separate DHCP pool records.

![Subnet settings with custom DHCP details.](screenshots/custom-dhcp-settings.png)

*Record only the DHCP settings you have confirmed.*

![Edit Subnet with the server settings displayed.](screenshots/subnet-server-settings.png)

*Check each server against the network documentation before saving.*

![Edit Subnet highlighting a rejected DNS server value.](screenshots/subnet-dns-validation.png)

*Correct the individual address and check the remaining server entries before saving.*

## Mark A Recorded Address As A Honeypot

Open a recorded address and select **Designate As Honeypot**. A purple shield and the text **Honeypot** identify the designation; the existing address status stays the same. Use **Clear Honeypot Designation** to remove the label. For an address recorded only on a Device, use that Device's address designation control. A designation documents an existing decision; Caffoot Lite does not create, monitor or configure honeypots.

If the message says the designation was saved but inventory could not refresh, reload the page and check the address. Do not repeat the change before reloading. A rejected save shows its own error instead.

## Bulk Reserve Or Release Addresses

This works inside one subnet; it does not create networks or assign Device identities.

1. In **Organise Networks**, select the intended network context and **Bulk Edit Range**. Check the dialogue's IP Address Block, network and VLAN.
2. Enter **From IP Address** and **To IP Address** as usable addresses in ascending order within that network. The maximum is 512 addresses per operation.
3. Choose **Allocation Status → Reserve Unassigned Addresses** or **Release Unowned Allocations**. For reservations, optionally enter **Hostname** and **IPAM Notes**. Caffoot Lite adds a number based on each address to the end of the hostname. If you enter notes, they replace the existing notes on eligible reservations. Releasing an address keeps its other recorded details.
4. Select **Preview Changes**. Read the eligible count, sample addresses and protected/skipped count. Gateways, Device-owned addresses and conflicting assignments stay protected. Use the individual address editor to review fixed DHCP reservations or static exceptions; the bulk operation does not create them. Zero eligible changes disables confirmation.
5. Use **Back To Editing** to correct the range, or **Apply 1 Change** or **Apply [number] Changes** to save the eligible set together. Reopen the network and check the results. Cancel/close without applying saves nothing.

For example, reserving fictional `192.0.2.40`–`192.0.2.45` with Hostname *training-spare* adds the subnet host offsets (such as *training-spare-40*). Read the preview rather than assuming every address is free. The server rechecks current permissions, conflicts and validity and rolls back the submitted set on rejection. Refresh and preview again after a conflict; the old preview is not a permanent reservation.

![Confirm Bulk Reservation with a summary of the proposed changes.](screenshots/bulk-reservation-review.png)

*Review the affected addresses and any exclusions before confirming.*

## What Unassigned Networks Means

In **IT → IPAM → Organise Networks**, **Unassigned Networks** is an automatic heading for subnets that are not linked to an existing IP Address Block. It is not a block you can rename. A subnet can remain unassigned and still have a gateway, VLAN and saved IP allocations. A block is a named range that groups subnets; creating one does not automatically move any networks into it.

![Organise Networks with network groups and address blocks.](screenshots/ipam-organise-networks.png)

*Check the selected organisational view before moving a network.*

## Organise Networks With Network Groups

Network Groups and IP Address Blocks are alternative views of the same records, not copies. **Ungrouped Networks** means no Network Group; **Unassigned Networks** means no IP Address Block. A subnet can have either, both or neither. Changing its group never changes its CIDR parent, VLAN domain, address allocations or Device links.

1. With IPAM Edit, open **Organise Networks → Create Network Group**. Enter **Group Name**, for example *Head Office*, and optionally a **Description**, then choose **Save Group**. Names are trimmed, nonblank, unique ignoring case and at most 120 characters; descriptions are at most 500 characters. **Cancel** abandons the unsaved group.
2. Select **Network Groups**. Expand Head Office; a new empty group has no members until you deliberately assign them.
3. Choose **Edit Subnet** on each intended network. Open **Optional Details**, select Head Office in **Network Group (Optional)** and choose **Save Subnet**. For example, `10.71.1.0/27` and `10.72.0.0/26` may share this group even though their ranges differ. Existing block membership remains independent.
4. To move a network, select another existing group on Edit Subnet, or choose **No Network Group** to ungroup it, then save. There are no nested groups, tags or multiple memberships.
5. To rename or describe the group, use **Edit Group**, change its fields and **Save Group**. Its identity and subnet memberships stay the same.
6. To remove it, use **Edit Group → Delete Group**. Read the confirmation showing how many networks will become ungrouped. Confirm only if intended. The group is deleted and all its members become ungrouped together; no subnet, block, VLAN, Device or allocation is deleted. Cancel leaves everything unchanged.

### If A Group Change Fails

If another user has taken the name, the editor focuses **Group Name** and keeps your draft so you can choose another name and retry. If the group or a reviewed member changed meanwhile, reopen and review the current records. A rejected save leaves saved records unchanged. If the connection drops before you get a result, check the saved record or its history before trying again.

Audit Trail identifies changed group fields and deliberate membership changes within existing IPAM visibility rules. The text of the group description is private and is excluded from the history.

![Create Network Group with a group name and description.](screenshots/create-network-group.png)

*Use a name that explains how the networks belong together.*

## Worked Example: Rename And Group An Imported Subnet

IP Address Management must be enabled and you need **IPAM Edit**. This separate exercise starts with **Imported Test Network** (`192.0.2.64/26`). Its range overlaps Lab Network in the earlier exercise. Use a separate training inventory or choose non-overlapping ranges from your own approved network plan.

1. **Rename the subnet.** In **Organise Networks → IP Address Blocks**, expand **Unassigned Networks**, find the subnet by its CIDR and choose **Edit Subnet**. Change **Subnet Name** to **Training Lab**. Leave the CIDR, gateway, purpose and VLAN as they are, then select **Save Subnet**.
2. **Create a block.** Select **Create IP Address Block**, enter `192.0.2.0/24` in **IP Address Block CIDR** and enter **Training Networks** in **IP Address Block Name**. Under Optional Details, leave the parent as **No IP Address Block** and select **Save IP Address Block**. The subnet stays under **Unassigned Networks** for now.
3. **Move the existing subnet into the block.** Choose **Edit Subnet** on **Training Lab** again. Under Optional Details, in **Parent IP Address Block**, select **192.0.2.0/24 — Training Networks**. Check that everything else is unchanged and select **Save Subnet**. Expand the new block and check that the subnet appears there. Use **Browse IP Addresses** to check its CIDR, gateway and any existing assignments and reservations.
4. **Rename the block.** Select **Edit Block** on **Training Networks**. Change **IP Address Block Name** to **Training Infrastructure**, leave the CIDR and parent unchanged, and select **Save IP Address Block**. Expand the renamed block to check that **Training Lab** is still listed beneath it.

A subnet must fit entirely inside a larger block. If the save is rejected, check the ranges, any overlap and, for a subnet with a VLAN, whether its VLAN number conflicts in the destination block. Fix the reported conflict or choose **Cancel** to leave the saved records unchanged.

If the subnet or its VLAN changed while you were editing or reviewing deletion, reopen the form and check the current records before saving or confirming again. These edits organise your inventory without deleting or recreating the subnet. They do not reconfigure routers or switches.

## Edit Subnets, Blocks And VLANs

1. Open **Organise Networks**, choose the appropriate view and select **Edit Subnet** or, in IP Address Blocks, **Edit Block** for the exact record. Check CIDR and current parent before editing. Existing record kind is fixed; a network cannot be converted into a block by editing it.
2. Change the permitted name, Description, purpose, VLAN, gateway or parent and select **Save Subnet** or **Save IP Address Block**. Reopen and inspect the saved values. Cancel abandons unsaved changes.
3. An existing unclassified subnet may retain **Not Assigned (Previously Recorded)**. A purpose already assigned cannot be cleared. All purposes offer the three gateway states. A configured gateway must be a usable host within the subnet. Correct each marked field; changing the CIDR or gateway state updates the applicable gateway error without clearing other invalid fields.
4. CIDR changes are blocked while dependent Devices/IPAM allocations remain. The form also checks saved basic addresses within the old range, so investigate a refusal even where no managed assignment is shown. Parent changes must preserve strict containment and valid child/ownership relationships.

### Define A VLAN And Assign Ports

Use numbered ports for physical VLAN membership. A [dedicated management socket](Devices.md#connect-a-dedicated-management-port) records a cable only. To check a management address, open the Device’s **Networking** tab and check its subnet and VLAN. A connected cable alone tells you nothing about VLAN membership.

A virtual LAN (VLAN) identifies a logical network. Define it once in IPAM. Assign its existing name and number to the relevant ports in Devices. Check the result in Topology. These records do not configure switches or allow overlapping address ranges.

#### Create Or Edit A VLAN

You need **IPAM Edit**. Check the IP Address Block first. Separate blocks can use the same VLAN number.

1. Open **IT → IPAM → Organise Networks → Add VLAN**.
2. Enter **VLAN ID** from 1 to 4094 and a **Name**, for example *183* and *Engineering*.
3. Select the **IP Address Block** or leave it **Unassigned**. Add a description if helpful.
4. Choose **Save**. Check the name, number and block in **Organise Networks**.

Use **Edit VLAN** to rename or renumber the shared definition. Check its linked subnets and ports afterwards. Before changing its block, reassign any linked subnets.

![Edit VLAN in IPAM with VLAN 183 named Engineering](screenshots/connected-vlan-definition.png)

*Change the shared name or number in IPAM.*

#### Link A Subnet If Needed

In **Add Subnet** or **Edit Subnet**, check the parent block. Under **Optional Details**, choose a VLAN in that block or enter a new VLAN number. Choose **Save Subnet**. Check the number in **IP Addresses**.

Each subnet can have one VLAN or none. Two office subnets can share Staff. Renaming either subnet leaves Staff unchanged. You can keep a VLAN without a subnet.

#### Choose The Ports

You need **Devices Edit** and **IPAM Read**. If no VLANs are listed, check your access and ask an IPAM editor to define any missing VLANs. In this example Port Group 1 covers ports 21 to 24 on Office Switch.

1. Edit the physical Switch, Layer 3 Switch, Router or Firewall. On **Hardware**, choose **Edit Ports & VLAN Membership** beside a [mapped Port Group](Devices.md#record-port-groups). For one port, click it. For several, [select their numbers](Devices.md#edit-numbered-ports) and choose **Edit Selected Ports**. You can assign VLANs without a Port Group.
2. Under **Untagged VLAN (Native)** choose one main VLAN, such as Engineering. Choose **Not A Member** for a known absence of a native VLAN, or **Not Recorded** if unsure.
3. Open **Tagged VLANs** and tick any additional VLANs, such as Phones and Lab. The list stays open so you can choose several. It excludes the native VLAN. If you change the native VLAN, check the remaining ticks.
4. Close the dropdown by clicking the field again or pressing **Escape**. The field shows the selected VLANs or, if space is short, the number selected. Reopen it to see every name. Clearing the last tick records **No Tagged VLANs**. Leave **Not Recorded** untouched if the assignments are unknown.
5. Choose **Save**. This records the selected ports, their VLANs and any connector or cable changes together. Other Device edits stay open. Check the individual ports in **Topology → Network → Port Detail**.

![Tagged VLANs list open with Phones and Lab ticked and Engineering selected as the native VLAN](screenshots/tagged-vlan-choices.png)

*In this separate four-port example, Engineering is the native VLAN and is absent from the tagged choices. Phones and Lab are selected.*

#### Change One Port In A Group

1. Reopen Office Switch and click port 23 on the drawing. Check the number in **Edit Port 23**.
2. Choose **Phones** as the native VLAN. Open **Tagged VLANs**. Phones has disappeared from the choices. Leave **Lab** ticked and **Engineering** clear.
3. Choose **Save**. Reopen **Details → Network**. Under **VLAN Membership**, check that ports 21, 22 and 24 still have their original settings.

The former native VLAN becomes available as a tag. It is not ticked automatically.

When ports have different tags, **Keep Existing VLANs** lets you change the speed without changing each port’s tags. Open **Tagged VLANs** to see which assignments differ. A tick means all selected ports carry the tag. A dash means only some do.

![Tagged VLANs showing Phones ticked, Lab partly selected and Keep Existing VLANs ticked](screenshots/tagged-vlan-mixed.png)

*Keep Existing VLANs retains each port’s individual tags.*

Changing a tick gives every selected port the same set of tags. To undo that choice before saving, tick **Keep Existing VLANs** again. Changing the native VLAN still removes it from the tags on each affected port. Adding a port to the group later leaves its existing assignments alone.

#### Check Which Ports Use A VLAN

With Devices Read, expand the Device and port count beside the VLAN in **Organise Networks**. Use **Search Devices** or set **Membership** to **All**, **Tagged** or **Untagged**. Expand a Device to see each port.

![Engineering in Organise Networks with Office Switch expanded to show VLANs for all four ports](screenshots/connected-ipam-readout.png)

*For Engineering, Tagged shows port 3. Untagged shows ports 1, 2 and 4.*

#### Delete A VLAN

You need **IPAM Edit** and, if ports use the VLAN, **Devices Edit**. Finish any affected Device edits first. Change or clear the VLAN on each linked subnet and save the subnets. Deleting a subnet leaves the VLAN available.

Check each port before confirming deletion. Deleting the same VLAN can have different effects.

| How The Port Uses The VLAN | What Happens To That Port |
| --- | --- |
| Main untagged VLAN | All VLAN assignments on that port are cleared, including every tag. |
| Tagged VLAN only | Only that tag is removed. The main VLAN and other tags stay in place. |
| Neither | Its assignments stay unchanged. |

1. In **Organise Networks**, check the name, number and block. Choose **Delete VLAN**.
2. Read the warning. Cancel if any port still needs the assignment. Confirm only if you intend all the changes above.
3. Reopen the affected ports in Devices. Check both untagged and tagged values, then check **Port Detail** in Topology.

### Review Historical VLAN Ownership

1. In **Organise Networks**, read **VLAN Ownership Check**. It compares older VLAN numbers with the subnets that use them. A single matching subnet can identify the block. If that subnet has no block, the VLAN can stay under **Unassigned VLANs**. The subnet appears under **Unassigned Networks** in the block view.
2. Check **VLANs With Multiple Matching Subnets** and **VLANs Without A Matching Subnet** against your original records. A shared or standalone VLAN may be deliberate. Stop if you cannot establish which records belong together.
3. Only when the check offers **Update VLAN Ownership ([number])** and both problem counts are clear, review and confirm its proposed update. Cancel leaves ownership unchanged. A conflicting or changed inventory rejects the update. If Caffoot Lite cannot confirm the update, check the saved VLAN ownership before retrying.
4. Reopen Organise Networks and confirm the correct group. The count under **VLANs In The Unassigned VLAN Domain** is allowed. You do not need to create a block for those VLANs.

You cannot delete a VLAN while a subnet uses it. Remove or change the subnet’s VLAN association first. Use **Update VLAN Ownership** only to correct ownership you have checked. Do not use it to move an independent network into an IP Address Block without reviewing that change.

## Delete A Subnet Or Block Safely

You need **IPAM Edit**. Deletion is permanent. To free just one spare address, [release that address](#reserve-and-release-a-spare-address).

- **Block** — move its VLANs and resolve explicitly linked children first. Independent subnets inside the range stay in place.
- **Subnet** — investigate independent allocations, reservations, missing or ambiguous ownership and unsafe dependencies. Even an Available address with notes can block deletion.
- **Linked Devices** — if only matching Device-owned primary addresses remain, **Move Devices & Delete Subnet** clears those primary IPs and removes their active allocations. Each Device keeps its previous address in its history. The Devices stay in inventory without replacement addresses. The VLAN definition remains available.

1. Open **Edit Subnet** or **Edit IP Address Block** for the exact record and select its delete action.
2. Review every listed Device and change. Choose **Cancel** if uncertain. Confirm **Delete Subnet**, **Delete IP Address Block** or **Move Devices & Delete Subnet** only if intended.
3. Check the remaining network and Device records. This IPAM operation does not grant general Device editing.

Caffoot Lite checks permissions, dependencies, VLAN ownership and active edits again. Devices must be enabled to detach addresses. An outdated review or an active edit on an affected Device, even in your other window, stops the entire operation. Finish the edit or wait for expiry. Refresh and review again.

If you cancel or Caffoot Lite blocks deletion, the editor stays open. If its records changed after you opened the review, reload the current subnet and check its linked records again before deciding whether to delete it. A rejected confirmation does not delete the subnet or remove its links.

Basic Device addresses are not detached by subnet deletion. They remain basic and may then contribute to Basic IPs Outside Subnets. Do not infer that deleting a subnet releases every address recorded elsewhere.

## Investigate A Consistency Warning

1. An administrator can open **Settings & Data → System Maintenance → Inventory Safety Check** and choose **Check Inventory Safety**. Devices, IPAM and Network Racks must all be enabled/readable for this whole-inventory check.
2. Read the result: **PASSED** reports the loaded record counts, **ACTION REQUIRED** lists consistency findings, and **FAILED** reports why the check could not complete. It reloads and checks saved inventory without repairing it.
3. Investigate the Device, address, Rack or Network Group through the appropriate authorised editor. Duplicate groups and invalid group references are reported as findings. Duplicate address owners, orphaned references and missing networks need deliberate review; do not release another Device's address or run Clean Start to suppress a warning. A basic address is not an out-of-sync managed allocation merely because it has no managed link.
4. Close the message without changing anything if uncertain and retain the exact finding for your administrator. Running a check or restarting never links basic addresses automatically.

The safety-check screen reports problems; it does not provide an automatic repair procedure. Ask an administrator to investigate using the visible supported editors. A check is not a reason to delete inventory or bypass an address conflict.

## Common Questions

**Why can't I select an IP for a device?** Check that an addressable subnet exists, that the address belongs to it, and that the address isn't reserved or assigned incompatibly.

**Why won't a subnet save?** Check valid CIDR/network address, required name/purpose, the explicit gateway state and any configured usable Gateway IP, optional VLAN range and overlap/duplicate rules. If a block is selected, [check containment or choose no block](#fix-a-subnet-containment-error).

**Why can’t I change a managed address in Devices?** You need IPAM enabled and IPAM Edit. An existing basic address stays separate until you explicitly link it.

Related: [Devices](Devices.md), [Optional Features and Link to IPAM](Optional-Features-and-Link-To-IPAM.md), [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md), [Network Racks](Racks.md).
