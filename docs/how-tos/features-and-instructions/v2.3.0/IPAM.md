# IPAM: Organise Imported Networks

> **Unreleased v2.3.0 candidate.** This guide covers organising imported networks and documenting DHCP pools. For the published release, see the [v2.2.2 IPAM guide](../v2.2.2/IPAM.md).

## What Unassigned Networks Means

In **IT → IPAM → Manage Subnets**, **Unassigned Networks** is an automatic heading for subnets that are not linked to an existing IP Address Block. It is not a block you can rename. A subnet can remain unassigned and still have a gateway, VLAN and saved IP allocations. A block is a named range that groups subnets; creating one does not automatically move any networks into it.

## Worked Example: Rename And Group An Imported Subnet

IP Address Management must be enabled and you need **IPAM Edit**. This example uses the fictional subnet **Imported Test Network** (`192.0.2.64/26`). Use names and ranges from your own approved network plan.

1. **Rename the subnet.** In **Manage Subnets**, expand **Unassigned Networks**, find the subnet by its CIDR and choose **Edit Subnet**. Change **Subnet Name** to **Training Lab**. Leave the CIDR, gateway, purpose and VLAN as they are, then select **Save Subnet**.
2. **Create a block.** Select **Add Single Subnet**. Set **Subnet Type** to **IP Address Block**, enter `192.0.2.0/24` in **Subnet CIDR** and enter **Training Networks** in **IP Address Block Name**. Leave the parent as **None (Top Level)** and select **Save IP Address Block**. The subnet stays under **Unassigned Networks** for now.
3. **Move the existing subnet into the block.** Choose **Edit Subnet** on **Training Lab** again. In the **IP Address Block** field, select **192.0.2.0/24 — Training Networks**. Check that everything else is unchanged and select **Save Subnet**. Expand the new block and check that the subnet appears there. Use **Browse IP Addresses** to check its CIDR, gateway and any existing assignments and reservations.
4. **Rename the block.** Select **Edit Block** on **Training Networks**. Change **IP Address Block Name** to **Training Infrastructure**, leave the CIDR and parent unchanged, and select **Save IP Address Block**. Reopen the group to check that **Training Lab** is still listed beneath it.

A subnet must fit entirely inside a larger block. If the save is rejected, check the ranges, any overlap and, for a subnet with a VLAN, whether its VLAN number conflicts in the destination block. Fix the reported conflict or choose **Cancel** to leave the saved records unchanged. If the subnet or its VLAN changed while you were editing or reviewing deletion, reopen the form and check the current records before saving or confirming again. These edits organise your inventory without deleting or recreating the subnet. They do not reconfigure routers or switches.

## Read The Active Subnet And Address Status

In **IP Addresses**, select the Active Subnet. The summary shows its name and description, CIDR and VLAN, then Purpose, Gateway, IP Address Block, Subnet Mask and Usable Range. The capacity panel describes recorded inventory, not live network activity.

Use the status labels and **Allocation status** filter as well as the colours: **Available** (neutral), **Assigned** (indigo), **Reserved** (amber) and **DHCP Pool** (blue). The gateway is marked separately and is protected; use the network Device’s editor where applicable. An address on a Device recorded in basic mode is not a managed allocation but can still be excluded from **Next Available**. A status alone is not a network availability check.

If a subnet deletion is blocked or cancelled, the originating editor stays open. If the subnet, VLAN or allocations changed since you opened the review, refresh the records and review the deletion again. A rejected confirmation does not delete the subnet or remove its links.

## Document A DHCP Pool

With IPAM enabled and **IPAM Edit**, choose **Add Single Subnet** or **Edit Subnet** on an existing network. Enter or retain its subnet details and gateway. Below the gateway, tick **DHCP Enabled**, then choose:

- **All eligible host addresses** to document the usable hosts, excluding the gateway.
- **Custom DHCP range** to enter an inclusive From and To IPv4 address within the usable host range. For example, a fictional network of `192.0.2.0/24` with gateway `192.0.2.1` and custom range `192.0.2.100` to `192.0.2.200` contains 101 DHCP pool addresses. The network address, broadcast address and gateway are not eligible.

Review the displayed count and choose **Save Subnet**. A pool cannot overlap recorded Device IPs or assigned or reserved addresses. Resolve existing conflicts explicitly or choose a different range; the editor never silently releases existing allocations. Cancel or discard changes if the configuration is not correct.

In **IP Addresses**, the pool appears in blue with the **DHCP Pool** status, legend and allocation-status filter. Pool addresses are counted separately from assigned, reserved and available static addresses. They are excluded from Next Available and from static assignment or reservation, including bulk operations. A pool describes an address range, not active DHCP leases or individual Device allocations. It does not start a DHCP server or change router settings.

A Device can be [recorded as DHCP Assigned](Devices.md#record-a-dhcp-assigned-device) on this subnet, without consuming an individual address. Its subnet can be recorded even before a pool has been documented. Clearing **DHCP Enabled** and saving removes the documented pool without unlinking its Devices or deleting existing allocation notes. A subnet with DHCP Device associations cannot be deleted until those Devices are explicitly reassigned or unlinked.

The multiple-subnet creation workflow remains unchanged; document pools through individual subnet editing. IP Address Blocks are organisational containers and do not have DHCP pools. The existing legacy JSON import does not support the new DHCP configuration. Retain a complete matching stopped-volume backup before an upgrade or rollback.
