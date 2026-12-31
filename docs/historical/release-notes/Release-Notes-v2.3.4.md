# Caffoot Lite v2.3.4 — Completion Of Milestone 02

<a id="caffoot-lite-v234--connected-infrastructure"></a>

## Changes

### Document Your Infrastructure

- Search long [lists of locations and ports](../../how-tos/features-and-instructions/v2.3.4/Devices.md#connect-a-device) and [rack supply outlets](../../how-tos/features-and-instructions/v2.3.4/Racks.md#prepare-a-cable-schedule) inside the connection window. **Manage Installed Software** keeps a solid background and **Show All Networks** lines up with the desktop filter.

- [Topology and the Connection List](../../how-tos/features-and-instructions/v2.3.4/Devices.md#document-connections-and-prepare-an-installation-list) bring together cabling, power, dependencies, VM hosting and rack positions. Each unrecorded wall supply appears separately. Download a complete selection as PDF or an editable Draw.io or Excalidraw diagram. Save the list as PDF, CSV or TXT, or download [rack elevations directly as PDF](../../how-tos/features-and-instructions/v2.3.4/Racks.md#download-a-rack-pdf).
- [Define VLANs in IPAM](../../how-tos/features-and-instructions/v2.3.4/IPAM.md#define-a-vlan-and-assign-ports) and assign them to individual or grouped ports. [Schema 41](../../technical-details/Database.md#dedicated-management-connections--schema-41) supports a separate management Ethernet connection on eligible equipment. Sign in again after upgrading. Keep a complete stopped backup and its matching image before upgrading.
- Choose physical sockets to document uplinks and groups, select [tagged VLANs](../../how-tos/features-and-instructions/v2.3.4/IPAM.md#choose-the-ports) directly and record power sources beside their inputs. Named interfaces, WAN connections and recorded adapter details remain available where applicable.
- [Save a connection](../../how-tos/features-and-instructions/v2.3.4/Devices.md#connect-a-device) and any new wall socket together. When you [edit a selected port](../../how-tos/features-and-instructions/v2.3.4/Devices.md#edit-numbered-ports), **Save** records its connector type, speed, VLAN settings and any new cable in one step. Other Device edits stay open.
- [Edit numbered network ports](../../how-tos/features-and-instructions/v2.3.4/Devices.md#edit-numbered-ports) and share a physical specification with named interfaces. [Record a WAN](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-a-wan-connection) using a known interface, port or locally documented service.
- [Network hardware](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-port-groups) adds eligible Port Groups, power input and optional PoE budgets. An explicitly Unmanaged Switch no longer prompts for a missing address. A known Ethernet group cannot exceed the Ethernet total. You can still correct existing groups on other physical equipment without assigning an address.
- Administrators can check [Server Health](../../how-tos/features-and-instructions/v2.3.4/Server-Health.md) in **Settings & Data**. The page shows processor use, system memory visible to the installation, filesystem space, system details and network interfaces. It shows container memory separately when a reading or limit is available. It refreshes every five seconds while visible and marks stale or unavailable readings.

### Record And Manage Equipment

- [Edit a Device](../../how-tos/features-and-instructions/v2.3.4/Devices.md#add-a-device) with its name and type in the heading. Mounted equipment follows the rack’s current room. Location filters, counts and reports use the same current rack room.
- The [Device editor](../../how-tos/features-and-instructions/v2.3.4/Devices.md#read-the-equipment-drawing) groups the equipment identity and placement on General. Edit existing lifecycle dates there too.
- [Equipment drawings](../../how-tos/features-and-instructions/v2.3.4/Devices.md#read-the-equipment-drawing) show compatible enclosures and recorded quantities. Device Details, Topology and diagram downloads use the same connector arrangement for a saved switch. Service Desk uses only the details available to the ticket viewer. Select numbered sockets on Hardware. If a connector change conflicts with the documented layout, review it before choosing **Use Schematic**. Cancel keeps the draft intact. Restoring a documented value removes that individual override.
- [Device Details](../../how-tos/features-and-instructions/v2.3.4/Devices.md#view-an-existing-device) supports the Left and Right arrows, Home and End. A separate focus outline helps you follow the keyboard across the available tabs. The Device editor keeps the tabs and actions in place as you scroll.
- [Record twelve more physical Device Types](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-physical-equipment), including NVR and Drive Array. Choose Printer and Scanner classifications on General, including Handheld scanners. Older matching names appear separately with **(Manually Added)**.
- Record [IP Cameras and IP Phones](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-an-ip-camera-or-ip-phone) in Devices. Choose Camera Type under Device Identity on General. Check it on Overview in Device Details. Record Power Input on Hardware when known. For a physical office telephone, choose **IP Phone** and set **Placement** to **On A Desk**, **Wall Mounted** or **Unknown**. Record software phones under Installed Software on the Device that runs them. Earlier classifications, placements, Battery power and cables remain available for review. Copies use office phone settings. Phone System records stay intact.
- New [Device placements](../../how-tos/features-and-instructions/v2.3.4/Devices.md#device-types-and-placement-defaults) start at Unknown where applicable. Handheld scanners keep Location without a placement question. Portable document scanners and Cellular modems can explicitly use Not Applicable. Earlier installations and classifications remain available.
- [Physical hardware](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-additional-physical-hardware-specifications) distinguishes unknown UPS port answers from No, validates whole quantities and retains decimal ratings. Printers and scanners can [record direct and network methods together](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-a-direct-printer-or-scanner-connection). Use the built-in ports on an Access Point. Only physical Servers and Workstation PCs that accept internal expansion cards offer the additional **Network Card** and [**Named Interfaces**](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-named-network-interfaces) controls. Every available VM purpose can open its linked physical host.
- NAS records bays and installed drives separately, including empty units, with RAID 50, RAID 60, JBOD and Synology Hybrid RAID choices. [Storage Ports](../../how-tos/features-and-instructions/v2.3.4/Devices.md#record-storage-ports) can describe different controllers under one Drive Array protocol. Standalone Tape Drives and Tape Libraries can record iSCSI alongside Fibre Channel, SAS and Other. Port counts cover the whole tape unit. Recording iSCSI leaves network interfaces and addresses unchanged. Storage checkboxes stay beside their labels when editing. Selected checkboxes are easier to see in Light Mode on General and Hardware.
- [Device and software categories and offline model specifications](../../how-tos/features-and-instructions/v2.3.4/Devices.md#check-model-specifications-offline) help narrow the available choices. Verified models can fill compatible hardware fields, placement and rack height. Topology shows physical labels and both ends of PoE cables. Simple RAID lists include RAID 50 and RAID 60.
- [Offline Device suggestions](../../how-tos/features-and-instructions/v2.3.4/Devices.md#server-software-and-firmware) cover more models, platforms and applications. Choose from 25 independent Server Services. Existing local names, archived choices and saved selections take precedence.
- [Manage Device Types](../../how-tos/features-and-instructions/v2.3.4/Devices.md#manage-device-types-and-locations) protects all built-ins against rename and deletion. Archive ordinary physical types to hide them from new selections. Existing names, availability and lifespans are retained.
- [Legacy imports](../../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#if-a-device-type-name-matches-a-built-in) now stop before replacing inventory if an IP Camera or IP Phone reference could inherit a built-in type’s settings. The warning identifies the affected types. Complete SQLite backup recovery is unchanged.
- The [Device editor and main catalogues](../../how-tos/features-and-instructions/v2.3.4/Devices.md#server-software-and-firmware) now protect software and server services that a Device still uses. Removing an unused choice keeps its name for restoration. Both routes check for duplicate names. If a selection is archived while you edit a Device, you can review the draft without losing your other changes.
- **Multiple Device Duplication:** Changes to software and server service catalogue settings that affect the new Devices now require a fresh review before creation. Existing form entries are retained.
- **Multiple Device Duplication:** Available rack position guidance appears alongside the **Start U** control.

### Request And Provide IT Support

- [Ticket Overview](../../how-tos/features-and-instructions/v2.3.4/Service-Desk-Tickets.md#review-and-correct-ticket-details) shows **Created By** once, identifying the account that opened the ticket. Requests made for a colleague retain their existing access rules. Form labels, validation feedback and keyboard focus are easier to follow.
- [Ticket lists](../../how-tos/features-and-instructions/v2.3.4/Service-Desk-Tickets.md#find-tickets-in-the-it-queue) show who created each ticket beside its number. Search can still use the recorded requester. A small Device preview helps you check which item you are reporting when you select it and when you return to the ticket.
- **Service Desk Settings:** Removing an excluded date, hiding a category or restoring a category now checks the details you reviewed. If another administrator changes them, refresh the current details and confirm again. Other unsaved settings are retained.

### Manage Stock And Shared Equipment

- [UK dates](../../how-tos/features-and-instructions/v2.3.4/README.md#uk-date-entry-and-calendar-controls) now appear consistently on equipment returns, existing issues, stock reports and the Audit Trail. Department history keeps each stock movement on its recorded day in every time zone. Audit event times remain in UTC and exports retain their original values.
- The [stock receipt](../../how-tos/features-and-instructions/v2.3.4/IT-Assets-Stock-Intake.md#record-the-first-receipt), readiness, preparation and correction forms have clearer layouts alongside their summaries. [Staff actions](../../how-tos/features-and-instructions/v2.3.4/Staff-Members.md#find-a-staff-member) sit together where space permits. Workspace cards reflow as the available width changes.
- **IT Assets:** A rejected receipt date now identifies the Date Received field. Direct Device reassignment also identifies a rejected Date Reassigned field. Correct the date and retry without re-entering the other details. No rejected action changes stock or its history.
- **Departments:** Renaming, archiving, reactivating and deleting now check that the Department has not changed since you reviewed it. If it has changed, refresh the details, review them and confirm again. Unsaved names remain available until you choose to refresh. Existing associations and history remain protected.

### Move Between Workspaces

- Choosing a different section from the main menu now opens it at the top. You can see the heading without scrolling back up.

### Database And Upgrade Safeguards

- [Schema 39](../../technical-details/Database.md#numbered-device-ports--schema-39) protects stable Device port identities. Existing quantities and historical details remain unchanged on upgrade.

## Installation And Upgrade

Use the [installation instructions](../../how-tos/features-and-instructions/v2.3.4/Installation.md) and [backup, upgrade and recovery instructions](../../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md). Verify the release and matching image before installation or upgrade. Preserve existing storage and settings.

## Documentation

See the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.4/README.md). The [v2.3.3 release notes](Release-Notes-v2.3.3.md) describe the previous release.
