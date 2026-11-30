# Final Schema-32 Upgrade And Complete-Volume Recovery

30 November 2026. Verification evidence for independent review and owner acceptance; **not release, production-upgrade or recovery-tooling acceptance**. [Approved scope](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7277211980) · [Approved release sequence](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7253360957).

## Exact Sources And Isolation

| Source | Schema | Local image ID |
| --- | ---: | --- |
| Published `v2.1`, tag resolved locally to `c3237114108cad9f7d4e57657b6aed5e0091a5ef` | 10 | `sha256:250476dfe0ab5cd7d25d841001f6de24084427323cb247a502ed429c9269c669` |
| Frozen `milestone-1` executable `4c72ffcc6b0799098b3119c0bf577082783f50e2` | 32 | `sha256:a408107a968c84b4fd251a3f5e4b474f7a2d5e8bb5709a6bb18c5e8ccd41b87f` |

Each build context came from `git archive` of the full source revision, using its unchanged Dockerfile, the existing `proxy_ca` build secret and `CAFFOOT_SOURCE_REVISION` build argument. [v2.1 build](build-v21.txt) · [v2.2 build](build-v22.txt). The harness checks the full OCI revision label, runtime user and image ID before creating the service. These are local AMD64 builds, not published image verification.

One consolidated disposable Cloud/Docker task session used the explicit local socket `unix:///var/run/docker.sock`, Docker 29.9.2 and Compose 2.40.3, Linux 6.18.57 x86_64, host Python 3.12.14 and container Python 3.12.16 / SQLite 3.53.4. Four sequential harness executions are disclosed below. They used separate uniquely named resources; there were no parallel rehearsals or remote daemons. No Raspberry Pi, production or existing private installation was accessed, backed up, restored or changed.

All accounts, inventory, credentials, tickets and attachments were fictional. Each application had one inspected `/data` mount, a loopback-only HTTPS endpoint and a separately saved configuration with `TZ=Europe/London`, explicit image ID and `pull_policy=never`. The saved configurations are under [manifests](manifests/source10-configuration.json); each other phase has its own configuration there. The empty Compose environment file contained no secrets. SMTP used fictional credentials and `127.0.0.1:1`, with no receiver; fixture ticket writers bypass notification dispatch. Archive/restore/snapshot helper containers had networking disabled.

## Evidence Reused

- [Stage 6.2](../stage-6-2/README.md): historical schema 10→28 at `2107de3668b08c5abdfdae6fe231a3114bbfc380`, original migration exceptions and protected import/export evidence. The supported upgrade is freshly checked against the frozen final image here; import/browser journeys are not repeated.
- [Stage 6.3](../stage-6-3/README.md): schema-28 recovery image `5645bc4f91b8090a3eef62673c817bfaa6b10966`, historical archives/results and the existing transport, isolation, fictional fixture, ownership and optional-feature checks. Its revision pins and files remain unchanged.
- [Stage 6.4](../stage-6-4/README.md) and [Stage 6.5](../stage-6-5/README.md): post-#431 shared-custody/stock migration and privacy, protected replacement, and accepted schema-29 integrated regression at `2380334970e1162ad6811f1703a91dcfc863b803`. No broad regression or screenshot rerun.
- [Stage 6.6 Batch 1](../stage-6-6-batch-1/README.md), [Batch 2](../stage-6-6-batch-2/README.md) and [owner native sign-off](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7275947519): existing password-change, message-receipt migration and native acceptance evidence within its recorded limits. This run adds complete-volume preservation at schema 32; it does not repeat native acceptance.

## Verification Method And Results

The separate [final harness](../../../../tests/test_final_schema32_recovery.py) reuses the old helpers without retargeting the historical opt-in test. It adapts only the reused seed function's explicit schema precondition in memory, then adds [final-candidate state](../../../../tests/fixtures/final_schema32_recovery.py). Receipt tables introduced at schema 31/32 are `WITHOUT ROWID`; the new snapshot helper orders those by their primary keys. Every table is compared using type-aware ordered row/BLOB digests, with a separate complete schema digest.

The final execution **passed** (one opt-in integrated rehearsal, 204.520 seconds), [recorded verbatim](rehearsal.txt). Its assertions cover:

| Check | Observed passing comparison |
| --- | --- |
| Complete pre-upgrade backup and restore | Archive the entire stopped schema-10 mount, including hidden entries, with numeric ownership and modes. Recompute the archive SHA-256 before extraction; reject an occupied destination or unsafe archive layout. Compare 17 tables, schema and all 9 filesystem paths before starting the fresh matching-v2.1 restore. Verify trusted HTTPS, Administrator/Reader MFA, inventory/IPAM/Racks, profile photo and restricted email settings before any upgrade. |
| Supported 10→32 upgrade | Start a separate exact restored copy with the frozen image. Compare every original table's full rows, projecting out only the added `accounts.must_change_password` column. Documented exceptions: schema markers, sequence allocation, five revoked sessions and one revoked email proof. Verify all 32 migration markers, eight backfilled Staff links, preserved Read/Edit levels, legacy no-access/MFA enrolment requirements and default password-change state. Original stopped schema-10 source remains identical. |
| Populated schema-32 backup/restore | Compare all 61 tables, complete schema and 9 filesystem paths before startup. Representative state includes original inventory and revisions, linked IPAM/Racks, account profiles/photo, MFA and grants/overrides, a real pending password-change proof/flag, retained-disabled Left Company Staff/login, Departments, personal and shared custody, original stock receipt/Department issue, an issued accessory tied to shared custody, Supplier/purchasing/Lifecycle, ticket histories, private/public messages, closures, attachment BLOBs, templates, branding/logo and reporting preferences. Both ticket and message receipt tables contain rows before backup. |
| Current access and persistence | Trusted HTTPS verifies certificate chain, endpoint identity and saved fingerprint. Check anonymous/disabled/missing-MFA denials, Administrator and scoped IT access, Staff inventory/IT-queue denials, unrelated personal-ticket/attachment denial, both current shared Department members, withheld private IT notes and exact text/PNG attachment bytes. Repeat after restart and container recreation. All table digests remain identical after signing out probe sessions; SQLite file bytes may differ, but its mode/owner and all rows are compared. |
| Independent receipts | Saved original-ticket acknowledgement survives restore while other authorised IT accounts remain unread. Saved message receipts survive restore. On the restored copy, acknowledge Updates over HTTPS with one Staff and one IT reader; the other Staff and IT accounts remain unread after restart and recreation. Only the two receipt tables may change. Original attachments count once as part of the original request. |
| Matching-image rollback | Restore the original complete schema-10 archive into another clean volume and use the matching v2.1 image. Repeat HTTPS/MFA/access/data checks and recreate. Compare every table and non-database file again and confirm the original source is unchanged. The old image is never run against a migrated database. |
| Bind ownership and optional features | Restore schema 32 into a fresh bind directory with the same files, modes and numeric runtime ownership. Keep Racks and Lifecycle disabled and their data present. Re-enable them on that copy and verify the original rack and Lifecycle date. Only expected feature/audit/sequence tables change. Runtime UID/GID is `10001:10001`; rootless host-visible ownership is recorded by the run. |

SQLite `integrity_check` and `foreign_key_check` are required for every snapshot, including the original, upgraded, restored, restarted/recreated and rollback states. Snapshot reads use a private temporary copy, preserving the stopped source. Private TLS/SMTP/account-email files retain mode `0600` and numeric owner/group `10001:10001` inside the container. Exact manifests are in [schema-10 stopped](manifests/schema10-stopped.json), [upgraded before population](manifests/upgraded-before-population.json), [schema-32 stopped](manifests/schema32-stopped.json), [restored after restart](manifests/restored32-after-restart.json) and [after receipt writes](manifests/restored32-after-receipt.json). They contain hashes and counts, not credential values or database rows.

## Attempts And Limitations

1. [Attempt 1](attempt1.txt), 53.420 seconds: pre-upgrade restore and 10→32 preservation passed; the next harness probe tried a transactional legacy policy helper on a read-only mount and failed. The final probe uses read-only policy queries. No application correction or weakened assertion. [Executed helper hashes](attempt1-harness.sha256).
2. [Attempt 2](attempt2.txt), 202.535 seconds: the narrower fixture completed upgrade, schema-32 recovery, employee receipt independence, rollback and bind/feature checks. Review then identified the need for populated pre-backup message receipts and an issued shared accessory. This passing run is retained but does not substitute for the final strengthened fixture. [Executed helper hashes](attempt2-harness.sha256).
3. [Attempt 3](attempt3.txt), 80.902 seconds: the strengthened archive restored, but a new unread assertion assumed that Service Desk Read alone authorised an accessory ticket. The two fictional IT readers lacked IT Assets access, so the application correctly omitted that ticket. The fixture now explicitly grants both required contexts. [Executed helper hashes](attempt3-harness.sha256).
4. Final execution, `caffoot-stage63-d63f402ee63f`, **passed**, 204.520 seconds: strengthened complete recovery, both independent receipt writes, matching-image rollback and bind/feature retention. See [result](rehearsal.txt) and [exact helper hashes](final-harness.sha256). Independent review and owner acceptance remain outstanding.

Final schema-10 archive SHA-256: `73919fb4ffea67dc5ad74b4b8f9584274dd96d2d22864246df67013971e035cf`. Final schema-32 archive SHA-256: `c58c28c2c05c10dbffd29d5bbdf54b6579306bb72d6782ffb0466b343c8d36a7`. Restored loopback TLS certificate SHA-256: `4f9126905444c9049051a6213a32a276f0b0897c32494a6727650716bfc9cabc`.

All attempts cleaned only their own labelled/named resources. [Final cleanup](cleanup.txt) checks the four exact rehearsal prefixes and removes the two locally built images without force or global prune. Rootless bind restoration reported host-visible UID/GID `65534:65534` and runtime `10001:10001`. Archives and fictional private data were removed, not retained as user backup material.

**Sidecars and shutdown:** the observed stopped snapshots contain no SQLite `-wal`/`-shm` sidecars. The archive helper includes every file and the snapshot helper copies any present database sidecars, but populated sidecar recovery was not exercised. Docker reports exit 137 after stopping these quiescent services; the harness confirms they are stopped before helper access. Consistent captured rows and integrity checks do not prove graceful shutdown, in-flight writer safety, hot backup or crash/sidecar recovery.

**Off-host/native disposition remains open with the owner:** the local `tarfile` helper and a backup volume on the same disposable daemon do not establish the owner's external backup utility, access-controlled off-host transport/storage, restoration after host loss, native ARM64/Pi filesystem mapping, or Portainer UI recovery. The approved Docker environment does not waive any mandatory native/off-host release requirement. Keep that gate open until the owner explicitly records either the required separately scoped check or an accepted limitation disposition. No such waiver or owner installation recovery was performed here.

The pending password-change proof is compared as stored time-limited state; restoring a proof does not extend its expiry or establish that an expired proof is usable. The deliberately stale enabled-Left-Company startup reconciliation and last-administrator conflict are not separately injected in this recovery fixture; prior accepted employment/MFA evidence retains its own limits. No separate populated historical schema-30/31 image restore is claimed: the fresh upgrade is published schema 10→32, and the populated recovery image is the exact frozen schema 32.

Private production-export disposition, #366 screenshot/guide reconciliation (including existing obsolete schema-31 recovery wording), affected authoritative website refresh, #443 independent final audit, release-finalisation/notices, exact-revision preflight and all privacy/analytics/release gates remain outstanding. Application and website freezes remain. No runtime/dependency changes, CI polling, PR promotion, merge, deployment or publication.

## Reproduce Only When Separately Authorised

Build exact `git archive` contexts with their own Dockerfiles and the full revision build argument as above. Set the local tags and an optional evidence directory outside `/data`:

```sh
CAFFOOT_FINAL_RECOVERY=1 \
CAFFOOT_V21_TEST_IMAGE=caffoot-final-verify:v21 \
CAFFOOT_V22_TEST_IMAGE=caffoot-final-verify:v22 \
CAFFOOT_FINAL_EVIDENCE=/tmp/caffoot-final-evidence \
python -m unittest discover -s tests -p test_final_schema32_recovery.py -v
```

Stop on an unexpected runtime/data/security failure. A passing disposable rehearsal still requires independent review and owner acceptance; it grants no installation or release authority.
