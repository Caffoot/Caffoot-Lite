# Network Racks: Mounting And Shelf Placement

> **Unreleased v2.3.0 candidate.** This guide explains the mounting labels and defaults in [#554](https://github.com/Caffoot/Caffoot-Lite/issues/554). For the published release, see the [v2.2.2 Network Racks guide](../v2.2.2/Racks.md).

## Choose How The Device Is Installed

- **Rack Mounted** gives a Device its own rack position. A NAS suggests this method in **Add Device** when Network Racks is enabled, but the default does not place it in a rack. Check the enclosure, face and free rack units before recording a position.
- **Free Standing** is the current label for the old **Desktop** mounting method. **On A Desk** and **Under A Desk** are separate choices. None of these gives a Device a rack position or a shelf association.
- **On A Shelf** works for equipment on a standalone shelf or an existing rack shelf. A Device linked to a rack shelf takes its displayed rack, face and U position from the shelf. It does not take up a separate position on the rack diagram.

## Change A Rack Placement

When placing from a rack slot or editing a Device, shelf or accessory, the current **Start U** is retained only if it remains available for the selected equipment, height, face or rail. If the position is occupied or no longer fits, the editor asks you to choose another available position; it does not select an alternative automatically. If no suitable position is available, change the face, rail or height as appropriate, or cancel. A rejected save leaves the form open and the saved placement unchanged.

For new Racks or a change to an existing Rack’s height, enter a whole number from **1 to 100 U**. An unrelated edit does not rewrite the height on an older record.

## Record A Device On A Rack Shelf

1. With **Devices Edit** and **Racks Edit**, open the Device editor and go to **General → Mounting & Rack Configuration**.
2. Select **On A Shelf**. Leave **Rack (Optional)** empty for a standalone shelf. If you choose a rack, you must choose an existing shelf in that rack. Selecting the rack alone is not enough. If the shelf is missing from inventory, record it before saving the Device placement.
3. Select **Save Device**, then check **Device Details → Location** for the recorded placement. To abandon an unsaved Device change, leave the editor and discard changes if prompted.

Existing shelf links stay in place and now display **On A Shelf**. Legacy **Tabletop / Shelf Mounted** records without a shelf link keep their original wording until deliberately changed; they are not silently assigned to a shelf.

**Remove from rack** is a separate action, not a shortcut for moving equipment to another rack. It clears a rack-mounted Device’s active rack position and uses the mounting method displayed as **Free Standing**. To move it between racks, choose the destination and position in the Device editor instead. To remove a shelf that holds equipment, use the existing shelf removal review with both Edit permissions. Check every linked Device and resolve its placement or retirement before confirming. The review does not issue, return or write off stock.

See [Device Types And Mounting Defaults](Devices.md#device-types-and-mounting-defaults) and the [existing rack shelf procedures](../v2.2.2/Racks.md#record-equipment-resting-on-a-shelf). Where the published shelf procedure says **Tabletop / Shelf Mounted** for an active shelf placement, use **On A Shelf** in v2.3.0.


## Shared Location Area

When adding or editing a Rack with Racks Edit, choose **Location Area** from the shared list. To create a new name, choose **Add Location**, enter the name and save the Rack. The new name is saved with the Rack; cancelling before saving does not create it. Location Area remains optional for Racks, and previously unrecorded locations remain unrecorded. Existing Rack-only location names are included without rewriting them.

If adding a Rack from a Device, the Device's selected location is preselected; check it rather than entering it again. A saved Rack remains saved if you later cancel the Device editor. Renaming a location across Devices and Racks requires the relevant Edit permissions; locations in use cannot be deleted. See [Shared Locations](Devices.md#shared-locations). If the Rack location has changed since opening its editor, reopen the editor before saving.
