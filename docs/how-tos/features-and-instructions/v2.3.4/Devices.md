# Devices: Creating, Editing And Managing Equipment

<a id="devices--creating-editing-and-managing-equipment"></a>

[← All Feature Guides](README.md)

## Start With A Task

- [Add a Device](#add-a-device). Check [what to prepare](#prepare-before-you-add-a-device) or [follow the worked switch example](#worked-example-add-a-switch).
- [Find equipment](#find-equipment-and-understand-your-inventory) and [open its details](#view-an-existing-device).
- [Edit a Device, save your changes or cancel](#edit-save-and-cancel).
- [Make a copy](#duplicate-a-device) or [retire equipment](#remove-or-retire-a-device).

**Specialist tasks**

- **Hardware** — [check Model Specifications offline](#check-model-specifications-offline), [check placement](#device-types-and-placement-defaults) or [read the equipment drawing](#read-the-equipment-drawing).
- **Racks and servers** — [create a rack from a draft](#create-a-rack-without-losing-your-device-draft), [place equipment on a shelf](#place-equipment-on-a-rack-shelf) or [record a virtual machine](#record-a-virtual-machine).
- **Networking** — [choose an address](#choose-the-right-address-workflow), [assign it in IPAM](IPAM.md#give-an-address-to-a-device), [edit numbered ports](#edit-numbered-ports) or [assign VLANs](IPAM.md#define-a-vlan-and-assign-ports).
- **Connections** — [connect a cable](#connect-a-device), [record power](#document-power-and-dependencies) or [add a dependency](#add-a-dependency).
- **Topology** — [read the diagram](#read-and-share-the-diagram), [download an editable copy](#download-a-diagram) or [prepare the installation list](#prepare-the-installation-list).
- **Inventory checks** — [save a view](#save-personal-inventory-views), [review gaps](#review-documentation-gaps) or [solve a problem](#troubleshooting).

## What A Device Record Represents

Keep one Device record for each piece of equipment, from its first assignment through return, preparation and reissue. Stock balances, sign-in accounts, subnets and support tickets have their own records.

Choose the **Device Type** that matches your equipment, such as a server, switch, workstation or printer. That choice determines which details you can enter. You can record the network address, status, location, optional rack position, hardware and software. Supported virtual machines also have host details.

## Prepare Before You Add A Device

Check **IT → Devices → Device Inventory** first. If the equipment already has a record or is held in IT Assets, follow [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) to keep its history.

You need Devices enabled in [Optional Features](Optional-Features-and-Link-To-IPAM.md) and **Devices Edit**. Devices Read lets you inspect records. Check [your permissions and sign-in requirements](Roles-Section-Permissions-and-MFA.md), including multi-factor authentication (MFA).

Have a unique name ready. Check the Device Type and Location are available. You can leave the IP address blank.

- For a managed address, you also need IPAM enabled, IPAM Edit and a subnet of the right address family. With IPAM off you can record a basic IPv4 or IPv6 address.
- For a rack position, you need Network Racks enabled and Racks Edit. You can [create a missing rack from your draft](#create-a-rack-without-losing-your-device-draft).

### Add A Device

1. Select **Add Device**. On **General**, use **Deployment** to choose **Physical Device** or [Virtual Machine (VM)](#record-a-virtual-machine).
2. Under **Device Identity**, enter **Device Name**. For physical equipment, choose **Device Type**. A new physical Device starts **Active**.
3. For physical equipment, choose **Placement**. If you mount it directly in a rack, select the rack and check its read-only **Location**. Otherwise choose the room, or **Unknown** if you still need to check.
4. Enter any other details you know. Select **Save Device**.
5. Find the new name in **Device Inventory**. Open **Details** and check the saved identity and location.

To leave without saving, choose **Cancel** or press Escape. An unchanged new Device form closes without a discard prompt. If you have made changes, choose **Discard Changes** to leave or **Keep Editing** to return to your draft.

When you edit a saved Device, check its name and type in the heading. You can correct the name. The recorded deployment, type and VM purpose stay fixed. Manufacturer suggestions follow the physical Device Type. Choosing a manufacturer narrows the models to that type and maker. Use the custom entry if the exact product is missing. Check its label before applying any suggested specifications.

## Worked Example: Add A Switch

<a id="worked-example--add-a-switch"></a>

This example uses a fictional switch and a managed address. Check the real gateway and DHCP settings first, especially if the gateway is **Not Yet Known**. An available address in Caffoot Lite reflects recorded use only. Use your own approved network and a confirmed free address.

1. Select **Add Device**. In **Add New Device**, open **General**.
2. Set **Deployment** to **Physical Device**, **Category** to **Networking** and **Device Type** to **Switch**. Enter *lab-switch-01* as **Device Name**.
3. Under **Equipment**, enter the manufacturer, model and **Serial Number** if known. **Manage Hardware Catalogue** holds reusable suggestions.
4. Check **Placement** or choose it if needed. For **Rack Mounted**, choose the rack, **Face** and **U Height**, then a free **Start U**. Check the room supplied by the rack. For a switch on a desk, select the room yourself.
5. In **Hardware**, check the suggested values or enter the known port count. Use **Software & Firmware** for installed software.
6. In **Networking → IP Addresses**, select **Lab Network — 192.0.2.0/24**. Choose an available address or enter `192.0.2.10` in **IP Address**.
7. Add **Notes** if useful. Select **Save Device**.

![Add New Device with Training Switch entered and Switch selected](screenshots/add-switch-general.png)

*In this separate example, Category narrows the Device Type choices. Check the type before recording the equipment.*

### Check The Result

Open **Device Inventory**, find *lab-switch-01* and choose **Details**. Check the name, hardware, location and address. Check the allocation in IPAM and any rack position in Network Racks. **VLAN** comes from the subnet and is read-only. **Not Assigned** means the subnet has no recorded VLAN.

If the save fails, start at the first highlighted field. Check each marked drive, interface, port or related group. Correct any address or rack conflict. A rejected save creates no partial Device. If you lose the connection, check the inventory before trying again.

### Find Or Create A Missing Subnet

Choose **Show All Networks** or set **Filter By IP Address Block (Optional)** to **All Address Blocks / Standalone Subnets**. This also helps if a block contains no addressable networks. A standalone subnet works without a block. Network Groups do not restrict these choices.

![Show All Networks beside the block filter and read-only VLAN on the Networking tab](screenshots/show-all-device-networks.png)

*Show All Networks clears the block filter. On a narrow screen, look below the fields.*

Check the name and range. If the correct subnet is missing, ask an IPAM editor to check it. Avoid choosing an unrelated subnet.

If you have permission to create a missing subnet, you can do it without leaving your Device draft behind.

1. If there is more than one address, focus a field in the managed address you want to use. The single **Create Subnet In IPAM** action appears below **VLAN** for that address.
2. Select **Create Subnet In IPAM**. Save the new subnet or choose **Cancel** to return to your unchanged draft.
3. Check the selected subnet. Saving selects it only for that address, and only if the address family matches and you are still editing the original draft. You still need to enter or choose the IP address before saving the Device.

A subnet can have a known static address, a fixed DHCP reservation or a DHCP association even when its gateway is unknown. Selecting a subnet supplies no gateway and assigns no individual address to a **DHCP Assigned** Device.

Check the addressing method before choosing a subnet or entering an address.

## Find Equipment And Understand Your Inventory

1. Open **IT → Devices**. If the IT group is collapsed, expand it. Devices must be enabled and your account must have Devices Read.
2. Choose **Device Inventory**. Use **Search Devices** for a name, IP address, model, serial number or location.
3. Narrow the list by **Device Type**, **Device Status** or **Location**. **Device Type** starts with **All Types**, followed by names in alphabetical order. For a rack move, see [Shared Locations](#shared-locations).
4. Open **More Filters** for **Network Assignment** and **Placement**. The button counts active extra filters. You can remove one without reopening the panel.
5. Use **Sort By**. Check Name, Type, Location Area, Primary IP, Status and Hardware before selecting **Details**.

**Clear All** clears the search and all filters, including linked filters. It remembers **All Devices** and keeps the current sort order.

Choose **Overview** for hardware, operating systems, software and data quality. To find missing details, open **Data Quality → Inventory Completeness** and select a count. See [Review Documentation Gaps](#review-documentation-gaps).

For example, filter by location and device type to find the switch in a fictional Training Room. If it does not appear, clear filters and check access before creating another record. The inventory is based on recorded information, not a live network discovery scan.

![Device Inventory with the filter and view controls.](screenshots/device-inventory-filters.png)

*Use the visible filters to check what is limiting the list.*

The Devices section also provides **Device Types**, **Locations**, **Manufacturers**, **Models**, **Software** and **Server Services** tabs. Use these to [maintain the catalogue](#maintain-hardware-software-and-service-catalogues). To record what is on a particular server, use [Software & Firmware in its Device editor](#server-software-and-firmware).

## View An Existing Device

The **Details** action opens the read-only Device view. Opening and viewing a Device **does not reserve it for editing**.

To use the keyboard, press **Tab** to reach the selected tab in **Device Details**. **Left Arrow** and **Right Arrow** open the previous or next available tab and wrap at either end. **Home** opens the first tab and **End** opens the last. Press **Tab** again to leave the tabs. If you opened the details from the inventory, press **Escape** to return to the list.

| Tab | Information |
| --- | --- |
| Overview | Name, type, status, primary IP, recorded location and platform; Supplier information when available. |
| Hardware | Physical equipment hardware, including manufacturer/model/serial and relevant lifecycle details. Not shown for a virtual server. |
| Network | Recorded IP and permitted network relationships, including explicit basic-IP linking when eligible. |
| Software | Recorded platform, software and applicable server services. |
| Location | Recorded placement, location and permitted Rack or shelf information. |
| Assigned To | Physical Devices only: current custody and relevant assignment information, subject to access. Virtual machines do not show this tab. |
| Associated Equipment | Explicitly associated accessories where authorised. |
| Virtual Machines | Recorded hosted guests for relevant physical servers. |
| History | Retained historical type details where present; not the full organisation Audit Trail. |
| Tickets | Linked support tickets where Service Desk and Devices access allow the view. |

The tabs you see depend on the Device type, saved details, enabled features and your access. For physical equipment, check **Assigned To** for earlier assignments too.

See the [virtual and physical Device examples](Device-Assignments-and-My-Equipment.md#choose-the-correct-workflow) and [desktop navigation guidance](README.md#move-around-the-application). Missing related data is not proof that no relationship exists. **My Equipment** is a separate restricted employee view, not an alternative route into the IT Device Inventory.

![Device Details for Office Phone shows IP Phone on Overview and Wall Mounted under Placement.](screenshots/office-ip-phone-overview.png)

*Check Placement on Overview and Power Input on Hardware. Editing or duplicating the phone requires Devices Edit.*

![Reception-PC on the Overview tab of Device Details.](screenshots/device-details-overview.png)

*Check the saved identity and placement before opening Edit Device.*

## Edit, Save And Cancel

1. Open the device details and choose **Edit Device**, if you have permission.
2. Caffoot Lite opens the editor only if it can reserve the Device for you to edit. This prevents two people editing the same Device at once.
3. Change only the permitted fields and select **Save Device**. Before saving, Caffoot Lite checks your access, whether the record has changed and whether linked records are still valid.
4. Choose **Back To Details** to leave the editor. If prompted, choose **Discard Changes** to abandon unsaved edits and release your own current reservation, or **Keep Editing** to continue.

If a field prevents you saving, the editor opens the tab with the first error. Check each highlighted field or group, correct the entries and save again. The rest of your draft stays on the form.

If the record changed or your editing reservation expired or was replaced, look for a message covering the whole form. Review the saved Device and reopen it before trying to save again.

Creating a Rack, subnet, shelf or Supplier from the editor does not restart your Device edit or extend its time limit. Each confirmed save of a related record stands even if your Device edit ends. A late response cannot replace a newer editor or change its selections. If you lost the response, check the related record before trying again.

### If Someone Else Is Editing

An editing reservation lasts five minutes. If someone else has reserved this Device, you can still read its details and may see **Currently being edited by [username]**. You can both work on different Devices at the same time.

If you open the same Device for editing in a second window with your account, use the newer window. The first window can no longer save, delete or release the newer reservation.

If your edit is no longer current, including after a server restart or restore, check the saved Device and reopen it before making corrections. Navigating away and opening the details again shows saved data. You cannot rely on an unsaved draft.

### Check Related Permissions

Devices Edit permits ordinary Device fields and eligible basic addresses, but managed-IP changes require IPAM Edit, and Rack movements require Racks Edit. Disabled features cannot be bypassed. If Network Racks is disabled, an existing mounted or shelf-associated Device retains its protected placement and Location Area; unrelated permitted edits remain possible. See [Rack preservation](Optional-Features-and-Link-To-IPAM.md#preserve-devices-when-network-racks-is-off).

A recorded assignment or stock unit protects the Device's type and physical/virtual identity even when related features are hidden. If the server refuses a change to that identity, keep the original identity and edit only permitted fields. Do not create another Device to conceal its history.

For an example of the saved switch and its read-only room, see [Placement and Location](#create-a-rack-without-losing-your-device-draft).

## Document Connections And Prepare An Installation List

Open **IT → Topology** to plan the work. Check both ends on site before disconnecting anything. A missing line can mean an unrecorded cable or a record you cannot read. The diagram, list and downloads show the records you have permission to see.

Save new equipment and any new connectors before adding a connection. Reopen the equipment to use its saved inputs and ports.

**Save** in the port editor, **Power Connection**, **Network Connection** or **Add Dependency** records that change straight away. Other edits to the equipment stay open. Discarding those edits keeps the connection. Choose **Cancel** in the dialogue to leave without adding anything. If you cannot confirm a save, reopen the equipment and check both ends before trying again.

### Connect A Device

You need Devices Edit for a Device or wall socket. You also need Racks Edit for a rack accessory. You can start at either end without an IP address or Port Group. Each Device needs an available physical network port.

1. Open **Details → Edit Device → Networking**. In **Connections**, select **Network Connection**.
2. Choose the local **Port**. Recorded counts give numbered choices. Equipment with built-in Ethernet or a saved Ethernet method offers **Port 1** when there is no count. Choose a saved wired interface or use **Record A Port** for the reference printed on the equipment. On a switch, you can click a numbered port in **Hardware** to open its editor.
3. Set **Connect To** to **Equipment**. Under **Equipment**, select the other Device or patch panel, then choose its port. For a wall connection, choose **Wall Socket**, check the saved **Location** and choose the **Socket Reference**. Choose another Location if the socket is elsewhere.
4. Tick **Provides PoE Power** only if the cable carries power. Check which end supplies it. If you correct the local port, check the other end again. The form keeps compatible choices. If the new connector cannot supply power, check the power source before saving.
5. Choose **Save** in the connection or port editor. Check the cable at both ends. Other Device edits stay on the form. Cancelling those edits leaves the cable in place.

Numbered ports, named interfaces and custom references share the recorded total. If a Device has two ports, you cannot enter **Port 3** or use a different name to add a third cable. When both ports are in use, check **Network Connections** before changing a cable. USB and wireless interfaces are unavailable for Ethernet cables. An interface name or custom port reference alone cannot establish that a Device has an Ethernet port. If **Network Connection** is unavailable, check the saved hardware details and existing cables before trying again.

For example, click **Port 5** on Switch 1 in **Hardware**. Choose the patch panel and **Port 12**, then **Save**. On the Server, open **Networking → Network Connection**, choose **Port 1**, the same panel and **Port 12**, then **Save**. **Topology** shows both cables through Port 12. That port is now full. An ordinary port holds one cable.

![Edit Port 5 with Patch Panel in Rack B and Port 12 selected](screenshots/switch-port-connection.png)

*Choose the other end and Save. Check the cable at both ends.*

![Two connections listed on the two-port Access Point with only Add Dependency available](screenshots/network-ports-in-use.png)

*Both ports are occupied. Review an existing connection before recording another one.*

![Port 3 rejected on equipment with two recorded ports](screenshots/network-port-count-validation.png)

*Choose an available port from 1 to 2, or a genuine available named reference. The chosen switch and its port remain selected while you correct the field.*

<a id="choose-from-a-searchable-list"></a>

When a long list opens with a search box, type part of the location, port or outlet name. Click the correct result, or press **Down Arrow** to enter the results, use **Down Arrow** and **Up Arrow** to highlight the correct result, then press **Enter**. Press **Escape** to close the list without changing your selection.

![Location search showing Bay 2 in Network Connection for Workshop Switch port 11](screenshots/find-wall-socket-location.png)

*Choose Bay 2 from the results. Check that the field shows the selected location, then check the socket reference.*

For a numbered switch uplink, see [Edit Numbered Ports](#edit-numbered-ports).

#### Check Both Ends Of A Cable

Open **Details → Network** on each Device. Look under **Network Connections**. One saved cable appears at both ends. You only need to enter it once.

![Office Switch showing port 3 connected to Studio Switch port 7 and the VLAN settings on ports 1 to 4](screenshots/connected-office-network.png)

*Start at Office Switch. Port 3 leads to port 7 on Studio Switch.*

![Studio Switch showing port 7 connected back to Office Switch port 3](screenshots/connected-studio-network.png)

*At Studio Switch, follow port 7 back to port 3 on Office Switch.*

To correct one cable, choose **Disconnect** for that cable. Check the confirmation and save the Device. The addresses and VLAN assignments stay in place.

#### If The Socket Is Missing

In **Network Connection** or **Power Connection**, choose the **Location** and select or type the **Socket Reference**. **Save** uses the available socket or creates it and records the cable together. An occupied socket cannot be reused. A network cable needs a reference. **Cancel** leaves both unchanged. You can also prepare one reference or a numbered range under **Locations → Manage Sockets**.

![Network Connection for Workshop Switch port 11 with Bay 2 and Network C entered as the new socket reference](screenshots/network-wall-socket-save.png)

*Select the location and type Network C. Save creates the socket and records the cable in one operation.*

#### Follow A Cable Through A Patch Panel Or Injector

For example, record a cable from the Switch to patch port 3. Record the second cable from port 3 to the equipment or wall socket. Both cables use patch port 3. An ordinary port takes one cable.

For a PoE Injector, follow **Data In** to the matching **PoE Out** number. Record the injector’s shared power supply separately.

### Document Power And Dependencies

Record a power cable against the input it feeds. Use a dependency for a service that one Device needs from another.

### Connect A Dedicated Management Port

Some switches and firewalls have a separate Ethernet socket for managing the equipment. Use it only when the exact model and the recorded ports agree. A serial console, a shared socket and a port already in the numbered range do not count as extra Ethernet sockets.

1. On **Hardware**, find the management socket in **Physical Ports & PoE** or on the drawing. Look for **Front** or **Rear** when the side is known. **Management Ethernet** does not imply a side.
2. Select the socket, choose the other end and check the port. You can also start from the other equipment and choose the management socket in its peer’s port list.
3. Choose **Save** to record the cable. Press **Escape** to leave the connection dialogue without adding a cable.
4. Check the connection in **Details → Network** at both ends. To change an occupied socket, open the existing connection and review **Disconnect** before saving.

![A separate management socket on the front beside 28 numbered ports](screenshots/switch-front-ports.png)

*The management cable leaves all 28 numbered positions available for their own connections.*

If the socket is missing, check the exact model, port count and any existing mappings. Keep recorded connections until you have checked the physical equipment. A dedicated socket cannot supply PoE or join a numbered port group. Record a management address in **Networking**. Its subnet determines the displayed VLAN.

### Connect A Power Supply

1. On **Hardware**, check **Power Inputs**. Leave an unknown count blank. If you change the count, choose **Save Device** and reopen the Device.
2. On **Hardware**, under **Power Connections**, choose the matching **Connect Input** or **Connect PSU** number. PSU means power supply unit. For an unknown count, choose **Power Connection**.
   - For more than 32 inputs, enter the number in **Power Input** first, then select **Power Connection**.
   - Use a whole number from 1 to the number of inputs recorded in Hardware. If that input is already connected, check the existing cable before choosing another input.
3. Under **Power Source**, choose the UPS, PDU or wall socket. For a UPS or PDU, choose the actual outlet or leave **Not Recorded** if you do not know it. If it is occupied, check the saved connection first.
4. For **Wall Socket**, check the Device’s saved **Location**. Choose a different one if needed. If you see **Select Location**, choose where the socket is. Your choice stays in place if you switch sources and return to **Wall Socket**. Choose an existing reference or type a new one. If you cannot identify the socket, leave **Socket Reference (Optional)** blank.
5. Choose **Save**. Check the supply beside the input. Record a second supply against its own input. Trace each cable back to its source. Use **Network Racks** to edit a rack PDU.

![Power Connection for Workshop Switch input 2 with Bay 2 and new socket reference Bench B](screenshots/power-wall-socket-save.png)

*Save adds Bench B at Bay 2 and records the connection together.*

To remove a feed, find its **Power Connections** entry on **Hardware**. Choose **Disconnect**, check the confirmation and save the Device.

Check **Topology → Power → Outlet Detail**. Two supplies with blank references in the same room appear separately. **Socket Not Recorded** means the physical socket is unknown. A saved socket reference still identifies one occupied outlet.

![Two power inputs on Office Switch, with input 1 connected to a wall socket and input 2 free](screenshots/power-inputs-and-connections.png)

*Check the source beside each input. Disconnect affects the recorded connection for that input.*

![Two wall supplies in the Server Room with separate arrows to power inputs 1 and 2 on Lab UPS](screenshots/connected-dual-feeds.png)

*Trace the two arrows to the inputs on Lab UPS. The diagram keeps the supplies separate without guessing the socket numbers.*

Use a different input for each supply and match the outlet number on the UPS. See [the searchable outlet example](Racks.md#prepare-a-cable-schedule) for choosing an outlet from a long list.

![Office UPS with outlet 2 selected and the name and input of the receiving switch below the drawing](screenshots/office-ups-second-outlet.png)

*To check the other end, select an outlet on the UPS drawing. Outlet 2 supplies the first power input on Office Switch.*

### Add A Dependency

A dependency records a service one Device needs from another. For example, a server may depend on a NAS for storage.

1. Edit the Device that needs the service. Open **Networking** and select **Add Dependency**.
2. Open **Depends On**. For a long list, type part of the provider’s name and select the matching result. Check that the provider’s name appears in the field. You can add a **Dependency Type** and **Notes**.
3. Choose **Save**. The relationship appears under **Depends On** and under **Used By** on the provider. Cancelling other Device edits leaves it in place. To leave without recording the relationship, choose **Cancel** in **Add Dependency** before saving.

Two Devices can depend on each other. A Device cannot depend on itself. You cannot enter an identical dependency twice.

For VM hosting, use the existing [Physical Hypervisor Host selection](#update-a-vms-power-status-or-host).

![Add Dependency with Switch 1 as provider, Network Infrastructure as the type and Office uplink in Notes](screenshots/dependency-selected-provider.png)

*Check the selected provider before saving. Type and notes are optional.*

### Move Connected Equipment

When moving equipment to another rack, read **Review Connections**. Cancel to keep the current position or choose **Confirm Move** to move the equipment with its links. Check the physical cables on site. Resolve affected connections before retiring a port or removing equipment.

If an edit fails, reopen the record. Check for changes to an endpoint, an editing reservation or a change in your access.

### Read And Share The Diagram

1. Open **IT → Topology → Overall** to see the saved installation, including equipment without connections. Select a Device to open **Device Details**. For physical equipment, check **Hardware** for the recorded specifications.
2. Choose **Location** to narrow the diagram. In **Overall** and **Power**, you can select a room even if its only record is a wall supply with no socket reference. A cable can continue into another Location. With IPAM Read, you can also filter **Overall** and **Network** by **Network** or **VLAN**.
3. Choose **Fit** to see the selection. Use **+** to enlarge labels and **−** to zoom out. Drag the background, scroll on a phone or focus the diagram and use the arrow keys.

If you see **No authorised records match these filters**, choose **All Locations** and clear any network and VLAN filters. Check that you have saved the connections for this view. If you see **No authorised records are available**, ask your administrator to check your access to Devices, IPAM or Network Racks.

Follow the recorded internet service from the top to its router or firewall, then follow the port labels to the switches and connected equipment. You may have several gateways, more than one cable or power feed, or separate installations. If no service is recorded, start with the equipment. Follow the lines and their labels to check which items are connected. A virtual router or firewall stays under its host even when its internet service appears at the top.

![Overall Topology with Core Switch in Rack A, Office Switch, two guests below Hypervisor-01 and separate groups for wireless and unconnected equipment](screenshots/topology-office-overall.png)

*Follow port 5 on Core Switch in Rack A to port 1 on Office Switch. Port 3 on Office Switch powers Entrance Camera over Ethernet (PoE). Hypervisor-01 depends on Storage-01 and hosts two virtual machines.*

Look under **Wi-Fi Devices** for wireless clients. If a Device also has a recorded network cable, follow the dashed wireless line to its tile. The wireless symbol does not identify an access point. **Unconnected Equipment** means there is no recorded connection in this view. Check the filters and your access before investigating a missing cable.

The next three diagrams show a different installation. Check the labels in each diagram before following a cable.

#### Trace A Network Cable

Select **Network → Port Detail**. Read the port number, the physical label and any distinct mapped interface name in that order. For example, **Port 1 · UP-A · Transit** identifies one socket. Choose a **Location** to focus on one room. Follow the physical cable and check each port. Dashed lines show recorded wireless or logical connections such as VLAN membership.

![Office Switch ports 2, 3 and 5 connected to Backup NAS, Entrance Camera and Reception Phone, with a dashed line from port 3 to Staff](screenshots/topology-office-port-detail.png)

*In the Office, port 3 powers Entrance Camera. The dashed line links that port to its untagged VLAN, Staff (183).*

#### Trace A Power Feed

A PoE connection shows the supplying port and the receiving connector on one cable. Choose **Power → Outlet Detail** and select **All Locations** to include supplies in other rooms. Start at the receiving input and follow the line back to the outlet. Check the number on the equipment.

![Separate wall supplies for Office UPS and Backup NAS, and power from Office UPS through Office Switch to the camera and phone](screenshots/topology-office-outlet-detail.png)

*The two wall supplies have no socket references. In this example, outlet 1 on Office UPS feeds input 1 on Office Switch. Ports 3 and 5 power the camera and phone.*

#### Check What Depends On A Device

Choose **Dependencies**. **Depends On** points to the provider. **Hosts VM** points from the host to the guest. Look above a consumer for its providers and below a host for its guests. Follow the arrows if mutual dependencies share a row.

![Backup NAS depends on Office Switch for network access and Hypervisor-01 hosts three guests](screenshots/topology-switch-and-host-dependencies.png)

*Before work on Office Switch, check how losing network access would affect Backup NAS. Before work on Hypervisor-01, check all three guests.*

### Download A Diagram

Check the view, filters and level of detail first. Downloads can contain addresses, equipment names and locations. Keep them with your installation records and share them only with authorised people.

Under **Export**, select **PDF** for a document, **Draw.io** for an editable `.drawio` file or **Excalidraw** for an editable `.excalidraw` file. The file includes the entire selected diagram, including parts outside the visible area.

Open the file in the matching viewer or editor. Check the title, labels and connections. You can move a shape or edit its label in an editable copy. Saving that copy leaves the inventory unchanged. Download a fresh copy after changing the inventory.

### Prepare The Installation List

1. Open **Overall**, select the site under **Location** and choose **Connection List**.
2. Under **Installation**, check the rack, face and U position before fitting each item. Use the [rack PDF](Racks.md#download-a-rack-pdf) to check both faces.

![Server Room installation list with three positions at the front of Rack A](screenshots/connected-installation.png)

*Fit Hypervisor-01 at U2, Core-Switch-01 at U8 and Storage-01 at U11 in this example.*

3. Check both ends in **Network**. Use **Power** to match each input to its supply. Check any **Not Recorded** detail on site.
4. Check **VLAN Membership** and **Dependencies**. A **Network** view can help you concentrate on the cables.

![Office Network Connection List showing both ends of the cables and the recorded VLAN details](screenshots/connected-cables.png)

*Match each port number and equipment name to the cable before connecting it.*

5. Return to **Overall** for the complete installation list. Check **Location** again. Under **Download**, select **PDF** for printing, **CSV** for a spreadsheet or **TXT** for plain text.
6. Open the downloaded list and check the site, rack positions and cable ends. Choose **Diagram** to return.

## Choose The Right Address Workflow

| Situation | What To Do |
| --- | --- |
| Offline equipment or no address yet | Leave **IP Address** blank. No subnet or allocation is required; Devices Edit is sufficient for ordinary non-Rack creation. |
| New basic IPv4 or IPv6 | With IPAM disabled, choose the address family and enter the unused address. This records the address on the Device without creating a subnet or IPAM allocation. |
| Existing basic IPv4 or IPv6 after enabling IPAM | Edit it as basic or clear it; ordinary Save never links it automatically. |
| Managed IP | With IPAM enabled and IPAM Edit, select a matching managed subnet and an available address. Choose **Reserved** under **Reservation** to keep the same managed primary address linked and mark it as reserved. See [managed primary-IP reservation](IPAM.md#reserve-the-same-managed-primary-ip). |
| Fixed address from DHCP | In Networking, select the documented subnet and choose **DHCP Reservation** under **Reservation**, choose an eligible fixed address, review the record and save. Use **DHCP Assigned** instead if there is no fixed address. |
| Existing managed IP with IPAM off or without IPAM Edit | The saved address is protected from editing. Turning IPAM off does not clear the relationship. |

For the basic-IP example, record a fictional offline printer without an address, or with 192.0.2.20 while IPAM is off. When IPAM is enabled later and the correct subnet exists, use **Device Details → Network → Link To IPAM** with both Edit permissions. Read the full [Optional Features And Link To IPAM procedure](Optional-Features-and-Link-To-IPAM.md#deliberately-link-a-saved-basic-address) for the dialogue, conflicts and cancellation. A hidden allocation can still prevent use of an address.

<a id="record-multiple-interfaces-and-addresses"></a>

### Add Multiple IP Addresses

Use **Networking → Add IP Address** to record more than one IP address on a Device. You do not need to name a network interface.

1. Select **Add IP Address**. The first address keeps its position, values and **Primary IP** selection. Focus moves to **Subnet** on the new managed address, or to **IP Address** when there is no editable subnet.
2. For a managed address, choose **Address Family** and **Subnet** on that address’s card. Use **Filter By IP Address Block (Optional)** to narrow the list, or **Show All Networks** to clear the filter. The VLAN comes from the selected subnet and is read-only.
3. For IPv4, choose an available address or enter an **IP Address**. Set **Reservation** only when needed. A suggestion does not reserve the address; it is checked again when you save.
4. Leave **Network Interface** on **Device-Level Address** if the address does not belong to a recorded interface. With IPAM disabled, basic addresses are recorded without creating allocations.
5. Select **Primary IP** beside the address you want shown in the inventory. Select **Save Device** and review any applicable address change or DHCP reservation before confirming.

![Earlier Networking layout showing two IP address entries with separate subnet choices.](screenshots/multiple-ip-assignments.png)

*Earlier layout: check the network for each address and which one is primary. The field shown as Choose An Available IP Address is now called Available IPs.*

### Record Named Network Interfaces

On a physical Server or Workstation PC that accepts internal expansion cards, open **Hardware → Named Interfaces (Optional)**. Select **Add Network Interface** to record a distinct interface such as Management LAN. Known models without an expansion slot omit these controls.

![Server Hardware with Network Card and Named Interfaces available](screenshots/server-network-card-controls.png)

*Additional card and interface controls are available on eligible physical Servers and Workstation PCs.*

Use **Networking** for an ordinary address or cable. Built-in ports need no extra card or interface entry. On other physical equipment, **Recorded Interfaces** retains existing entries, addresses and mappings. Virtual equipment uses its virtual adapters.

![Access Point Hardware showing port count and PoE settings without additional network card controls](screenshots/access-point-hardware.png)

*An Access Point has its own hardware details. Record its built-in port count without adding a separate network card.*

Give the interface a name. Enter the MAC address, port type and maximum speed if known. No IP address is required. [Port Groups](#record-port-groups) describe groups of physical ports.

1. To record addresses, go to **Networking**. Add an IP address and choose the recorded **Network Interface**, or leave it as **Device-Level Address**. The address stays in the same place in **IP Addresses** when you change its interface or adapter. An interface can have multiple addresses or none.
2. **Network Configuration** appears below the address controls when there is an interface or WAN connection to configure. To document dynamic addressing, select **DHCP Assigned** on the relevant interface there. No static address is required. A managed address belongs to an IPAM subnet; a basic address is documentation without a managed allocation. IPv6 link-local addresses belong to their interface, not to a shared IPAM subnet.
3. Select **Primary IP** for the address the inventory should show. To mark an eligible saved address as a **Honeypot**, use **Honeypot Designation** in **Networking**. Save and check the record in **Device Details → Network**.

If **MAC Address** is highlighted, check the address on that interface. Enter all six pairs of characters, for example `02:11:22:33:44:55`, or leave the field empty if you cannot confirm the address.

Give the interface a recognisable name. Map it to a socket only after checking the label.

### Record A WAN Connection

1. On a **Router** or **Firewall**, select **Add WAN Connection** from **Networking**. Caffoot Lite opens the WAN entry under **Network Configuration** in the same tab.
2. Select the recorded **Interface**. If the router has no suitable interface or numbered port, use **Add Named Interface** in the WAN entry and enter its name.
   - For a physical device with numbered ports, select **Choose Port**. Check the number against the label on the equipment.
   - Pick a compatible interface or confirm **Create Interface**. Other entries can use the suggested socket until you confirm.
   - For a shared socket, choose the connector in use if known. Both connectors share one port.
3. Choose **DHCP (Automatic IP)** for dynamic assignment or **Static IP** for static assignment.
   - For **PPPoE**, choose **Static** or **Dynamic** only if known. Leave credentials out.
   - If no standard choice fits, choose **Other / Custom** and enter the exact method. A saved custom method opens **As Recorded** unless both method and assignment match a standard choice. Cancel replacement to keep both values.
4. Record **Provider**, **Role** and **Upstream Addressing** if known. Only one WAN can be Primary. This is separate from the Device's Primary IP.
5. Use **Add WAN IP Address** for known static addresses. No internal IPAM subnet is required. When two WANs share one interface, confirm sharing. Both refer to the same addresses under the first WAN. Changing the method does not transfer ownership of an address.
6. Select **Save Device**, then check **Device Details → Network**. The entry documents your service. The router's optional **WAN Medium** describes how it connects, independently of its address assignment.

![WAN Connection on Edge Router with the provider entered and the interface still to choose](screenshots/router-wan.png)

*Choose a named interface or use Choose Port. Check the provider and connection method before saving.*

![Choose Port shows Internet on port 9, an RJ45 connector at 1 Gb/s and the suggested name Internet 9.](screenshots/choose-wan-port.png)

*Compare port 9 with the label on your router. Check the interface name before selecting Create Interface.*

Use the **Port** list for a labelled socket. For an unlabelled socket, select **Choose Locally Documented Port…** and enter its number. If Caffoot Lite highlights **Port Number**, check the range and the list of labelled ports. Correcting the number keeps a name you typed. If a name is already in use, choose a different name or cancel and select the existing interface.

On a virtual Router or Firewall, enter the number of **Virtual Network Adapters** on **General**. In the WAN entry, select **Add Virtual Adapter** and enter an unused number within that total. If all are in use, select the appropriate existing interface.

![A router WAN connection with a missing interface highlighted.](screenshots/wan-interface-required.png)

*Select a recorded interface or add the named interface before saving.*

## Record A DHCP-Assigned Device

DHCP (Dynamic Host Configuration Protocol) lets a network supply an IP address automatically. Caffoot Lite records that a Device uses DHCP; it does not discover its current address or lease.

If an existing Device has an individually recorded IP address or reservation, explicitly remove the address and resolve its protected relationships, then save before selecting DHCP. The checkbox does not release an existing assignment automatically.

1. With Devices Edit, open **Add Device** or **Edit Device** and select **Networking**.
2. If IPAM is enabled and you can edit its associations, choose the subnet if known. You can record DHCP without a subnet, even with IPAM off.
3. Tick **DHCP Assigned**. The subnet stays selected. You can no longer enter an individual address, pick an available address or choose **Reserved**.

4. Select **Save Device**. Reopen **Device Details** and check the network and **DHCP Assigned** status. Device Inventory shows **DHCP Assigned** in place of an individual Primary IP.

Use **More Filters → Network Assignment → DHCP Assigned** to find these Devices. They are not included in Network Address Not Recorded or the Unassigned filter. A blank Primary IP on an older Device is not automatically treated as DHCP, and a duplicated Device starts without the DHCP selection.

### Stop Recording DHCP

To remove a linked DHCP subnet, you need IPAM enabled and permission to edit it. Before deleting a subnet, reassign or unlink each Device that uses it.

1. Reopen **Networking** and clear **DHCP Assigned**. Enter a static address if needed and permitted.
2. Save to clear the DHCP subnet association, or cancel and discard the changes to keep the original record.

### Keep A Fixed Address With DHCP

For a fixed address delivered by DHCP, choose **DHCP Reservation** under **Reservation** instead. Select the documented subnet and an eligible in-pool address, and review the recorded hostname and address notes before claiming an existing standalone reservation. To release or change an existing fixed address, review the displayed consequences before saving. The action records inventory only; make any actual reservation or exclusion separately on your DHCP server. See [Document A DHCP Pool](IPAM.md#document-a-dhcp-pool).

The existing legacy import does not import DHCP configurations or silently remove protected DHCP subnet associations. Retain a complete matching stopped-volume backup for recovery.

## Read The Equipment Drawing

Check **Device Type**, **Placement** and the recorded quantities against the equipment. The number of bays shows capacity. Check the installed drives separately.

For a switch, compare the [model specifications](#check-model-specifications-offline), mounting, rack height where applicable, port count and connector types. A rack switch and a desk switch can have the same number of ports. Changing a quantity updates the draft drawing without moving the Device.

- **Generic schematic · physical order unverified** means you need to check the socket positions on the equipment.
- **Mounting unknown** accompanies a neutral equipment symbol when the mounting is unknown. On **Hardware**, you can still choose numbered ports if the count is known. Leave the mounting blank or unknown until you can confirm it.

![The neutral equipment symbol and Mounting unknown above a switch Overview](screenshots/unknown-switch-mounting.png)

*The symbol gives no information about the case or the number of sockets. Check the mounting on site.*

With **Devices Edit**, choose **Edit Device → Hardware** and click a numbered socket to edit just that port. To select ports without opening the editor, choose **Select Multiple** or focus a socket and press Space. Use the arrow keys, Home or End to move. Hold Shift to extend a network selection, or use Ctrl or Command to pick separate ports. On a phone, scroll the drawing sideways and tap the ports. Selecting a socket does not connect a cable or change a power feed. Verify physical labels on the equipment before relying on the numbering.

For a USW-Flex-Mini on a desk, check its five sockets against the port summary before selecting one.

### Edit Numbered Ports

With **Devices Edit**, open **Hardware → Physical Ports & PoE** on a physical Switch, Layer 3 Switch, Router or Firewall.

1. Save the Device with its port count and reopen **Hardware**. Click one port to go straight to step 4. For several ports, use **Select Multiple** or **Select By Number**.
2. If using numbers, enter a list or range such as **1, 3–5**. Choose **Select Ports**. If **Port Numbers** is highlighted, check each number against the total and put ranges in ascending order.
3. Check the selection beside **Edit Selected Ports**.
4. Choose **Edit Selected Ports** if the port editor is closed. Check the numbers and group. A tick identifies a selected type or speed. Moving the pointer over an option leaves the value alone. To enter another value, use **Custom Type** or **Custom Speed**.
5. For one available socket on a saved Device, use **Connect Port → Connect To**. Choose **No New Connection** for a specification change alone. For an uplink choose the destination switch and its free port. If there is a saved cable, review its endpoints first.
6. To [set VLAN membership](IPAM.md#choose-the-ports), choose one **Untagged VLAN (Native)** and open **Tagged VLANs** to tick any additional VLANs. If the ports have different tags, leave **Keep Existing VLANs** ticked to keep each port’s own assignments.
7. Choose **Save**. The connector type, speed, VLAN settings and any new cable or socket are saved together. A rejected change leaves the whole selection unchanged. Correct the problem and try again.

Choose **Cancel** or press **Escape** before saving to leave the ports unchanged. Discarding other edits in the Device form keeps the ports you have already saved.

If you propose a different connector for a port with a documented type, **Review Connector Change** asks you to confirm before saving. **Cancel** keeps the selection and discards the proposal. Check the equipment before choosing **Use Schematic** to save the selection. The drawing becomes a generic schematic. The port numbers and references stay in place. Check which ports support PoE separately.

A standard USW-Flex-Mini has five RJ45 ports. Do not choose SFP for one of them unless it describes the actual equipment. If the generic drawing would misrepresent the switch, choose **Cancel** during the review.

To change a shared speed on ports with different connectors, select them together and choose **Edit Selected Ports**. Leave a field showing **Keep Existing Values** to keep the differences. Clearing a common value records it as unknown. Entering the original value removes the exception for that field. To restore the original connector and speed, choose **Reset Selected Ports**. Check the values and choose **Save**.

Check the physical connectors. An RJ45 suggestion says nothing about the maximum speed.

On a new Switch, enter the port count before adding groups. If you leave the model blank and the connection method is not **Fibre**, **Remove RJ45 Default** removes the RJ45 suggestion. Choose **Use RJ45 Default** to restore it. A model with a verified port order can supply the starting values instead. Existing records keep their saved layout.

If a connector looks wrong, check the equipment before assigning it. If the application refuses to change a port count, restore the original count and check the saved groups, interfaces and connections. Removing an unused port and adding the same number later gives it a fresh identity.

#### Assign An Interface To A Port

To map a named physical interface, find it under **Named Interfaces (Optional)** on eligible equipment, or **Recorded Interfaces** where existing interfaces are retained. Select **Assign Port** and enter an available port number. Leave **Connector In Use (Optional)** blank for a single connector. For a shared socket, enter the connector you use if known. Confirm with **Assign Port**.

**Edit Port** changes the same details in Hardware and Networking. An unbound interface can still have its own specification. Keep logical interfaces separate. A quantity or matching label alone makes no association. A duplicate receives the eligible specifications with new identities and no physical bindings, WANs, addresses or MACs.

You cannot assign an incompatible interface or change a linked connector directly. If **Custom Type** is highlighted, keep the existing connector or cancel and review the interface and its WAN connection. Changing only the speed leaves the connector warning in place.

For example, if a port is linked to an Internet interface with an RJ45 connector, keep RJ45 or cancel and review that assignment before changing the connector.

#### Resolve Conflicting Specifications

If a linked interface disagrees with its port, open **Hardware** and find the interface under **Named Interfaces (Optional)** or **Recorded Interfaces**. Select **Use Port Specification** beside the interface. Compare both sets of values. Choose **Cancel** to keep the existing details or **Use Port Specification** to take the port’s values. Select **Save Device** and reopen **Hardware** to check the previous interface values.

For example, a recorded SFP interface at 100 Mb/s may disagree with its assigned RJ45 port at 1 Gb/s. Review the actual equipment before choosing which specification to keep.

Reopen Hardware to check that the interface remains linked to its port and that the previous values are shown.

<a id="record-switch-ports-and-poe"></a>

## Record Port Groups

On a Switch, Layer 3 Switch, Router or Firewall, start with **Number Of Ports**. Hardware groups matching ports into short summaries. For example, changing the last four connectors on a 48-port RJ45 switch to SFP gives you 44 RJ45 and four SFP ports if the other settings match. You do not need to add a group for each port or VLAN. Opening the editor saves nothing.

The connector counts follow the selected ports. The speed remains unknown until recorded.

Use **Port Groups** on a physical Switch, Layer 3 Switch, Router, Firewall, NVR, Media Converter, VoIP Gateway, Access Control Controller or Access Point. Add only the groups you know. A Media Converter or VoIP Gateway can have groups without an Ethernet total or PoE count. Keep camera channels, storage connectors, telephony and relays separate from Ethernet.

1. On **Hardware**, select the actual ports on the drawing using **Select Multiple**, Shift for a range, or **Select By Number**. Check the highlighted numbers. Choose **Add Port Group** beside the port actions. The group records these sockets and counts them for you.
2. If only a quantity is known, clear the selection first. Use **Add Port Group** and record the known **Port Type**, **Maximum Port Speed** and **Port Count**. On equipment without numbered sockets, use **Port Groups** on **Hardware**. Leave unknown details blank.
3. Select **Save Device**, then open **Device Details → Hardware** to check the saved groups.

Where numbered ports are available, choose **Select Multiple** and pick the ports. Expand the intended **Quantity Only** row and choose **Use Selected Ports**. The count follows its members. **Remove Membership** returns it to a quantity description. A numbered port can belong to only one mapped group. Existing quantity-only groups are kept separately.

On a Switch, Layer 3 Switch, Router or Firewall with a mapped group, you can [assign VLANs from IPAM](IPAM.md#choose-the-ports). You need **Devices Edit** and **IPAM Read**.

![Office Switch with ports 21 to 24 highlighted and Port Group 1 showing four members](screenshots/mapped-port-group.png)

*Check the numbers before choosing Edit Ports & VLAN Membership. A quantity alone cannot identify which ports to change.*

### Check An Older Port Group

If another physical Device already has a Port Group, you can still review it on **Hardware**. With **Devices Edit**, correct the existing row and choose **Save Device**. For example, you can change a server’s recorded Port Count from 6 to 8 without adding an IP address. There is no **Add Port Group** button on that server. Removing a group and saving means you cannot add it back. Duplication leaves these older groups on the original Device.

Editing a group does not enter or move a Primary IP, create a network interface, or change DHCP or IPAM. If you already record individual Network Interfaces, you can select a saved group on a physical interface. Removing a group clears that association, not the interface or any address.

### Count Physical Connectors

Use descriptions such as RJ45, SFP or SFP+ and the rated speed, for example 100 Mb/s, 1 Gb/s, 2.5 Gb/s or 10 Gb/s. Leave Ethernet speed blank for FXS and FXO telephone ports. Count a shared combo socket once. With five Ethernet ports, a group of eight RJ45 ports needs correction. Four is fine if the fifth port is different or unknown. Quantity-only descriptions may overlap, so the application cannot safely add arbitrary text descriptions together.

![An expanded older group with twelve RJ45 ports, the recorded speed text and Use Selected Ports](screenshots/older-port-quantities.png)

*The first group describes twelve connectors. Its original wording is preserved. Check the actual sockets before selecting them and choosing **Use Selected Ports**.*

## Record Physical Network Ports And PoE

Power over Ethernet (**PoE**) lets a network port supply power to compatible equipment through its network cable. Here PoE means **power supplied by the ports (output)**, not power received by the equipment itself. These fields document known physical hardware capability; they do not configure equipment, discover connected equipment or measure power use.

Before starting, enable Devices and obtain **Devices Edit** to add, duplicate or edit a Device. **Devices Read** is enough to view saved information. Existing Rack/IPAM permissions still apply to any placement or address changes made in the same form.

1. Open **Devices → Add Device**, or open an existing Device's **Details → Edit Device**. For a new physical Device, choose **Switch**, **Layer 3 Switch**, **Router**, **Firewall**, **NVR**, **Access Point** or **Access Control Controller** on **General**. Existing Devices keep their protected type.
2. Open **Hardware**. Record **Number Of Ports** if known. Enter the actual total as a positive whole number, for example 10. Count physical Ethernet ports, including Ethernet SFP ports; count a shared combo port only once. Exclude console and USB. A previously recorded nonstandard total is preserved; leave the total blank if unknown.
3. Select **PoE Support** immediately after the total. Use the table below to describe capability accurately.
4. For **Some Ports Support PoE**, leave **PoE Ports (Optional)** blank if unsure. Otherwise, enter a whole number between 1 and one less than the total.
   - For example, 8 PoE ports on a 24-port switch leave 16 without PoE.
   - If all 24 supply power, choose **All Ports Support PoE**.
5. For **Some Ports Support PoE** or **All Ports Support PoE**, enter the optional **PoE Budget (W)** if you know the available output power. A positive decimal such as 32.5 is valid. Leave it blank if unsure. Changing to No PoE Ports or Not Recorded hides the budget and keeps a saved value in History.
6. Complete the other required Device fields and select **Save Device**. Reopen **Device Details → Hardware** to check **PoE Support**, **Number Of PoE Ports**, and **Number Of Non-PoE Ports** where both counts are known. These displayed counts are calculated from the recorded capability and total; they are not separate fields to maintain.

| PoE Support | What To Record | Device Details |
| --- | --- | --- |
| Not Recorded | Default when capability is unknown | Capability and PoE count show Not Recorded; unknown is not treated as zero. |
| No PoE Ports | No port supports PoE | PoE count is 0. A known total also supplies the non-PoE count. |
| All Ports Support PoE | Every port supports PoE | A known total supplies the PoE count and 0 non-PoE ports. Without a total, capability remains recorded and the PoE count shows Not Recorded. |
| Some Ports Support PoE | Only some of the physical Device’s ports supply PoE | The optional count is shown only here. Without that count, the counts remain Not Recorded, even if the total is known. |

### Correct An Invalid Count

Changing the total never silently reduces a recorded PoE count. Correct an invalid combination when field feedback appears, or leave an unknown partial count blank. Negative, fractional, zero and excessively large counts are rejected. A count cannot be recorded without a valid known total.

Changing away from **Some Ports Support PoE** hides the optional count. Switching back before saving restores your draft count. **Save Device** removes an obsolete count when another capability is selected. Close the editor and choose **Discard Changes** to keep the saved record. A duplicate starts a separate Device draft with the recorded capability; provide a unique name and check all other fields before saving. The source Device is unchanged.

### Record Switch Management

Only **Switch** asks for **Management**. Leave **Not Recorded** unless you know the switch is **Managed** or **Unmanaged**. **Unmanaged** removes the missing-address reminder. Existing interfaces, addresses and mappings stay available. For a managed switch, record its management address once under **Networking**.

For a Printer or Scanner, [record the connection methods](#record-a-direct-printer-or-scanner-connection) together on **Hardware**. Choose **Network Connection** in **Networking** to record a cable for a saved Ethernet port.

### Check Network And Power Summaries

A normal switch does not need separate adapter details for its built-in ports. Use the sockets on the drawing. If **Recorded Adapter Details** appears, check the saved information before changing it. Keep the Router’s WAN medium separate from its named interfaces.

A saved network card model on a Firewall is read-only. The recorded Ethernet connection method remains available.

On an eligible physical Server or Workstation PC, **Network Card** identifies the adapter model. **Connection Method** describes how equipment connects. Choose Ethernet, Wi-Fi, Fibre or Other as appropriate. Physical Laptops and Tablets also offer **Cellular**. A method does not assign an address. Record cables in **Network Connection**. For a Router, **WAN Medium** provides an optional summary. Record a specific service in its WAN entry.

A **PoE Injector** and a **Media Converter** omit the two general network summaries. Use **Networking** for a management address. An injector’s channels and power inputs do not imply a switch total or budget. A receiving Access Point can also supply downstream ports. Only record output when you know it exists. Power Input never determines a budget or creates a cable or address.

Virtual Routers, virtual Firewalls and other Device types do not gain these physical PoE controls. Virtual Firewalls do not gain the physical port field; existing virtual Router port behaviour and unrelated virtual detail fields are unchanged. For missing controls, check deployment, Device type, feature availability and permissions.

When changing a new draft’s type or deployment, physical PoE fields are retained if you switch back before saving, but are not added to an unsupported saved Device. Existing Devices retain their protected type and physical/virtual identity.

The Audit Trail retains its existing Device update event, without PoE field-level differences or per-port history.

For example, a physical branch Router with 24 total ports and 8 PoE ports shows 16 non-PoE ports. A physical Firewall with 8 ports and **All Ports Support PoE** shows 8 PoE and 0 non-PoE. Neither virtual equivalent has a physical PoE editor.

A switch with eight PoE ports can supply power through those ports and receive power through separate inputs. Leave its budget blank if you have not verified it.

<a id="devices-virtual-machines-and-physical-hosts"></a>
<a id="virtual-machines"></a>

## Record A Virtual Machine

Caffoot Lite records where a VM is configured and its recorded power status. It does not start, stop, move or delete anything on your hypervisor. Make or confirm any real change on the hypervisor separately before updating your inventory.

### Before You Add A Guest

You need **Devices Edit** and a physical **Server** that has not been retired. Open the server’s **General** tab. Tick **This Physical Server Hosts Virtual Machines**, choose **Hypervisor Software/OS** and enter its **Version** if known. Save the server. Without an eligible host, you cannot choose a virtual deployment.

![Beacon with hosting enabled and Proxmox VE selected](screenshots/enable-hosting.png)

*Save the platform on the physical Server before adding guests.*

### Add The Virtual Machine

Check the purpose before saving. You cannot later change it or switch between physical and virtual equipment.

1. Select **Add Device**. On **General**, choose **Virtual Machine (VM)** and its purpose. Choose **Workstation PC** for the purpose previously called Desktop.
2. Give the VM a unique **Device Name** and choose **Physical Hypervisor Host**.
3. Set **Device Status** to **Powered On** or **Powered Off**. There is no default.
4. In **Allocated Virtual Hardware**, enter the known **vCPU Count**, **Allocated RAM (GB)** and **Virtual Network Adapters**. Add drives if needed.
5. Review **Networking → IP Addresses** and **Network Configuration**. Record the guest’s own operating system. The hypervisor platform comes from its host.
6. Select **Save Device**. Reopen the VM and check its host, resources and status. On the host, check the **Virtual Machines** tab for the new guest.

![Nova configured as a powered-on virtual server with Beacon as its physical host](screenshots/assign-virtual-host.png)

*The VM inherits the host platform. Enter the guest’s own resources here.*

### Assign An Address To A Virtual Adapter

1. On **General**, enter the number of **Virtual Network Adapters**. This alone creates no interfaces or addresses.
2. In **Networking**, enter the **Primary IP** or add another address. You can use the first address without adding a second.
3. Keep **Device-Level Address** or choose a **Virtual Adapter**. The address stays in the same position under **IP Addresses**. Several addresses can use one adapter.

| Recorded Count | Choice In Networking |
| --- | --- |
| 0 | No numbered adapters |
| 1 to 100 | Choose a number. For example, 2 offers **Virtual Adapter 1** and **Virtual Adapter 2**. |
| Above 100 | Enter a **Virtual Adapter Number** within the recorded count. This leaves the total unchanged. |

Before reducing the count, reassign addresses and clear dependent network settings on the adapters you want to remove. You cannot remove an assigned adapter. Older named interfaces stay separate and have no assumed adapter number.

### Check Virtual Drives

Use **Add Virtual Drive** for each drive. A 1.5 TB system drive and a 64 GB second drive total 1,564 GB. The total uses decimal units (1 TB = 1,000 GB). Leave unknown capacities blank. The application counts those drives separately.

Reopen **Device Details → Overview → Allocated Virtual Hardware**. A VM has no physical **Hardware** tab or separate rack placement.

If you see **Historical Recorded Virtual Disk Capacity (GB, Drive Count Or Meaning Unknown)** below the resources or in **History**, check the old records. The number may be a capacity, a count or neither. Caffoot Lite does not turn it into a new drive.

![Virtual Drives with a 1.5 TB system drive and a blank second drive.](screenshots/virtual-drive-list.png)

*For the example above, enter 64 and choose GB for Drive 2. Leave the capacity blank if it is unknown.*

![Duplicate Multiple Devices highlighting the missing Device Status for the first guest.](screenshots/virtual-machine-copy.png)

*When [copying several VMs](#review-multiple-devices-together), choose a status for each guest and check its physical host before reviewing the copies.*

## Update A VM's Power Status Or Host

To check where a VM runs, open its **Device Details → Overview**. Under **Physical Host**, select **View Host** to open the physical server’s record. The button appears only when Caffoot Lite can find the linked host. If the host is missing or unassigned, check the actual equipment before changing the record.

![Virtual Router Overview with Physical Host and the View Host button.](screenshots/device-router-host-1440-light.png)

*View Host works for Server, Workstation PC, Router, Firewall, NAS and Wireless LAN Controller VMs with an available host.*

![Nova’s Overview showing Beacon and View Host](screenshots/current-virtual-host.png)

*Use View Host to follow the saved link from guest to server.*

![Nova listed on the Virtual Machines tab of Beacon](screenshots/hosted-virtual-machines.png)

*Use View Details to return to the guest.*

To change the VM’s record, open the VM’s own details, choose **Edit Device** and use **General**:

- **Device Status** records the actual power state. **Powered Off** leaves the VM configured on its host and keeps its allocated virtual hardware. It does not retire or detach the VM. Physical Devices still use **Active**, **Maintenance** and **Retired**.
- To record a migration, select another eligible **Physical Hypervisor Host**. The current host is not a destination; **Keep Current Host** leaves the relationship unchanged. If there is no eligible alternative, the destination selector is not offered for an existing VM. Migration retains previous host history and uses the destination's recorded platform when available, retaining the previous platform in history if it changes.
- Select **Save Device** and reopen the records to check the result. To abandon unsaved changes, choose **Back To Details** and, if prompted, **Discard Changes**. **Keep Editing** returns to the unsaved form.

![Nova with Hypervisor-01 selected and Beacon identified as the current host](screenshots/migrate-virtual-machine.png)

*Save the guest after the real migration. Check the guest list on each server.*

Existing historical statuses and missing or unassigned hosts are not rewritten automatically. For example, **Active (historical VM status)** is not evidence that the VM is powered on. Leave the historical choice in place for unrelated edits. An eligible physical host is required when you explicitly update the power status; select one if the previous host is missing or no longer eligible.

Use the **Device Status** filter in Device Inventory to find **Powered On**, **Powered Off** or a recorded historical status. When VMs are present, the Dashboard Devices summary separates recorded powered-on VMs from active physical Devices. It is not a live health or power check.

## Remove Hosting, Retire Or Delete A Host

Before removing a host, review its **Virtual Machines** tab. Resolve every guest, including VMs recorded as **Powered Off**. You cannot detach a VM or retire it as an alternative to migrating or deleting it.

- **To disable hosting or retire the host:** choose **Edit Device**, clear **This Physical Server Hosts Virtual Machines** or set its **Device Status** to **Retired**, then select **Save Device**. In **Resolve Hosted Virtual Machines**, choose another eligible hypervisor for each guest and select **Confirm Guest Decisions**. **Keep Editing** cancels the review without saving it.
- **To delete the host:** choose **Delete Device** from the host's details. If guests remain, select an eligible destination for each in the same review, then review the separate permanent deletion confirmation. Cancel if you are unsure. If confirmed, the host removal and the reviewed guest migrations save together, or neither is applied.
- **If no other eligible host exists:** the application blocks the host action while it has guests. Record another eligible host if it reflects the real inventory, or, if a VM record genuinely needs removing, cancel and use **Delete Device** on that VM individually. Deletion requires **Devices Edit** and still respects existing permissions and protections for linked history and records. Never delete a guest just to bypass a warning.

Migration through the host review keeps the guests' recorded power statuses and previous host history.

If any affected guest has an active Device edit, including one in your other window, the whole host change is refused. Finish that edit or wait for expiry, then review the host and guests again. Reopen the relevant records to verify the result. If a destination becomes ineligible or records have changed since you opened the review, reopen it using the latest saved records rather than trying to bypass the protection.

If you cancel a Device deletion, a dependency blocks it or the save is rejected, **Device Details** stays open and the Device is not removed. Read the message and resolve the stated dependency or leave the Device in place. If deletion succeeds, its Details window closes. A host’s current guests still require the linked review above.

## Device Forms And Host/Guest Relationships

The editor uses **General**, **Hardware**, **Networking**, **Software & Firmware** and **Notes** where relevant; physical-only controls are unavailable for virtual machines.

For an eligible physical server, **General** shows **This Physical Server Hosts Virtual Machines** immediately beneath its type. Tick it to use **Hypervisor Software/OS** and the optional **Version** control. The ordinary OS card is hidden while hosting is enabled. Unticking the box restores its values. Known host products are offered through this dedicated path. Previously recorded OS/software assignments are retained with an explanation rather than silently removed.

When you change one recorded **Hypervisor Software/OS** product to another on a server with assigned VMs, select **Save Device**. In **Update Hosted Virtual Machines?**, check the old and new products and each guest in the list.

- Choose **Keep Editing** to return to the form without saving.
- Choose **Update Records** to continue the save. Check the server and its guests afterwards. The recorded virtualisation platform changes with the host’s product. The guests keep their operating systems and host assignments.

When disabling hosting or retiring a host, each current guest must be reassigned to a different eligible host. If none is available, the action is blocked. **Keep Editing** cancels that review. Follow [Remove Hosting, Retire Or Delete A Host](#remove-hosting-retire-or-delete-a-host) for the full procedure. These are inventory changes, not physical VM migration or a change to the guest OS.

For a VM, choose its purpose, physical host and virtual allocations on **General**. Physical placement and Hardware controls are hidden. Type-specific choices and saved host relationships remain protected.

**Notes** fills the available form space automatically and keeps all existing formatting/Preview actions. Short windows scroll within the editor while the footer stays accessible. Field or group errors appear beside the affected control. The editor reveals the relevant tab and moves focus to the invalid control. A problem affecting the whole record is shown once as a form-level message.

A duplicate needs a unique Device name. An IP address is optional, but it must be unique if you enter one. The original Device is unchanged.

### Complete A Host And Guest Inventory

Follow [Record a Virtual Machine](#record-a-virtual-machine) and [Remove Hosting, Retire Or Delete A Host](#remove-hosting-retire-or-delete-a-host). These procedures preserve the distinction between an inventory change and a real hypervisor action.

## Duplicate A Device

You need Devices Edit. In **Device Details**, select **Duplicate**, then choose **Single Device** or **Multiple Devices**. Both create new inventory identities; neither reissues equipment, transfers custody or changes the source. Rack placement and managed address changes also require the existing Racks/IPAM permissions.

![A new draft opened from a physical device with Duplicate.](screenshots/duplicate-device-draft.png)

*Give the copy its own identity and check the location before creating it.*

<a id="create-one-copy-in-the-existing-editor"></a>

### Duplicate A Single Device In The Existing Editor

Choose **Single Device** to use the established full Device editor. Supply a unique Device Name and, if recording an address, a unique unused Primary IP. The copied name, serial number and IP are cleared. In **Networking**, select **Add IP Address** to record a new ordinary address without adding a named interface. Hardware Port Groups are independent of addressing.

Review the new record's placement, host and other copied details. Choose **Save Device** to create it or **Back To Details** and discard changes to leave the source unchanged. Check software and services against the new Device before saving. Re-enter its own Windows licence if required. Archived choices are unavailable for a new assignment.

<a id="review-several-copies-together"></a>

### Review Multiple Devices Together

1. Choose **Multiple Devices**. Read the source name and **Shared Specifications**. These are read-only: type, applicable hardware/software, storage, interfaces and active VM drives come from the source. Correct shared specifications in the source's ordinary editor before starting again if needed.
2. Enter **Number Of Duplicated Devices Required**, a whole number from 1 to 50. It starts at 1. Choose **Review Devices** to open that many rows. No records have been created.
3. Enter each required **Device Name**, optional **Serial Number** and independent **Location** where offered. A directly mounted copy takes its room from its chosen rack. The fields share one row on a wide screen and stack on a narrow one. Names and supplied nonblank serials must be different within the batch and from saved Devices, ignoring surrounding spaces and case. Blank serials remain optional. These checks apply to **Multiple Devices**. They do not change ordinary editing or **Single Device** duplication.
4. Open **Device 1 Details**, **Device 2 Details** and so on. Check **Placement** for each physical Device. The form leaves the original rack position and shelf details blank.
   - For a rack, choose the rack, face and **U Height**, then an available **Start U**. For a vertical PDU, choose the side rail and vertical span too.
   - For equipment on a rack shelf, choose the shelf.
   - Each position is checked against saved equipment and the other rows. If a position becomes unavailable, choose another before reviewing.
5. Each VM row requires an explicit **Device Status** of **Powered On** or **Powered Off**, initially unselected. Review its eligible **Physical Hypervisor Host**. Power is not inferred from the host or copied from the source. New physical Devices start **Active**. VM rows cannot receive physical rack placement.
6. For one managed IPv4 address, select **Subnet** in the row’s details. Use **Available IPs** or enter **Primary IP** yourself. Suggestions exclude addresses already saved or entered for another row. Selecting a suggestion fills the draft only; it does not reserve an address.
   - Use **Add IP Address** for additional addresses or to record an ordinary address when the source has named interfaces. For an additional managed address, select **Managed Subnet**. Choose **DHCP Assigned** only if known. The existing address review safeguards apply.
   - Shared named interface specifications and Hardware Port Groups remain read-only; groups do not require an IP address or a named interface. Source addresses, MAC, DHCP/subnet selection and WAN/provider/circuit details are not copied. An address is optional for an otherwise valid new Device.
7. Choose **Review Devices** again. Correct each highlighted field. Errors stay beside the field until you correct it or check again, even if you edit another row. Check the total and each name, location, status, host, placement and address.
   - **Back** keeps your entries. Choose it again to change the number of copies. Reducing the count leaves the later rows out of the batch.
8. Choose **Create Devices** to save the batch, related records and audit history together.

If any row fails, nothing in the batch is saved. Your entries stay in the form. Correct the error and review the rows again. If a historical specification cannot be used for a new Device, correct it in the original Device editor before copying.

![Duplicate Multiple Devices with Ethernet under Connection Method and separate entries for two switches.](screenshots/multiple-switch-drafts.png)

*Check **Shared Specifications** first. Here, **Connection Method** is Ethernet for both copies. Enter each name, serial number if known and location where offered. Expand the details to check placement.*

**Cancel**, the close icon and Escape use the existing changed-draft confirmation. They create nothing.

### Duplicating Devices

**Duplicate → Single Device** keeps a current placement choice and starts with the Device Type’s default if the original uses a retired value.

- When you choose **Single Device** for a directly rack-mounted printer or scanner, the copy has no rack placement. Its default is **Unknown**, or **Not Applicable** for Handheld.
- For an unlinked **Tabletop / Shelf Mounted** Device, the new Device starts with the current default.
- If the source Device is linked to a rack shelf, the new Device keeps the shelf association, only where the new Device permits a shelf. Laptops, tablets, IP Cameras, IP Phones, Handheld scanners and IP Intercoms cannot take a new shelf association.
- Both **Single Device** and **Multiple Devices** copy applicable specifications, including Camera Type, supported Power Input and independent Storage Port Groups. Inactive values and invalid historical counts cannot become new specifications. Give each copy a unique name and review its addresses separately.
- Copying an **IP Phone** creates an office phone. The copy leaves out a historical **Mobile** classification and **Battery** power. If the old placement is unavailable for an office phone, the copy starts at **Unknown**. Check the placement and power source before saving. The original phone and its cables stay in place.
- New or duplicated laptops and tablets have no rack or shelf association.
- Virtual Machines retain **Not Applicable**.

Check or change the new Device’s placement before selecting **Save Device**. The original Device keeps its recorded placement.

### Recover When The Source Changes

If the source changes or is deleted while you are reviewing **Multiple Devices**, **Create Devices** is rejected. Nothing in the batch is created. This can also happen when a [catalogue change](#maintain-equipment-catalogue-choices) affects the software or server services the new Devices would inherit. For example, a software title may become available only to laptops while you are reviewing new Workstation PCs. The original Device still records the software.

1. Read the message below the reviewed details. The **Reload Source** button appears at the bottom of the dialogue, beside **Create Devices**. **Back** and **Create Devices** are disabled.
2. Choose **Reload Source** to retrieve the current source. If the source is no longer available, choose **Cancel**. Confirm discarding unsaved changes if prompted.
3. When the rows return, check **Shared Specifications** and your retained entries. If **Network Inputs Need Review** appears, re-enter any applicable details in that row. Choose **Review Devices**, then **Create Devices** only when everything is correct.

![The confirmation lists two new switches in Office with the recorded Ethernet connection method.](screenshots/confirm-switch-copies.png)

*Check all proposed records before choosing Create Devices.*

![A duplication draft with a source conflict and Reload Source available.](screenshots/duplicate-source-conflict.png)

*Reload the source and review the retained draft before submitting it again.*

Compatible per-row addresses, MAC addresses, DHCP choices and WAN inputs remain. If an interface specification changes, **Network Inputs Need Review** shows the previous inputs using the same address and WAN terms as the editor. The inputs are not applied to changed interfaces. Review and re-enter the applicable inputs in that row’s details. Address approvals are checked again before final confirmation.

If the source cannot be loaded when first choosing **Multiple Devices**, read the message in the Duplicate menu. Reload the inventory and select an available Device before starting again.

### If The Connection Drops

If completion is uncertain after a network failure, keep the dialogue open and retry **Create Devices**. This retries the same request without creating a second batch. If that retry returns a row error, correct the affected field and review the rows again before selecting Create Devices. The next submission uses the corrected details.

Current permissions are checked again, including permissions revoked since the first successful save. Resolve access problems with an administrator. If you no longer have access, retrying will not reveal the saved Devices. Do not start a separate new batch merely because the first response was lost.

For example, create two new fictional Switches named `Training Switch A` and `Training Switch B`. They share the recorded port specifications, but require their own placement and any deliberately entered addressing. Their optional serials can both be blank. Two new VMs instead require an explicit power status for each, even if the source VM is Powered Off.

### Check What The Copies Include

Each new Device has its own storage, interfaces and drives. Its pool and port links refer to records in that Device, not records in the original. Current firmware platform/version fields, applicable NAS specifications and Tape Library slots are included. The older manually added Tape Drive can retain a valid drive count. Legacy handset and tape drive counts accept whole numbers including zero. Missing recorded capacities remain missing; historical aggregate capacities are not converted into new drives.

Per-device licences, custody, supplier/lifecycle/stock links, notes, photos, credentials, history, tickets, honeypot designation and edit reservations are not copied. The original Device and its children remain unchanged.

## Remove Or Retire A Device

Use **Device Status** to record a supported operational state such as Active, Maintenance or Retired. Retirement does not automatically release its primary IP or rack position. It does not by itself return equipment to stock, end custody or erase support history.

1. Open **Details** and use **Edit Device** to review the status and related records. Record the actual status and save; check the result.
2. Use the appropriate assignment, physical return or write-off procedure if equipment custody or stock has actually changed. Review associated equipment and linked tickets separately.
3. For permanent removal of an eligible record, open **Details → Delete Device**. Review the confirmation, including linked IPAM records, reservations, Rack and any hosted guests. Cancel if it is not the intended record or the impact is unclear. If the Device changes before its deletion reservation is obtained, reopen the current details and review the deletion again.
4. Confirm only when permanent deletion is appropriate and all dependencies are resolved. A Device with assignment history or protected Service Desk history cannot be deleted. Hidden Rack/IPAM relationships also prevent destructive removal; do not disable features to bypass safeguards.

If a deletion is rejected, retain the record, read the reason and investigate using the authorised workflow. Do not remove a record merely to free its IP. If Caffoot Lite confirms deletion but cannot refresh the inventory, the deletion is saved; reload the inventory when safe. If the result could not be confirmed, check the saved inventory or its history before trying again. Leaving the original review does not cancel a submitted deletion, and its later result does not replace your new draft.

<a id="device-types-and-mounting-defaults"></a>

## Device Types And Placement Defaults

In the physical Device Type picker in **Add Device** and **Edit Device**, selectable types are listed alphabetically by their displayed names, including available custom types. **Workstation PC** is the built-in Device Type formerly displayed as **Desktop**. **Free Standing** is the label for the old **Desktop** placement on existing records. Device Type describes the equipment. Placement describes how it is installed.

A user-created type with the same name appears as **Workstation PC (Manually Added)** so you can tell it apart from the built-in type. **(Manually Added)** is a display suffix, not part of the saved name. Existing Device records and custom type names are not automatically renamed or converted.

The table gives starting values before you select a model. A [verified model](#check-model-specifications-offline) can supply a more specific suggestion. With **Devices Edit**, open **Devices → Add Device** and choose the type. Review **General → Placement & Location** before saving. **Unknown** means the equipment could have a placement but you have not recorded it. **Not Applicable** means it needs none. Keep the physical Location separate. Starting from a rack slot or shelf uses the position you chose, subject to your access.

| Device Type | Default | Other Choices |
| --- | --- | --- |
| Server | Unknown | Rack Mounted, Floor Standing, On A Shelf, On A Desk |
| Workstation PC | Unknown | On A Desk, Under A Desk, On A Shelf, Floor Standing |
| Laptop | No placement selection | None |
| Tablet | No placement selection | None |
| Switch | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted |
| Layer 3 Switch | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted |
| Router | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted |
| Firewall | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted |
| NAS | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Floor Standing |
| Printer | Unknown | On A Desk, On A Shelf, Floor Standing |
| Scanner | Unknown | On A Desk, On A Shelf, Floor Standing, Not Applicable for Portable. Handheld always uses Not Applicable. |
| IP Camera | Unknown | On A Desk, Ceiling Mounted, Wall Mounted, Pole Mounted |
| IP Phone | Unknown | On A Desk or Wall Mounted. |
| Access Point | Unknown | Ceiling Mounted, Wall Mounted, Pole Mounted, On A Desk, On A Shelf |
| Wireless LAN Controller | Unknown | Rack Mounted, On A Desk, Under A Desk, On A Shelf, Wall Mounted, DIN Rail Mounted |
| PDU | Unknown | Rack Mounted, Under A Desk, On A Desk, On A Shelf, Wall Mounted, Floor Standing |
| UPS | Unknown | Rack Mounted, Under A Desk, On A Desk, On A Shelf, Floor Standing |
| Access Control Controller | Unknown | Wall Mounted, DIN Rail Mounted, On A Shelf |
| Drive Array | Unknown | Rack Mounted, On A Desk, On A Shelf, Floor Standing |
| Environmental Sensor | Unknown | On A Desk, On A Shelf, Wall Mounted, Ceiling Mounted, Rack Mounted |
| IP Intercom | Unknown | Wall Mounted, On A Desk, Pole Mounted |
| Media Converter | Unknown | On A Desk, On A Shelf, DIN Rail Mounted, Rack Mounted, Wall Mounted |
| Modem | Unknown | On A Desk, On A Shelf, Wall Mounted, Rack Mounted, Not Applicable for Cellular |
| NVR | Unknown | On A Desk, On A Shelf, Rack Mounted |
| PoE Injector | Unknown | On A Desk, On A Shelf, Rack Mounted, Wall Mounted |
| Print Server | Unknown | On A Desk, On A Shelf, Floor Standing, Rack Mounted |
| Tape Drive | Unknown | On A Desk, On A Shelf, Rack Mounted |
| VoIP Gateway | Unknown | On A Desk, On A Shelf, Rack Mounted, Wall Mounted |
| Wireless Bridge | Unknown | Wall Mounted, Pole Mounted, On A Desk, On A Shelf |
| Unknown or unrecognised custom type | Unknown | On A Desk, On A Shelf, Rack Mounted, Wall Mounted, Floor Standing |
| Virtual Machine | Not Applicable | None |

### Record Physical Equipment

With **Devices Edit**, open **IT → Devices → Device Inventory → Add Device**. Choose **Physical Device** on **General**. Select the type, check its placement and record the location. Choose the built-in type for a new record when you need its specific fields. An older **NVR (Manually Added)** keeps its own settings and equipment. The suffix distinguishes the two entries even if the spelling differs only in capital letters.

Where a second choice appears in **Device Identity**, leave **Not Recorded** selected if unsure. Check the saved choice under **Device Details → Overview**. Record specifications on **Hardware**.

| Device Type | What To Record |
| --- | --- |
| Printer | Choose Standard, Multifunction or Label Printer. Use one Printer record for a multifunction unit. |
| Scanner | Choose Flatbed, Sheet-fed, Flatbed with Feeder, Portable, Handheld or Other. Use Not Recorded if unsure. |
| Modem | Choose Cable, DSL, Fibre, Cellular or Other. For a portable Cellular unit, choose Not Applicable yourself. Fixed cellular equipment keeps the ordinary placement choices. |
| Environmental Sensor | Choose Temperature, Humidity, Temperature And Humidity or Other. |
| Tape Drive | Choose Standalone Tape Drive or Tape Library. For a library, enter the number of cartridge slots. Leave it blank if unknown. Record internal server drives in the Server’s Notes. |
| PoE Injector | Record the number of PoE channels and the number of power inputs separately. |
| Print Server | Record the physical unit and its network details. |

#### Check Scanner Placement

A **Handheld** scanner keeps Location and hides Placement and document questions. A **Portable** document scanner can have a fixed placement. Select **Not Applicable** only if it has none. For **Flatbed with Feeder**, the editor omits the separate Automatic Document Feeder question. It does not enter Yes for you. Review any earlier answer in **History**.

![Handheld Scanner Type and Office Location on General with Placement hidden.](screenshots/form-scanner-handheld.png)

*The scanner can move around the office. Its Location still identifies where to find it.*

#### Record A Direct Printer Or Scanner Connection

With permission to add or edit Devices, open **Hardware** and find **Printer** or **Scanner**. Leave both rows blank for **Not Recorded** if you are unsure.

- Under **Connection Method**, choose **USB**, **Bluetooth**, **Wi-Fi / Wi-Fi Direct** or **Other**. For Wi-Fi Direct alone, select the wireless option here and leave **Network** blank.
- Under **Network**, choose **Ethernet**, **Wi-Fi (Network)**, **Fibre** or **Other** if the equipment also connects to a network. You can select a wireless method in both rows.

Choose up to one method in each row. Selecting another method changes just that row. Select the active choice again to clear it. These choices do not assign an IP address or add a network card.

![Printer with USB selected under Connection Method and Ethernet selected under Network](screenshots/printer-connection-methods.png)

*This printer connects to a computer by USB and to the network by Ethernet.*

A verified direct-only Scanner shows just the direct choices when it has no network information. If a method, adapter, address or interface is already recorded or being entered, check it before making any changes.

For a corded scanner with no network information, select USB under **Connection Method**. There is no need to record a network method. The illustration below shows a different scanner that also has a network connection.

![Scanner with USB selected under Connection Method and Ethernet selected under Network](screenshots/scanner-combined-connection-methods.png)

*This scanner has both a USB connection and an Ethernet network connection.*

An earlier method may appear by its recorded name. Leave it selected to keep it. To correct it, select that entry to clear it, then choose a listed method if appropriate. Look under **Hardware** in Device Details for an earlier network card.

Select **Save Device** and reopen the record to check both methods. To abandon the changes, select **Cancel** and confirm if asked. When duplicating a Device, check the copied methods against the new equipment before saving.

#### Choose A Power Input

Use **Power Input** for an Access Point, Access Control Controller, Environmental Sensor, IP Intercom, Media Converter, Modem, VoIP Gateway, Wireless Bridge, NVR or Wireless LAN Controller when known. Choose PoE, PoE+, PoE++, Passive PoE, DC Adapter, AC Mains or Other. The Environmental Sensor also offers Battery. The Wireless LAN Controller adds USB. A Cellular Modem adds USB and Battery. Selecting Cellular leaves power and portability for you to confirm. Record unusual connections in Notes.

### Record A Recorder Or Drive Array

Use positive whole numbers for known counts. An empty NAS or Drive Array can have zero installed drives. Leave unknown counts blank. Record capacity, unit, medium and RAID only where known. A model name alone cannot tell you the installed configuration.

- For an **NVR**, record camera channels and hard drives separately. For example, a recorder with 16 channels might have eight Ethernet ports, four of which supply PoE. Use the [port and PoE fields](#record-physical-network-ports-and-poe) for those eight ports.
- For a **Drive Array**, count the drive bays, installed drives and controllers separately. Installed drives cannot exceed known bays. Tick every applicable **Storage Connection Method** from Fibre Channel, iSCSI, SAS and Other. Use **Tab** to move between the checkboxes and **Space** to tick or clear each one. Leave them all clear if the connections are unknown. This records capabilities without creating connections.

For example, enter 16 under **Camera Channels** and 8 under **Number Of Ports** if a recorder has those counts. If four ports supply PoE, record four as the PoE port count.

![Drive Array with Fibre Channel and iSCSI selected under Storage Connection Method.](screenshots/form-drive-array.png)

*Selecting a method creates no rows. You can save it without knowing any port details.*

### Record NAS Bays And Installed Drives

On **Hardware**, enter **Drive Bays** for the enclosure and **Installed Drives** for the drives actually fitted. Four bays with no drives means 4 and 0. If you have not checked inside, leave the installed count blank. It cannot exceed a known bay count.

For **RAID Type**, choose **None**, **RAID 0**, **RAID 1**, **RAID 5**, **RAID 6**, **RAID 10**, **RAID 50**, **RAID 60**, **JBOD**, **Synology Hybrid RAID (SHR)** or **Other**. Leave **Not Recorded** selected if you do not know the layout. Only NAS offers JBOD and SHR. Record memory and storage separately. No usable capacity is calculated.

For a four-bay enclosure with no installed drives, enter four under **Drive Bays** and zero under **Installed Drives**. Enter zero only when you have checked that it is empty. Leave an unknown count blank.

For a NAS with twelve bays and ten installed drives, record RAID 60 only if confirmed. The RAID type is independent of the bay and drive counts.

### Record Storage Ports

For a physical **Drive Array** or external **Tape Drive**, open **Hardware**. Under **Storage Connection Method**, choose any combination of **Fibre Channel**, **iSCSI**, **SAS** and **Other**. Leave all four clear if you are unsure. You can save a method without adding any groups.

Both **Standalone Tape Drive** and **Tape Library** offer the same choices. For a Tape Library, enter a positive whole number in **Tape Slots** if known. This counts cartridge positions. A historical drive count describes drives and cannot tell you how many slots or cartridges you have.

1. Under a selected method, choose **Add Storage Port Group** for each set of fitted connectors with the same specification. Leave all unknown details blank. **Port Use** offers Not Recorded, Host, Expansion or Other.
2. Enter the **Connector** if known, such as SFP+, SFF-8088 or SFF-8644. **Rated Speed (Gb/s)** is a positive nominal rate per port, or per lane for SAS. Decimals are allowed. **Port Count** is a positive whole number of physical connectors. A four-lane SAS connector counts as one.
3. For an array, leave **Count Applies To** at **Not Recorded** if unsure. Choose **Whole Device** for the entire enclosure, **Each Controller** only for a known common quantity, or **Specific Controller** to reveal the optional **Controller Label**. Use the same label on several independent rows if needed. No totals or controller identities are generated.
4. Choose **Save Device** and review **Device Details → Hardware**. To change one row, choose **Edit Device** and edit just that group. To remove a method, first choose **Remove Storage Port Group** on each of its rows. Review earlier saved groups in **History**. Cancel and discard the draft to keep the last save.

![Two Fibre Channel Host groups with Controller Label and Add Storage Port Group visible.](screenshots/form-array-add.png)

*In this example Controller 1 has two 8 Gb/s ports and Controller 2 has four 16 Gb/s ports. You can add another group under Fibre Channel.*

![A third Fibre Channel group uses Each Controller and hides its Controller Label.](screenshots/form-array-edit.png)

*Here the third group describes additional connectors common to both controllers. Keep it separate from the ports already counted.*

![Saved Hardware with the Controller 1 and Controller 2 groups above the Each Controller entry.](screenshots/device-array-details-1440-light.png)

*Check each group’s speed, count and basis. The application leaves the counts as entered.*

![Tape Library with SAS selected, iSCSI available and one SAS connector rated at 6 Gb/s per lane.](screenshots/form-tape-group.png)

*Tape Drive counts cover the whole unit. There is no controller question.*

Tick **iSCSI** if the equipment supports carrying storage traffic over IP. This leaves any existing network settings unchanged. It creates no interface, address, physical link or Ethernet port count. If the drive shares an Ethernet socket with another function, count the socket once.

If you only know the drive supports iSCSI, choose **Save Device**. You can record the connector details later.

![Edit Device showing two separate iSCSI groups, one for two RJ45 ports and one for a single SFP+ port.](screenshots/form-tape-iscsi-groups.png)

*The two RJ45 ports run at 10 Gb/s each. The SFP+ speed is unknown, so its **Rated Speed (Gb/s)** is blank.*

Use **Networking** for a management IP address. If a management interface is already recorded, you can assign the address to it. Both are optional.

### Record An IP Camera Or IP Phone

With **Devices Edit**, open **IT → Devices → Device Inventory → Add Device**. On **General**, enter a unique Device Name, choose **Physical Device** and select **IP Camera** or **IP Phone**.

#### Camera Type And Placement

For an **IP Camera**, choose **Camera Type** in **Device Identity** on **General**. Choose **Bullet Camera**, **Dome Camera**, **Turret Camera** or **PTZ Camera**. Leave **Not Recorded** selected if you are unsure. When editing, choose **Not Recorded** to clear the previous choice. IP Phones have no Camera Type or handset count field. Existing **Phone System** records keep their own details.

![Add New Device on General with PTZ Camera selected in Device Identity above Equipment.](screenshots/form-camera-add.png)

*Camera Type describes the design. You can change where the camera sits without changing its type.*

Choose the **Location**, or **Unknown** if you need to check it. Under **Placement & Location**, check **Placement**. Camera Placement starts at **Unknown**. For a camera on an outside pole, choose **Pole Mounted**. Neither type can be newly assigned to a rack or rack shelf.

On **Hardware**, record **Power Input** if you know how the device receives power.

For example, select **PoE** for a camera powered over Ethernet. Choosing a power input does not create a power connection or allocate an address.

#### Office Phone Placement

Choose **IP Phone** for a physical office telephone. On **General**, select **On A Desk** or **Wall Mounted** under **Placement & Location**. Leave **Placement** at **Unknown** if you are unsure. Choose the **Location** where you keep the phone.

![Add New Device with IP Phone selected and Placement set to Wall Mounted in the Office.](screenshots/add-office-ip-phone.png)

*The same office telephone can sit on a desk or hang on a wall. Choose its placement directly on General.*

For a software phone, open the Device that runs it. Choose **Edit Device → Software & Firmware → Installed Software**, tick the [software title](#software-and-services) and choose **Save Device**. Mobile phones are outside the scope of **IP Phone**.

When checking an older phone, open **Device Details → Overview** to see any **Mobile** or **Not Recorded** classification and the saved placement. Check **Hardware** for earlier **Battery** power. You can edit other details without changing these values.

#### Power And Network Details

For either type, **Power Input** is optional. Choose **PoE**, **PoE+**, **PoE++**, **Passive PoE**, **DC Adapter**, **AC Mains** or **Other**.

Leave the selector blank if the power source is unknown. A new type has no assumed replacement lifespan.

A new office IP Phone with no recorded connection method or port count offers **Port 1**. For an older phone with **Mobile** or **Not Recorded** as its type, a **Mobile** placement or **Battery** power, a new [Network Connection](#connect-a-device) needs recorded wired hardware, such as an Ethernet interface or a PoE input. Check the saved network details before connecting a cable. You can still review or remove an earlier cable. Once removed, you need eligible hardware to reconnect it.

Record only known connection details. Use **Networking** for addresses and check the subnet and VLAN before saving. Choose **Save Device** and reopen **Device Details** to check **Camera Type** on **Overview** for a camera and **Power Input** on **Hardware** for either device.

![Device Overview showing PTZ Camera as the saved Camera Type.](screenshots/camera-details-overview-1440-light.png)

*With Devices Read you can check the camera’s design without opening the editor.*

To abandon a draft, choose **Cancel** and **Discard Changes** if prompted. If a type is missing, check the managed list for an archived, renamed or similarly named entry before creating anything. Upgrades retain existing names and settings. Review historical placements before changing them.

<a id="choosing-a-mounting-method"></a>

### Choosing A Placement

While the placement choice is automatic, changing a Device Type updates its suggestion. The form keeps a deliberate choice while it remains applicable. If changing Placement or a classification would release a saved rack or shelf assignment, review the prompt. Cancel to keep it. Confirm only if you have Racks Edit and intend to release it on Save.

If you change the type in a new Device and the choice is no longer suitable, the form uses the new type's default and clears the old unsaved rack placement.

**On A Desk**, **Under A Desk** and **On A Shelf** are distinct choices.

**On A Shelf** does not require a rack. If you choose a rack, you must select an existing shelf within it. See [Network Racks: Mounting And Shelf Placement](Racks.md).

### Editing Existing Devices

Opening an existing Device keeps its recorded placement, including previously saved Workstation PC **Free Standing** or **Wall Mounted**, Layer 3 Switch **Floor Standing**, and directly **Rack Mounted** printers and scanners.

Existing directly mounted printers and scanners can be moved or removed with the appropriate permissions, but cannot be newly mounted directly in a rack.

Removing one from the rack through Network Racks records **Unknown**, or **Not Applicable** for a Handheld scanner, rather than guessing its new placement. See [Move Or Remove A Device From A Rack](Racks.md#move-or-remove-a-device-from-a-rack).

### Laptops And Tablets

Laptops and tablets do not need a placement choice. Choose a **Location** and record equipment assignments as usual. Previously recorded placement information is retained.

Choose **Mobile Working** in **Location** on **General** if equipment is used away from a fixed location.

This optional shared location is offered on new installations, after upgrading and after a Clean Start. Existing devices keep their locations. Use the usual Locations manager to rename it or remove it when unused; restarting the application does not recreate a deleted location. If a legacy import does not contain Mobile Working, you can add it through the usual Add Location control.

For tablets, Hardware includes optional processor, memory, storage capacity and network connection details. Graphics Card and Network Card are not part of ordinary tablet entry.

Review older entries in **History** or **Previously Recorded Hardware**. You can correct the graphics details. The saved network card is read-only. Operating system and version remain in Software & Firmware. Windows Licence appears when relevant to Windows.

If an existing laptop or tablet is associated with a rack shelf, **Recorded Rack Shelf** appears in its Device editor when you have Devices Edit and Racks Edit. Keep the recorded shelf, select another existing shelf, or select **Remove From Shelf** and save the Device. Removing the association does not retire the equipment or remove the shelf.

Previously recorded direct rack placements can be managed through Network Racks with the appropriate permissions. If Network Racks is disabled or you cannot edit Racks, the saved placement remains unchanged.

### Network Racks And Virtual Machines

If Network Racks is disabled, the form hides **Rack Mounted** and uses the first available choice if needed.

New VMs do not show physical placement controls.

### Create A Rack Without Losing Your Device Draft

You need **Devices Edit** and **Racks Edit**, with both features enabled. Check whether the rack already exists before you add it.

1. In **General → Placement & Location**, choose **Rack Mounted**. If the rack is missing, select **+ Add Rack**.
2. [Enter the rack details](Racks.md#worked-example-create-a-training-rack) and select **Save Rack**. If the form reports an error, correct it there. To return without creating a rack, select **Cancel** and confirm discarding any unwanted rack edits if prompted.
3. Check the Device draft when it reopens. After a successful save, the new rack is selected. Check the location, face and position before you select **Save Device**.

![Core-Switch-01 in Rack A with Server Room displayed as the read-only Location](screenshots/mounted-device-location.png)

*Only starts that fit the whole span are offered. An existing Device can keep its own space.*

![U Height focused with a message that Rack A accepts 1 to 42 units](screenshots/invalid-height-light.png)

*Correct the height, then check Start U again. If there is no space, check another face or rack. Keep the actual equipment height.*

The rack and Device save separately. If you cancel the Device draft, the saved rack stays in **Network Racks**.

## Check Model Specifications Offline

From **Devices Dashboard**, choose **Add Device**. On **General**, use **Category** to narrow **Device Type**. Choose the type, **Manufacturer** and exact **Model**, including any suffix. The catalogue works offline. Check the suggested values and equipment drawing against the unit you have.

A new Device can use a verified **Placement** when only one suitable form is known. A Ubiquiti US-24-500W suggests **Rack Mounted** and **1U**. A US-24 can stand on a surface or fit a rack. Its placement stays **Unknown** until you choose. Selecting **Rack Mounted** then supplies **1U**. Choose the actual rack, **Face** and a free **Start U** yourself. You can correct or clear a suggestion. Check these fields again if you change model.

![New US-24-500W with Rack Mounted and 1U suggested and the rack position still open](screenshots/switch-model-placement.png)

*Check the model suffix. The suggested height describes the unit. It does not reserve space.*

Open **Hardware**. The US-24-500W has 24 RJ45 ports and two SFP ports. All 26 count towards **Number Of Ports**. Only the 24 RJ45 ports supply PoE. Leave **PoE Budget (W)** blank if you cannot confirm it. When the physical order is unknown, the drawing lets you select numbered positions without assigning a connector type to each one.

Check the labels on the unit against the connector totals before recording a cable.

After saving, open **Device Details → Hardware** to see the same totals. **Physical order unverified** means the model information cannot tell you which numbered port has which connector. If you record individual port details, check those assignments here instead.

For a USW-Ultra with an empty budget, use **Installed Power Supply** beside **PoE Budget (W)** only if you know the fitted supply. Selecting **60 W AC** fills **52 W**. Check the budget before saving. The model suffix alone cannot tell you which supply is in use.

Leave the supply unselected if you cannot identify it.

After saving, open **Details → Hardware** and expand **Manufacturer Evidence** to find the source links. Opening an external source requires internet access. Check firmware and regional qualifications, especially when choosing a supply for a TP-Link EAP773 V1.

On a new draft, changing the type removes an incompatible built-in model from the selection. Returning to the original type restores its draft choice. Check any custom text you entered. Existing records keep their saved information.

The simple **RAID Type** list offers **None**, **RAID 0**, **RAID 1**, **RAID 5**, **RAID 6**, **RAID 10**, **RAID 50**, **RAID 60** and **Other**. Leave it unrecorded when you cannot confirm the configuration. [NAS](#record-nas-bays-and-installed-drives) adds JBOD and SHR. Hardware RAID for **Boot Storage** offers RAID 0 and RAID 1 only.

## Record Additional Physical Hardware Specifications

On **Hardware**, record what you can confirm on the equipment. These are specifications. Caffoot Lite takes no live measurements.

| Device | What To Check |
| --- | --- |
| Access Point | Enter **Wi-Fi Generation**, **Maximum Uplink Speed** and **Power Input** if known. The rated uplink can differ from the radio rate or current speed. Skip the summary if the [named uplink](#record-named-network-interfaces) already has these details. |
| Document Scanner | Choose [Scanner Type](#record-physical-equipment) on General. Check maximum document size, automatic document feeder and duplex capability. Earlier printer fields stay in **History** as read-only information. They do not become scanner specifications. |
| PDU | Check the type, current rating and number of outlets. |
| NAS and other storage | Check the installed drive type where offered, for example SAS, SATA or NVMe. |

### Record UPS Ratings And Outlets

1. Enter the VA and W ratings separately. Both can include decimals.
2. Enter **Power Outlets** as a positive whole number. Leave it blank if you have not counted them.
3. Check **Serial Port** and **USB Port**. Each starts at **Not Recorded**. Choose **Yes** or **No** only if known. Existing answers stay as saved.

For example, the count 2.5 is invalid. Correct the count to a positive whole number or leave it blank. Choose **No** for a known absence or **Not Recorded** if you are unsure.

For a PDU installed vertically, use its vertical 0U mounting option and record the approved rail placement. See [Place A Vertical PDU Device](Racks.md#place-a-vertical-pdu-device). A vertical span describes rail space and uses no numbered central U.

<a id="record-storage-zfs-pools-and-boot-drives"></a>

## Record Boot And Additional Storage

On **Add Device** or **Edit Device**, open **Hardware**. Storage information is optional.

### Ordinary Laptop And Workstation Storage

Record the **Drive Type**, **Storage Capacity** and **Unit** if known. Leave unknown details blank. The recorded capacity is not multiplied by an assumed number of drives or treated as usable RAID capacity.

For more detailed recording, open **Advanced Storage Configuration**. Existing advanced or multiple storage configurations are shown there automatically. The same recorded values are retained when switching between the ordinary and advanced controls.

### Advanced Storage Configuration

Physical Servers and Workstation PCs support **Boot Storage** and **Additional Storage**. Laptops support Boot Storage only. For NAS, see [Record NAS Bays And Installed Drives](#record-nas-bays-and-installed-drives). Virtual machines keep their own storage controls. On a Server, these sections appear directly; on a laptop or workstation, use Advanced Storage Configuration.

#### Record The Boot Drive

Select **Record Boot Storage**. Choose **Configuration Method** and enter the known capacity and unit. The choices include **Not Recorded**, **No RAID**, **Hardware RAID** (0 or 1), **ZFS** (Single or Mirror, with a pool name) and **Other**. A recorded boot mirror needs at least two drives.

On a Server or Workstation, choose **Use An Existing ZFS Pool** to link a pool from **Additional Storage**. Record its drives once. Before removing the pool, change or remove its boot reference.

#### Add Another Storage Configuration

1. Choose the new configuration and select **Add Storage**. Enter a name if useful, drive type and count, size and unit. Hardware RAID offers 0, 1, 5, 6, 10, 50 and 60.
2. For ZFS, name the pool. Record at least one group of drives, called a virtual device (VDEV).
3. Enter each group’s layout, drive count, capacity per drive, unit and drive type. Select **Add VDEV** for another group.

| VDEV Layout | Minimum Drives |
| --- | ---: |
| Single | 1 |
| Mirror | 2 |
| RAIDZ1 | 3 |
| RAIDZ2 | 4 |
| RAIDZ3 | 5 |

#### Check Existing Storage

Older general storage appears under **Additional Storage** for Servers and Workstations. On laptops it appears under **Boot Storage** with its original size. Old RAID numbers appear as **Hardware RAID**. A separate boot configuration with unknown RAID technology keeps its original layout and **Not Recorded** method.

Existing ZFS pools keep their identities. Sizes stay as entered. Caffoot Lite does not infer individual drive capacity, calculate raw or usable capacity, or add configurations together. Opening the editor or saving an unrelated change does not convert storage records.

Each pool, VDEV and ordinary storage block has its own controls. Follow the headings to identify the block before selecting **Remove Pool**, **Remove VDEV** or **Remove Storage**. Use **New Storage Configuration** below the existing blocks to begin another configuration. The layout does not change the advanced fields, boot-pool link or recorded capacities. Laptop advanced storage remains boot-only.

Review the fields and select **Save Device**, then reopen Device Details to check the recorded values. Cancel or discard unsaved changes to leave the original record unchanged. If a storage save is rejected, review the recorded layout, drive count and linked pool instead of guessing missing values. Use the existing complete stopped-volume backup and matching image procedure before an upgrade or rollback.

## Shelves And Recorded Software

### Place Equipment On A Rack Shelf

For a rack shelf, enable Devices and Network Racks. You need **Devices Edit** and **Racks Edit**.

1. Open a supported physical Device. Under **General → Placement & Location**, choose **On A Shelf**.
2. Leave **Rack (Optional)** empty for an ordinary shelf. For a rack shelf, choose the rack and select a **Rack Shelf** in it.
3. If the shelf is missing, select **+ Add Rack Shelf**. Complete the Horizontal Accessory form and choose **Place Accessory**. This saves the shelf immediately and returns you to the Device draft. Your [editing reservation](#if-someone-else-is-editing) keeps its original expiry. If it expires, reopen the saved Device before continuing.
4. Choose **Save Device**. Check **Details → Location** for the rack, face and U position. The shelf takes the rack units. Check the Device’s own Location separately.

Cancelling the Device draft leaves a separately saved shelf in place. **Duplicate → Single Device** creates a separate record and can retain an eligible shelf. Check the location, use a unique name and give the copy a unique address if it needs one.

### Before Removing A Shelf

Finish any affected Device edits, including your own in another window, or wait for them to expire. Review the shelf again. For an IP Intercom, IP Camera, IP Phone or Handheld scanner with an older shelf link, save an allowed placement in Devices first if it will stay in use. You cannot transfer that link to another shelf.

Choose an eligible replacement shelf, create a replacement or choose **Retired** for each Device. Retirement clears the active rack and shelf position and keeps the former location in History. The application saves all the reviewed changes together. See [Remove A Shelf That Holds Devices](Racks.md#remove-a-shelf-that-holds-devices).

## Rack Shelves And Device Types

Shelf removal still requires **Racks Edit** and **Devices Edit** when Devices are linked to the shelf. The same protection applies when removing a rack shelf would retire a linked device that still hosts VMs. Cancel the shelf removal, migrate or resolve those guests in **Devices**, and reopen the shelf review. If the physical equipment is simply moving, use an eligible replacement shelf instead of retiring it.

An in-use Device Type change that would make a host ineligible is also blocked while guests are assigned. Resolve the guests first; do not reclassify the host to work around the warning.

## Server Software And Firmware

You need Devices to be enabled, Devices Edit and any required MFA. Open **Add Device** or edit an existing physical or virtual Server, then select **Software & Firmware**.

On wide desktop windows, **Operating System / Platform**, **Installed Software** and **Server Services** appear in three columns. Smaller windows use two columns or a single column without changing the fields. A physical hypervisor's ordinary OS card stays hidden; its software and services share the available row. Other Device tabs keep their usual width. The header, tabs and Save Device/Cancel controls remain available while the body scrolls.

![Software & Firmware with the Security software category selected.](screenshots/device-software-category.png)

*The category narrows the choices. Review the software installed on this device before saving.*

Choose the services this Server actually provides. For example, tick **Mail Server** if it handles mail. Recording Exchange does not tick that box. You can record several roles or leave them all blank. A VM with the Server purpose has 25 built-in service choices. A physical Server has 24 here and its Hypervisor setting on **General**. Your own catalogue can change the choices you see.

When adding a Device or using **Single Device** to make a copy, check the final **Device Type** before saving. For example, if you change a Server to a Switch, the Switch gets none of the Server services or hosting details. If you change back to Server before saving, review the choices you made earlier. A virtual machine with the Server purpose can still have services. Only a physical Server can host virtual machines.

On a Linux Server, tick **Docker Engine** if it is installed to see applicable container software. **Scrypted** can appear on physical and virtual Linux Servers. **Frigate** is suggested on physical Linux Servers only. Ticking **Container Host** alone leaves the software suggestions unchanged. Caffoot Lite does not scan the network or install packages.

### Maintain Choices From The Device Editor

To record an existing title or service, search its list and tick the item. Choose **Manage Installed Software** or **Manage Server Services** to change the shared choices. Enter a **Software Name** or **Server Service Name** and select **Add**, or use the rename control beside an entry. Use a unique name of up to 100 characters. Changing capital letters or adding spaces at either end does not make a name unique. Check built-in and archived entries too.

Choose **Done** to return to your draft. Use **Save Device** to keep your selections. Adding or renaming a shared choice saves it separately. Discarding the Device draft leaves that catalogue change in place.

![Manage Installed Software with Software Name, Add and Done above the Devices page](screenshots/manage-installed-software.png)

*Here the shared list is empty. Choose Done to return to Software & Firmware.*

### Recover A Missing Choice

If you tick an unused choice and then archive it in the same editor, Caffoot Lite removes the tick from your draft. If someone archives it in another window before you save, Caffoot Lite stops the save and keeps the draft open. Check the message, review **Software & Firmware** and choose **Save Device** again. Your other edits stay in the draft.

**Remove** opens the same review as the main catalogue. If a Device still uses the entry, choose **Cancel** to return to your draft. Unticking a choice in a draft leaves the saved assignment in place until you save the Device. Check the actual installation or service before changing that assignment. Caffoot Lite checks again when you confirm removal in case someone has just assigned the entry.

For an unused entry, **Remove Software** or **Archive Service** keeps its name for recovery. To bring it back, open **IT → Devices** and choose **Software → Hidden Software** or **Server Services → Archived Services**. Find the entry and choose **Restore**. [Review catalogue changes and saved assignments](#maintain-hardware-software-and-service-catalogues).

![Devices with Software selected and the catalogue controls visible.](screenshots/software-catalogue.png)

*Find a software entry here before adding another suggestion.*

![Devices with the Server Services catalogue open.](screenshots/server-services-catalogue.png)

*Use Server Services for the roles that servers provide.*

### Add A Missing Title Or Service While Editing

1. Choose **+ Add Software** or **+ Add Server Service**. The existing inline editor opens across the full width above the cards, with focus on its name field. Only one quick-add editor can be open at a time. The other Add button is unavailable until you finish or cancel.
2. Enter a unique name of at most 100 characters. Software also needs at least one applicable Device type; the current type is selected by default. Choose additional types only where appropriate. A Server Service has only a name field.
3. Choose **Add & Select**. The catalogue entry saves immediately and becomes selected in the unsaved Device draft. Your search filters and other Device fields and selections are retained. Focus moves to the selected item if visible, or back to the Add button if a filter hides it. Clear or change the filter to see the selected item.
4. If the save is rejected, read the reason and correct it before trying again. The name and software type choices remain available. If the result cannot be confirmed, check the catalogue before trying again. If the item was saved but Caffoot Lite could not confirm the selection, check the Device form and select the saved item if needed. Do not add it again.
5. **Cancel** closes the quick-add row without adding the item, clears its name and returns focus to the originating Add button. It does not discard the Device draft.
6. Choose **Save Device** to save the Device's selections, then reopen the Device to check them. If you discard the Device draft, any catalogue entry you successfully added remains available to other applicable Devices. Your unsaved selection and other Device edits are discarded.

For example, on a training Server, add **Fictional Baseline Monitor** with **Server** selected, then use **+ Add Server Service** to enter **Fictional Baseline Service**. Confirm each catalogue addition with **Add & Select** and choose **Save Device** when the Device is ready. This records inventory information; it neither installs software nor starts a service.

![Add Software in a Server draft with Fictional Baseline Monitor entered and Server selected.](screenshots/draft-software.png)

*Check which Device types can use this title before choosing Add & Select.*

![Add Server Service with Fictional Baseline Service entered above the software and services lists.](screenshots/draft-service.png)

*Add & Select saves the shared service immediately. Save Device separately to record it on this Server.*

For the separate catalogue forms, see [Software And Services](#software-and-services).

### Check Operating Systems And Software

Choose **All Categories** for the complete available list or choose a **Category** to narrow it. A category is optional. The software list still depends on the Device Type and platform. For example, select Windows on a Workstation PC, choose Security and search for Bitwarden. Clear the search and return to **All Categories** to see other eligible software. A filter does not install or remove anything.

OS and version lists work offline. Versions appear newest first, including VyOS 1.5 before 1.4. Choose **Custom / Other** to enter an unlisted value. Ubuntu Server offers LTS releases; desktop Ubuntu also offers interim releases. pfSense and OPNsense editions have separate release lists. Installed Software suggestions depend on this device's type and OS, including a VM's own guest OS. Check actual package availability for its edition, release and model; a suggestion does not mean it is installed or supported everywhere.

- For a physical host, select the actual hypervisor and version on **General**. Choose **Proxmox VE** for 9.3, **VMware ESX** for 9.0 or 9.1, or **VMware ESXi** for an earlier ESXi release. Your ordinary OS details are retained separately. On a VM enter the guest OS.
- Check the equipment itself for the edition and version. For example, choose iPadOS or Android for a Tablet and the matching drive or library firmware for tape equipment. An existing QNAP QuTS hero h5.3 entry is preserved but is absent from new suggestions.
- Choose the OS version before looking for release-specific applications. For example, **UniFi OS Server** is suggested on physical Servers with Windows Server 2022, Debian 13 or Ubuntu Server 24.04 LTS or 26.04 LTS. Check installation requirements separately, including Windows restrictions such as S mode for Malwarebytes.
- Record **Proxmox Backup Server** as software for the Debian package. For a dedicated installation use its platform instead. Only record software installed on this Device. Connecting to a remote service does not establish a local installation.

Software already saved on this Device remains checked under **Previously recorded — review** if it is archived, hidden or outside the current suggestions. It remains saved until you deliberately untick it. Changing the OS refreshes suggestions without clearing those selections. Archived services already recorded on the Device are also retained when you edit other details. Custom catalogue entries, saved versions and historical hardware details remain available. **Cancel** keeps the original Device unchanged.

## Device Choices And Location Defaults

Changing device type or virtual purpose refreshes the related OS, version, software and hardware choices straight away. Incompatible new standard OS/version choices are cleared; saved historical values and Custom entries remain available. Previously recorded values are marked for review and remain until you deliberately replace or remove them. Changing an OS edition or hosting product starts its version choice afresh. Cancel leaves the saved device unchanged.

For **Rack Mounted** equipment, **Location** comes from the selected Rack. Check it alongside the mounting position. To correct the room, edit the [Rack](Racks.md) with Racks Edit. A rack with no room shows **Unknown**. Choose another rack to see its room before saving the Device. Cancel to keep the saved placement.

Use the labelled × control or **Close** to leave read-only details. Escape also closes the view and returns keyboard focus to the control that opened it.

## Shared Locations

Devices and Network Racks use the same Location list ([shared locations change history](https://github.com/Caffoot/Caffoot-Lite/issues/561)). For equipment outside a rack, choose **Location** on **General** or use **Add Location**. A rack shelf keeps its own association. You can still choose a separate room for equipment on the shelf.

For direct mounting, select the Rack and check the read-only **Location**. If you use **+ Add Rack**, check the room on the Rack form. Saving the Rack is separate from saving the Device. Cancelling that form returns to the unsaved Device. If another person has changed the room or taken the position, check the latest Rack before retrying.

For example, move **Core-Switch-01** from a rack in Server Room to one in Studio. Check the face, **Start U** and **U Height**, then select **Save Device**. With access to both Devices and Network Racks, open **Device Inventory → Location** and select **Studio**. The room appears even if the switch is the only Device there.

![Device Inventory filtered to Studio showing only Core-Switch-01, one of six Devices.](screenshots/studio-switch-inventory.png)

*Open Details to check the room. Search Devices, Sort By, Network Reports and the Devices CSV use the same current location.*

If the other rack moves to Workshop, change its **Location** in [Network Racks](Racks.md#shared-location-area) and save. Check **Overview → Devices By Location**. Select **Workshop** to see the Devices there. In **Locations**, **View Devices** opens the same list.

![Devices By Location showing three Devices in Workshop, one in Office, one in Studio and one without a recorded location.](screenshots/current-room-counts.png)

*Workshop has a physical host, its virtual machine and a storage device. Locations Recorded counts five Devices with a known room across the three rooms.*

- If a rack has no room, choose **Unknown** in Device Inventory. **Not Recorded** on the chart and in Locations opens this list, including retired Devices. [Data Quality](#review-documentation-gaps) checks documentation gaps separately and excludes retired Devices.
- A saved view keeps the room you chose. If the last Device leaves Studio, a saved Studio view can be empty. Use **Clear All** to find the Device in its new room.
- If Network Racks is disabled or you lack Racks Read, you see the saved independent locations. A shared room name does not give access to rack records.
- Moving a rack preserves independent values and past events. When you release equipment from direct mounting, check **Location** before saving.

With Devices Edit, open **Locations → Manage Locations** to rename a location or delete an unused one. The counts show current occupants. A room with zero Devices and zero racks can still have a saved reference. You cannot delete a location in use, even if the records are hidden from you. **Unknown** remains protected.

Renaming updates matching saved Device and Rack references together. Rack changes also require Racks Edit. Active edits or protected placements may block the change. Review the latest records and permissions before retrying. Existing distinct names stay separate until deliberately renamed.

## Maintain Equipment Catalogue Choices

The catalogue describes choices offered during Device recording. It does not install software, discover hardware or change equipment merely because a suggestion is selected in the catalogue.

- **Device Types** and **Locations** let you manage the available categories. Check the [current room counts and saved references](#shared-locations) before changing a Location. **Unknown** remains protected.
- **Manufacturers** and **Models**: use search and filters to locate built-in, custom or inventory-derived suggestions. Use **Add Manufacturer** or **Add Model** for genuine missing suggestions and review the applicable Device types. Do not alter recorded hardware merely to tidy a suggestion list.
- **Software**: use **Add Custom Software** for an appropriate missing option. A hidden suggestion is not an uninstalled application. To record actual removal of archived software, open **Device Details → Software**, use **Mark As Uninstalled** beside the recorded software and review the confirmation. This changes the inventory record only, not the real computer.
- **Server Services**: manage available service suggestions. The current **Archive Service** action refuses a service still assigned to a Device. Existing archived records remain readable; restoring makes a service available for new selections.

Check the saved Device after a permitted catalogue change. Cancel a change you do not intend; if rejected, investigate the affected records rather than forcing a deletion. The following procedures explain the catalogue and storage controls in more detail.

## Manage Device Types And Locations

These lists provide reusable classifications and location names. A Location is descriptive text, whereas a Rack/shelf placement is a separate protected relationship. Devices must be enabled and you need Devices Edit for these changes.

1. Open **IT → Devices → Device Types** or **Locations**, then **Manage Device Types** or **Manage Locations** respectively. Search for an existing value before adding one.
2. Enter **Add Device Type** or **Add Location**, for example *Training Room*, and choose **Add Type** or **Add Location**. The individual operation saves immediately. **Done** closes the manager; its **Cancel** button does not undo an already completed operation.
3. To correct a manually added Device Type or Location, use its rename action, edit the name and select **Save Changes**. For a Location, this updates matching saved Device and Rack references together. Cancelling an unsaved rename returns to the list, with the discard prompt if needed.
4. To stop offering a Device Type for new selections, choose **Archive**. Existing Devices keep the type, and it remains selectable on their edits. **Unarchive** restores it for new selections. You cannot archive **Unknown** or **Virtual Machine**.
5. Use **Delete** only to remove a manually added Device Type or an unused Location. Choose **Cancel** to keep it.
   - **Delete Device Type?** shows how many Devices use the type. Confirming a permitted deletion changes those Devices to **Unknown**. Use **Archive** instead if existing Devices should keep the type.
   - **Delete Location?** is available only for an unused Location. Caffoot Lite blocks deletion if any Device or Rack still refers to it. This leaves their locations unchanged.
6. Reopen affected Devices after a successful rename or deletion and check the result. If the affected Device list has changed since you reviewed it, a Device is being edited, or the change would leave an invalid relationship, Caffoot Lite rejects the entire change. Review the current details before trying again.

### Check Names Before Changing Shared Records

Names must be non-empty, at most 100 characters and unique without case differences. **Unknown** is protected; **Racked** is not a valid new managed Location. A catalogue rename is a shared inventory change, so use it for a real correction rather than to move one Device. Ordinary Device identity protection remains in force for individual edits; do not assume a catalogue action is an authorised way to convert assigned equipment into a different kind of item.

Built-in Device Types have **Rename** and **Delete** disabled, including built-ins renamed in an earlier version. They keep their saved names. Archive an ordinary built-in type to hide it from new selections. You can still set its [lifespan](Equipment-Lifecycle.md#archive-or-restore-a-device-type) independently.

![Device Types in the Devices workspace.](screenshots/device-type-catalogue.png)

*Review the existing types before adding a local type.*

## Maintain Hardware, Software And Service Catalogues

### Manufacturers And Models

For a UPS or PDU, the built-in manufacturer choices include Ubiquiti. A manufacturer suggestion alone does not supply a model list. Check the equipment label. Existing custom values, hidden suggestions and saved Device details are preserved.

1. Open **IT → Devices → Manufacturers** or **Models**. Search and filter by the available type/source/usage controls. **View Devices** opens matching inventory. **Built-In**, **Custom** and **Recorded** describe where a suggestion came from, not its support or warranty status.
2. Use **Add Manufacturer** for a missing maker and associate the applicable physical Device types. Add a model under its manufacturer and type using **Add Model**. Save the dialogue, then check that the choice appears for that type. Duplicate names/associations are rejected; choose an existing suggestion where appropriate.
3. Use **Edit** for custom entries or **Manage Suggestion** for a built-in suggestion's label/availability. Removing a custom suggestion, or hiding a built-in one, preserves existing Device hardware text. Use the hidden built-in list's **Manage / Restore** to restore availability. Use **Cancel**, the header close button or Escape to leave. If a rename or other catalogue form has changed, choose **Keep Editing** to retain the draft or **Discard Changes** to keep the saved value.
4. Within a Device editor, the manufacturer/model quick-add offers **Add & Select**. Select a physical type first; a model also needs a manufacturer associated with that type. Successful quick-add saves the catalogue item immediately, even if you later discard the Device draft. It does not save the Device itself.

### Software And Services

1. Open **Software → Add Custom Software** for a missing title. Enter its name and at least one applicable Device type, then **Save Software**. Use **Manage** or **Edit** for availability and associations. Software availability is independent of whether it is installed.
2. Use **Remove** to review removal from available software choices. If any Device still records it, the operation is blocked: correct the actual installation records first. Unused entries are archived for recovery. **Restore** makes an archived entry available again, subject to name conflicts.
3. For an actual historical archived installation, open **Device Details**, select the **Software** tab and use **Mark As Uninstalled**, reviewing the named Device/title before confirming. This removes the recorded installation flag, not software on the computer. Cancel before confirmation preserves it. If the result of a submitted change is uncertain, check the saved Device or its history before trying again. A confirmed change remains saved even if the display cannot refresh.
4. Open **Server Services**. Select **Add Custom Service** to open **Add Custom Server Service**, or edit an existing service. Check **Service Name** and select **Save Service**. A service describes an enabled role such as DNS or File Server, separate from a software product. **Archive Service** is blocked while the service is assigned; an archived service's restore action makes it available again.

![Add Custom Software in Catalogue Management with Workstation PC selected.](screenshots/add-software-entry.png)

*Check the software name and applicable Device types, then choose Save Software.*

![Add Custom Server Service in Catalogue Management with a Service Name field.](screenshots/add-service-entry.png)

*Choose a name that staff will recognise and select Save Service. This makes the service available for selection.*

### Resolve Duplicate Suggestions

Suggestions are included in the release and work offline. Check the type as well as the model. Six MikroTik CRS models appear under both **Switch** and **Layer 3 Switch**. Choose the one type that describes how you use the equipment. Hiding a suggestion preserves the text already recorded on equipment.

If you added MikroTik for Switch only, look under your existing manufacturer for matching switch models. Your own model appears once as **Custom** and you can still edit it. To use another Device type, edit the manufacturer and select that type first. An update keeps your existing choices.

#### Check Existing Software Names

Before adding or renaming software, check your existing entries, including archived and hidden ones.

- If your own AdGuard Home applies only to Laptops, an update keeps that choice. Restore your archived entry to use it again.
- An older inventory can contain both Pi hole and Pi-hole. You can restore each under its saved spelling. Changing punctuation alone may still count as a duplicate when you add or rename software.
- A hidden or renamed suggestion can still reserve its original name.

Check what is installed on the equipment. Edit the Device and save the relevant selections. Changing a suggestion or filter leaves the installation record alone. Items under **Previously recorded — review** stay saved until you untick them.

#### Check Whether A Catalogue Change Was Saved

Use the message to decide what to do after **Add & Select** or a change in a catalogue manager.

| Result | What To Do |
| --- | --- |
| Change rejected | Nothing was saved. Correct the problem before trying again. |
| Saved but the list did not refresh | Reload the catalogue to see the change. Avoid adding it twice. |
| Save unconfirmed | Check the catalogue or its history before trying again. |

If the Device editor is open, keep your draft and [check the selection before saving the Device](#add-a-missing-title-or-service-while-editing). For practice, use a fictional title such as *Training Tools* in a training inventory. Record only verified titles on real equipment.

![Manufacturers in the hardware catalogue.](screenshots/device-manufacturer-list.png)

*Check the saved name and the available actions before changing a suggestion.*

## Review Documentation Gaps

You need Devices Read to inspect documentation gaps. Devices Edit is required to correct a record; rack or IPAM changes may also need their existing edit permissions. This view checks recorded information, not equipment health or network reachability. It does not add required fields or block ordinary saves.

1. Open **IT → Devices → Overview → Data Quality** and find **Inventory Completeness**.
2. Read **Needs Attention** for the number of distinct Devices with a recognised gap. The count is red when nonzero. A Device with several gaps counts once here and once under each applicable reason. Retired Devices are excluded.
3. Select **Needs Attention**, **Device Type Not Recorded**, **Location Not Established** or **Network Address Not Recorded** to open the existing filtered inventory. Other ordinary filters can narrow that result further; **Clear All** clears the filters.
4. Read the explanations beside the Device name, or open **Details** to see **Needs Attention** in Overview. If you have edit access, use **Edit Device** and correct only information you know. Save normally; cancelling retains the saved record. Counts and matching filtered rows update from the saved information.

### Understand A Missing Detail

- **Device Type Not Recorded** means blank or Unknown. A custom type counts.
- **Location Not Established** means there is no usable location. For directly mounted equipment and guests on an eligible directly mounted host, the current rack room determines this even if an older independent room was saved. Other checks can use the Device, its rack shelf or its eligible host. Mobile Working counts. Blank, Unknown and historical Blank/Racked placeholders do not.
- **Network Address Not Recorded** means the equipment below has no effective address or DHCP assignment.

If you cannot see where a location comes from, ask someone with access to check. Restricted access alone causes no warning and tells you nothing about completeness.

| Equipment | When To Check The Address |
| --- | --- |
| Router, Firewall, Switch, Layer 3 Switch, Access Point, Wireless LAN Controller, Print Server, NAS or Server | Check each one. An **Unmanaged** physical Switch is exempt. **Managed** and **Not Recorded** keep the reminder. |
| Printer, Scanner, UPS or PDU | Check when Ethernet, Wi-Fi, Fibre, Other or actual address or DHCP details indicate a network connection. A direct printer or scanner connection, unused interface, card model or port count alone is insufficient. |
| Workstation PC, Laptop, Tablet, IP Camera, IP Phone, Phone System, Tape Drive or custom type | No address reminder applies. |

Any recorded valid effective IPv4 or IPv6 address counts, including WAN upstream and interface-local addresses. A DHCP assignment counts without a concrete IP. You do not need an address on every interface, a Primary IP, an IPAM subnet or DNS record merely to clear this reason. Serial number, manufacturer/model, warranty, notes and software remain optional.

For example, a fictional Switch with Unknown location and no address appears once in Needs Attention and in two reason counts. Recording its known rack location and DHCP assignment clears both gaps. An address-free Laptop in Mobile Working is not flagged. An empty filtered result can mean the relevant gaps were corrected; clear filters to find the Device again. Never invent an address or location to reduce a count.

## Save Personal Inventory Views

Use a saved view to reopen a useful current filter without entering it again. A view stores your choices, not a copy of equipment. Devices must be enabled and your account must have Devices Read. Devices Edit is not needed to save a personal view and is not granted by it. Each account has its own views; administrators do not get a browse-all list.

1. Open **IT → Devices → Device Inventory**. **Inventory View** starts with **All Devices**, followed by your own named views. Your last explicit selection is restored on ordinary entry, including a new sign-in or another computer/browser, after current data and permissions are checked.
2. Set the ordinary search, filters and sorting. Existing Dashboard choices can also supply Operating System, Software / Service, Hardware or Data Quality filters, including **Needs Attention**. Existing filters still combine in the same way.
3. Choose **Save View**, enter **View Name**, then choose **Save View** in the form.

Names are trimmed, 1–100 characters, without control characters, and unique within your account ignoring case. **All Devices** is reserved in every letter case. You can keep up to 25 personal views. Saving a new view selects it. The full selected name is readable below the selector.
### Change Or Remove A View

1. When a saved view is selected, manual filter, search or sort changes show **Modified**. Choose **Update View** to replace that view's saved filters, or **Save As New View** to enter a different name and keep the original unchanged. Ordinary edits never save themselves.
2. Select another named view to load its saved filter and sort choices and remember that explicit selection. **All Devices** clears the filters and remembers All Devices. **Clear All** does the same while preserving its existing sort behaviour. A fresh session with All Devices selected starts at **Name A–Z**.
3. Open **Manage Views** to **Rename** or **Delete** one of your views. Deletion asks for confirmation and never deletes Devices. Deleting the selected view selects All Devices and clears its active filters. Deleting another view changes neither the active filters nor selection. **Done** closes the personal list.

![Device Inventory with personal views, search and filters above the records.](screenshots/device-inventory-workspace.png)

*The inventory includes devices without an IP address. You can filter the list without changing the records.*

![Manage Views with saved personal inventory views.](screenshots/manage-device-views.png)

*Check the selected personal view before renaming or removing it.*

### Recognise Temporary Filters

Filters you set yourself or open from the Dashboard or another screen are temporary. When you open a filtered list from another screen, it shows **Temporary Filters** instead of restoring your saved view. When you return to Device Inventory normally, Caffoot Lite restores the last saved view you selected. Temporary changes do not update a saved view or remember a new selection until you explicitly choose an action above.

For example, save **Office Workstations** using Workstation PC and Office. Search for a fictional serial during this visit to narrow it temporarily. Choose Update View only if that serial should become part of the saved configuration. Save As New View instead keeps Office Workstations available unchanged. Another account must make its own view, even on the same computer.

### Unavailable Choices And Empty Results

If a saved view uses a choice or permission that is no longer available, it keeps the original filter and shows **Unavailable**. It shows no matches rather than dropping the filter. If an option was renamed, choose its new name yourself. The message does not reveal hidden replacements or records. A recognised option with no matching Devices is an ordinary empty result, without an Unavailable warning.

Choose an available value explicitly and update the view, or select All Devices. If access changed, ask an administrator to review your permissions rather than repeatedly retrying. For example, a saved **Unracked** view becomes unavailable when Racks access is removed; it must not suddenly show every Device because the rack list is hidden. A Needs Attention view continues to use the shared current reasons and can become empty when its gaps are corrected.

### Failed Saves, Conflicts And Account Changes

Select **Cancel**, use the close icon or press Escape to leave. If you have unsaved changes, check the prompt before discarding them. If a save, rename, deletion or selection fails, read the message beside the field or on the form. You keep your current filters and any entries that are safe to retain. A failed selection does not become your saved choice.

If the list changed in another session, select **Reload Views**. Look for it where the error appeared.

- If the list could not load at all, look below the message in **Device Inventory**.
- If you can see **Inventory View**, look beside the message in the toolbar.
- If you are in **Save View**, **Update View**, **Rename View** or **Manage Views**, look with the buttons at the bottom of the window.

Wait for the list to reload. While a reload is required, you cannot select a different view or change the list. Your current filters and any name that can safely be kept remain in place.

**If the connection dropped**, check whether the view was selected, added, renamed, updated or deleted before you try again. Caffoot Lite never repeats an addition automatically. **If the save succeeded but the display did not refresh**, use **Reload Views** to see the saved result. You do not need to save again.

Wait for a change in **Manage Views** to finish before you rename or delete another view. If Caffoot Lite cannot read a saved preference, it reports the problem and leaves the preference intact. If reloading does not help, ask an administrator to follow the recovery procedure.

Inactive accounts keep their preferences, which are usable again only after fresh authorised access. Renaming an account or changing its linked Staff record does not transfer them. Deleting an account removes its preferences; recreating the same username starts without the old views. Personal preferences are not inventory edits or operational audit events, and are not added to the legacy inventory export/import format or to provisional Portable JSON Export & Import.

## Check Software And Services

In **Overview → Software & Services**, select a name to find the Devices that record it. A renamed entry shows its current catalogue name. An archived entry keeps its name and identity.

If an older entry has no name, look for a description from the old record or one of these labels.

- **Previously Recorded Software (Name Not Recorded)**
- **Previously Recorded Server Service (Name Not Recorded)**

Several records may have the same label. Check each Device and the actual installation before making changes.

![Devices Overview with the Hardware, Operating Systems, Software & Services and Data Quality tabs.](../../../development-handovers/evidence/v2.3.4-forms/devices-1440-light.png)

*Choose a tab to inspect the recorded inventory from a different angle.*

<a id="read-historical-mounting-values"></a>

## Read Historical Placement Values

- **Under-Desk Mounted** now appears as **Under A Desk**, and **Tower / Floor Standing** appears as **Floor Standing**. The saved legacy values are not automatically rewritten.
- A historical **Tabletop / Shelf Mounted** record linked to a rack shelf, or a record already saved as **Shelf Mounted**, appears as **On A Shelf**. An old **Tabletop / Shelf Mounted** record with no shelf link keeps its original wording. The application cannot tell whether the item was on a desk or a shelf; change it only after checking where it really is.
- **Mobile** can still appear as an earlier IP Phone Type or placement. **Tower / Floor Standing** is a historical value. **Not Applicable** is recorded for new VMs, laptops and tablets. An existing recognised historical selection can be retained when editing. Older wording can still appear in exports and historical audit entries.

### Keep A Matching Backup Before An Upgrade

**On A Desk** adds a new saved placement value that v2.2.2 does not recognise. Before upgrading, follow the [complete stopped-volume backup procedure](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation). To roll back, restore the full pre-upgrade snapshot with the exact image and deployment settings that wrote it. Do not point an older image at data written by a newer version. Changes made after the snapshot will not be in the restored copy.

The supported **v1.3.3 JSON import** retains its existing review and validation steps. If asked to correct a legacy Access Point placement, review and select the actual placement before confirming. Inventory JSON is not a complete Docker backup or recovery method.

## Choose The Next Task After Recording Equipment

| Task | Guide |
| --- | --- |
| Allocate an existing Device to a person, manage shared custody, or read assignment history | [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) |
| Register a new stock unit or reissue the same registered Device | [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) |
| Record physical returns, associated equipment or a direct handover | [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md) and [Associated Equipment](Associated-Equipment.md) |
| Record supplier and purchasing relationships | [Equipment Supplier Integration](Equipment-Supplier-Integration.md) |
| Record lifecycle dates or review warranty and replacement warnings | [Equipment Lifecycle](Equipment-Lifecycle.md) |
| View authorised support tickets for a Device | [Service Desk Tickets](Service-Desk-Tickets.md) |
| Inspect authorised event history | [Audit Trail](Audit-Trail.md) |

For example, a returned laptop retains the original Device identity and its previous custody history. Use the appropriate physical return, preparation and reissue workflows rather than **Duplicate**. An operational status or an empty assignment does not prove a stock unit is physically held or ready for issue.

## Troubleshooting

| Problem | Check |
| --- | --- |
| Cannot add a Device | Check that Devices is enabled, you have Devices Edit, and that you have completed MFA. Enter the required name, type, location and applicable placement details. A managed address needs IPAM Edit; the address itself is optional. |
| Cannot mount | Check that the rack exists, you have Racks Edit, the placement and height are valid, and there is enough free space on the selected face. |
| Can't edit IP or rack fields | Check whether the address is managed and whether the related feature is enabled and grants Edit. Protected hidden relationships remain saved. |
| Edit refused | Check for an active Device edit, including your other window; if the edit is no longer current, reopen the saved Device. Confirm your edit permission and MFA. |
| Save refused | Read the message to find out whether a field, another user's edit, or a linked record prevents the save. For example, correct a duplicate address or choose a free rack position before trying again. |
| New software or service is missing from the Device | Check the search filter, then confirm the item is selected and choose **Save Device**. Saving the catalogue entry alone does not update the Device. |
| A colleague sees old details | Reopen the Device or return to the section. The application does not keep refreshing these details in the background. |

Related: [Optional Features and Link to IPAM](Optional-Features-and-Link-To-IPAM.md), [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md), [Guide Index](README.md). See also [IPAM](IPAM.md) and [Network Racks](Racks.md) for complete network and placement procedures.
