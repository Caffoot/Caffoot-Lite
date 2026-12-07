# Devices: Types, Mounting And Virtual Machines

<a id="devices-virtual-machines-and-physical-hosts"></a>

> **Unreleased v2.3.0 candidate.** This guide covers Device Type and mounting changes in [#554](https://github.com/Caffoot/Caffoot-Lite/issues/554), and virtual machine (VM) and host changes in [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537). Caffoot Lite v2.2.2 is the published version. For that version, use the [v2.2.2 Devices guide](../v2.2.2/Devices.md). Do not use its host-removal choices on v2.3.0.

## Device Types And Mounting Defaults

In the physical Device Type picker in **Add Device** and **Edit Device**, selectable types are listed alphabetically by their displayed names, including available custom types. **Workstation PC** is the built-in Device Type formerly displayed as **Desktop**. **Free Standing** is the new label for the old **Desktop** mounting method. Device Type describes what the equipment is; mounting describes how it is installed.

A user-created type with the same name appears as **Workstation PC (Custom)** so you can tell it apart from the built-in type. **(Custom)** is a display suffix, not part of the saved name. Existing Device records and custom type names are not automatically renamed or converted.

With **Devices Edit**, open **Devices → Add Device** and choose the type. Review **General → Mounting & Rack Configuration** before saving. These are the starting choices for a new Device, not instructions for installing hardware.

| Device Type | Default | Other Choices |
| --- | --- | --- |
| Server | Rack Mounted | Floor Standing, On A Shelf, On A Desk, Unknown |
| Workstation PC | Free Standing | On A Desk, Under A Desk, On A Shelf, Wall Mounted, Floor Standing, Unknown |
| Laptop | On A Desk | On A Shelf, Handheld, Vehicle Mounted, Unknown |
| Tablet | Handheld | On A Desk, On A Shelf, Vehicle Mounted, Unknown |
| Switch | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted, Unknown |
| Layer 3 Switch | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Wall Mounted, Floor Standing, Unknown |
| Router | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted, Unknown |
| Firewall | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted, Unknown |
| NAS | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Floor Standing, Unknown |
| Printer | On A Desk | On A Shelf, Floor Standing, Rack Mounted, Unknown |
| Scanner | On A Desk | On A Shelf, Floor Standing, Rack Mounted, Unknown |
| Access Point | Ceiling Mounted | Wall Mounted, Pole Mounted, On A Desk, On A Shelf, Unknown |
| Wireless LAN Controller | Rack Mounted | On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted, Unknown |
| PDU | Rack Mounted | Under A Desk, On A Desk, On A Shelf, Wall Mounted, Floor Standing, Unknown |
| UPS | Rack Mounted | Under A Desk, On A Desk, On A Shelf, Floor Standing, Unknown |
| Unknown or unrecognised custom type | Unknown | On A Desk, On A Shelf, Rack Mounted, Wall Mounted, Floor Standing |
| Virtual Machine | Not Applicable | None |

While the mounting choice is automatic, changing a Device Type updates its suggestion. A valid mounting method you deliberately select is retained when the physical form refreshes. Opening an existing Device keeps its recorded mounting. **Duplicate Device** keeps a current mounting choice and starts with the Device Type’s default if the original uses a retired value. Check or change the copy’s mounting before selecting **Save Device**. A copy of an unlinked **Tabletop / Shelf Mounted** Device starts with the current default; a copy of a Device linked to a rack shelf keeps the shelf association. Virtual Machines retain **Not Applicable**. The original Device keeps its recorded mounting. If Network Racks is disabled, the form hides **Rack Mounted** and uses the first available choice if needed. New VMs do not show physical mounting controls.

**On A Desk**, **Under A Desk** and **On A Shelf** are distinct choices. **On A Shelf** does not require a rack, but if you choose a rack, you must select an existing shelf within it. See [Network Racks: Mounting And Shelf Placement](Racks.md).

### Read Historical Mounting Values

- **Under-Desk Mounted** now appears as **Under A Desk**, and **Tower / Floor Standing** appears as **Floor Standing**. The saved legacy values are not automatically rewritten.
- A historical **Tabletop / Shelf Mounted** record linked to a rack shelf, or a record already saved as **Shelf Mounted**, appears as **On A Shelf**. An old **Tabletop / Shelf Mounted** record with no shelf link keeps its original wording. The application cannot tell whether the item was on a desk or a shelf; change it only after checking where it really is.
- **Mobile** and **Tower / Floor Standing** are not offered as separate choices for new Devices. **Not Applicable** is reserved for new VMs. An existing recognised historical selection can be retained when editing. Older wording can still appear in exports and historical audit entries.

### Keep A Matching Backup Before An Upgrade

**On A Desk** adds a new saved mounting value that v2.2.2 does not recognise. Before upgrading, follow the [complete stopped-volume backup procedure](../v2.2.2/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation). To roll back, restore the full pre-upgrade snapshot with the exact image and deployment settings that wrote it. Do not point an older image at data written by a newer version. Changes made after the snapshot will not be in the restored copy.

The supported **v1.3.3 JSON import** retains its existing review and validation steps. If asked to correct a legacy Access Point mounting, review and select the actual mounting before confirming. Inventory JSON is not a complete Docker backup or recovery method.

## Record A Virtual Machine

Caffoot Lite records where a VM is configured and its recorded power status. It does not start, stop, move or delete anything on your hypervisor. Make or confirm any real change on the hypervisor separately before updating your inventory.

You need **Devices Edit**. First record a physical **Server** and, on **General**, tick **This physical server hosts virtual machines**. Choose **Hypervisor software**, optionally enter its version, then save. An eligible host is a non-retired physical server with VM hosting enabled.

1. In **Devices**, select **Add Device**. Choose **Virtual Machine (VM)** as the deployment and select its purpose. The built-in **Workstation PC** purpose replaces the former **Desktop** label. The virtual deployment option requires at least one eligible host.
2. On **General**, choose **Physical Hypervisor Host** and explicitly set **Device Status** to **Powered On** or **Powered Off**. There is no default power status for a new VM.
3. Record its virtual resources as appropriate: vCPUs, allocated RAM, virtual disk and network adapters. The VM inherits the host's recorded hypervisor platform but has its own guest operating system. A VM is not mounted in a rack independently, and its physical or virtual identity and VM purpose cannot be changed after saving.
4. Select **Save Device**. Reopen the VM and check the host, resources and status. Open the host's **Virtual Machines** tab to confirm the guest is listed.

## Update A VM's Power Status Or Host

Open the VM's details, choose **Edit device** and use **General**:

- **Device Status** records the actual power state. **Powered Off** leaves the VM configured on its host and keeps its allocated virtual hardware. It does not retire or detach the VM. Physical Devices still use **Active**, **Maintenance** and **Retired**.
- To record a migration, select another eligible **Physical Hypervisor Host**. The current host is not a destination; **Keep current host** leaves the relationship unchanged. If there is no eligible alternative, the destination selector is not offered for an existing VM. Migration retains previous host history and uses the destination's recorded platform when available, retaining the previous platform in history if it changes.
- Select **Save Device** and reopen the records to check the result. To abandon unsaved changes, choose **Back to Details** and, if prompted, **Discard Changes**. **Keep Editing** returns to the unsaved form.

Existing historical statuses and missing or unassigned hosts are not rewritten automatically. For example, **Active (historical VM status)** is not evidence that the VM is powered on. Leave the historical choice in place for unrelated edits. An eligible physical host is required when you explicitly update the power status; select one if the previous host is missing or no longer eligible.

Use the **Status** filter in Device Inventory to find **Powered On**, **Powered Off** or a recorded historical status. When VMs are present, the Dashboard Devices summary separates recorded powered-on VMs from active physical Devices. It is not a live health or power check.

## Remove Hosting, Retire Or Delete A Host

Before removing a host, review its **Virtual Machines** tab. Resolve every guest, including VMs recorded as **Powered Off**. You cannot detach a VM or retire it as an alternative to migrating or deleting it.

- **To disable hosting or retire the host:** choose **Edit device**, clear **This physical server hosts virtual machines** or set its **Device Status** to **Retired**, then select **Save Device**. In **Resolve hosted virtual machines**, choose another eligible hypervisor for each guest and select **Confirm Guest Decisions**. **Keep Editing** cancels the review without saving it.
- **To delete the host:** choose **Delete device** from the host's details. If guests remain, select an eligible destination for each in the same review, then review the separate permanent deletion confirmation. Cancel if you are unsure. If confirmed, the host removal and the reviewed guest migrations save together, or neither is applied.
- **If no other eligible host exists:** the application blocks the host action while it has guests. Record another eligible host if it reflects the real inventory, or, if a VM record genuinely needs removing, cancel and use **Delete device** on that VM individually. Deletion requires **Devices Edit** and still respects existing permissions and protections for linked history and records. Never delete a guest just to bypass a warning.

Migration through the host review keeps the guests' recorded power statuses and previous host history. Reopen the relevant records to verify the result. If a destination becomes ineligible or records have changed since you opened the review, reopen it using the latest saved records rather than trying to bypass the protection.

If you cancel a Device deletion, a dependency blocks it or the save is rejected, **Device Details** stays open and the Device is not removed. Read the message and resolve the stated dependency or leave the Device in place. If deletion succeeds, its Details window closes. A host’s current guests still require the linked review above.

## Rack Shelves And Device Types

Shelf removal still requires **Racks Edit** and **Devices Edit** when Devices are linked to the shelf. The same protection applies when removing a rack shelf would retire a linked device that still hosts VMs. Cancel the shelf removal, migrate or resolve those guests in **Devices**, and reopen the shelf review. If the physical equipment is simply moving, use an eligible replacement shelf instead of retiring it. An in-use Device Type change that would make a host ineligible is also blocked while guests are assigned. Resolve the guests first; do not reclassify the host to work around the warning.


## Shared Locations

Devices and Network Racks now use the same Location Area list ([#561](https://github.com/Caffoot/Caffoot-Lite/issues/561)). Existing recorded Rack locations are available without re-entering them. Choose a Location Area on General or use **Add Location** to record a new name. Creating a Rack from the Device editor preselects that location; saving the Rack remains separate from saving the Device. Cancelling the Rack form returns to the unsaved Device. Selecting an existing Rack still suggests its location unless you deliberately chose another. If a selected Location Area has been renamed or removed, reopen the Device editor and select an available location before saving.

With Devices Edit, open **Locations → Manage Locations** to rename a location or delete an unused one. Renaming updates matching Devices and Racks together; Rack changes additionally require Racks Edit. Active Device edits or protected hidden placement may block the change. A location in use cannot be deleted, even if the associated records are not visible to you. Unknown remains protected. Users with Devices or Racks read access can see location names, but not records outside their section permissions. Existing distinct historic names remain unchanged until deliberately renamed. Check the affected records after saving; if a change is blocked, review the latest records and permissions rather than creating duplicates.

## Record Boot And Additional Storage

On **Add Device** or **Edit Device**, open **Hardware**. Physical Servers and Workstation PCs share **Boot Storage** and **Additional Storage**. Laptops offer Boot Storage only; NAS and virtual machines retain their existing fields. Both sections are optional.

- **Boot Storage:** select **Record Boot Storage** and enter the information you know. Choose **Configuration Method**: Not Recorded, No RAID, Hardware RAID (0 or 1), ZFS (Single or Mirror, with a pool name), or Other. Enter the capacity and unit as labelled. On a Server or Workstation, choose **Use An Existing ZFS Pool** in the same dropdown to select a recorded pool instead of entering separate drive details. The pool and its VDEVs are recorded once in Additional Storage.
- **Additional Storage:** choose the new storage configuration and select **Add Storage**. Record a name if useful, drive type/count and the recorded storage size and unit. Hardware RAID offers 0, 1, 5, 6, 10, 50 and 60. For ZFS, name the pool and record one or more VDEVs, their layout, drive count, capacity per drive, unit and drive type. Use **Add VDEV** for further VDEVs. A boot-linked pool cannot be removed until its boot reference is changed or removed.

Existing general Server and Workstation storage appears in Additional Storage; existing laptop storage appears under Boot Storage with its original recorded size, not a guessed per-drive capacity. Old numbered RAID values appear as Hardware RAID. An independent boot configuration with no recorded RAID technology remains Not Recorded for the method, retaining the original configuration. Existing ZFS pool records and identities are retained. Sizes are recorded as entered; the application does not calculate raw or usable capacity or add configurations together. No storage records are converted just by opening a form or saving an unrelated edit.

Review the fields and select **Save Device**, then reopen Device Details to check the recorded values. Cancel or discard unsaved changes to leave the original record unchanged. If a storage save is rejected, review the recorded layout, drive count and linked pool instead of guessing missing values. Use the existing complete stopped-volume backup and matching image procedure before an upgrade or rollback.

## Record A DHCP-Assigned Device

DHCP (Dynamic Host Configuration Protocol) lets a network supply an IP address automatically. Caffoot Lite records that a Device uses DHCP; it does not discover its current address or lease.

With **Devices Edit**, open **Add Device** or **Edit Device** and select **Networking**. If IPAM is enabled and you have permission to edit its associations, select the relevant subnet if known. Tick **DHCP Assigned**. The subnet remains selected, but the individual IP address, available-address selector and reservation control are disabled. You can record DHCP without a known subnet, including when IPAM is disabled.

If an existing Device has an individually recorded IP address or reservation, explicitly remove the address and resolve its protected relationships, then save before selecting DHCP. The checkbox does not release an existing assignment automatically.

Select **Save Device**. Reopen Device Details and check the recorded network and **DHCP Assigned** status. Device Inventory displays DHCP Assigned instead of an individual Primary IP. Use **Network Assignment → DHCP Assigned** to find these Devices. They are not included in the missing-Primary-IP statistic or the Unassigned filter. A blank Primary IP on an older Device is not automatically treated as DHCP, and a duplicated Device starts without the DHCP selection.

To stop recording DHCP, reopen Networking and clear the checkbox with the appropriate permissions. Saving clears the DHCP subnet association; you can enter a static address where permitted. Existing protected subnet associations cannot be changed when IPAM is disabled or its edit permission is unavailable. A linked DHCP Device must be explicitly reassigned or unlinked before its subnet can be deleted. Cancel or discard unsaved changes to leave the original record intact.

See [IPAM: Organise Imported Networks](IPAM.md#document-a-dhcp-pool) to document a subnet's pool. The existing legacy import does not import DHCP configurations or silently remove protected DHCP subnet associations. Retain a complete matching stopped-volume backup for recovery.
