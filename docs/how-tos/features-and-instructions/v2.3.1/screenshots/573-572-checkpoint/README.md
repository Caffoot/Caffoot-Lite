# Development verification screenshots — #573 and #572

Captured on 9 December 2026 from application source `5480f8f9566885a83c87e994d1662ae26ea59a82` using tests at `5266f7fdd709a68a719b15c68ce57432a90e0451`. These are genuine, unedited headless application screenshots, using only disposable fictional SQLite inventory from the committed browser fixture. Playwright 1.62.1, system Chromium 155.0.8059.79 (Debian 13), viewport heights 950 px; filenames identify theme and viewport width. Full-page captures may be taller than the viewport. No Cloud desktop, customer system, production data or Docker instance was used.

These are incomplete-development evidence awaiting technical and Steve's visual review, not approved guide illustrations or evidence of full accessibility/release acceptance. See the continuation checkpoint in [draft PR #568](https://github.com/Caffoot/Caffoot-Lite/pull/568). The IPAM pool explanation currently wraps into an overly narrow grid column and needs layout correction. Broader contrast, colour-vision and native-browser verification remain outstanding. Preserve originals if later replacing documentation examples.

The capture run passed `checkInventoryCompleteness`, `checkHardwareEditors` and `checkDhcpReservations`. Repeated affected journeys were used to capture the first screenshot evidence after saving the source; this was not a repeat of unrelated accepted tests.

![Light desktop Rack view with one fictional PDU Device on the right 0U rail; central occupancy remains 3U.](573-vertical-pdu-light-1440.png)

Light desktop Rack view with one fictional PDU Device on the right 0U rail; central occupancy remains 3U.

SHA-256: `bbf6305f859ec6738cf902fb20d0a5d57e2d5c683fb00fc033db6c18a4c8e7be`.

![Dark mobile Rack view following the same fictional PDU Device rail movement.](573-vertical-pdu-dark-390.png)

Dark mobile Rack view following the same fictional PDU Device rail movement.

SHA-256: `94fedcbbab19b80b88b59fc8e409ccd4e1bc95aed21558ecd5c0cc8aff50e184`.

![Light desktop Add Device Hardware tab recording ten Ethernet ports and three PoE ports for a fictional switch.](573-add-custom-port-switch-light-1440.png)

Light desktop Add Device Hardware tab recording ten Ethernet ports and three PoE ports for a fictional switch.

SHA-256: `552bc0992c283c8f12ad450aa5d74cebada929a5cc8a019b934d8d2aa5c4c53a`.

![Light desktop fictional Access Point Hardware Details showing Wi-Fi generation, rated uplink speed and recorded power input.](573-access-point-details-light-1440.png)

Light desktop fictional Access Point Hardware Details showing Wi-Fi generation, rated uplink speed and recorded power input.

SHA-256: `73daf50519283ca1acfa82b17922bdac29300ea93ecce78c6e5f7b6147050983`.

![Dark mobile Edit Device Hardware tab showing the fictional Access Point fields; full-page capture includes the dimmed background below the modal viewport.](573-edit-access-point-dark-390.png)

Dark mobile Edit Device Hardware tab showing the fictional Access Point fields; full-page capture includes the dimmed background below the modal viewport.

SHA-256: `11b21216ad67f8e4b1df8ef51f04b828969839b6b95630d386f687c55aa650b4`.

![Light desktop IPAM showing the five-status legend and mixed-pool capacity after reviewed static and DHCP reservation records; in-range cards are below the internal grid scroll.](572-address-statuses-light-1440.png)

Light desktop IPAM showing the five-status legend and mixed-pool capacity after reviewed static and DHCP reservation records; in-range cards are below the internal grid scroll.

SHA-256: `f005693a9ae637d3eea5af53d426d2ea216b7ebe16a0454558c6bc97b27786be`.

![Dark desktop IPAM for the same fictional mixed-pool inventory.](572-address-statuses-dark-1440.png)

Dark desktop IPAM for the same fictional mixed-pool inventory.

SHA-256: `be99425695271d67b3fa2f2b7ad45f9f0adefb514ea6151a6dbe7de537ce1d2d`.

![Light mobile IPAM for the fictional mixed-pool inventory.](572-address-statuses-light-390.png)

Light mobile IPAM for the fictional mixed-pool inventory.

SHA-256: `5839a8cfbd508b6e33579016f2c89dbd426f2ee2eabcd38e7e29e6555d847ed8`.

![Dark mobile IPAM for the fictional mixed-pool inventory.](572-address-statuses-dark-390.png)

Dark mobile IPAM for the fictional mixed-pool inventory.

SHA-256: `ab0ead1d692a4c8126fd4e285b7041fce6b9ae93d9fb46f5da09c8bc3eaf0b90`.
