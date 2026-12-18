# IPAM: Subnets, VLANs And Individual Addresses

<a id="ipam--subnets-vlans-and-individual-addresses"></a>

[← All Feature Guides](README.md)

## Start With A Task

IP address management (IPAM) records your networks and address allocations. It does not scan the network or configure your equipment.

- [Add one subnet](#worked-example-add-one-subnet) or [generate several subnets](#add-multiple-subnets).
- [Reserve a spare address](#reserve-and-release-a-spare-address) or [assign an address to a Device](#give-an-address-to-a-device).
- [Document DHCP and DNS servers](#document-dhcp-and-dns-servers). DHCP allocates network settings to connected equipment; DNS resolves names to addresses.

## Understand The Records

A **Network Group** is an optional named collection, such as Head Office or Home Lab. It can contain networks with unrelated ranges and has no CIDR, gateway or VLAN. An **IP Address Block** is an optional containing range for IP networks. It has a name and CIDR, but no addresses to assign, gateway or VLAN. A **Subnet / Network** is an addressable network: it has its own name and CIDR, and opens an IPv4 address grid or a list of recorded IPv6 addresses. You can use a subnet on its own or explicitly put it inside a larger block.

New subnets need a purpose: **LAN**, **Management** or **VPN**. A VLAN is optional. Every new subnet needs an explicit **Default Gateway** choice: **Gateway Configured**, **No Gateway** or **Not Yet Known**. These choices apply to LAN, Management and VPN alike; no choice is preselected. Existing subnets without a purpose display **Not Assigned** and remain editable without reclassification. The individual IP address grid records **Available**, **Static Address**, **Reserved**, **DHCP Pool** and **DHCP Reservation** states along with an optional hostname and **IPAM Notes**. IPAM notes are about the *address*, not about one particular device.

You need **IPAM Edit** to create/update networks or change independent address allocations. A Devices editor with only IPAM Read cannot alter a primary IP through the device form.

## Before You Start And Find Your Networks

IP Address Management (IPAM) records planned address space and saved allocations. It helps your team avoid allocating the same address twice; it does not scan the network, configure routers, provide DHCP or prove that a computer is online.

- An administrator must enable **IP Address Management** in [Optional Features](Optional-Features-and-Link-To-IPAM.md). You need IPAM Read to inspect it and IPAM Edit to change its records, with the account's required MFA verification.
- Devices and Network Racks are independent features. IPAM alone supports subnets and independent allocations. Device information and Device actions require the corresponding enabled feature/access; IPAM access does not grant general Device editing.
- Agree the real network plan before saving. Documentation examples must not be copied onto equipment without checking your actual network.

1. Open **IT → IPAM**. **Overview** shows inventory-wide IP Address Blocks, Networks, Usable Addresses and Available In Recorded Inventory. Select an address-block card to inspect its networks.
2. Open **Organise Networks**. Choose **Network Groups** or **IP Address Blocks** to view the same subnet records organised in two different ways. **Browse IP Addresses** opens one network's addresses; **Edit Subnet** and **Edit Block** open their respective editors when authorised. A block filter can be cleared with **Show All IP Address Blocks**.
3. Open **IP Addresses** and select the required network. Check its CIDR, VLAN, gateway and usable range before editing. For IPv4, search by address or saved hostname and filter the status. A /24 has range controls; other supported prefixes use pages of up to 32 usable addresses. Search/status filters apply to the displayed range or page, so check the other pages if a record seems missing.
4. Use **Next Available: [address]** to open the suggested address, when one is offered. This suggestion does not reserve it. Another editor may use it before you save.

**CIDR** combines a network address and prefix length. For example, `192.0.2.0/24` has usable host addresses `192.0.2.1`–`192.0.2.254`; the network and broadcast boundaries are not usable hosts. A **gateway** is the router address for that network. A **VLAN** is a numbered logical network association, not an address pool by itself. Use **Add Subnet** to record a network with individual IPs. Use **Create IP Address Block** for CIDR containment, or **Create Network Group** to organise networks by place or purpose.

## Read Topology And Connection Lists

Open **IT → Topology** to see the records your account can read. **Network** separates physical cables from logical subnet and VLAN information. **Port Detail** shows explicitly documented tagged and untagged membership. A dashed VLAN boundary does not show a cable, and an IP address does not prove membership.

Choose **Dependencies** for recorded **Depends On** relationships or **Power** to follow documented feeds. **Outlet Detail** shows recorded inputs and outlets. An unrecorded outlet or port remains unrecorded; neither view shows live status.

1. Choose the view and an optional **Location**. In **Network**, you can also filter by **Network** and **VLAN** where your permissions allow it.
2. Use **Zoom In**, **Zoom Out** and **Fit** to inspect the diagram. In **Port Detail**, **Trace** follows only documented physical paths and stops where they end. Select a Device to open its existing details.
3. Use **Connection List** to read the same filtered connections by Location. Choose **Download PDF**, **Download CSV** or **Download TXT**, or return to **Diagram**. From the diagram’s **Export** menu you can download a PDF or an editable Draw.io file.

Topology is read-only. Make changes in the authorised Device, IPAM or Rack editor. Restricted records do not appear in the diagram, list or downloads.

![Topology Port Detail showing a physical cable, separate logical VLAN grouping and port membership](screenshots/topology-port-detail.png)

![Connection List grouped by Location with recorded endpoints and VLAN membership](screenshots/topology-connection-list.png)

### Read Address States And Totals

| Status | What It Means |
| --- | --- |
| Available | No managed allocation is recorded outside the DHCP pool. Check the real network before using it. |
| Static Address | A Device's managed primary IP or an independent static address. An independent hostname does not create a Device relationship. |
| Reserved | An ordinary address held for a purpose or a Device. This is not a DHCP reservation. |
| DHCP Pool | An address in the documented DHCP range without an individual managed allocation. It is not proof of an active lease. |
| DHCP Reservation | A fixed address delivered by the real DHCP service, recorded inside the documented pool. It can stand alone or belong to a Device. |

A configured gateway is protected and shown separately. **No Gateway** means its absence has been confirmed; **Not Yet Known** means the documentation is incomplete. Neither state fabricates a reserved address. For an unknown gateway, recorded availability and pool counts are not proof that an address is safe: verify the real gateway and DHCP configuration before use. Usable capacity excludes the network and broadcast addresses. The configured pool size includes the full documented range, while the **DHCP Pool** count excludes individually recorded addresses. A basic Device IP is not a managed allocation, but can be excluded from **Next Available**. Review any flagged historical records rather than treating them as free.

On the Dashboard, **Network Allocation Overview** and **IP Address Utilisation** use the same recorded states as IPAM: **Static Address**, **Reserved**, **DHCP Pool**, **DHCP Reservation** and **Available**. Utilisation counts static addresses, ordinary reservations and fixed DHCP reservations. The documented dynamic range is not a live lease count. Historical addresses that need review are shown separately when present and are not counted as available or used.

## Read The Active Subnet And Address Status

In **IP Addresses**, select the Active Subnet. Its summary includes CIDR, VLAN, Purpose, Gateway, IP Address Block, Subnet Mask and Usable Range. Use the **Allocation Status** filter and text labels, not colour alone. Available is neutral, Static Address purple, Reserved amber, DHCP Pool blue and DHCP Reservation teal. These figures describe saved inventory, not live traffic.

If a subnet deletion is blocked or cancelled, the editor stays open. If its records changed while you were reviewing, refresh and review again. A rejected confirmation does not delete the subnet or remove its links.

![Fictional IPv4 grid showing a blue DHCP Pool card and a teal DHCP Reservation card.](../v2.3.1/screenshots/5fa28db-presentation/572-address-statuses-light-1440.png)

*A DHCP Reservation marks a fixed address; DHCP Pool marks an address in the range without an individual managed allocation.*

A **DHCP Pool** card uses **Dynamic Range** for a slot with no individual allocation. A fixed **DHCP Reservation** without a saved hostname can show **No Hostname Recorded**; this does not make the address available. Review any **Address Requires Review** or **Missing Reserved Device** message before changing the allocation.

## Document A DHCP Pool

With **IPAM Edit**, open **Add Subnet** or **Edit Subnet**, expand **Optional Details → DHCP And DNS Servers** and tick **DHCP Enabled** in the **DHCP Servers** column. Choose **All Eligible Host Addresses** or enter an inclusive **Custom DHCP Range** inside the subnet. The network address, broadcast address and any configured gateway are not eligible. You can document a known pool while the gateway is **Not Yet Known**, but must verify the real network independently before using its addresses. For a fictional `192.0.2.0/24` lab with gateway `192.0.2.1`, `192.0.2.100` to `192.0.2.110` is an 11-address pool.

1. Check the range and select **Save Subnet**. If the change affects saved allocations, **Review Affected Addresses** lists each IP, Device or independent allocation, current status and reason. The review keeps the same addresses and ownership. No types are preselected. Resolve blocked rows, such as conflicting ownership, before saving. If the review is refused because you cannot access affected Devices, ask someone with the appropriate access.
2. Choose a **Confirmed Type** per row. For an address joining the pool, choose **Statically Assigned** or **DHCP Reservation**. For example, set one training device to **Statically Assigned** and a printer to **DHCP Reservation**. An address leaving the pool cannot remain a **DHCP Reservation** there; choose the available **Static Address** or **Reserved** option as appropriate.
3. For several addresses of the same type, tick individual rows or **Select All Unconfirmed**, then use **Set Selected To Static** or **Set Selected To DHCP**. A bulk button is available only when its type is valid for every selected row. It never overwrites individual confirmations. For a mixed pool, confirm exceptions individually first, then apply a bulk action to the remaining rows where appropriate.
4. Review the totals and select **Save Changes** when all affected rows have a valid choice. A static choice inside the pool shows one advisory, not a checkbox: ensure those addresses are excluded from dynamic allocation on your actual DHCP server. Caffoot Lite does not verify or change the server. If you cancel, nothing is saved; if you change the range, review the affected records again.
5. Check the saved labels and totals. **Statically Assigned** is the choice when an address enters the pool. The grid, filter and **Configure IP** call the saved state **Static Address**. One fixed reservation and one static exception in the example 11-address pool leave nine **DHCP Pool** addresses; the configured pool size stays 11.

![DHCP review with one static choice, one DHCP reservation and two unconfirmed addresses selected.](../v2.3.1/screenshots/3aa6576-dhcp-catalogues/572-dhcp-pool-review-light-1440.png)

*Individual confirmations stay in place while you select the remaining rows. The static-address reminder is advisory.*

To record a standalone fixed reservation, open an eligible address in the pool, select **DHCP Reservation** and enter the optional hostname or address notes. The Device editor can link an eligible standalone reservation after you review its recorded details. A Device-linked allocation is edited through its Device. A reviewed release returns an address to **DHCP Pool** or **Available**, as applicable; it does not silently create another allocation. Address notes belong to the IP and are not Device notes.

Use [DHCP Assigned](Devices.md#record-a-dhcp-assigned-device) when a Device uses dynamic DHCP and has no fixed address to record. It does not occupy an individual IP in Caffoot Lite. A pool describes the real configuration but never writes to a router or DHCP server. When shortening or removing a pool, deal with affected fixed allocations in the review rather than assuming they will survive unchanged.

Document pools through individual subnet editing. An IP Address Block has no DHCP pool. Legacy JSON import is not a complete transfer method for DHCP configuration; keep a matching stopped-volume backup.

## Worked Example: Add One Subnet

<a id="worked-example--add-one-subnet"></a>

Consider this fictional documentation example; substitute your approved real network plan: CIDR **192.0.2.0/24**, name **Lab Network**, purpose **LAN**, optional VLAN **50**, gateway **192.0.2.1**.

1. Open **IT → IPAM** and select **Add Subnet** in the header. The form opens directly for a network.
2. Under **Subnet Details**, enter **Subnet Name**, for example *Lab Network*, and **Network Range (CIDR)**, for example `192.0.2.0/24`. Addressable prefixes are /23–/30. Names must be unique ignoring case and outer spaces; historical duplicates remain usable until deliberately renamed.
3. Explicitly select **LAN**, **Management** or **VPN** in **Subnet Purpose**.
4. In **Default Gateway**, choose **Gateway Configured** for this example and enter `192.0.2.1` in **Gateway IP**. A suggestion is guidance, not a saved address: enter and check the actual usable host address. For an isolated network choose **No Gateway**; if you have not established its gateway, choose **Not Yet Known** and read the uncertainty guidance.
5. Open **Optional Details** only when needed. Leave **VLAN ID** blank or enter 1–4094; 0 does not mean unassigned. Optionally select a **Network Group**, a containing **Parent IP Address Block**, or enter a **Description**. Open **DHCP And DNS Servers** underneath to document services or a pool. **No Network Group** and **No IP Address Block** are valid independent choices.
6. Select **Save Subnet**. In **Organise Networks**, find Lab Network under **Ungrouped Networks** in Network Groups or **Unassigned Networks** in IP Address Blocks. Use **Browse IP Addresses** to inspect its saved details. **Cancel** abandons the draft; if prompted, **Keep Editing** returns to it and **Discard Changes** leaves saved inventory unchanged.
7. If validation fails, correct the field beside the message. Focus moves to the first reported field; entered values remain. A permission, conflict or save failure appears in the form without a duplicate toast. After a connection failure, check saved inventory before retrying rather than creating another network.

![Add Subnet for Lab Network with the fictional CIDR and gateway, LAN purpose, and Optional Details collapsed.](../v2.3.2/screenshots/ipam-add-subnet-desktop-light.png)

*On desktop, name, CIDR and purpose share a row. Gateway choices are underneath, followed by Optional Details. Edit Subnet uses the same order; on narrower screens the fields stack.*

### Create An IP Address Block

1. With IPAM Edit, open **Organise Networks → Create IP Address Block**.
2. Enter **IP Address Block Name**, for example *Training Networks*, and an aligned **IP Address Block CIDR**, for example `192.0.2.0/24`. A block can be broader than the addressable /23–/30 sizes.
3. Under **Optional Details**, leave **Parent IP Address Block** at **No IP Address Block**, or choose a strictly larger containing block. Optionally enter a Description. Blocks have no gateway, VLAN or Network Group membership.
4. Choose **Save IP Address Block**, then select the **IP Address Blocks** view. The new block starts with no explicitly linked children. Creating it does not adopt existing networks contained by its CIDR. **Cancel** leaves inventory unchanged.

### Choose And Change The Gateway State

| Default Gateway | What To Record |
| --- | --- |
| Gateway Configured | Enter the actual usable Gateway IP inside this subnet. Existing address-ownership and conflict checks apply. |
| No Gateway | Confirm that this network has no gateway. Gateway IP is hidden and no implicit gateway exclusion is created. |
| Not Yet Known | Record incomplete documentation. Gateway IP is hidden. Known addresses and DHCP pools can still be documented, but availability reflects recorded inventory only. Verify the real network before using an address. |

An existing valid gateway is shown as **Gateway Configured**. An older permitted blank VPN gateway is **Not Yet Known**, not confirmed absence. Opening a record does not rewrite it; an explicit edit records your chosen state. Existing invalid records still need investigation.

To change a gateway, open **Edit Subnet**, choose the state and actual address if configured, and select **Save Subnet**. Removing or changing an existing configured gateway requires confirmation before its implicit protection is released. Real Device records, saved allocations and address notes are retained. A conflicting new gateway is rejected. If the change alters effective DHCP eligibility, **Review Affected Addresses** is required even when the pool settings are unchanged. Review every affected address and confirm its type before saving; a stale review saves nothing. Cancelling either review leaves the saved subnet unchanged.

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

## Add Multiple Subnets

1. Select **Add Multiple Subnets**. Under **Create Your Subnets**, enter **Starting Network Address**, **Subnet Size (/Prefix)** (/23–/30) and **Number Of Subnets** (1–50). For **Suggested Gateway**, choose **First Usable IP**, **Last Usable IP** or **No Suggestion**.
2. Under **Subnet Spacing**, leave **Consecutive** for adjacent ranges, choose **Every 10th Subnet** for ten subnet-sized steps (for /24: .10, .20, .30), or choose **Custom CIDRs** to edit each range in the preview. Guidance accounts for the Every 10th span. Custom ranges are checked individually.
3. If needed, open **Address Block & Private Range Planning (Optional)** below the main fields. Choose an existing or a new block, use **Private Range Quick-Fill (Optional)**, or select one **Network Group (Optional)**. A group is independent of the block. The planner starts collapsed and nothing is created until Save. Capacity guidance shows how many equal-sized ranges fit a parent and can suggest a prefix without changing it. A broader /16 block is different from an addressable child prefix. Theoretical capacity does not mean those ranges are free: check the starting address, containment and existing inventory.
4. Select **Preview Subnets**. Give every row a unique name, explicitly selected purpose and **Default Gateway** state. VLAN and Description are optional. Enter the same VLAN number on more than one row when those networks share a VLAN in the same scope. An existing VLAN keeps its name and description. Gateway IP is shown only for **Gateway Configured**; an optional convention suggests a value after that explicit choice. Check or override it for each row. **No Gateway** and **Not Yet Known** apply to every purpose. Custom CIDRs must be aligned /23–/30 ranges without overlaps.
5. Correct the visible field/row errors. Back lets you revise generation settings; manual gateways remain and are rechecked. Custom CIDRs survive Back with the same start/prefix/mode; changing those generation settings explicitly recalculates ranges.
6. Review the entire set and select **Save [number] Subnets** (or the singular equivalent). The optional new parent and all subnets save together, or none save. A failed row is never skipped silently. **Cancel** discards the unsaved batch. A rejected save restores the prior inventory and leaves the preview available for correction; wait for the result before retrying.

For a small fictional example, generate two consecutive /26 networks starting at `198.51.100.0`: `198.51.100.0/26` and `198.51.100.64/26`. Name them *Training A* and *Training B*, explicitly choose LAN and Gateway Configured, and review first-usable gateways `.1` and `.65`. They may be standalone, or explicitly linked to the broader `198.51.100.0/24` block. This example creates 62 usable addresses per child, not 254.

An Address Block can strictly contain an independent subnet without adopting it. The independent subnet keeps its saved parent absence, name, VLAN, allocations and devices, and appears under **Unassigned Networks** rather than under that block. New children must avoid every existing network. Equal/partial overlaps, unrelated block overlaps and conflicting ownership remain rejected. Deleting or editing a block never adopts or deletes independent networks; explicitly linked children still protect a block from deletion.

The preview scrolls independently with Back/Cancel/Save visible, and rows stack on mobile. Fifty is the limit for **one operation**, not your installation: further batches into the same block are permitted when ranges and other rules are valid. Audit Trail reports the actual count while retaining the existing bounded detailed history.

Names/descriptions can explain a real VPN range, for example *London ↔ Bristol VPN*. A tunnel which only routes existing LANs does not need a fictional extra subnet. Tunnel relationships, public-IP/WAN and customer-isolated overlapping ranges are outside this workflow.

![Add Multiple Subnets with the main network fields above the open optional planning section.](../v2.3.2/screenshots/add-multiple-subnets-planning-desktop-light.png)

*Enter the initial network details before opening the planner. Select Preview Subnets to review the proposed ranges before saving.*

![Review Subnets with two fictional /26 networks: Workshop 1 has Gateway Configured and Workshop 2 has No Gateway.](../v2.3.2/screenshots/ipam-organisation/multiple-subnets.png)

*Review a separate gateway state for every row. This preview has not created either network.*

## Edit An Individual IP

1. Open **IP Addresses** for the right subnet and select an address card. The dialog is **Configure IP: [address]**.
2. Check whether the address is Device-owned or in the documented DHCP pool. For an independent address, choose its **Status**:

   | Address | Status choices |
   | --- | --- |
   | Outside the pool | **Available**, **Static Address** or **Reserved**. |
   | Inside the pool | **Available (release to DHCP Pool)**, **Static Address** or **DHCP Reservation**. |

3. For an independent address, add or amend the optional **Hostname** and **IPAM Notes**, then select **Save IP**. Review the confirmation for an in-pool change. Only keep a **Static Address** inside the pool if the real DHCP server excludes it from dynamic assignment. Use **DHCP Reservation** only for a genuine fixed reservation on the real DHCP server. Caffoot Lite records the decision; it does not contact the server.
4. For a Device-owned address, **Status** and **Hostname** are protected here. Edit **IPAM Notes** here, or use the Device editor to change or release a managed address assigned to the Device. The gateway is also protected from ordinary editing.
5. Reopen the card to check the saved result. Releasing an in-pool claim returns it to **DHCP Pool**, not to the static **Available** list. **Cancel** leaves the address unchanged. If a save is rejected, read the reason and reopen the card if the saved record changed.

IPAM Notes belong to the address, not the Device. Never try to bypass Device ownership by changing a status.

![Configure IP 10.0.10.42 with Reserved selected, hostname workshop-spare-42 and IPAM Notes.](../v2.3.2/screenshots/ipam-configure-reserved-address-desktop-light.png)

*An ordinary reservation outside a DHCP pool can include a hostname and address notes.*

![Configure IP 10.0.10.20 showing Hypervisor-01 ownership, protected Status and Hostname, and editable IPAM Notes.](../v2.3.2/screenshots/ipam-protected-device-address-desktop-light.png)

*Device ownership protects Status and Hostname here; IPAM Notes can be kept separately.*

## Reserve And Release A Spare Address

For an independent address outside the DHCP pool, select **Reserved**, optionally note why and choose **Save IP**. To free it later, reopen it, select **Available** and save when permitted. For a fixed reservation inside the pool, follow **Configure IP** above instead.

An orphaned reservation is a reference to a Device that is no longer present. Ordinary Hostname or Notes edits keep that reference. Use **Release Historical Reservation When Saving** only after investigating it, then select **Save IP**. A live Device reservation is not an orphan and cannot be claimed for another Device.

## Give An Address To A Device

1. Ensure Devices and IPAM are enabled. For new managed-IP Device creation, you need Devices Edit and IPAM Edit. Open **Devices → Add Device** or the saved Device's editor.
2. On **Networking → Network Identity**, choose the subnet by name and CIDR. If it is missing, use **Show All Networks**, or clear **Filter By IP Address Block (Optional)** with **All Address Blocks / Standalone Subnets**. To see only standalone choices, select **Networks Without An IP Address Block**. If you need a new subnet and have permission, choose **Create Subnet In IPAM** below **VLAN**. A block groups the choices; you cannot assign an address from a block alone. The read-only **VLAN** comes from the selected subnet or shows **Not Assigned**.
3. Under **IP Addresses**, use **Choose An Available IP Address**, or enter the exact address in **IP Address**. Both set the same saved primary address. Only a usable host in the selected subnet is accepted. A subnet gateway can belong only to an eligible Firewall, Router or Layer 3 Switch; it is protected from ordinary allocation.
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

Use [the complete Link to IPAM procedure](Optional-Features-and-Link-To-IPAM.md#deliberately-link-a-saved-basic-address): both features enabled and both Edit grants; saved Device **Details → Network → Network Identity → IPAM Association → Link To IPAM**; choose an existing containing managed subnet; check conflicts; deliberately confirm. **No suitable existing subnet** disables submission. Cancel changes nothing. Linking saves the Device association and **Static Address** allocation together, retaining existing address notes. Finish/cancel any Device edit first. Stale address/revision, active edit or allocation conflict saves neither part.

**Basic IPs Outside Subnets** on **IPAM → Overview** is visible only with both Devices Read and IPAM Read. It counts non-empty basic addresses outside all managed network ranges. A basic address inside a network is excluded; an Address Block alone is not a managed network. Zero does not mean all addresses are linked. Network/broadcast boundaries count as inside for this statistic even though they are unusable for managed linking. Inspect the exact association instead of treating the count as a conversion tool.

![IPAM Overview showing Add Subnet, Organise Networks and one basic IP outside three managed networks.](../v2.3.2/screenshots/ipam-overview-basic-address-count-desktop-light.png)

*Basic IPs Outside Subnets is 1: the fictional offsite printer has a basic address outside all three managed networks. A count does not prove linking.*

*This [saved managed-address example](../v2.2/screenshots/batch-7a/devices-details-network.png) shows the result after linking.*

## Record Individual IPv6 Addresses

Create a subnet using an IPv6 prefix, for example `2001:db8:20::/64`. In **IP Addresses**, select that subnet and enter an address such as `2001:db8:20::43`, then select **Record Address**. IPv6 shows recorded addresses in a list, not a grid of every possible address. Use the IPv4 workflow for IPv4 DHCP pools and bulk address operations. Document IPv6 link-local addresses on their particular Device interface instead of creating a shared IPAM network for them.

## Document DHCP And DNS Servers

Edit a subnet and expand **Optional Details → DHCP And DNS Servers**. **DHCP Servers** and its pool settings are on the left and **DNS Servers** is on the right; on narrow screens they stack. Select **Add DHCP Server** or **Add DNS Server** in the relevant list. You can document a DHCP server without enabling a DHCP pool. For a service on managed equipment, choose **Device Address** and select a recorded address; the device can be on another subnet. For an external service choose **External** and record a name or IP address, plus optional notes. Use **Move Up** or **Move Down** to order the entries within each list. If an external entry has neither a name nor an IP address, fill in one of those fields or remove the unused row. Correct an invalid address before saving. In **Organise Networks**, expand the DHCP or DNS count on a subnet to see the recorded servers in order. **Browse IP Addresses** shows those same details without expanding a list. You need IPAM Edit to change the subnet; access to Devices controls whether you can choose or see linked equipment details.

These entries document existing services. They do not deploy or change DHCP or DNS, and do not replace the subnet's separate DHCP pool records.

![Expanded DHCP and DNS settings with fictional external server entries on both sides.](../v2.3.2/screenshots/subnet-dhcp-dns-configuration-desktop-light.png)

*On desktop, the two lists appear side by side. On smaller screens, DNS Servers appears below DHCP Servers.*

![DHCP and DNS Server 1 cards showing Device Address as the source and a fictional address selected in each card.](../v2.3.2/screenshots/subnet-linked-server-addresses-desktop-light.png)

*Choose **Device Address** as the source, then select the recorded address. If a long name is shortened in the field, open the list to see the complete option.*

![Organise Networks showing a collapsed service count for the Management subnet and the Browse IP Addresses and Edit Subnet actions alongside it.](../v2.3.2/screenshots/organise-networks-services-desktop-light.png)

## Mark A Recorded Address As A Honeypot

Open a recorded address and select **Designate As Honeypot**. A purple shield and the text **Honeypot** identify the designation; the existing address status stays the same. Use **Clear Honeypot Designation** to remove the label. For an address recorded only on a Device, use that Device's address designation control. A designation documents an existing decision; Caffoot Lite does not create, monitor or configure honeypots.

![Recorded IPv6 list showing a named honeypot designation beside a recorded address](../v2.3.2/screenshots/ipv6-honeypot-designation.png)

*An IPv6 list contains only addresses you record. The shield marks a designation, not a new address status.*

If the message says the designation was saved but inventory could not refresh, reload the page and check the address. Do not repeat the change before reloading. A rejected save shows its own error instead.

## Bulk Reserve Or Release Addresses

This works inside one subnet; it does not create networks or assign Device identities.

1. In **Organise Networks**, select the intended network context and **Bulk Edit Range**. Check the dialog's IP Address Block, network and VLAN.
2. Enter **From IP Address** and **To IP Address** as usable addresses in ascending order within that network. The maximum is 512 addresses per operation.
3. Choose **Allocation Status → Reserve Unassigned Addresses** or **Release Unowned Allocations**. For reservations, optionally enter **Hostname** and **IPAM Notes**. A host offset is appended to the hostname; non-empty entered notes replace notes on eligible reservations. A release retains other existing address metadata.
4. Select **Preview Changes**. Read the eligible count, sample addresses and protected/skipped count. Gateways, Device-owned addresses and conflicting assignments stay protected. Use the individual address editor to review fixed DHCP reservations or static exceptions; the bulk operation does not create them. Zero eligible changes disables confirmation.
5. Use **Back To Editing** to correct the range, or **Apply 1 Change** or **Apply [number] Changes** to save the eligible set together. Reopen the network and check the results. Cancel/close without applying saves nothing.

For example, reserving fictional `192.0.2.40`–`192.0.2.45` with Hostname *training-spare* adds the subnet host offsets (such as *training-spare-40*). Read the preview rather than assuming every address is free. The server rechecks current permissions, conflicts and validity and rolls back the submitted set on rejection. Refresh and preview again after a conflict; the old preview is not a permanent reservation.

![Bulk reservation preview with ten eligible changes, two protected addresses, Back To Editing and Apply 10 Changes.](../v2.3.2/screenshots/ipam-bulk-reservation-preview-desktop-light.png)

*The reservation preview skips the gateway (10.0.10.1) and a Device-owned address (10.0.10.2). No changes have been applied.*

![Bulk release preview with ten eligible unowned reservations and two protected addresses.](../v2.3.2/screenshots/ipam-bulk-release-preview-desktop-light.png)

*The release preview affects eligible unowned reservations, while Device primary IPs and the gateway remain protected.*

## What Unassigned Networks Means

In **IT → IPAM → Organise Networks**, **Unassigned Networks** is an automatic heading for subnets that are not linked to an existing IP Address Block. It is not a block you can rename. A subnet can remain unassigned and still have a gateway, VLAN and saved IP allocations. A block is a named range that groups subnets; creating one does not automatically move any networks into it.

## Organise Networks With Network Groups

Network Groups and IP Address Blocks are alternative views of the same records, not copies. **Ungrouped Networks** means no Network Group; **Unassigned Networks** means no IP Address Block. A subnet can have either, both or neither. Changing its group never changes its CIDR parent, VLAN domain, address allocations or Device links.

1. With IPAM Edit, open **Organise Networks → Create Network Group**. Enter **Group Name**, for example *Head Office*, and optionally a **Description**, then choose **Save Group**. Names are trimmed, nonblank, unique ignoring case and at most 120 characters; descriptions are at most 500 characters. **Cancel** abandons the unsaved group.
2. Select **Network Groups**. Expand Head Office; a new empty group has no members until you deliberately assign them.
3. Choose **Edit Subnet** on each intended network. Open **Optional Details**, select Head Office in **Network Group (Optional)** and choose **Save Subnet**. For example, `10.71.1.0/27` and `10.72.0.0/26` may share this group even though their ranges differ. Existing block membership remains independent.
4. To move a network, select another existing group on Edit Subnet, or choose **No Network Group** to ungroup it, then save. There are no nested groups, tags or multiple memberships.
5. To rename or describe the group, use **Edit Group**, change its fields and **Save Group**. Its identity and subnet memberships stay the same.
6. To remove it, use **Edit Group → Delete Group**. Read the confirmation showing how many networks will become ungrouped. Confirm only if intended. The group is deleted and all its members become ungrouped together; no subnet, block, VLAN, Device or allocation is deleted. Cancel leaves everything unchanged.
7. If another user has taken the name, the editor focuses **Group Name** and keeps your draft so you can choose another name and retry. If the group or a reviewed member changed meanwhile, reopen and review the current records. A failed save leaves saved records unchanged. Audit Trail identifies changed group fields and deliberate membership changes within existing IPAM visibility rules. The text of the group description is private and is excluded from the history.

![Organise Networks in Network Groups view, showing Head Office with Office LAN and Warehouse, Home Lab with Isolated Bench, and Ungrouped Networks separately.](../v2.3.2/screenshots/ipam-organisation/network-groups.png)

*Head Office brings together two different ranges. The same networks are available through the alternative IP Address Blocks view.*

![Create Network Group with the duplicate-name error beside Group Name, which has keyboard focus. The optional description remains filled in.](../v2.3.2/screenshots/ipam-organisation/group-name-rejection-after.png)

*Choose a unique Group Name and save again. Your description stays in the editor.*

## Worked Example: Rename And Group An Imported Subnet

IP Address Management must be enabled and you need **IPAM Edit**. This example uses the fictional subnet **Imported Test Network** (`192.0.2.64/26`). Use names and ranges from your own approved network plan.

1. **Rename the subnet.** In **Organise Networks → IP Address Blocks**, expand **Unassigned Networks**, find the subnet by its CIDR and choose **Edit Subnet**. Change **Subnet Name** to **Training Lab**. Leave the CIDR, gateway, purpose and VLAN as they are, then select **Save Subnet**.
2. **Create a block.** Select **Create IP Address Block**, enter `192.0.2.0/24` in **IP Address Block CIDR** and enter **Training Networks** in **IP Address Block Name**. Under Optional Details, leave the parent as **No IP Address Block** and select **Save IP Address Block**. The subnet stays under **Unassigned Networks** for now.
3. **Move the existing subnet into the block.** Choose **Edit Subnet** on **Training Lab** again. Under Optional Details, in **Parent IP Address Block**, select **192.0.2.0/24 — Training Networks**. Check that everything else is unchanged and select **Save Subnet**. Expand the new block and check that the subnet appears there. Use **Browse IP Addresses** to check its CIDR, gateway and any existing assignments and reservations.
4. **Rename the block.** Select **Edit Block** on **Training Networks**. Change **IP Address Block Name** to **Training Infrastructure**, leave the CIDR and parent unchanged, and select **Save IP Address Block**. Reopen the group to check that **Training Lab** is still listed beneath it.

A subnet must fit entirely inside a larger block. If the save is rejected, check the ranges, any overlap and, for a subnet with a VLAN, whether its VLAN number conflicts in the destination block. Fix the reported conflict or choose **Cancel** to leave the saved records unchanged. If the subnet or its VLAN changed while you were editing or reviewing deletion, reopen the form and check the current records before saving or confirming again. These edits organise your inventory without deleting or recreating the subnet. They do not reconfigure routers or switches.

## Edit Subnets, Blocks And VLANs

1. Open **Organise Networks**, choose the appropriate view and select **Edit Subnet** or, in IP Address Blocks, **Edit Block** for the exact record. Check CIDR and current parent before editing. Existing record kind is fixed; a network cannot be converted into a block by editing it.
2. Change the permitted name, Description, purpose, VLAN, gateway or parent and select **Save Subnet** or **Save IP Address Block**. Reopen and inspect the saved values. Cancel abandons unsaved changes.
3. An existing unclassified subnet may retain **Not Assigned (Previously Recorded)**. A purpose already assigned cannot be cleared. All purposes offer the three gateway states. A configured gateway must be a usable host within the subnet.
4. CIDR changes are blocked while dependent Devices/IPAM allocations remain. The form also checks saved basic addresses within the old range, so investigate a refusal even where no managed assignment is shown. Parent changes must preserve strict containment and valid child/ownership relationships.

VLAN IDs on subnets are optional integers 1–4094. Zero is not an unassigned VLAN. VLAN identity is scoped by its parent IP Address Block, with all standalone networks sharing the **Unassigned VLAN Domain**. The same number can exist in different block domains. Within one domain, subnets using the same number share one VLAN record. Enter a different number to change the subnet association, or clear **VLAN ID** to remove it. Neither action deletes the previous VLAN. If the new scope and number match a saved VLAN, **Save Subnet** reuses it without changing its name or description. A Device's displayed logical VLAN follows its subnet. These records document the network; they do not configure a switch or permit overlapping address ranges.

### Manage VLANs Independently

With **IPAM Edit**, open **Organise Networks → VLANs** and select **Create VLAN**. Enter the **VLAN ID** and **VLAN Name**. Choose an **IP Address Block** if it defines this VLAN’s scope, or leave it **Unassigned**. Select **Save VLAN**. A VLAN does not need a subnet, and subnets using the same VLAN record can be in the same scope without changing its name.

Use **Edit VLAN** to change the name or description. The number and scope of a saved VLAN are shown for reference. Before using **Delete VLAN**, remove or reassign its subnet and port memberships. Deleting a subnet does not delete its VLAN.

### View Documented Port Membership

Select **View Membership** beside a VLAN. Expand the relevant equipment group, use the Device search or choose **All**, **Tagged** or **Untagged**. The groups and counts include only records your account can see. If you have access to edit the port, select it to open **Network Port Details**.

Port membership describes what you have recorded on a physical port. It is separate from a subnet’s logical VLAN association and does not configure network hardware. **Not Recorded** means the information is unknown. **Not A Member** records an explicit choice. For **Tagged VLANs**, use **Select VLANs** only when you can select at least one VLAN. A port cannot record the same VLAN as both tagged and untagged.

### Review Historical VLAN Ownership

1. In **Organise Networks**, read **VLAN Ownership Check**. It distinguishes uniquely identified block ownership, valid unassigned-domain records, ambiguous matches and orphaned records.
2. Investigate records matching multiple subnets or no subnet. **Edit VLAN & Subnet** opens a resolvable existing record; it does not create a missing subnet automatically.
3. Only when the check offers **Update VLAN Ownership ([number])** and has no unresolved ambiguous/orphaned matches, review and confirm its proposed update. Cancel leaves ownership unchanged. A conflicting or changed inventory rejects the update.
4. Reopen Organise Networks and confirm the correct group. An unassigned domain is permitted and need not be put in an invented block. Explicitly unassigned VLANs are not candidates for legacy ownership reconciliation.

Do not use ownership reconciliation to adopt independent networks silently. An older reference that cannot be matched unambiguously is retained for review, not shown as a confirmed association.

## Delete A Subnet Or Block Safely

Deletion is permanent and can remove active address relationships. It is not a way to release one spare IP.

1. Open the exact **Edit Subnet** or **Edit IP Address Block** dialog and select its **Delete** action.
2. A block cannot be deleted while it owns VLANs or has explicitly linked children. Resolve those records first. Deleting an empty block does not delete an independent subnet that happens to fall within its address range.
3. A network with independent allocations, reservations, missing/ambiguous ownership or unsafe dependencies shows a blocked notice. Investigate each listed IPAM record instead of deleting it to force the operation. Even a retained Available record with notes can be a dependency.
4. If the only allocations are matching Device-owned primary addresses, the confirmation lists affected Devices and offers **Move Devices & Delete Subnet**. Here “Move” clears those Devices' active primary IPs, retains the former IP as history metadata and deletes the related active allocations. It does not relocate equipment or select replacement addresses. The VLAN record stays in IPAM, even if this was its last subnet. Devices remain in inventory. This established IPAM operation uses IPAM Edit; it does not grant general Device editing.
5. Check every listed effect. Choose **Cancel** if uncertain, or the exact **Delete Subnet**, **Delete IP Address Block** or **Move Devices & Delete Subnet** confirmation only when intended.
6. Reopen the remaining network and Device records to check the outcome. Current permissions, enabled Devices where detachment is needed, dependency sets, VLAN ownership and active Device edits are rechecked. Stale/changed previews or another editor's reservation reject the entire operation; refresh and review again.

Basic Device addresses are not detached by subnet deletion. They remain basic and may then contribute to Basic IPs Outside Subnets. Do not infer that deleting a subnet releases every address recorded elsewhere.

![Subnet deletion blocked notice for Lab Network explaining that IPAM records still use it.](../v2.2/screenshots/batch-7a/ipam-protected-deletion.png)

*Independent reservations protect Lab Network from subnet deletion; investigate dependencies rather than bypassing them.*

![Delete Subnet review listing training-review-switch at 198.51.100.10 and warning that its active primary IP will be cleared before deletion.](../v2.2/screenshots/batch-7a/ipam-move-devices-review.png)

*Move Devices & Delete Subnet would clear the listed active primary IP; it does not physically relocate equipment. This earlier example has no VLAN and shows the unchanged Device review.*

![Confirm Subnet Deletion for a Training VLAN Subnet showing VLAN 42, its IP Address Block and the note that the VLAN is retained.](screenshots/ipam-delete-subnet-retains-vlan.png)

*The confirmation shows that deleting Training VLAN Subnet leaves VLAN 42 in IPAM.*

## Investigate A Consistency Warning

1. An administrator can open **Settings & Data → System Maintenance → Inventory Safety Check** and choose **Check Inventory Safety**. Devices, IPAM and Network Racks must all be enabled/readable for this whole-inventory check.
2. Read the result: **PASSED** reports the loaded record counts, **ACTION REQUIRED** lists consistency findings, and **FAILED** reports why the check could not complete. It reloads and checks saved inventory without repairing it.
3. Investigate the Device, address, Rack or Network Group through the appropriate authorised editor. Duplicate groups and invalid group references are reported as findings. Duplicate address owners, orphaned references and missing networks need deliberate review; do not release another Device's address or run Clean Start to suppress a warning. A basic address is not an out-of-sync managed allocation merely because it has no managed link.
4. Close the message without changing anything if uncertain and retain the exact finding for your administrator. Running a check or restarting never links basic addresses automatically.

The safety-check screen reports problems; it does not provide an automatic repair procedure. Ask an administrator to investigate using the visible supported editors. A check is not a reason to delete inventory or bypass an address conflict.

## Common Questions

**Why can't I select an IP for a device?** Check that an addressable subnet exists, that the address belongs to it, and that the address isn't reserved or assigned incompatibly.

**Why won't a subnet save?** Check valid CIDR/network address, required name/purpose, the explicit gateway state and any configured usable Gateway IP, optional VLAN range and overlap/duplicate rules. If a block is selected, [check containment or choose no block](#fix-a-subnet-containment-error).

**Why can't I edit from Devices?** Read rights in IPAM do not permit changing IP-related device fields.

Related: [Devices](Devices.md), [Optional Features and Link to IPAM](Optional-Features-and-Link-To-IPAM.md), [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md), [Network Racks](Racks.md).
