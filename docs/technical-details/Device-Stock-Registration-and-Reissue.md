# Device Stock Registration And Reissue

When a computer comes back, look up its Device record before tracing a stock change. [Registration](#registration) gives a new unit its permanent identity. [Reissue](#reissue) uses that same identity for the next holder. See [how the Device editor handles the two paths](#existing-editor-integration).

[device_stock.py](../../backend/device_stock.py) links the stock movement history to the existing Device record. Registration, initial allocation, physical return, reissue and direct handover are separate operations. A Device’s operational status does not tell the application who physically holds it. All five operations use the existing tables rather than creating a second store of Device records.

## Registration

`device_stock_sources` serves `GET /api/it-assets/device-sources` only with both Devices Edit and IT Assets Edit and only when both features are enabled. Sources are quantity-tracked Desktop, Laptop or physical Server items in an available category with at least one unregistered unit ready to issue. Desktop is the stored type shown as **Workstation PC** in the Device editor. Common Manufacturer, Model and shared computer specifications can prefill the existing Add Device form; name, serial number, addresses, location, rack and assignment are not copied. `storageMedium` becomes Device `storageType`.

`POST /api/it-assets/register-device` calls `register_stock_device`. Its exact fields are `operationId`, `stockItemId`, `version` and `record`. Inside `BEGIN IMMEDIATE`, it rechecks live session and both editing rights, replay digest, current stock version, compatible physical Device type, nonblank unique Device name and optional unique serial number. It then calls `create_device_in_transaction` from [device_saves.py](../../backend/device_saves.py).

That shared helper requires an existing transaction and does not commit. It checks new Server services and hosting details against the final type and deployment before registration consumes any stock. A rejected assignment leaves the Ready unit available. Normal Device validation, ID, rack/address preparation, inventory constraints, revision, IPAM allocation and attribution remain in force. Direct Add Device uses the transaction-owning `create_device` wrapper and retains independent IPAM/Racks write checks when relevant.

Registration links one permanent stock unit to the new Device and publishes the two-entry `registered` transfer: one unregistered Ready quantity out and one linked Ready Device unit in. Device, address allocation, stock and audit commit or roll back together. Identical actor-scoped retries return the stored result; a changed payload cannot reuse the reference.

## Existing Editor Integration

Brand New — Get From Stock is an optional control in the existing five-tab Add Device editor. Stock Item Details can open that same editor with a source. Selection and cancellation are browser state only. The existing `openDeviceModal`, draft capture, submit validation and `saveDevice` bridge retain their responsibilities.

An incompatible catalogue type or stale source remains an inline error. Lost independent editing rights clear cached choices and cannot silently turn a selected registration into direct creation. Saving still revalidates the complete Device on the server.

## Reissue

`GET /api/it-assets/reissue-devices` and `POST /api/it-assets/reissue-device` require both independent Edit rights. `device_ready_for_reissue` requires a physical Device with a permanent stock link, no current assignment, exactly one held Ready unit, no issued/written-off balance and no unresolved associated equipment.

`reissue_stock_device` validates the current Device/stock version, reservation, live recipient, issue date and note under the write lock. Staff uses `recipientId`; Department uses either `recipientId` or `departmentIds`, with multiple Departments allowed only for eligible shared-custody Device types. `capture_first_service_from_stock` records eligible first-service information. The new canonical custody and immutable issue movement commit together. Configuration and operational Status are retained. A saved retry does not create another assignment.

The stock module and Device Assigned To area reuse the existing stock form and restricted recipient picker. Initial allocation remains separately limited by [Device Assignments](Device-Assignments.md); direct handover is described in [Direct Handover](Direct-Handover-Decision.md).

## Optional Hardware Descriptions

The stock receipt records `storageMedium` separately from capacity/unit for physical Desktop, Laptop and Server records; registration maps it to the compatible Device prefill key `typeDetails.storageType`. Physical Server `bootStorage` and `zfsPools` describe optional boot drives, pools and constituent VDEVs. A boot pool references its existing pool once rather than duplicating drives. Changed details validate positive capacities/counts, pool identities and layout minimums. Unchanged historical details remain compatible.

v2.3.0 (#557) projects these existing stock-prefill and Device summary values into a shared storage editor. Physical Desktop and Server records support `bootStorage`, `additionalStorage` and `zfsPools`; physical Laptops support `bootStorage` only. Existing boot/pool identities and capacity meanings are retained, and a legacy summary is moved into the corresponding structured field only when that storage is explicitly edited. Stock-prefill keys remain unchanged. The Device save transaction validates changed structured storage, with no new SQL tables or API routes. NAS and VM storage retain their previous fields.

For the current v2.3.4 controls, see [Boot And Additional Storage](../how-tos/features-and-instructions/v2.3.4/Devices.md#record-boot-and-additional-storage). The ordinary Workstation PC/Laptop editor displays Drive Type, Storage Capacity and Unit. Advanced Boot Storage uses Configuration Method; choosing ZFS under New Storage Configuration and then Add Storage creates a pool on a supported Device. An existing ZFS boot pool is referenced once, not copied into a second pool record.

Recorded legacy storage summaries and structured records retain their original meaning; the code does not infer usable capacity or recalculate those values. Legacy summaries are projected into the current controls, not offered as a separate duplicate editor. An unrelated save preserves them. UPS/PDU manufacturer suggestions, including Ubiquiti, retain empty-model/custom catalogue behaviour. They do not change stock, permissions or Status.

## Source And Static Test References

The route boundary is [server.py](../../backend/server.py), interface integration is in [application.js](../../interface/application.js) and [stock-intake.js](../../interface/stock-intake.js), and integrity guards are in [stock_schema.py](../../backend/stock_schema.py). See [test_devices.py](../../tests/devices/test_devices.py), [devices-tests.cjs](../../tests/devices/devices-tests.cjs) and [test_stock.py](../../tests/stock/test_stock.py) for retained scenarios. These references establish test intent through source inspection, not a passing result or native-browser acceptance. The [user guide](../how-tos/features-and-instructions/v2.3.4/Device-Stock-Registration-and-Reissue.md) contains the procedures and examples.
