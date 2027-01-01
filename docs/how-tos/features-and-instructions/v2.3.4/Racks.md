# Network Racks: Enclosures, Elevations And Equipment Placement

<a id="network-racks--enclosures-elevations-and-equipment-placement"></a>

[← Guide Index](README.md)

[Find space in a rack](#find-a-rack-and-read-capacity) · [Create a training rack](#worked-example-create-a-training-rack) · [Place a Device](#place-an-existing-rack-mounted-device) · [Adjust a vertical PDU](#place-a-vertical-pdu-device)

[Move connected equipment](#move-or-remove-a-device-from-a-rack) · [Download a rack PDF](#download-a-rack-pdf) · [Prepare an installation list](Devices.md#prepare-the-installation-list)

If you’re already adding a Device, you can [create its rack and return to the draft](Devices.md#create-a-rack-without-losing-your-device-draft).

## What Network Racks Records

Use Network Racks to document enclosures, their physical specifications, accessories and recorded equipment positions. A **rack elevation** is a diagram of the equipment at each height. One **U** is one standard rack unit of vertical space. **Start U** is the lowest numbered unit occupied by an item; a 2U item starting at U5 occupies U5–U6. U1 is at the bottom of the diagram.

The application records front and rear faces independently. Horizontal accessories occupy central U positions. **Vertical 0U** accessories run on a left/right side rail and do not consume central U slots, although their vertical span is recorded. A Device resting on a **Rack shelf** uses that shelf’s position without taking up another rack unit.

Measure depth, width, airflow and mounting clearances yourself. Check safe weight and electrical capacity on site. Caffoot Lite shows saved positions. It does not discover equipment, monitor the rack or calculate electrical loads. Use [Topology](Devices.md#read-and-share-the-diagram) to trace recorded cables.

## Before You Start: Features And Permissions

An administrator enables **Network Racks** through [Optional Features](Optional-Features-and-Link-To-IPAM.md). Your account must meet its MFA requirements and have the appropriate section access.

| Task | Required Access |
| --- | --- |
| Read racks, elevations and accessory records | Network Racks enabled and Racks Read |
| Create/edit racks and independent accessories; correct recorded specifications | Racks Edit |
| Place, move or unmount an existing eligible Device through Rack controls | Racks Edit, with Devices enabled and readable to select/inspect that Device; this does not grant general Devices Edit |
| Create/edit a Device and its Rack/shelf association through its Device form | Devices Edit and Racks Edit, both features enabled |
| Remove a shelf holding Devices using reassignment/retirement review | Both Devices Edit and Racks Edit, both features enabled |

Read-only users can inspect elevations without movement controls. Occupied items and empty units retain their display, while drag, placement and edit controls are unavailable.

If you see **Without Devices access, availability is provisional**, the figures and suggested positions use only the records you can see. An apparently free position on either face or side rail may be occupied. The server checks all saved placements when you save. If it declines the change, check the position with someone who can see Devices before trying again.

Network Racks can be used without IPAM, or independently for enclosure/accessory records without Devices. A Rack permission cannot override a disabled feature. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).

## Find A Rack And Read Capacity

1. Open **IT → Network Racks**. **Overview** summarises your recorded racks. Its **Capacity**, **Equipment** and **Locations & Types** views offer different summaries. **Not Recorded** in **Locations & Types** means a rack has no saved location or type. A missing location also reads **Not Recorded** in **Rack View** and **Rack Settings**.
2. Open **Rack Inventory** and use **Search Racks** to find a name or recorded room. Select the matching rack card to open it. Clear the search if no racks match before adding another enclosure.
3. Check the name, room, type, height and dimensions. Use **Viewing Rack** to select another enclosure or **Back To Rack Inventory** to return.
4. Select **Rack View**, **Equipment** or **Rack Settings**. In Rack View choose **Front** or **Rear** and scroll the elevation. Use the equipment list to identify the item before moving it.
5. Read **Available U Positions** for uninterrupted ranges on the selected face, and **Other Side** for opposite-face equipment. Total free units can be spread into several gaps; a 4U item needs four consecutive units on one face.
6. Use **Rack Accessories** from the section's main tabs to browse accessories in their owning rack, including vertical 0U items.

If the entire rack fits on your screen, you can see it without scrolling inside the drawing. For taller racks or smaller screens, scroll within the drawing to reach all rack positions, then scroll the page to reach the other controls. All positions keep the same scale.

Focus the elevation and use the keyboard to reach lower units, including **U1**. Scroll indicators show when more of the rack is outside the visible area and update when you resize the window.

During a drag, keep the pointer near the visible top or bottom edge to scroll the elevation. If the page is partly scrolled, use the part of the elevation visible on screen. Re-rendering keeps the elevation's scroll position within its current limits. Existing placement validation still rejects collisions and out-of-range positions; an expanded view does not create more rack capacity or change saved placements.

### Compare Both Faces Of A Rack

You need Racks Read and Devices Read to follow this example. The pictures show an administrator’s view. With Read access you can check the positions without moving anything.

Find **Training Rack** in the **Server Room**. In this example the rack has 12 numbered positions. **Rack Inventory** counts each position once, even if both faces use it.

![Rack Inventory showing Training Rack in the Server Room with 3U occupied out of 12U.](screenshots/training-rack-search.png)

*The card counts the switch and three accessories. The vertical power distribution unit (PDU) uses the side rail, so only three numbered positions are occupied.*

Open the rack and choose **Front** in **Rack View**.

![Front of Training Rack with the switch at U9, the shelf at U6 and both Download PDF buttons.](screenshots/rack-counts-front.png)

*The front shows one device and one horizontal accessory. The switch and shelf use 2U, leaving 10U free.*

Choose **Rear**. Check the rack name and face before reading the positions.

![Rear of Training Rack with a patch panel at U10 and a PDU on the right rail.](screenshots/rack-counts-rear.png)

*The patch panel is the only horizontal accessory on the rear. It uses 1U, leaving 11U free. The vertical PDU uses no numbered position. Either Download PDF button saves both faces.*

**Overview → Capacity** counts the two faces separately. Together they use 3 of 24 positions in this example. If both faces used the same three numbered positions, Capacity would count six and the card would still count three. Both figures depend on the records you can see.

## Choose How The Device Is Installed

- **Rack Mounted** gives a Device its own rack position. A new NAS starts at **Unknown** unless you start from a rack position, choose a placement or select a [model with one verified placement](Devices.md#check-model-specifications-offline). A known **U Height** describes the equipment. Check the actual rack, **Face** and **Start U** before saving. Choose **Rack Mounted** when it reflects the actual installation, then check the enclosure, face and free rack units before recording a position.
- **Free Standing** is the current label for the old **Desktop** placement. **On A Desk** and **Under A Desk** are separate choices. None of these gives a Device a rack position or a shelf association.
- **On A Shelf** works for equipment on a standalone shelf or an existing rack shelf. A Device linked to a rack shelf takes its displayed rack, face and U position from the shelf. It does not take up a separate position on the rack diagram.

<a id="shared-location-area"></a>

## Shared Location

When adding or editing a Rack with Racks Edit, choose **Location (Optional)** from the shared list. If a long name is shortened, open the list to check the full Location. In a searchable list, enter part of the name to find it. To create a new name, choose **Add Location**, enter **New Location** and save the Rack. The new name is saved with the Rack. Cancelling before saving leaves the list unchanged.

If the new name is blank or already exists, correct the message beside New Location or select an existing location. **Location** is optional. A previously unrecorded Rack location is not filled in automatically. Existing Rack-only location names are included without rewriting them.

If adding a Rack from a Device, the Device's selected location is preselected; check it rather than entering it again. A saved Rack remains saved if you later cancel the Device editor. Renaming a location across Devices and Racks requires the relevant Edit permissions; locations in use cannot be deleted. See [Shared Locations](Devices.md#shared-locations). If the Rack location has changed since opening its editor, reopen the editor before saving.

## Worked Example: Create A Training Rack

In a different installation, imagine a 12U *Training Rack*, 600 mm wide and 600 mm deep, in *Training Equipment Room*. Replace these values with actual measurements.

1. In **Network Racks**, select **Add Rack**. The heading is **Add Network Rack**.
2. Enter **Rack Name**. Optionally choose **Location (Optional)** from the shared Devices and Network Racks list, or select **Add Location** and enter **New Location**. Search existing racks first to avoid recording the same enclosure twice.
3. Choose **Rack Type**: Floor-standing cabinet, Wall-mounted cabinet, Open-frame 2-post, Open-frame 4-post or Wall-mounted network enclosure.
4. Choose **Height (U)**. Presets are 6, 9, 12, 18, 24, 42 and 48U; select **Custom…** for another whole height from 1 to 100U.
5. Enter **Width (mm)** and **Depth (mm)** as positive whole millimetres from 1 to 10,000. Do not enter decimal dimensions or a description in these fields.
6. Select **Save Rack**, reopen the rack and check the empty elevation and specifications. **Cancel** abandons the unsaved form. When entries prevent saving, the form keeps your draft, identifies each affected field or related placement group and focuses the first invalid visible control.

Creating a Rack from a Device draft saves that enclosure independently. Cancelling the Device form leaves the saved Rack in place. The Rack’s **Location** uses the shared list. Saving the Rack also records a new name entered in its form. Cancelling the Rack form leaves the list unchanged.

Equipment mounted directly in the rack shows its current **Location** as read-only. If the rack moves, edit its **Location** here and save. With access to both sections, use the [Location filter in Device Inventory](Devices.md#shared-locations) to check the new room. In Devices, the room count includes virtual machines on eligible mounted hosts. A virtual machine takes no rack space. A blank rack room appears as **Unknown**. Moving equipment between racks changes the room it shows. The earlier independent value and historical events are preserved. A shelf association still allows independent Location selection.

![Add Network Rack with its configuration fields visible.](screenshots/add-network-rack.png)

*Check the height and location against the enclosure before saving.*

## Place An Existing Rack-Mounted Device

1. Use [Devices](Devices.md) to record the real physical Device first. It must support and be configured as **Rack Mounted**. Its recorded U height must reflect the actual item. Virtual machines are located through their host and cannot be mounted independently.
2. Open the intended rack's **Rack View**, choose **Front** or **Rear**, then select an empty U position. The heading is **Place Device / Horizontal Accessory at U[number]**.
3. Set **Placement Type → Device** and choose the existing **Device**. New placement lists eligible unmounted Devices or Devices already in this rack; a Device mounted in another rack is not offered as a second copy.
4. Check **Rack Face**, **Start U** and **Height (U)**. For a Device, height is taken from the saved record and is read-only in this placement form. Change an incorrect recorded height using its authorised Device workflow first.
5. Choose a free start span. Options are recalculated for the Device height and face. If none fits, the form reports **No available positions for this device on the selected face. Choose another face or device.** Do not reduce the recorded height merely to force a fit.
6. Select **Place Equipment**. Reopen Rack View and Device Details → Location to check the recorded face/U span. Check that **Location** follows the rack. An independent room recorded before mounting stays on file.

For example, a 1U *training-switch-01* at Front U10 occupies U10 alone. A 2U *training-host-01* at Front U7 occupies U7–U8. A horizontal patch panel cannot overlap those units on Front; Rear positions are recorded independently. **Cancel** leaves the saved Device and rack unchanged.

Caffoot Lite checks your permission to place the Device and checks the saved record again. An active edit, a changed record or an overlap, even with hidden equipment, prevents the move. If the move saves but the screen fails to refresh, reload and check the position before trying again.

![The placement dialogue for a device in the rack.](screenshots/rack-device-placement.png)

*Check the chosen face, height and starting unit before confirming.*

![Horizontal accessory placement with a rejected field highlighted.](screenshots/rack-accessory-feedback.png)

*Review the placement error and correct the draft before trying again.*

## Change A Rack Placement

When placing from a rack slot or editing a Device, shelf or accessory, the current **Start U** is retained only if it remains available for the selected equipment, height, face or rail. If the position is occupied or no longer fits, the editor asks you to choose another available position; it does not select an alternative automatically.

If no suitable position is available, change the face, rail or height as appropriate, or cancel. A rejected save leaves the form open and the saved placement unchanged.

For new Racks or a change to an existing Rack’s height, enter a whole number from **1 to 100 U**. An unrelated edit does not rewrite the height on an older record.

![Place Horizontal Accessory with the shelf settings.](screenshots/rack-shelf-placement.png)

*Check the shelf position and size before placing a device on it.*

## Move Or Remove A Device From A Rack

Check the destination and the physical cables first. Some older placements are unavailable after removal. Avoid unmounting an item just to move it.

- **Change position on the same rack** — in **Rack View**, use the mounted item’s **Edit placement** action. Choose a face and start position. Select **Mount Device** or **Cancel**.
- **Drag to a free position** — check the highlighted target and the U number beside the pointer before dropping. The drop saves immediately. An invalid position leaves the original in place.
- **Move to another rack** — with Devices Edit and Racks Edit, open **Device Details → Edit Device → General → Placement & Location**. Choose the rack, face, start U and height. Select **Save Device**.

When **Review Connections** appears, compare **Current Rack** and **Destination Rack**. Check every network and power connection. Choose **Confirm Move** to keep the links with the equipment, or cancel to keep the current placement. Verify the saved position and actual location separately.

### Remove A Device From Its Position

Check the Device name first. The ordinary **Remove from rack** action clears the placement immediately when permitted. The independent Location becomes available again. Check it after removal. Address and custody stay unchanged. You still need to move the physical equipment separately.

After removal, the recorded placement depends on the Device:

| Device | Placement Recorded |
| --- | --- |
| Historical directly mounted Laptop or Tablet | **Not Applicable**. The ordinary portable Device form still has no placement selector. |
| Historical directly mounted IP Camera or IP Phone | **Unknown** for a camera or an unclassified or Desktop phone. **Not Applicable** for a Mobile phone. Check the actual placement in Devices. You cannot assign another rack or shelf. |
| Historical directly mounted Printer or Scanner | **Unknown**, or **Not Applicable** for Handheld. A new direct rack placement is not available. |
| Vertical PDU Device | **Unknown**. Use the separate **Unmount Device** confirmation described below. |
| Drive Array, Environmental Sensor, Media Converter, Modem, NVR, PoE Injector, Print Server, Tape Drive or VoIP Gateway | **Unknown**. Check the actual placement in Devices. |
| Other ordinary rack-mounted Device | **Unknown**. Choose the actual placement in Devices once you know it. |

If removal is rejected by placement validation or a protected relationship, keep the record and use the Device editor to choose a valid type-appropriate non-Rack placement with the required permissions. A Retired status alone does not unmount a Device. Do not delete or duplicate equipment to bypass placement validation.

If a submitted placement cannot be confirmed, check the saved Device or its history before trying again. A confirmed placement remains saved even if the inventory cannot refresh. Moving to another Rack view or opening another editor does not cancel a submitted move; the result does not replace the new view or draft.

## Add And Maintain Horizontal Accessories

1. Select a free U position on the intended face. In **Place Device / Horizontal Accessory at U…**, set **Placement Type → Horizontal Accessory**.
2. Choose **Horizontal Accessory Type**: Blanking plate, Patch panel, Brush panel, Cable manager, Rack shelf, Horizontal rack PDU, Ventilation panel, Fan tray or Environmental sensor (rack-mounted).
3. Enter an **Accessory Name** where useful, for example *Training Patch Panel*. Check **Rack Face**, **Start U** and **Height (U)**. For a new height, enter a whole number from 1 to 12 U that fits the available space.
4. For a new patch panel, choose 12, 24 or 48 under **Patch Panel Ports**. Record its cable connections separately.
5. Select **Place Equipment**, then reopen the elevation and equipment list. Cancel saves nothing. A rejection for a collision or invalid height or port count leaves the previous inventory unchanged. If the connection drops before you get a result, check the saved record or its history before trying again.
6. Open an existing accessory to use **Edit Horizontal Accessory Placement**. Review its type, Name, Face, Start U, Height and any port count, then **Save Changes**. Use **Cancel**, the header close button or Escape to leave the editor. For changed fields, **Keep Editing** retains the draft; **Discard Changes** leaves the saved placement unchanged.
7. Dragging a supported horizontal accessory to a valid new position saves immediately on drop, subject to the same collision checks. Devices resting on a shelf derive its current position; they do not acquire separate U slots when the shelf moves.

An older accessory can have a different saved height or port count. To rename it, leave those values as shown. For example, a 16-port panel keeps all 16 ports. If you change the count, choose 12, 24 or 48. Check the [cable schedule](#prepare-a-cable-schedule) first. You cannot remove a port that still has a connection. After saving a new value, the previous exception is no longer available.

![Place Device / Horizontal Accessory with a horizontal accessory selected.](screenshots/place-horizontal-accessory.png)

*Check the face, starting unit and height against both elevations.*

<a id="read-and-use-the-vertical-rails"></a>

<a id="add-and-maintain-vertical-0u-accessories"></a>

## Add And Maintain Vertical Accessories

Choose **Front** or **Rear** for the selected rack; U1 is at the bottom. Each side rail has a boundary aligned with every central U position. A vertical accessory uses its rail, not the central U positions. The marks show recorded height, not physical fit. At viewport widths of 360 px or less, the header wraps to keep its action button in view. On a narrow screen, scroll the elevation to inspect other heights.

1. In **Rack View**, choose the intended face. Use the left or right side's **Add Vertical Accessory** control; these accessories are not added through the central horizontal placement dialogue.
2. In **Add Vertical Accessory**, choose **Vertical PDU** or **Vertical Cable Manager** as the **Vertical Accessory Type** and enter a useful **Name**.
   - For **Vertical PDU**, **Number Of Power Outlets (Optional)** accepts a positive whole number. Leave it blank if the count is unknown. The field is not shown for a **Vertical Cable Manager**. If the PDU already has a Device record, use its Device editor instead.
3. The form opens directly with the selected **Face** and **Side**. Check those values, then set **Vertical Span (U)** and choose an available **Start U**. Left/right is as viewed from that face, not from the opposite face.
4. Select **Place Accessory** and check the correct rail. A vertical item can span up to the rack height and must fit within it. Another vertical item cannot overlap it on the same face and rail. It does not consume central U positions.
5. Open an existing rail item to edit it and select **Save Changes**, or drag it to an available position on the intended rail using the preview. To remove an outlet count, clear the field and save. Invalid span/collision rejects the change. **Cancel** in the editor preserves saved values. If the draft changed, choose whether to keep editing or discard it.

For example, open the rear-right control and record **Training Rear PDU** with 12 outlets and a span of 12U starting at U1. This gives the accessory U1–U12 on the side rail without using any central positions. The count is an inventory detail, not power monitoring; check physical fit and power suitability separately.

![Add Vertical Accessory with the side and rail controls.](screenshots/add-vertical-accessory.png)

*Check the side and available rail space before adding the accessory.*

## Place A Vertical PDU Device

If the PDU already has a Device record, use that record. Choose **Add Vertical Accessory** only for a separate item you track as a simple accessory. Recording the same power distribution unit (PDU) both ways would count it twice.

**To mount the Device, change its orientation or move it to another rack**, you need **Devices Edit** and **Racks Edit** with both features enabled.

1. In **Devices**, edit the PDU’s mounting configuration. Choose **Rack Mounted**, vertical orientation and the rack.
2. Check the face, side, start position and vertical span. Stand facing the selected face to work out left and right. The whole span must fit without overlapping another item on that rail.
3. Select **Save Device**. Check the elevation and **Device Details → Location**. The PDU uses the side rail and leaves the central U positions free.

**To adjust a PDU on the same rack**, you need **Racks Edit** and **Devices Read**.

1. In **Rack View**, select the mounted PDU on its side rail. Check the **PDU Device** in **Place Existing PDU Device**.
2. Check **Face**, **Side Rail (Viewed From Face)**, **Vertical Span (U)** and **Start U**. For example, a span of 8 starting at U2 ends at U9.
3. Select **Save Placement**. Check the PDU on the selected face of the elevation. To leave the saved position alone, select **Cancel** and discard the draft if prompted.

If the position is rejected, check the current rack and Device records before trying again. If the Device is no longer eligible, reopen the placement review.

To remove the placement, choose **Unmount Device** and review the confirmation. Confirming sets the placement to **Unknown** and clears the rail position. You keep the Device, its orientation and its independent Location.

## Record A Device On A Rack Shelf

For [shelf placement](Devices.md#place-equipment-on-a-rack-shelf), use the Device editor. To abandon an unsaved Device change, leave the editor and discard changes if prompted.

Existing shelf links stay in place and now display **On A Shelf**. Legacy **Tabletop / Shelf Mounted** records without a shelf link keep their original wording until deliberately changed; they are not silently assigned to a shelf.

For an existing shelf-linked Laptop or Tablet, use [Recorded Rack Shelf in the Device editor](Devices.md#laptops-and-tablets) with Devices Edit and Racks Edit. To detach only that Device, select **Remove From Shelf** and **Save Device**. This records **Not Applicable** without retiring the Device or removing the shelf. To remove the shelf itself, use [Remove A Shelf That Holds Devices](#remove-a-shelf-that-holds-devices) instead.

## Record Equipment Resting On A Shelf

Follow [Place Equipment On A Rack Shelf in Devices](Devices.md#place-equipment-on-a-rack-shelf) to choose or create a shelf and check the saved position. A shelf you save separately remains in the rack if you cancel the Device draft.

### Remove A Shelf That Holds Devices

Check [Device Types And Placement Defaults](Devices.md#device-types-and-placement-defaults) before moving equipment. Only types offering **On A Shelf** can take a new shelf placement.

An IP Intercom, IP Camera, IP Phone or Handheld scanner cannot be reassigned to another shelf. If the equipment remains in use, review its classification and available placement choices in Devices. Confirm release only if you intend to remove the link, then save. Cancel to keep the existing association. Reopen the shelf review after checking that the old link has cleared.

1. Open the shelf's accessory editor and choose **Remove Accessory**. With linked Devices, this opens **Remove Rack Shelf**, not the ordinary accessory deletion confirmation.
2. With both Edit grants, review every linked Device. Choose an existing replacement shelf (including one in another rack), or **Retired**, marked **Clear Active Rack And Shelf** for each.
3. If a real replacement is missing, choose **Rack For Replacement Shelf**, then **+ Add Rack Shelf**. Its separate successful save remains even if you cancel the removal review.
4. Select **Confirm Shelf Removal**. If you missed a Device, the form takes you to it and keeps the other choices.
5. If **Review Connections** opens, check the racks and the network and power cables for the Device shown. Select **Confirm Move** for each connected Device moving to another rack. **Cancel** stops the whole removal and keeps your choices for review.
6. Reopen the destination racks and Device Details. Check the new positions and follow the cables on site. Moving equipment keeps its recorded connections.

Caffoot Lite saves all the moves and retirements together with the shelf removal. If you cancel, the original shelf and its Devices stay in place. Any replacement shelf you saved separately remains available.

Retiring a Device clears its active placement and keeps its history. Record a physical stock return or write-off separately.

Before removing the shelf, Caffoot Lite checks the preview against the current shelf, every linked Device and its proposed destination. It also checks that you still have permission and that no active edit conflicts.

If a record has changed or another person is editing it, nothing is removed or moved. Resolve the reported problem and open the review again. Do not delete the rack to bypass the check.

![Remove Rack Shelf with the devices resting on Printer Shelf.](screenshots/rack-shelf-removal-review.png)

*Review every affected device before confirming removal.*

## Edit A Rack Or Correct Its Specifications

1. Open **Rack Settings → Edit Rack** to change the recorded name or shared **Location (Optional)**. Physical fields are locked in this ordinary editor. Select **Save Rack**, or Cancel to retain prior values.
2. If the physical specifications were recorded incorrectly, choose **Rack Settings → Correct Rack Specifications**. Check the actual enclosure before changing its type, Height, Width or Depth.
3. Select **Review Correction**. Read **Confirm Rack Specification Correction**: mounted equipment will not be moved. **Cancel** leaves the saved specifications unchanged; **Confirm Correction** saves an eligible correction.
4. Reopen Rack Settings and both faces to verify the result. The rack cannot be shortened below any Device or accessory span, including vertical accessories. Validation failure preserves the prior record.

Correcting a measurement is different from recording a physically replaced enclosure or moving equipment. It does not transfer Devices automatically and does not override collision, type or relationship safeguards.

![Correct Rack Specifications showing the proposed correction for review.](screenshots/rack-specification-review.png)

*Review the physical changes and their effect on mounted equipment before confirming.*

<a id="remove-an-independent-accessory"></a>

## Remove An Accessory Or Empty Rack

Check any [documented connections](Devices.md#connect-a-device) first. Resolve links before removing equipment. You need Racks Edit and permission to change each affected record.

1. Check the accessory name, rack, face and position. If a shelf holds Devices, use the [separate shelf removal review](#remove-a-shelf-that-holds-devices).
2. Open the accessory on the elevation or side rail in **Rack View**, or choose **Edit** beside it in **Equipment**. Choose **Remove Accessory** in the editor. For an unlinked horizontal accessory, you can also choose **Remove from rack** (×) directly on the elevation.
3. In **Remove Rack Accessory?**, check the name. **Keep Accessory** has focus first. **Tab** and **Shift+Tab** move between the two actions. On narrow screens the buttons may appear one above the other.
   - To cancel, choose **Keep Accessory** or press **Escape**. Focus returns to the control you used to open the confirmation.
   - To confirm, choose **Remove Accessory**. If you have unsaved changes, choose **Keep Editing** to keep the accessory and your draft, or **Discard Changes** to continue with removal. Caffoot Lite removes only the named accessory from the inventory. You still need to remove the physical equipment separately if required.
4. To delete a rack, first move or unmount every linked Device, including shelf-associated equipment, and remove or relocate its accessories and rails. A rack with any remaining relationship is protected, including occupants hidden from your account.
5. In **Rack Settings**, choose **Delete Rack**. Read **Delete empty rack [name]? This cannot be undone.** Cancel retains it; confirm removes only an eligible empty rack.
6. Check the inventory afterwards. A rejected deletion keeps the saved record. If someone changed the accessory, reopen it and check the latest details before trying again. If the connection drops before the result, refresh and check whether the accessory is still present before retrying.

<a id="print-or-save-a-pdf"></a>

## Download A Rack PDF

You need Racks Read. The file reflects the saved data visible to your account. It can include equipment names, rooms and positions. If you cannot see Devices, both elevations mark availability as provisional. Keep the file and any paper copies secure.

1. Open **IT → Network Racks → Rack Inventory**. Select the rack. Check its name and location.
2. Choose **Download PDF** beside **Viewing Rack** or in **Rack Capacity & Details**. The browser downloads the file directly.
3. Open the saved PDF from your downloads. Check the rack name, location, front and rear elevations, numbered units and vertical accessories. Check both rails before fitting a PDU.
4. For a paper copy, print the downloaded file from your PDF reader.

![Rack A with Download PDF beside Viewing Rack and below the capacity figures](screenshots/connected-rack-download.png)

*Either Download PDF button gives you both faces, even when only the front is on screen.*

### Prepare A Cable Schedule

Edit the patch panel to record up to two cables per numbered port. Select a port on the 24 or 48 port drawing, or choose **Network Connection** and select a port from the list. Choose the other equipment and an available port. If a Device has used all its [recorded ports](Devices.md#connect-a-device), check its existing connections. **Save** records the cable at both ends and in **Topology**. A second cable on the same panel port completes the path. Edit a horizontal or vertical PDU to record its outlets and supply. Save a new accessory or a new port before connecting it. You need Racks Edit and, for a Device or wall socket, Devices Edit.

![Patch panel Port 12 listed with a cable to Switch 1 Port 5 and another to Server Port 1](screenshots/patch-panel-two-connections.png)

*Port 12 has both cables recorded. A third cable cannot be added to that port.*

In **Power Connection**, choose the **Power Source** and the supplying equipment. Open **Outlet**. If a search box appears, type the number and [choose the matching outlet](Devices.md#choose-from-a-searchable-list). An outlet already in use may not appear. Check the existing cable rather than selecting a different outlet. Leave an unknown number as **Not Recorded**.

![Outlet 12 in the search results for Workshop PDU above the vertical accessory editor](screenshots/find-rack-supply-outlet.png)

*Choose Outlet 12 and check that it appears beside the PDU when the list closes.*

For a wall supply, select **Wall Socket**. The rack’s saved **Location** appears automatically. Choose the socket’s Location if it differs or you see **Select Location**. Select an existing reference, leave an unknown reference blank or type a new one. **Save** adds any new socket and the cable together.

Choose **Save** in **Power Connection** or **Network Connection** to record the cable and any new socket together. Choose **Cancel** to leave both unchanged. **Save Changes** is for separate edits to the accessory. Discarding those edits keeps the saved connection.

Check the supplying outlet and the [Topology Connection List](Devices.md#prepare-the-installation-list). If a save fails, check the connection at both ends before trying again.

<a id="if-something-looks-wrong"></a>

## Protected Relationships And Troubleshooting

| Problem | What To Check |
| --- | --- |
| Rack navigation missing | Network Racks switch, Racks Read, session and MFA |
| Device is not offered | Devices enabled/readable, physical supported Rack Mounted type, recorded U height and whether it is already mounted elsewhere |
| Many free U but no valid start | Need consecutive space on the chosen face, for the entire height; check hidden occupants and horizontal accessories |
| Cannot drag or place | Racks Read allows inspection; Racks Edit permits placement. Device actions also require the enabled Devices feature |
| Device editor cannot move equipment | Devices Edit alone is insufficient; Racks Edit and enabled Network Racks are also required |
| Move rejected while a colleague edits | Finish/cancel or wait for expiry of the Device reservation, then refresh and reopen; do not force a move based on earlier equipment details |
| Shelf missing or removal blocked | Real shelf in the selected rack, both Edit grants, explicit choice for every Device, current preview/revisions and no active affected Device edit, including your other window |
| Rack cannot shrink or delete | Check Devices, shelves and accessories on both faces and 0U rails, including hidden relationships |
| Mounted Device shows the wrong room | Check the rack assignment first. With Racks Edit, correct the room on the rack. If the Device is on a shelf, check its independent Location instead. |
| Feature switched off | Saved racks, accessories, Device placement and Location Area are retained. Re-enable deliberately; do not recreate hidden inventory |
| Save succeeded but view did not refresh | Reload and inspect the saved record before repeating the action |

With Network Racks off, existing mounted/shelf-linked Devices protect their mount type, Rack, U span, face, shelf reference and Location Area during unrelated edits. Ordinary eligible Device edits remain possible. See [Rack preservation](Optional-Features-and-Link-To-IPAM.md#preserve-devices-when-network-racks-is-off). An unavailable Rack is not a deleted Rack.

Related: [Devices](Devices.md), [IPAM](IPAM.md), [Optional Features](Optional-Features-and-Link-To-IPAM.md), [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).

<a id="v221-appearance-and-accessory-removal"></a>

<a id="what-changes"></a>

<a id="existing-v221-behaviour"></a>

<a id="before-you-start"></a>

## Appearance And Accessory Removal

Use the current [vertical rail instructions](#add-and-maintain-vertical-0u-accessories), [removal steps](#remove-an-accessory-or-empty-rack) and [prerequisites](#before-you-start-features-and-permissions). The [v2.2.2 Rack guide](../v2.2.2/Racks.md#appearance-and-accessory-removal) retains earlier test evidence for [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525) and [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526).

<a id="network-racks--v221-unreleased-corrections"></a>
