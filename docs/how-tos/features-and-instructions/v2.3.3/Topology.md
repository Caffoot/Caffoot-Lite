# Topology And Connection Lists

[← All Feature Guides](README.md)

## Before You Start

Topology shows documented relationships, not live network status. Your permissions determine which equipment and connections you can see and export. Open **IT → Topology**. If it is not available, check your section access with an administrator.

## Choose A View

- **Network** shows documented cables and ports. Choose **Port Detail** to see recorded port labels, addresses and VLAN membership. Solid lines represent physical connections; dashed boundaries group recorded VLAN information. An IP address alone does not establish VLAN membership.
- **Dependencies** shows which equipment depends on another record. The diagram arrows point from the dependent equipment to what it depends on and show the recorded dependency type. In **Connection List**, the **Depends On** column names the record it depends on.
- **Power** shows recorded feeds from the source to the equipment it powers. Choose **Outlet Detail** to see recorded inputs and outlets. Unrecorded values are not inferred.

## Inspect A Diagram

1. Choose a view and, if useful, a **Location**. In **Network**, you can also filter by **Network** or **VLAN** when those records are available to you.
2. Use **Zoom In**, **Zoom Out** or **Fit Diagram** to inspect the diagram. Pan within the diagram to see more without moving the page sideways.
3. Follow the displayed connections without selecting a separate action. In **Port Detail**, the diagram marks where a physical path ends in the current view. It does not show live reachability or infer connections through equipment. Select a Device box to open **Device Details**. Rack accessory boxes show information only.

In **Network**, solid lines show recorded physical connections. A dashed link to the **Wireless** symbol means Wi-Fi is documented on that Device; it does not identify an Access Point, a live connection or a VLAN. A Device can show both an actual wired connection and documented Wi-Fi. The Connection List and downloads retain that distinction.

![Network Overview showing a switch and workstation connected by a solid line, with a separate dashed Wireless link to the workstation.](screenshots/topology-equipment-graphics.png)

Equipment illustrations use the recorded Device Type and applicable mounting or quantities. The generic rack chassis, Physical Server, Wireless LAN Controller and Tape Drive reflect recorded rack height when you have access to it. When height is unavailable, the illustration does not infer it. They help identify equipment; they do not indicate live status. Diagram downloads include the same illustrations for the authorised equipment in the selected view.

![Network Port Detail showing the documented cable and where its path ends, alongside VLAN context and the membership table](screenshots/topology-selectable-equipment.png)

See the [mobile diagram in Dark Mode](screenshots/topology-selectable-equipment-mobile-dark.png), [Dependencies diagram](screenshots/topology-dependencies-overview-dark.png) or [Power Outlet Detail](screenshots/topology-power-outlet-detail.png).

## Read Or Download A Connection List

1. Choose **Connection List** to see the same filtered records grouped by Location. Check the count for the current view. If the two ends of a cable have different VLAN information, the list names the port to which each recorded value applies. For PoE, **Power Source** names the supplying equipment and **Outlet** identifies its recorded port.
2. Choose **Download PDF**, **Download CSV** or **Download TXT**. Choose **Diagram** to return to the diagram.
3. To download a diagram instead, open **Export** and choose **Download Draw.io** or **Download PDF**.

![Connection List showing documented equipment ports and VLAN context for the selected Location](screenshots/topology-network-connection-list.png)

## Check The Result

The list and downloads show the documented records you are allowed to see, using the selected view and filters. Topology does not edit records or configure equipment. To change documented VLANs or memberships, use [IPAM and the appropriate port editor](IPAM.md#view-documented-port-membership). To move equipment between racks without changing its connections, see [Review Connections Before Moving Between Racks](Racks.md#review-connections-before-moving-between-racks).
