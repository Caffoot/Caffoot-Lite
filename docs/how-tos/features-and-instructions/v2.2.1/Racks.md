# Network Racks — v2.2.1 Unreleased Corrections

**Unreleased:** this supplement describes the approved v2.2.1 rack styling corrections. Published installations should use the [complete v2.2 rack guide](../v2.2/Racks.md). This is not installation or upgrade guidance.

## What Changes

The accessory removal confirmation uses the standard secondary **Keep accessory** and destructive **Remove accessory** button treatments, with visible keyboard focus in light and dark themes. The actions wrap when the screen is too narrow to show them side by side.

Both vertical 0U rails have contrasting slate shading and a boundary at every U position, including while the pointer is over an empty rail. These marks align with the central U positions, including alongside equipment spanning several U. Occupied vertical accessories retain their existing colours. A rail boundary marks recorded height; it does not prove that equipment will physically fit.

## Before You Start

An administrator must enable **Network Racks** in Optional Features. You need the required MFA enrolment and **Racks Read** to inspect racks, or **Racks Edit** to maintain independent accessories. Read-only users can inspect recorded positions without placement or removal controls. Device visibility still follows Devices access; an apparently empty position is not proof that it is available. See the [v2.2 permissions and prerequisites](../v2.2/Racks.md#before-you-start-features-and-permissions).

## Read And Use The Vertical Rails

1. Open **IT → Network Racks → Rack Inventory** and select the intended enclosure.
2. In **Rack View**, choose **Front** or **Rear**. Left and right are as viewed from that selected face. U1 is at the bottom.
3. Read the rail boundaries against the central U labels. A 0U accessory uses a side rail rather than central rack space, but its **Start U** and **Vertical Span (U)** still describe its height.
4. To add one, use the intended rail's **Add vertical 0U accessory** control. Choose **Vertical PDU** or **Vertical Cable Manager**, enter a **Name**, then review **Face**, **0U Rail Side**, **Start U** and **Vertical Span (U)** before **Place accessory**. Use **Cancel** to leave the draft unsaved.
5. Select an occupied accessory to review or edit its placement. Existing drag-and-drop controls still show valid or invalid placement previews. A valid drop saves immediately; an overlapping position or a span outside the rack is rejected. On a narrow screen, scroll the rack elevation to inspect other heights.

For example, a fictional Rear Right PDU spanning U10–U17 occupies eight units on the rear right rail. It does not occupy the central U10–U17 positions. Check its real mounting, power, depth and clearance separately. See [full vertical accessory instructions](../v2.2/Racks.md#add-and-maintain-vertical-0u-accessories).

![Light-theme Rack A front elevation showing slate boundaries aligned with central U positions, a Fictional Panel at U30–U31, Fictional Rail Blocker on the left rail and Fictional Right PDU on the right.](screenshots/rack-rails-candidate.png)

*Front rack elevation with visible U boundaries beside a 2U panel and occupied left and right rails.*

## Remove An Independent Accessory

1. Select the accessory and check its name, rack, face and position in the editor. Choose **Remove accessory**.
2. Read **Remove rack accessory?** and check the named item. The confirmation states that other equipment will not be changed. **Keep accessory** receives initial keyboard focus.
3. Choose **Keep accessory**, press Enter while it has focus, or press Escape to cancel. The saved inventory stays unchanged and focus returns to the control that opened the confirmation.
4. To proceed, choose **Remove accessory** in the confirmation. Only that accessory is removed from the saved rack record. This does not physically remove equipment.
5. If saving fails, the application restores the previous inventory and reports that the accessory could not be removed. Check the saved rack before retrying; ask your administrator to check your access or the connection if the problem continues.

![Light-theme Remove rack accessory confirmation naming Fictional 0U, with a focused Keep accessory button beside the destructive Remove accessory button.](screenshots/rack-confirmation-candidate.png)

*Removal confirmation for the fictional vertical PDU, with Keep accessory initially focused.*

The same confirmation styling applies to independent horizontal accessories. A shelf holding Devices continues to use its separate [linked shelf removal review](../v2.2/Racks.md#remove-a-shelf-that-holds-devices), with its existing permission and reassignment requirements.

## If Something Looks Wrong

Check the selected rack and **Front**/**Rear** face first. Empty rail marks are height guides, while coloured blocks are recorded accessories. If a proposed placement is rejected, check the span, face, side and existing occupants rather than creating a duplicate. Ask an administrator about missing controls or access. Use the [complete rack troubleshooting guidance](../v2.2/Racks.md#protected-relationships-and-troubleshooting) for existing workflows.

Both owner-approved originals and their exact source revision/checksums are recorded in the [screenshot provenance](screenshots/README.md).
