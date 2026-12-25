# Network Racks: Enclosures, Elevations And Equipment Placement

<a id="network-racks--enclosures-elevations-and-equipment-placement"></a>

[← Guide Index](README.md)

[Find space in a rack](#find-a-rack-and-read-capacity) · [Create a training rack](#worked-example-create-a-training-rack) · [Place a Device](#place-an-existing-rack-mounted-device) · [Adjust a vertical PDU](#place-a-vertical-pdu-device)

If you’re already adding a Device, you can [create its rack and return to the draft](Devices.md#create-a-rack-without-losing-your-device-draft).

## What Network Racks Records

Use Network Racks to document enclosures, their physical specifications, accessories and recorded equipment positions. A **rack elevation** is a diagram of the equipment at each height. One **U** is one standard rack unit of vertical space. **Start U** is the lowest numbered unit occupied by an item; a 2U item starting at U5 occupies U5–U6. U1 is at the bottom of the diagram.

The application records front and rear faces independently. Horizontal accessories occupy central U positions. **Vertical 0U** accessories run on a left/right side rail and do not consume central U slots, although their vertical span is recorded. A Device resting on a **Rack shelf** uses that shelf’s position without taking up another rack unit.

This is saved inventory, not live monitoring, automatic discovery, electrical load calculation, a cable connectivity map or a guarantee of physical fit. Measure depth, width, airflow and mounting requirements yourself. Diagram capacity does not prove safe weight, electrical capacity or clearance.

## Before You Start: Features And Permissions

An administrator enables **Network Racks** through [Optional Features](Optional-Features-and-Link-To-IPAM.md). Your account must meet its MFA requirements and have the appropriate section access.

| Task | Required Access |
| --- | --- |
| Read racks, elevations and accessory records | Network Racks enabled and Racks Read |
| Create/edit racks and independent accessories; correct recorded specifications | Racks Edit |
| Place, move or unmount an existing eligible Device through Rack controls | Racks Edit, with Devices enabled and readable to select/inspect that Device; this does not grant general Devices Edit |
| Create/edit a Device and its Rack/shelf association through its Device form | Devices Edit and Racks Edit, both features enabled |
| Remove a shelf holding Devices using reassignment/retirement review | Both Devices Edit and Racks Edit, both features enabled |

Read-only users can inspect elevations without movement controls. Occupied items and empty units retain their display, while drag, placement and edit controls are unavailable. If Devices access is unavailable, Device-derived occupants, counts and names may be absent from the Rack view; an apparently empty position is not proof that it is free. Server validation still checks retained records. Do not create replacement Devices or accessories to explain hidden information.

Network Racks can be used without IPAM, or independently for enclosure/accessory records without Devices. A Rack permission cannot override a disabled feature. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).

## Find A Rack And Read Capacity

1. Open **IT → Network Racks**. **Overview** summarises your recorded racks. Its **Capacity**, **Equipment** and **Locations & Types** views offer different summaries. **Not Recorded** in **Locations & Types** means a rack has no saved location or type. A missing location also reads **Not Recorded** in **Rack View** and **Rack Settings**.
2. Open **Rack Inventory** and use **Search Racks** to find a name or recorded room. Select the matching rack card to open it. Clear the search if no racks match before adding another enclosure.
3. Check the name, room, type, height and dimensions. Use **Viewing Rack** to select another enclosure or **Back To Rack Inventory** to return.
4. Select **Rack View**, **Equipment** or **Rack Settings**. In Rack View choose **Front** or **Rear** and scroll the elevation. Use the equipment list to identify the item before moving it.
5. Read **Available U Positions** for uninterrupted ranges on the selected face, and **Other Side** for opposite-face equipment. Total free units can be spread into several gaps; a 4U item needs four consecutive units on one face.
6. Use **Rack Accessories** from the section's main tabs to browse accessories in their owning rack, including vertical 0U items.

If the entire rack fits on your screen, you can see it without scrolling inside the drawing. For taller racks or smaller screens, scroll within the drawing to reach all rack positions, then scroll the page to reach the other controls. All positions keep the same scale.

Focus the elevation and use the keyboard to reach lower units, including **U1**. Scroll cues reflect the actual rendered overflow and update after resizing. During a drag, keep the pointer near the visible top or bottom edge to scroll the elevation. If the page is partly scrolled, use the part of the elevation visible on screen. Re-rendering keeps the elevation's scroll position within its current limits. Existing placement validation still rejects collisions and out-of-range positions; an expanded view does not create more rack capacity or change saved placements.

![Full front elevation for a fictional 18U rack, with capacity and available positions.](screenshots/rack-front-elevation.png)

*The empty Fictional 18U Cabinet shows all 18 positions. On a shorter screen, scroll within the elevation to reach the lower units.*

**Rack Inventory** utilisation counts each numbered U once across both faces. **Overview → Capacity** combined face utilisation counts front and rear separately. For example, if both faces use the same three positions, the card counts three numbered U and the combined figure counts six face-U. Vertical rails do not consume central U. These are inventory estimates using the records available to the view.

Open **Training Rack** in the **Server Room** with Racks Read and Devices Read. Compare the card with both faces of this 12U rack. The switch, shelf and patch panel use three different positions.

![Read-only Rack Inventory showing Training Rack in the Server Room, 12U, 3U occupied, one Device and three accessories.](screenshots/training-rack-inventory.png)

*U6, U9 and U10 account for 3 of 12 numbered U (25%). The card counts one Device and three accessories, including the vertical PDU.*

![Training Rack Front in the Server Room with the shelf at U6 and switch at U9, 2U used and 10U free.](screenshots/training-rack-front.png)

*On the front, the shelf at U6 and switch at U9 use 2U. The other 10U are free.*

![Training Rack Rear with the patch panel at U10 and a right-hand 0U PDU, 1U used and 11U free.](screenshots/training-rack-rear.png)

*On the rear, the patch panel at U10 uses 1U, leaving 11U free. The right-hand 0U PDU uses no numbered position. Together the two faces use 3 of 24 face-U (12.5%).*

## Choose How The Device Is Installed

- **Rack Mounted** gives a Device its own rack position. A new NAS starts at **Unknown** in **Add Device** unless you deliberately select a placement or start from a rack position. Choose **Rack Mounted** when it reflects the actual installation, then check the enclosure, face and free rack units before recording a position.
- **Free Standing** is the current label for the old **Desktop** placement. **On A Desk** and **Under A Desk** are separate choices. None of these gives a Device a rack position or a shelf association.
- **On A Shelf** works for equipment on a standalone shelf or an existing rack shelf. A Device linked to a rack shelf takes its displayed rack, face and U position from the shelf. It does not take up a separate position on the rack diagram.

<a id="shared-location-area"></a>

## Shared Location

When adding or editing a Rack with Racks Edit, choose **Location (Optional)** from the shared list. To create a new name, choose **Add Location**, enter **New Location** and save the Rack. The new name is saved with the Rack; cancelling before saving does not create it. If the new name is blank or already exists, correct the message beside New Location or select an existing location. **Location** is optional. A previously unrecorded Rack location is not filled in automatically. Existing Rack-only location names are included without rewriting them.

If adding a Rack from a Device, the Device's selected location is preselected; check it rather than entering it again. A saved Rack remains saved if you later cancel the Device editor. Renaming a location across Devices and Racks requires the relevant Edit permissions; locations in use cannot be deleted. See [Shared Locations](Devices.md#shared-locations). If the Rack location has changed since opening its editor, reopen the editor before saving.

## Worked Example: Create A Training Rack

In a different installation, imagine a 12U *Training Rack*, 600 mm wide and 600 mm deep, in *Training Equipment Room*. Replace these values with actual measurements.

1. In **Network Racks**, select **Add Rack**. The heading is **Add Network Rack**.
2. Enter **Rack Name**. Optionally choose **Location (Optional)** from the shared Devices and Network Racks list, or select **Add Location** and enter **New Location**. Search existing racks first to avoid recording the same enclosure twice.
3. Choose **Rack Type**: Floor-standing cabinet, Wall-mounted cabinet, Open-frame 2-post, Open-frame 4-post or Wall-mounted network enclosure.
4. Choose **Height (U)**. Presets are 6, 9, 12, 18, 24, 42 and 48U; select **Custom…** for another whole height from 1 to 100U.
5. Enter **Width (mm)** and **Depth (mm)** as positive whole millimetres from 1 to 10,000. Do not enter decimal dimensions or a description in these fields.
6. Select **Save Rack**, reopen the rack and check the empty elevation and specifications. **Cancel** abandons the unsaved form. When entries prevent saving, the form keeps your draft, identifies each affected field or related placement group and focuses the first invalid visible control.

Creating a Rack from within a Device draft saves that enclosure independently. Returning to or cancelling the Device form does not undo the saved Rack. The Rack’s **Location** uses the shared list. Saving the Rack also records a new name entered in its form; cancelling the Rack form does not. A Rack can suggest a Location Area for a new Device, but moving an existing Device between racks does not overwrite its saved Location Area automatically.

![Add Network Rack showing a field error beside Rack Name, the optional Location and the default rack dimensions.](../v2.3.2/screenshots/racks/required-name-after.png)

*This form still shows the 42U default. Enter the name, select the room and change the height to 12U for the worked example. Check the dimensions before saving.*

## Place An Existing Rack-Mounted Device

1. Use [Devices](Devices.md) to record the real physical Device first. It must support and be configured as **Rack Mounted**. Its recorded U height must reflect the actual item. Virtual machines are located through their host and cannot be mounted independently.
2. Open the intended rack's **Rack View**, choose **Front** or **Rear**, then select an empty U position. The heading is **Place Device / Horizontal Accessory at U[number]**.
3. Set **Placement Type → Device** and choose the existing **Device**. New placement lists eligible unmounted Devices or Devices already in this rack; a Device mounted in another rack is not offered as a second copy.
4. Check **Rack Face**, **Start U** and **Height (U)**. For a Device, height is taken from the saved record and is read-only in this placement form. Change an incorrect recorded height using its authorised Device workflow first.
5. Choose a free start span. Options are recalculated for the Device height and face. If none fits, the form reports **No available positions for this device on the selected face. Choose another face or device.** Choose another face or eligible Device; do not reduce the recorded height merely to force a fit.
6. Select **Place Equipment**. Reopen Rack View and Device Details → Location to check the recorded face/U span. The Rack operation preserves the Device's existing Location Area.

For example, a 1U *training-switch-01* at Front U10 occupies U10 alone. A 2U *training-host-01* at Front U7 occupies U7–U8. A horizontal patch panel cannot overlap those units on Front; Rear positions are recorded independently. **Cancel** leaves the saved Device and rack unchanged.

Caffoot Lite checks that you can still edit the Device and that its record has not changed. If someone else is editing it, the record has changed or the new position overlaps equipment (including equipment you cannot see), the original placement is kept. If the move saves but the view cannot refresh, reload and check the saved position before trying again.

![Place Device / Horizontal Accessory with an existing Device, Front, Start U11 and the recorded 1U height.](screenshots/rack-device-placement.png)

*In the Server Room example, this draft selects Front U11 for Training Switch. The saved elevation shows it at U9. Its recorded height is 1U. Cancelling leaves the saved position unchanged.*

![Place Device / Horizontal Accessory showing a 12U, 24-port Patch Panel on the Front face, with the red warning beneath Start U.](../v2.3.3/screenshots/rack-patch-panel-no-position.png)

*A 12U Patch Panel cannot fit on the occupied Front face. Start U is unavailable; change the height or face, or cancel.*

## Change A Rack Placement

When placing from a rack slot or editing a Device, shelf or accessory, the current **Start U** is retained only if it remains available for the selected equipment, height, face or rail. If the position is occupied or no longer fits, the editor asks you to choose another available position; it does not select an alternative automatically. If no suitable position is available, change the face, rail or height as appropriate, or cancel. A rejected save leaves the form open and the saved placement unchanged.

For new Racks or a change to an existing Rack’s height, enter a whole number from **1 to 100 U**. An unrelated edit does not rewrite the height on an older record.

![Rack shelf editor showing a cleared Start U after the height increases, with red validation and a separate keyboard focus outline.](../v2.3.3/screenshots/rack-shelf-start-u-reselection.png)

*After the shelf height increases, the previous position no longer fits. Choose another Start U before saving, or cancel.*

## Move Or Remove A Device From A Rack

1. In Rack View, use the mounted item's **Edit placement** action to choose another offered face/start position and save with **Mount Device**. Check the result before making another change. Cancel leaves the prior position.
2. Alternatively drag a mounted Device to a new valid U position. Check the U position shown beside the pointer and the highlighted target before dropping. A drop is a save action; there is no later page-wide Save. Invalid or colliding targets are rejected with the original position retained.
3. For an eligible Device, use **Device Details → Edit Device → General → Placement & Location** with Devices Edit and Racks Edit to select the destination rack, face, start U and height, then **Save Device**. Check the actual location separately. Do not unmount as a shortcut: a historical placement may not be available again after removal.
4. **Remove from rack** clears the current placement immediately when permitted. Check the named Device before selecting it; the ordinary action has no separate confirmation. It preserves the Device and its Location Area. It does not release its IP, end custody or physically move equipment.

After removal, the recorded placement depends on the Device:

| Device | Placement Recorded |
| --- | --- |
| Historical directly mounted Laptop or Tablet | **Not Applicable**. The ordinary portable Device form still has no placement selector. |
| Historical directly mounted IP Camera or IP Phone | **Unknown** for a camera or an unclassified or Desktop phone. **Not Applicable** for a Mobile phone. Check the actual placement in Devices. You cannot assign another rack or shelf. |
| Historical directly mounted Printer or Scanner | **Unknown**, or **Not Applicable** for Handheld. A new direct rack placement is not available. |
| Vertical PDU Device | **Unknown**. Use the separate **Unmount Device** confirmation described below. |
| Drive Array, Environmental Sensor, Media Converter, Modem, NVR, PoE Injector, Print Server, Tape Drive or VoIP Gateway | **Unknown**. Check the actual placement in Devices. |
| Other ordinary rack-mounted Device | **Unknown**. Choose the actual placement in Devices once you know it. |

If removal is rejected by placement validation or a protected relationship, keep the record and use the Device editor to choose a valid type-appropriate non-Rack placement with the required permissions. A Retired status alone does not unmount a Device. Do not delete or duplicate equipment to bypass placement validation. If a submitted placement cannot be confirmed, check the saved Device or its history before trying again. A confirmed placement remains saved even if the inventory cannot refresh. Moving to another Rack view or opening another editor does not cancel a submitted move; the result does not replace the new view or draft.

## Add And Maintain Horizontal Accessories

1. Select a free U position on the intended face. In **Place Device / Horizontal Accessory at U…**, set **Placement Type → Horizontal Accessory**.
2. Choose **Horizontal Accessory Type**: Blanking plate, Patch panel, Brush panel, Cable manager, Rack shelf, Horizontal rack PDU, Ventilation panel, Fan tray or Environmental sensor (rack-mounted).
3. Enter an **Accessory Name** where useful, for example *Training Patch Panel*. Check **Rack Face**, **Start U** and **Height (U)**. Horizontal accessories support 1–12U, constrained by the actual rack height/free space.
4. For a Patch panel choose **Patch Panel Ports**: 12, 24 or 48. This is a recorded port count; it does not create cable connections or live port monitoring.
5. Select **Place Equipment**, then reopen the elevation and equipment list. Cancel saves nothing. A rejection for a collision or invalid height or port count leaves the previous inventory unchanged. If the connection drops before you get a result, check the saved record or its history before trying again.
6. Open an existing accessory to use **Edit Horizontal Accessory Placement**. Review its type, Name, Face, Start U, Height and any port count, then **Save Changes**. Use **Cancel**, the header close button or Escape to leave the editor. For changed fields, **Keep Editing** retains the draft; **Discard Changes** leaves the saved placement unchanged.
7. Dragging a supported horizontal accessory to a valid new position saves immediately on drop, subject to the same collision checks. Devices resting on a shelf derive its current position; they do not acquire separate U slots when the shelf moves.

![Horizontal Accessory draft showing a 24-port patch panel at Front U1 and a height of 1U.](screenshots/rack-patch-panel.png)

*This draft proposes a 1U patch panel at Front U1. The panel shown earlier at Rear U10 is a saved placement.*

<a id="read-and-use-the-vertical-rails"></a>

<a id="add-and-maintain-vertical-0u-accessories"></a>

## Add And Maintain Vertical Accessories

Choose **Front** or **Rear** for the selected rack; U1 is at the bottom. Each side rail has a boundary aligned with every central U position. A vertical accessory uses its rail, not the central U positions. The marks show recorded height, not physical fit. At viewport widths of 360 px or less, the header wraps to keep its action button in view. On a narrow screen, scroll the elevation to inspect other heights.

1. In **Rack View**, choose the intended face. Use the left or right side's **Add Vertical Accessory** control; these accessories are not added through the central horizontal placement dialogue.
2. In **Add Vertical Accessory**, choose **Vertical PDU** or **Vertical Cable Manager** as the **Vertical Accessory Type** and enter a useful **Name**. For **Vertical PDU**, **Number Of Power Outlets (Optional)** accepts a positive whole number. Leave it blank if the count is unknown. The field is not shown for a **Vertical Cable Manager**. If the PDU already has a Device record, use its Device editor instead.
3. The form opens directly with the selected **Face** and **Side**. Check those values, then set **Vertical Span (U)** and choose an available **Start U**. Left/right is as viewed from that face, not from the opposite face.
4. Select **Place Accessory** and check the correct rail. A vertical item can span up to the rack height and must fit within it. Another vertical item cannot overlap it on the same face and rail. It does not consume central U positions.
5. Open an existing rail item to edit it and select **Save Changes**, or drag it to an available position on the intended rail using the preview. To remove an outlet count, clear the field and save. Invalid span/collision rejects the change. **Cancel** in the editor preserves saved values. If the draft changed, choose whether to keep editing or discard it.

For example, open the rear-right control and record **Training Rear PDU** with 12 outlets and a span of 12U starting at U1. This gives the accessory U1–U12 on the side rail without using any central positions. The count is an inventory detail, not power monitoring; check physical fit and power suitability separately.

![Add Vertical Accessory showing Training Rear PDU with 12 outlets on the rear-right rail from U1 to U12.](screenshots/training-rear-pdu-placement.png)

*This example uses the 12U Training Rack in the Training Equipment Room. Check that the rear-right rail is free from U1 to U12 before choosing Place Accessory.*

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

To remove the placement, choose **Unmount Device** and review the confirmation. Confirming sets the placement to **Unknown** and clears the rail position. You keep the Device, its orientation and its Location Area.

![Front rack elevation with Training Rack PDU on the right side rail, beside the central positions and capacity panel.](../v2.3.2/screenshots/rack-front-right-vertical-pdu-device-desktop-light.png)

*On Rack A, a separate 42U rack, Training Rack PDU is a Device on the front-right rail from U2 to U9. The front has four Devices but only 3U occupied. The rail uses no central U.*

## Record A Device On A Rack Shelf

To place a Device on a rack shelf, follow [Record Equipment Resting On A Shelf](#record-equipment-resting-on-a-shelf). For a standalone shelf, leave **Rack (Optional)** empty. To abandon an unsaved Device change, leave the editor and discard changes if prompted.

Existing shelf links stay in place and now display **On A Shelf**. Legacy **Tabletop / Shelf Mounted** records without a shelf link keep their original wording until deliberately changed; they are not silently assigned to a shelf.

For an existing shelf-linked Laptop or Tablet, use [Recorded Rack Shelf in the Device editor](Devices.md#laptops-and-tablets) with Devices Edit and Racks Edit. To detach only that Device, select **Remove From Shelf** and **Save Device**. This records **Not Applicable** without retiring the Device or removing the shelf. To remove the shelf itself, use [Remove A Shelf That Holds Devices](#remove-a-shelf-that-holds-devices) instead.

See [Device Types And Placement Defaults](Devices.md#device-types-and-placement-defaults) and [the shelf procedures below](#record-equipment-resting-on-a-shelf).

## Record Equipment Resting On A Shelf

Use a shelf for supported physical **On A Shelf** equipment. An actual **Rack shelf** accessory must exist in the selected rack.

1. Open the Device's editor with Devices Edit and Racks Edit. On **General → Placement & Location**, choose **On A Shelf**.
2. Leave **Rack (Optional)** empty for equipment outside a rack. If choosing a rack, choose its existing shelf. A rack with no shelf cannot substitute for one.
3. Use **+ Add Rack Shelf** if you need to record a real missing shelf. Complete its existing Horizontal Accessory editor and **Place Accessory**. This saves the shelf immediately and returns you to the Device draft. Your original editing reservation remains in place, without extending its expiry. If that Device edit is no longer current, reopen its saved details before making further Device changes.
4. Select **Save Device**, then check **Details → Location**. The Device uses the shelf’s rack, face and U position. It does not occupy a separate position on the rack diagram.

A separately saved shelf remains if you cancel the Device draft. **Duplicate** can copy an eligible shelf association, but creates a separate Device identity; check actual equipment before saving. Read [Devices](Devices.md#shelves-and-recorded-software) for the complete Device-side context.

### Remove A Shelf That Holds Devices

Check [Device Types And Placement Defaults](Devices.md#device-types-and-placement-defaults) before moving equipment. Only types offering **On A Shelf** can take a new shelf placement. An IP Intercom, IP Camera, IP Phone or Handheld scanner cannot be reassigned to another shelf. If the equipment remains in use, review its classification and available placement choices in Devices. Confirm release only if you intend to remove the link, then save. Cancel to keep the existing association. Reopen the shelf review after checking that the old link has cleared.

1. Open the shelf's accessory editor and choose **Remove Accessory**. With linked Devices, this opens **Remove Rack Shelf**, not the ordinary accessory deletion confirmation.
2. With both Edit grants, review every linked Device. Choose an existing replacement shelf (including one in another rack), or **Retired**, marked **Clear Active Rack And Shelf** for each.
3. If a real replacement is missing, choose **Rack For Replacement Shelf**, then **+ Add Rack Shelf**. Its separate successful save remains even if you cancel the removal review.
4. Choose an action for each Device, then select **Confirm Shelf Removal**. If you miss a choice, the form takes you to that Device without clearing your other choices. Shelf deletion and the reviewed Device reassignment/retirement save together, or none do. Retirement retains the Device/history while clearing its active placement; it is not a physical stock return or write-off.
5. Reopen the destination racks and Device Details to verify the outcome. **Cancel** retains the old shelf and all linked Device associations, apart from any independently saved replacement shelf.

Before removing the shelf, Caffoot Lite checks the preview against the current shelf, every linked Device and its proposed destination. It also checks that you still have permission and that no active edit conflicts. If a record has changed or another person is editing it, nothing is removed or moved. Resolve the reported problem and open the review again. Do not delete the rack to bypass the check.

![Remove Rack Shelf review for training-printer-01 with reassignment to Training Rack Shelf U5 selected and Confirm Shelf Removal available.](../v2.2/screenshots/batch-7a/racks-shelf-removal-review.png)

*In the Training Equipment Room, training-printer-01 is on the front shelf at U3. Check the proposed move to the replacement shelf at U5 before confirming removal.*

## Edit A Rack Or Correct Its Specifications

1. Open **Rack Settings → Edit Rack** to change the recorded name or shared **Location (Optional)**. Physical fields are locked in this ordinary editor. Select **Save Rack**, or Cancel to retain prior values.
2. If the physical specifications were recorded incorrectly, choose **Rack Settings → Correct Rack Specifications**. Check the actual enclosure before changing its type, Height, Width or Depth.
3. Select **Review Correction**. Read **Confirm Rack Specification Correction**: mounted equipment will not be moved. **Cancel** leaves the saved specifications unchanged; **Confirm Correction** saves an eligible correction.
4. Reopen Rack Settings and both faces to verify the result. The rack cannot be shortened below any Device or accessory span, including vertical accessories. Validation failure preserves the prior record.

Correcting a measurement is different from recording a physically replaced enclosure or moving equipment. It does not transfer Devices automatically and does not override collision, type or relationship safeguards.

![Confirm Rack Specification Correction warning that mounted equipment will not be moved.](../v2.3.3/screenshots/rack-specification-correction-current.png)

*In this separate correction, the recorded width is 600 mm. Check the proposed 650 mm before confirming. Existing placements will stay in place.*

<a id="remove-an-independent-accessory"></a>

## Remove An Accessory Or Empty Rack

1. Check the accessory name, rack, face and position. If a shelf holds Devices, use the [separate shelf removal review](#remove-a-shelf-that-holds-devices).
2. Open the accessory on the elevation or side rail in **Rack View**, or choose **Edit** beside it in **Equipment**. Choose **Remove Accessory** in the editor. For an unlinked horizontal accessory, you can also choose **Remove from rack** (×) directly on the elevation.
3. In **Remove Rack Accessory?**, check the name. **Keep Accessory** has focus first. **Tab** and **Shift+Tab** move between the two actions. On narrow screens the buttons may appear one above the other.
   - To cancel, choose **Keep Accessory** or press **Escape**. Focus returns to the control you used to open the confirmation.
   - To confirm, choose **Remove Accessory**. If you have unsaved changes, choose **Keep Editing** to keep the accessory and your draft, or **Discard Changes** to continue with removal. Caffoot Lite removes only the named accessory from the inventory. You still need to remove the physical equipment separately if required.
4. To delete a rack, first move or unmount every linked Device, including shelf-associated equipment, and remove or relocate its accessories and rails. A rack with any remaining relationship is protected, including occupants hidden from your account.
5. In **Rack Settings**, choose **Delete Rack**. Read **Delete empty rack [name]? This cannot be undone.** Cancel retains it; confirm removes only an eligible empty rack.
6. Check the inventory afterwards. A rejected deletion keeps the saved record. If someone changed the accessory, reopen it and check the latest details before trying again. If the connection drops before the result, refresh and check whether the accessory is still present before retrying.

![Remove Rack Accessory? above the vertical accessory editor, with Keep Accessory focused and Remove Accessory beside it.](screenshots/training-rear-pdu-removal.png)

*The confirmation names Training Rear PDU. Choose Keep Accessory to return to the editor and check its saved position.*

![Edit Vertical Accessory showing the saved Training Rear PDU with 12 outlets, Rear, Right, U1–U12 and a vertical span of 12U.](screenshots/training-rear-pdu-editor.png)

*After cancelling removal, Training Rear PDU still spans U1 to U12 on the rear-right rail. It has 12 outlets and uses no central rack positions.*

![Remove Rack Accessory confirmation for Training Patch Panel at Front U1, with Keep Accessory focused.](screenshots/training-patch-panel-removal.png)

*Here the technician chose × on the horizontal Training Patch Panel at Front U1. Check the name in the confirmation. Keep Accessory leaves the panel in place.*

## Print Or Save A PDF

1. Open the intended rack and choose **Print / PDF**.
2. Allow the application's print window if the browser blocks it. The normal flow opens a separate printable view for front and rear elevations, capacity and side-rail equipment, then the browser print dialogue.
3. Choose the printer or the browser's PDF destination, check pagination and paper size, and print or save. Cancel the print dialogue to leave inventory unchanged.

Printed records reflect saved data visible to your account at that time. They may include equipment names, rooms and positions, so store/share them with appropriate care. Check the print preview before saving or printing, as page layout can vary by browser.

<a id="if-something-looks-wrong"></a>

## Protected Relationships And Troubleshooting

| Problem | What To Check |
| --- | --- |
| Rack navigation missing | Network Racks switch, Racks Read, session and MFA |
| Device is not offered | Devices enabled/readable, physical supported Rack Mounted type, recorded U height and whether it is already mounted elsewhere |
| Many free U but no valid start | Need consecutive space on the chosen face, for the entire height; check hidden occupants and horizontal accessories |
| Cannot drag or place | Racks Read allows inspection; Racks Edit permits placement. Device actions also require the enabled Devices feature |
| Device editor cannot move equipment | Devices Edit alone is insufficient; Racks Edit and enabled Network Racks are also required |
| Move rejected while a colleague edits | Finish/cancel or wait for expiry of the Device reservation, then refresh and reopen; do not force a stale move |
| Shelf missing or removal blocked | Real shelf in the selected rack, both Edit grants, explicit choice for every Device, current preview/revisions and no active affected Device edit, including your other window |
| Rack cannot shrink or delete | Check Devices, shelves and accessories on both faces and 0U rails, including hidden relationships |
| Device Location Area differs from rack room | Existing moves preserve descriptive Device location. Correct it separately with authorised Device editing |
| Feature switched off | Saved racks, accessories, Device placement and Location Area are retained. Re-enable deliberately; do not recreate hidden inventory |
| Save succeeded but view did not refresh | Reload and inspect the saved record before repeating the action |

With Network Racks off, existing mounted/shelf-linked Devices protect their mount type, Rack, U span, face, shelf reference and Location Area during unrelated edits. Ordinary eligible Device edits remain possible. See [Rack preservation](Optional-Features-and-Link-To-IPAM.md#preserve-devices-when-network-racks-is-off). An unavailable Rack is not a deleted Rack.

Related: [Devices](Devices.md), [IPAM](IPAM.md), [Optional Features](Optional-Features-and-Link-To-IPAM.md), [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).

<a id="v221-appearance-and-accessory-removal"></a>

<a id="what-changes"></a>

<a id="existing-v221-behaviour"></a>

<a id="before-you-start"></a>

## Appearance And Accessory Removal

Use the current [vertical rail instructions](#add-and-maintain-vertical-0u-accessories), [removal steps](#remove-an-accessory-or-empty-rack) and [prerequisites](#before-you-start-features-and-permissions). The [v2.2.2 Rack guide](../v2.2.2/Racks.md#appearance-and-accessory-removal) retains earlier test evidence for [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525) and [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526). See the [rail illustration](../v2.2.1/screenshots/rack-rails-candidate.png) for its historical appearance.

<a id="network-racks--v221-unreleased-corrections"></a>
