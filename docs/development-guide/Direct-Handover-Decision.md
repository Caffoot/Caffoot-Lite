# Direct Workstation Handover — Approved Sequence

The published v2.2 implementation follows the owner-approved sequence below. This technical contract explains why a direct handover must not invent a stock receipt. Future changes require an agreed issue and the existing compatibility, permission and transactional checks. Historical approval and implementation results remain in Git history.

## The Exact Source Constraint

Before direct handover support, `retain_device_assignment_update` permitted closing an
assignment only against a new, audited physical return or write-off fact. The
existing **Reissue Existing Device** form offers only genuinely held, prepared
Ready registered Devices. **Return Equipment** records a real physical receipt;
its preparation controls operate on held stock. Those paths do not confirm
preparation of an assigned workstation that never enters stock.

Using those contracts unchanged for direct transfer would invent a receipt or
misstate stock. Weakening initial allocation, editing immutable history or
silently changing Schema 18 is not an acceptable alternative.

The [direct preparation approval](https://github.com/Caffoot/Caffoot-Lite/issues/232#issuecomment-6849806400)
expressly leaves exact confirmation placement and sequencing for review. The
[missing-quantity approval](https://github.com/Caffoot/Caffoot-Lite/issues/352#issuecomment-6913302245)
settles accessory resolution but retains that direct-handover boundary. The
original task likewise required stopping for a necessary new user-visible decision.
[AGENTS.md](../../AGENTS.md) rule 2 says: “If a material requirement is unclear
and the decision would change approved behaviour, ask the product owner before
proceeding.”

## Approved Placement And Sequence

The owner approved this one source-faithful extension; no new preparation screen:

| Step | Existing Interface And Proposed Addition |
| --- | --- |
| Resolve accessories | Use Associated Equipment → Return Equipment for actual returns, or Write Off for genuinely missing/broken issued quantities. Each real action keeps its own permanent record. |
| Start direct transfer | Add **Reassign Device** beside the existing actions in Device Details → Assigned To. Keep the current holder until the final save succeeds. |
| Choose recipient | Reuse the current Reissue Existing Device form and its eligible Staff/Department lookup, date and optional note. Fix the selected Device to the current canonical workstation rather than offering held stock. |
| Confirm preparation | On that same form, reuse the applicable **Checked Working** and **Data Wiped / Reset** controls from existing preparation, with unchecked defaults. Use **Confirm Ready And Reassign** as the explicit final Ready confirmation and save action. |
| Save or fail | Reject any outstanding linked accessory, incomplete applicable check, stale selection or lost authorisation. Commit preparation evidence, old/new canonical holder history and any necessary registered-stock holder facts together. On failure, retain the old holder and add no partial handover. |

Actual accessory returns/write-offs completed earlier remain accurate historical
facts if the later workstation save fails. They are not undone or fabricated.
Accessories never follow automatically. The direct workstation does not enter
Physically Held or Ready stock; no stock receipt is recorded. Existing genuine
storeroom return → preparation → reissue remains available and unchanged.

## Implemented Technical Contract

Schema 19 implements a narrowly migrated, audited non-return closure path while preserving
the existing canonical assignment table, immutable history and Schema 18 links.
For an already stock-linked issued Device, its stock ledger must also change
holder consistently without any held/Ready balance increase. A Device without
stock provenance remains outside stock. Focused migration, concurrency,
rollback, stale-check and permission/feature-off tests passed; the original
physical-return and write-off guards remain intact.

The approved controls now use `device_handovers.reassign_device`. Devices-only
work creates no stock; registered custody uses one audited pair of issued-state
entries, with no receipt or held/Ready increase. Both canonical holder records,
preparation evidence and any stock custody commit together. The original
physical-return path remains separately guarded. See [the API and checks](Associated-Equipment.md#direct-handover-checkpoint-d).

For current acceptance and verification limits, see [Development Status](Development-Status.md). Changes to these controls or rules require a new owner decision.
