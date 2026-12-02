# v2.2.1 Screenshot Originals And Provenance

These five genuine desktop light-theme captures are owner-approved for the **unreleased v2.2.1** guides. All PNG bytes are preserved without editing, resizing, recompression or regeneration. The three retained `candidate` filenames identify their original files; approval is recorded below. They do not establish combined-revision functional acceptance.

## Personal Details — Accepted Private ARM64 Revision

The owner supplied both originals in `v2.2.1-personal-details-screenshots.zip` in the Stage 5 integration conversation on 2 December 2026. The owner identifies them as genuine captures from private acceptance revision [`66bff8625bc90ceedf83ba4bc92e25fd2aa2d5ef`](https://github.com/Caffoot/Caffoot-Lite/commit/66bff8625bc90ceedf83ba4bc92e25fd2aa2d5ef). [Formal acceptance and screenshot approval](https://github.com/Caffoot/Caffoot-Lite/pull/518#issuecomment-7339177964) records schema 32, fictional contact details and no visible private URL or credentials. Earlier captures containing real contact details are excluded. The browser/version and original capture time were not recorded; the supplied filenames are retained as provenance, not proof of capture time.

ZIP SHA-256: `a45eabaf44bb3b00bcb69386a9f711f361651d926615fde111a4eb3fccb7099f`. Extraction passed the ZIP CRC checks and each saved PNG was compared byte-for-byte with its ZIP entry.

| Guide Original | ZIP Entry | Dimensions | SHA-256 |
| --- | --- | --- | --- |
| [personal-details.png](personal-details.png) | `ChatGPT Image Dec 2, 2026, 09_42_23 AM.png` | 1905 × 905 | `8716ad2e8d4dca66cfb7509cd347c68af343f8c88573a00a4bf9a49145568d11` |
| [unsaved-personal-details.png](unsaved-personal-details.png) | `ChatGPT Image Dec 2, 2026, 09_42_28 AM.png` | 1897 × 904 | `90c7bc8fdd3bde6d151bd8616a85d1439921736d5e52b76f4b9c146e2000ab28` |

The images appear with descriptive alt text and captions in [Personal Details](../Personal-Details.md).

## Sign-In Restriction — Frozen #523

[sign-in-restricted-candidate.png](sign-in-restricted-candidate.png) is the exact [original retained at `3584d98fa3e469047932b16f80a4f54ec0a320e6`](https://github.com/Caffoot/Caffoot-Lite/blob/3584d98fa3e469047932b16f80a4f54ec0a320e6/docs/how-tos/features-and-instructions/v2.2.1/screenshots/sign-in-restricted-candidate.png). [PR #523](https://github.com/Caffoot/Caffoot-Lite/pull/523) records capture on 2 December 2026 using headless Chromium 156.0.8078.79, Playwright 1.62.1 and isolated loopback HTTPS on Cloud Linux x86_64. The 1440 × 960 light-theme view uses fictional `restricted.staff`, an empty password and no MFA material. Runtime source matches that frozen revision; subsequent changes were documentation only. [Owner approval](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7339951691) covers this exact original and its caption/alt text.

SHA-256: `bb3484d26fe7cbb2a8689cf375eb76192034b215f49216b3d27f4d35b4d961fd`. See [Temporary Sign-In Restrictions](../Sign-In-Throttling.md).

## Rack Appearance — Frozen #524

The two originals remain at their exact paths from [`3d550cd254b37a1ec87d40189fe7eb6f1f5806eb`](https://github.com/Caffoot/Caffoot-Lite/commit/3d550cd254b37a1ec87d40189fe7eb6f1f5806eb). [PR #524](https://github.com/Caffoot/Caffoot-Lite/pull/524) records genuine captures on 2 December 2026 from the local application at `https://127.0.0.1:8080/inventory`, with isolated fictional `tests/visual_fixtures.py` inventory and rack-test records. Headless Chromium 156.0.8078.79 on Linux used a 1440 × 950 desktop light-theme viewport, local logo assets and blocked external font/CDN requests. Confirmation is a viewport capture with the editor open; rails are a full-page capture with the elevation scrolled 160px. No production data or image editing was used.

Captured application bytes match frozen #524: `interface/screens/racks.html` SHA-256 `b22d8fc6333cfb59b57804c7d9fe6bf55ca2dee5f1016f229fc0a903879cf6d3`; `interface/styles/racks.css` SHA-256 `8c04b1d96da6b17ee81098006b928477a52de2f451c10072c480bee2de1bc5d8`. [Owner approval](https://github.com/Caffoot/Caffoot-Lite/issues/488#issuecomment-7341165308) covers both originals at the final frozen revision.

| Original | Dimensions | SHA-256 |
| --- | --- | --- |
| [rack-confirmation-candidate.png](rack-confirmation-candidate.png) | 1440 × 950 | `9281e8cbb803a97fd2f32d7d619f03157b076b66dcd99eb51d6c93dd96084422` |
| [rack-rails-candidate.png](rack-rails-candidate.png) | 1440 × 1325 | `b5bbc5a699b4414d54a774479ac0b042fba3cbdf88567c691f3922e29d80d4ee` |

Both images appear with approved descriptive alt text and captions in [Network Racks](../Racks.md). Existing nested-editor focus behaviour (#525) and 320px page overflow (#526) remain deferred; these desktop captures do not verify those outstanding areas.
