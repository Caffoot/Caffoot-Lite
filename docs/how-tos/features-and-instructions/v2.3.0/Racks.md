# Network Racks: Mounting And Shelf Placement

> **Unreleased v2.3.0 candidate.** This guide explains the mounting labels and defaults in [#554](https://github.com/Caffoot/Caffoot-Lite/issues/554). For the published release, see the [v2.2.2 Network Racks guide](../v2.2.2/Racks.md).

## Choose How The Device Is Installed

- **Rack Mounted** is for a Device that takes up its own space in the rack. NAS now suggests this method when you add a new Device and Network Racks is enabled. Check the actual enclosure, face and free rack units before recording a placement. A default does not place the Device in a rack.
- **Free Standing** is the new label for the old **Desktop** mounting method. It does not give the Device a rack position or link it to a rack shelf.
- **Tabletop / Shelf Mounted** is a separate option. A Device can use it without belonging to a rack. If you link it to an existing rack shelf, its displayed rack, face and U position come from the shelf. The Device does not occupy a separate rack-unit position.

## Record A Device On A Rack Shelf

1. With **Devices Edit** and **Racks Edit**, open the Device editor and go to **General → Mounting & Rack Configuration**.
2. Select **Tabletop / Shelf Mounted**. Use **Rack (Optional)** only if the equipment is in a rack. If you choose a rack, select the actual shelf already recorded in it; selecting the rack alone does not record a shelf.
3. Select **Save Device** and check **Device Details → Location**. If you do not want to apply the change, leave the editor without saving and discard changes if prompted.

Existing placements are not changed by the new labels or defaults. **Remove from rack** is a separate action, not a shortcut for moving equipment to another rack. It clears the recorded active rack position and uses the mounting method now displayed as **Free Standing**. To move equipment between racks, choose the destination and position in the Device editor instead.

See [Device Types And Mounting Defaults](Devices.md#device-types-and-mounting-defaults) and the [existing shelf instructions](../v2.2.2/Racks.md#record-equipment-resting-on-a-shelf).
