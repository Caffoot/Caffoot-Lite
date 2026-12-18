# Network Racks: Enclosures, Elevations And Equipment Placement

<a id="network-racks--enclosures-elevations-and-equipment-placement"></a>

[← Guide Index](README.md)

## What Network Racks Records

Use Network Racks to document enclosures, their physical specifications, accessories and recorded equipment positions. A **rack elevation** is a diagram of the equipment at each height. One **U** is one standard rack unit of vertical space. **Start U** is the lowest numbered unit occupied by an item; a 2U item starting at U5 occupies U5–U6. U1 is at the bottom of the diagram.

The application records front and rear faces independently. Horizontal accessories occupy central U positions. **Vertical 0U** accessories run on a left/right side rail and do not consume central U slots, although their vertical span is recorded. A Device resting on a **Rack shelf** references that actual accessory instead of acquiring its own U footprint.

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

1. Open **IT → Network Racks**. **Overview** describes the recorded estate. Its **Capacity**, **Equipment** and **Locations & Types** views offer different summaries. **Not Recorded** in **Locations & Types** means a rack has no saved location or type. A missing location also reads **Not Recorded** in **Rack View** and **Rack Settings**.
2. Open **Rack Inventory** and use **Search racks** to find a name or recorded room. Select the matching rack card to open it. Clear the search if no racks match before adding another enclosure.
3. Check the name, room, type, height and dimensions. Use **Viewing rack** to select another enclosure or **Back to Rack Inventory** to return.
4. Select **Rack View**, **Equipment** or **Rack Settings**. In Rack View choose **Front** or **Rear** and scroll the elevation. Use the equipment list to identify the item before moving it.
5. Read **Available U Positions** for uninterrupted ranges on the selected face, and **Other Side** for opposite-face equipment. Total free units can be spread into several gaps; a 4U item needs four consecutive units on one face.
6. Use **Rack Accessories** from the section's main tabs to browse accessories in their owning rack, including vertical 0U items.

The elevation grows naturally up to the available viewport height, leaving a small margin. A short cabinet that fits has no internal overflow. Taller cabinets keep one scrollable elevation region, while the surrounding page still scrolls to its controls. An 18U cabinet can fit on a larger desktop display; small screens may still need elevation scrolling. Each U retains its 40-pixel scale, and front/rear equipment and 0U side rails retain their proportions.

Focus the elevation and use the keyboard to reach lower units, including **U1**. Scroll cues reflect the actual rendered overflow and update after resizing. During a drag, keep the pointer near the visible top or bottom edge to scroll the elevation. If the page is partly scrolled, use the part of the elevation visible on screen. Re-rendering keeps the elevation's scroll position within its current limits. Existing placement validation still rejects collisions and out-of-range positions; an expanded view does not create more rack capacity or change saved placements.

![Full-page front rack elevation of a fictional 18U cabinet showing U18 through U1 alongside capacity and available-position controls.](../../../development-handovers/evidence/history-racks-poe/after-rack-18u-light-1440.png)

*Full-page view of an 18U cabinet. On a shorter screen, scroll within the elevation to reach the lower units.*

**Rack Inventory** utilisation counts each numbered U once across both faces. **Overview → Capacity** combined face utilisation counts front and rear separately. A 12U rack has 12 physical U and 24 face-U; 3U occupied at the same height on each face is 3 occupied numbered U in the inventory card and 6 occupied face-U in the combined figure. Vertical rails do not consume central U. These are inventory estimates using the records available to the view.

![Read-only Rack Inventory with Training Rack, its 12U height, Training Equipment Room, 5 occupied numbered U, two mounted Devices and four accessories.](../v2.2/screenshots/batch-7a/racks-inventory.png)

*Rack Inventory records enclosure dimensions and occupied numbered U across both faces.*

![Read-only Training Rack Front elevation showing training-switch-01 at U10, training-host-01 at U7–U8 and two shelves.](../v2.2/screenshots/batch-7a/racks-front-read-only.png)

*Front elevation under Racks Read: inspect saved equipment and capacity without placement or drag controls.*

![Read-only Training Rack Rear elevation with Training Patch Panel at U10 and Training Rear PDU on the right 0U rail.](../v2.2/screenshots/batch-7a/racks-rear-read-only.png)

*Rear elevation shows the patch panel and Right 0U PDU; left and right are viewed from the selected face.*

## Choose How The Device Is Installed

- **Rack Mounted** gives a Device its own rack position. A NAS suggests this method in **Add Device** when Network Racks is enabled, but the default does not place it in a rack. Check the enclosure, face and free rack units before recording a position.
- **Free Standing** is the current label for the old **Desktop** mounting method. **On A Desk** and **Under A Desk** are separate choices. None of these gives a Device a rack position or a shelf association.
- **On A Shelf** works for equipment on a standalone shelf or an existing rack shelf. A Device linked to a rack shelf takes its displayed rack, face and U position from the shelf. It does not take up a separate position on the rack diagram.

<a id="shared-location-area"></a>

## Shared Location

When adding or editing a Rack with Racks Edit, choose **Location (Optional)** from the shared list. To create a new name, choose **Add Location**, enter **New Location** and save the Rack. The new name is saved with the Rack; cancelling before saving does not create it. **Location** is optional. A previously unrecorded Rack location is not filled in automatically. Existing Rack-only location names are included without rewriting them.

If adding a Rack from a Device, the Device's selected location is preselected; check it rather than entering it again. A saved Rack remains saved if you later cancel the Device editor. Renaming a location across Devices and Racks requires the relevant Edit permissions; locations in use cannot be deleted. See [Shared Locations](Devices.md#shared-locations). If the Rack location has changed since opening its editor, reopen the editor before saving.

## Worked Example: Create A Training Rack

Imagine a fictional 12U *Training Rack*, 600 mm wide and 600 mm deep, in *Training Equipment Room*. Replace these values with actual measurements.

1. In **Network Racks**, select **Add Rack**. The heading is **Add Network Rack**.
2. Enter **Rack Name**. Optionally choose **Location (Optional)** from the shared Devices and Network Racks list, or select **Add Location** and enter **New Location**. Search existing racks first to avoid recording the same enclosure twice.
3. Choose **Rack Type**: Floor-standing cabinet, Wall-mounted cabinet, Open-frame 2-post, Open-frame 4-post or Wall-mounted network enclosure.
4. Choose **Height (U)**. Presets are 6, 9, 12, 18, 24, 42 and 48U; select **Custom…** for another whole height from 1 to 100U.
5. Enter **Width (mm)** and **Depth (mm)** as positive whole millimetres from 1 to 10,000. Do not enter decimal dimensions or a description in these fields.
6. Select **Save Rack**, reopen the rack and check the empty elevation and specifications. **Cancel** abandons the unsaved form. When an entry prevents saving, the form keeps your draft and focuses the field or placement controls that need correction.

Creating a Rack from within a Device draft saves that enclosure independently. Returning to or cancelling the Device form does not undo the saved Rack. The Rack’s **Location** uses the shared list. Saving the Rack also records a new name entered in its form; cancelling the Rack form does not. A Rack can suggest a Location Area for a new Device, but moving an existing Device between racks does not overwrite its saved Location Area automatically.

![Add Network Rack showing a field error beside Rack Name, the optional Location and the default rack dimensions.](../v2.3.2/screenshots/racks/required-name-after.png)

*Enter a Rack Name to continue. Check the displayed physical dimensions against the enclosure before saving.*

## Place An Existing Rack-Mounted Device

1. Use [Devices](Devices.md) to record the real physical Device first. It must support and be configured as **Rack Mounted**. Its recorded U height must reflect the actual item. Virtual machines are located through their host and cannot be mounted independently.
2. Open the intended rack's **Rack View**, choose **Front** or **Rear**, then select an empty U position. The heading is **Place Device / Horizontal Accessory at U[number]**.
3. Set **Placement Type → Device** and choose the existing **Device**. New placement lists eligible unmounted Devices or Devices already in this rack; a Device mounted in another rack is not offered as a second copy.
4. Check **Rack Face**, **Start U** and **Height (U)**. For a Device, height is taken from the saved record and is read-only in this placement form. Change an incorrect recorded height using its authorised Device workflow first.
5. Choose a free start span. Options are recalculated for the Device height and face. If none fits, the form reports **No available positions for this type, height and face**. Do not reduce height merely to force a fit.
6. Select **Place Equipment**. Reopen Rack View and Device Details → Location to check the recorded face/U span. The Rack operation preserves the Device's existing Location Area.

For example, a 1U *training-switch-01* at Front U10 occupies U10 alone. A 2U *training-host-01* at Front U7 occupies U7–U8. A horizontal patch panel cannot overlap those units on Front; Rear positions are recorded independently. **Cancel** leaves the saved Device and rack unchanged.

A Rack placement obtains the existing Device edit reservation and checks its revision. Another user's active edit, a changed record, hidden occupant or new collision rejects the move and restores the original placement. A successful save followed by an unsuccessful refresh is reported separately: refresh and inspect the saved record before retrying.

![Place Device / Horizontal Accessory at U11 with training-switch-01, Front, Start U11 and read-only height 1U.](../v2.2/screenshots/batch-7a/racks-device-placement.png)

*Place an existing Device at a free Front position. Its recorded 1U height is read-only in this form; the proposed move is unsaved.*

![Horizontal Accessory form with height 12U, no available Start U positions and No available positions for this type, height and face warning.](../v2.2/screenshots/batch-7a/racks-collision-warning.png)

*A 12U horizontal accessory cannot fit on the occupied Front face. The form offers no valid Start U and warns before saving.*

## Change A Rack Placement

When placing from a rack slot or editing a Device, shelf or accessory, the current **Start U** is retained only if it remains available for the selected equipment, height, face or rail. If the position is occupied or no longer fits, the editor asks you to choose another available position; it does not select an alternative automatically. If no suitable position is available, change the face, rail or height as appropriate, or cancel. A rejected save leaves the form open and the saved placement unchanged.

For new Racks or a change to an existing Rack’s height, enter a whole number from **1 to 100 U**. An unrelated edit does not rewrite the height on an older record.

![Rack placement editor still displaying U2 and instructing the user to choose another Start U before saving](../v2.3.0/screenshots/racks-reselect-start-u.png)

*U2 is still displayed, but it is unavailable for this placement. Choose another Start U before saving; the editor does not move the item automatically.*

### Review Connections Before Moving Between Racks

When you move a Device to another rack and have access to its documented connections, **Review Connections** shows the current and destination racks followed by the permitted Network and Power connections. Choose **Confirm Move** to save the placement without changing its connections, or **Cancel** to leave placement unchanged. Same-rack moves and moves without connections visible to your account do not need this review.

If the reviewed connections or placement change before confirmation, reopen the move and check the updated information. All existing Rack placement validation still applies. To change a connection, use the authorised Device editor; the Rack move does not disconnect anything.

![Review Connections showing current and destination racks, documented connections and move actions](screenshots/topology-rack-review.png)

## Move Or Remove A Device From A Rack

1. In Rack View, use the mounted item's **Edit placement** action to choose another offered face/start position and save with **Mount Device**. Check the result before making another change. Cancel leaves the prior position.
2. Alternatively drag a mounted Device to a new valid U position. Check the U position shown beside the pointer and the highlighted target before dropping. A drop is a save action; there is no later page-wide Save. Invalid or colliding targets are rejected with the original position retained.
3. For an eligible Device, use **Device Details → Edit Device → General → Mounting & Rack Configuration** with Devices Edit and Racks Edit to select the destination rack, face, start U and height, then **Save Device**. Check the actual location separately. Do not unmount as a shortcut: a historical placement may not be available again after removal.
4. **Remove from rack** clears the current placement immediately when permitted. Check the named Device before selecting it; the ordinary action has no separate confirmation. It preserves the Device and its Location Area. It does not release its IP, end custody or physically move equipment.

After removal, the recorded mounting depends on the Device:

| Device | Mounting Recorded |
| --- | --- |
| Historical directly mounted Laptop or Tablet | **Not Applicable**. The ordinary portable Device form still has no mounting selector. |
| Historical directly mounted Printer or Scanner | **Unknown**. A new direct rack placement is not available. |
| Vertical PDU Device | **Unknown**. Use the separate **Unmount Device** confirmation described below. |
| Other ordinary rack-mounted Device | **Free Standing**. |

If removal is rejected by type/mounting validation or a protected relationship, keep the record and use the Device editor to choose a valid type-appropriate non-Rack mounting method with the required permissions. A Retired status alone does not unmount a Device. Do not delete or duplicate equipment to bypass placement validation.

## View Documented Patch Panel Connections

In a saved rack, choose **View Patch Panel Connections** on the patch panel. Select a numbered port to see the connections already documented there. One patch-panel port can show up to two recorded connections. With one connection, the display stops there. Your account only shows details it has permission to read. The patch panel’s rack face does not assign a connection direction.

## Add And Maintain Horizontal Accessories

1. Select a free U position on the intended face. In **Place Device / Horizontal Accessory at U…**, set **Placement Type → Horizontal Accessory**.
2. Choose **Horizontal Accessory Type**: Blanking plate, Patch panel, Brush panel, Cable manager, Rack shelf, Horizontal rack PDU, Ventilation panel, Fan tray or Environmental sensor (rack-mounted).
3. Enter an **Accessory Name** where useful, for example *Training Patch Panel*. Check **Rack Face**, **Start U** and **Height (U)**. Horizontal accessories support 1–12U, constrained by the actual rack height/free space.
4. For a patch panel, choose **Patch Panel Ports**: 12, 24 or 48. For a horizontal rack PDU, enter **Number Of Power Outlets (Optional)** if known. These counts describe equipment. They do not create connections or monitor it.
5. Select **Place Equipment**, then reopen the elevation and equipment list. Cancel saves nothing. Collisions, invalid height/ports or a failed save leave the previous inventory unchanged.
6. Open an existing accessory to use **Edit Horizontal Accessory Placement**. Review its type, Name, Face, Start U, Height and any port count, then **Save Changes**. Use **Cancel**, the header close button or Escape to leave the editor. For changed fields, **Keep Editing** retains the draft; **Discard Changes** leaves the saved placement unchanged.
7. An existing 24-port patch panel shows one row; a 48-port panel shows two rows of 24. On narrow screens, scroll across the schematic to reach the rest of the row. Select a numbered port to see its documented path.
8. Dragging a supported horizontal accessory to a valid new position saves immediately on drop, subject to the same collision checks. Devices resting on a shelf derive its current position; they do not acquire separate U slots when the shelf moves.

![Horizontal Accessory placement for Training Additional Patch Panel at Front U1, height 1U and 24 patch-panel ports.](../v2.2/screenshots/batch-7a/racks-accessory-placement.png)

*A horizontal patch panel uses central U space on the selected face; this placement is an unsaved draft.*

![Fictional 48-port patch panel editor showing two rows of 24 numbered ports above the placement fields.](screenshots/patch-panel-48-port-schematic.png)

The [Dark Mode mobile view](screenshots/patch-panel-48-port-schematic-mobile-dark.png) retains both physical rows inside the scrollable schematic.

![Horizontal Rack PDU with eight recorded numbered outlets, its separate incoming Power Source, and details for the selected outlet.](screenshots/rack-horizontal-pdu-outlets.png)



<a id="read-and-use-the-vertical-rails"></a>

<a id="add-and-maintain-vertical-0u-accessories"></a>

## Add And Maintain Vertical Accessories

Choose **Front** or **Rear** for the selected rack; U1 is at the bottom. Each side rail has a boundary aligned with every central U position. A vertical accessory uses its rail, not the central U positions. The marks show recorded height, not physical fit. At viewport widths of 360 px or less, the header wraps to keep its action button in view. On a narrow screen, scroll the elevation to inspect other heights.

1. In **Rack View**, choose the intended face. Use the left or right side's **Add Vertical Accessory** control; these accessories are not added through the central horizontal placement dialog.
2. In **Add Vertical Accessory**, choose **Vertical PDU** or **Vertical Cable Manager** as the **Vertical Accessory Type** and enter a useful **Name**. For **Vertical PDU**, **Number Of Power Outlets (Optional)** accepts a positive whole number. Leave it blank if the count is unknown. The field is not shown for a **Vertical Cable Manager**. If the PDU already has a Device record, use its Device mounting form instead.
3. The form opens directly with the selected **Face** and **Side**. Check those values, then set **Vertical Span (U)** and choose an available **Start U**. Left/right is as viewed from that face, not from the opposite face.
4. Select **Place Accessory** and check the correct rail. A vertical item can span up to the rack height and must fit within it. Another vertical item cannot overlap it on the same face and rail. It does not consume central U positions.
5. Open an existing rail item to edit it and select **Save Changes**, or drag it to an available position on the intended rail using the preview. To remove an outlet count, clear the field and save. Invalid span/collision rejects the change. **Cancel** in the editor preserves saved values. If the draft changed, choose whether to keep editing or discard it.

In the editor for a saved Vertical PDU, the diagram sits beside the placement form and connection details on larger screens. On narrow screens they appear in a single column. **PDU Power Source** records power into the PDU; selecting an outlet shows the Device it supplies.

![Vertical PDU editor with a selectable schematic on the left and placement and power details on the right.](screenshots/rack-vertical-pdu-connections.png)

For example, open the rear-right control and record **Training Rear PDU** with 12 outlets and a span of 12U starting at U1. This gives the accessory U1–U12 on the side rail without using any central positions. The count is an inventory detail, not power monitoring; check physical fit and power suitability separately.

![Add Vertical Accessory form with a Vertical PDU, 12 optional power outlets and rear-right placement from U1 to U12.](../v2.3.2/screenshots/add-vertical-pdu-desktop-light.png)

*This fictional PDU accessory is an unsaved draft. It is not the tracked PDU Device shown below.* Captured at [application revision `4f599c4`](https://github.com/Caffoot/Caffoot-Lite/commit/4f599c4959a602da4ea935a5d412a9e783902ebf) in Chromium, 1440 × 950, Light Mode.

## Inspect A Rack PDU

In **Rack View**, select the horizontal or vertical PDU accessory. If you have **Racks Read** access, the schematic opens without editing controls. Select an outlet to see its documented connection, and check **PDU Power Source** for its supply. Only authorised records appear. **Not Recorded** is not a live outlet status.

If you have **Racks Edit** access, the existing placement editor opens. Use its **Power** section to inspect the same schematic. Changing or disconnecting a feed requires edit access to the records it affects, not just access to the rack.

![Read-only vertical Rack PDU schematic with four numbered outlets and Outlet 2 selected](screenshots/rack-vertical-pdu-read-only.png)

## Place A Vertical PDU Device

Use the Device mounting form when the physical PDU already has a Device record. Use **Add Vertical Accessory** for a separate item tracked as a simple accessory. Do not create both records for the same physical PDU.

1. Open the PDU in **Devices** and edit its mounting configuration. Choose rack mounting, vertical orientation and the intended rack.
2. Check the face, side, start position and vertical span. Left and right are as seen from the selected face. Check that the whole span fits and does not overlap another item on that side.
3. Save the Device and check the elevation and **Device Details → Location**. The PDU uses the side only and does not reduce available central U. To adjust or remove a placement, open the mounted PDU on its side, or edit it through Devices. **Unmount Device** asks for confirmation. It records **Unknown**, clears the rail placement and keeps the Device, orientation and Location Area.

From Rack View you need **Racks Edit** and **Devices Read**. Use **Devices Edit** for Device-editor changes; Rack placement changes there also require the relevant Racks access. Cancel or discard a draft to keep the saved placement. If a position is rejected, recheck the current rack and Device records before retrying.

![Front rack elevation with Training Rack PDU on the right side rail, beside the central positions and capacity panel.](../v2.3.2/screenshots/rack-front-right-vertical-pdu-device-desktop-light.png)

*Training Rack PDU occupies the front-right rail from U2 to U9. It does not use numbered central U.*

## Record A Device On A Rack Shelf

1. With **Devices Edit** and **Racks Edit**, open the Device editor and go to **General → Mounting & Rack Configuration**.
2. Select **On A Shelf**. Leave **Rack (Optional)** empty for a standalone shelf. If you choose a rack, you must choose an existing shelf in that rack. Selecting the rack alone is not enough. If the shelf is missing from inventory, record it before saving the Device placement.
3. Select **Save Device**, then check **Device Details → Location** for the recorded placement. To abandon an unsaved Device change, leave the editor and discard changes if prompted.

Existing shelf links stay in place and now display **On A Shelf**. Legacy **Tabletop / Shelf Mounted** records without a shelf link keep their original wording until deliberately changed; they are not silently assigned to a shelf.

For an existing shelf-linked Laptop or Tablet, use [Recorded Rack Shelf in the Device editor](Devices.md#laptops-and-tablets) with Devices Edit and Racks Edit. To detach only that Device, select **Remove From Shelf** and **Save Device**. This records **Not Applicable** without retiring the Device or removing the shelf. To remove the shelf itself, use [Remove A Shelf That Holds Devices](#remove-a-shelf-that-holds-devices) instead.

See [Device Types And Mounting Defaults](Devices.md#device-types-and-mounting-defaults) and [the shelf procedures below](#record-equipment-resting-on-a-shelf).

## Record Equipment Resting On A Shelf

Use a shelf for supported physical **On A Shelf** equipment. An actual **Rack shelf** accessory must exist in the selected rack.

1. Open the Device's editor with Devices Edit and Racks Edit. On **General → Mounting & Rack Configuration**, choose **On A Shelf**.
2. Leave **Rack (Optional)** empty for equipment outside a rack. If choosing a rack, choose its existing shelf. A rack with no shelf cannot substitute for one.
3. Use **+ Add Rack Shelf** if you need to record a real missing shelf. Complete its existing Horizontal Accessory editor and **Place Accessory**. This saves the shelf immediately and returns you to the Device draft, preserving its editor/reservation.
4. Select **Save Device**, then check **Details → Location**. It derives the current rack/shelf face and U from the shelf. The Device has no independent U/face footprint.

A separately saved shelf remains if you cancel the Device draft. **Duplicate** can copy an eligible shelf association, but creates a separate Device identity; check actual equipment before saving. Read [Devices](Devices.md#shelves-and-recorded-software) for the complete Device-side context.

### Remove A Shelf That Holds Devices

1. Open the shelf's accessory editor and choose **Remove**. With linked Devices, this opens **Remove Rack Shelf**, not the ordinary accessory deletion confirmation.
2. With both Edit grants, review every linked Device. Choose an existing replacement shelf (including one in another rack), or **Retired**, marked **Clear Active Rack And Shelf** for each.
3. If a real replacement is missing, choose **Rack For Replacement Shelf**, then **+ Add Rack Shelf**. Its separate successful save remains even if you cancel the removal review.
4. Choose an action for each Device, then select **Confirm Shelf Removal**. If you miss a choice, the form takes you to that Device without clearing your other choices. Shelf deletion and the reviewed Device reassignment/retirement save together, or none do. Retirement retains the Device/history while clearing its active placement; it is not a physical stock return or write-off.
5. Reopen the destination racks and Device Details to verify the outcome. **Cancel** retains the old shelf and all linked Device associations, apart from any independently saved replacement shelf.

The server rechecks the exact shelf preview, full linked-Device set, revisions, permissions, destinations and active edit reservations. A changed record or another editor blocks removal without applying a subset. Resolve the reported reason and reopen a fresh review. Do not delete the parent rack to bypass it.

![Remove Rack Shelf review for training-printer-01 with reassignment to Training Rack Shelf U5 selected and Confirm Shelf Removal available.](../v2.2/screenshots/batch-7a/racks-shelf-removal-review.png)

*Review the replacement shelf for training-printer-01 before removing its current shelf; no removal has been confirmed.*

## Edit A Rack Or Correct Its Specifications

1. Open **Rack Settings → Edit Rack** to change the recorded name or shared **Location (Optional)**. Physical fields are locked in this ordinary editor. Select **Save Rack**, or Cancel to retain prior values.
2. If the physical specifications were recorded incorrectly, choose **Rack Settings → Correct Rack Specifications**. Check the actual enclosure before changing its type, Height, Width or Depth.
3. Select **Review Correction**. Read **Confirm Rack Specification Correction**: mounted equipment will not be moved. **Cancel** leaves the saved specifications unchanged; **Confirm Correction** saves an eligible correction.
4. Reopen Rack Settings and both faces to verify the result. The rack cannot be shortened below any Device or accessory span, including vertical accessories. Validation failure preserves the prior record.

Correcting a measurement is different from recording a physically replaced enclosure or moving equipment. It does not transfer Devices automatically and does not override collision, type or relationship safeguards.

![Confirm Rack Specification Correction dialog warning that mounted equipment will not be moved, above the Training Rack correction draft.](../v2.2/screenshots/batch-7a/racks-specification-correction.png)

*Review a proposed width correction from 600 to 650 mm. Mounted equipment will not move; this correction has not been confirmed.*

<a id="remove-an-independent-accessory"></a>

## Remove An Accessory Or Empty Rack

1. For an ordinary unlinked accessory, open its editor and check the name, rack, face and position. Select **Remove Accessory** and read **Remove Rack Accessory?**. **Keep Accessory** receives initial focus. Tab and Shift+Tab stay inside the confirmation. Choose **Keep Accessory** or press Escape to cancel; focus returns to the control that opened it. Confirm **Remove Accessory** to delete only the named saved record, not physically remove equipment. The actions wrap on narrow screens. Linked shelves use the [separate shelf removal review](#remove-a-shelf-that-holds-devices).
2. To delete a rack, first move or unmount every linked Device, including shelf-associated equipment, and remove or relocate its accessories and rails. A rack with any remaining relationship is protected, including occupants hidden from your account.
3. In **Rack Settings**, choose **Delete Rack**. Read **Delete empty rack [name]? This cannot be undone.** Cancel retains it; confirm removes only an eligible empty rack.
4. Check the inventory afterwards. A rejected or failed save restores the previous record. Do not treat a network interruption as evidence of successful deletion; refresh before retrying.

![Remove Rack Accessory confirmation for the fictional Training Rear PDU, with Keep Accessory focused beside Remove Accessory.](../v2.3.2/screenshots/remove-rack-accessory-confirmation-desktop-light.png)

*Keep Accessory has initial focus. In this example, Escape closes the confirmation without removing the PDU.*

<a id="print-or-save-a-pdf"></a>

## Download A Rack PDF

1. Open the intended rack and select **Download PDF**. The file downloads directly without a print dialogue or a new tab.
2. Open the PDF to check both elevations. It includes the saved front and rear views, capacity and vertical accessories visible to your account.

The PDF does not change inventory. It may contain equipment names, locations and positions, so take care when storing or sharing it. Earlier illustrations in this guide show rack placement and may show the previous print control.

![Rack View for fictional Rack A, with Download PDF next to the Viewing Rack selector.](screenshots/rack-download-pdf.png)

*Use Download PDF to save both elevations for the selected Rack.*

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
| Shelf missing or removal blocked | Real shelf in the selected rack, both Edit grants, explicit choice for every Device, current preview/revisions and no conflicting edit |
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
