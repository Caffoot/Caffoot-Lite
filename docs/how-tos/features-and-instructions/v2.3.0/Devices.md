# Devices: Virtual Machines And Physical Hosts

> **Unreleased v2.3.0 candidate.** This guide covers the virtual machine (VM) and host changes in [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537) only. Caffoot Lite v2.2.2 is the published version. For that version, use the [v2.2.2 Devices guide](../v2.2.2/Devices.md). Do not use its host-removal choices on v2.3.0.

Caffoot Lite records where a VM is configured and its recorded power status. It does not start, stop, move or delete anything on your hypervisor. Make or confirm any real change on the hypervisor separately before updating your inventory.

## Record A Virtual Machine

You need **Devices Edit**. First record a physical **Server** and, on **General**, tick **This physical server hosts virtual machines**. Choose **Hypervisor software**, optionally enter its version, then save. An eligible host is a non-retired physical server with VM hosting enabled.

1. In **Devices**, select **Add Device**. Choose **Virtual Machine (VM)** as the deployment and select its purpose. The virtual deployment option requires at least one eligible host.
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

## Rack Shelves And Device Types

Shelf removal still requires **Racks Edit** and **Devices Edit** when Devices are linked to the shelf. The same protection applies when removing a rack shelf would retire a linked device that still hosts VMs. Cancel the shelf removal, migrate or resolve those guests in **Devices**, and reopen the shelf review. If the physical equipment is simply moving, use an eligible replacement shelf instead of retiring it. An in-use Device Type change that would make a host ineligible is also blocked while guests are assigned. Resolve the guests first; do not reclassify the host to work around the warning.
