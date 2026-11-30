# Approved specification and evidence index

Audit date: 30 November 2026. Reviewed candidate: `2c85fbf44f3cefcc924ad138eee32cc3303bc284`; executable `4c72ffcc6b0799098b3119c0bf577082783f50e2`; schema 32. This is an audit source index, not a claim that each linked requirement has passed.

## Authority and mandatory additions

- [#443](https://github.com/Caffoot/Caffoot-Lite/issues/443): full current-source and approved-behaviour review; actual isolated UI/API positive and negative security exercises; code/naming/accessibility/design standards; all current documentation and screenshots; traceable independent report and findings.
- [7185179385](https://github.com/Caffoot/Caffoot-Lite/issues/443#issuecomment-7185179385): individual current public document/configuration/template review, recording version applicability, accuracy, links, evidence, status and findings. Named examples are not exhaustive.
- [7185504577](https://github.com/Caffoot/Caffoot-Lite/issues/443#issuecomment-7185504577): complete v2.2 inventory against published v2.1, approved issues, merged PRs, actual source and evidence, including security/usability/deployment/technical corrections; distinguish internal maintenance and deferred work; reconcile notes and website.
- [7188395827](https://github.com/Caffoot/Caffoot-Lite/issues/443#issuecomment-7188395827): active and historical browser storage, legacy reachability, cache, logout/account changes/revocation and subsequent-user exposure; distinguish dormant code/preferences from actual risk; no speculative deletion.
- [7279149582](https://github.com/Caffoot/Caffoot-Lite/issues/443#issuecomment-7279149582): explicit execution authority for all above. One fictional disposable development environment, established tooling, actual browser coverage labelled separately from native evidence; no production/Pi/private credentials/dependencies/scanners. Evidence-only branch/draft PR with resumable early checkpoints; no remediation, CI polling, promotion, merge, deployment, publication, analytics or finalisation. Review the existing approved guide/release structure without relocating or rewriting it; older relocation proposals are historical.

The issue body and all four comments were read. Both repository AGENTS.md and application CONTRIBUTING.md are required authority; the backend reviewer read application AGENTS.md and CONTRIBUTING.md. Security findings must follow SECURITY.md disclosure boundaries; no secrets/private data belong in this public evidence.

## Stage source order and supersessions

| Stage | Authoritative starting points | Important later decisions |
|---|---|---|
| 1 Security | [#350](https://github.com/Caffoot/Caffoot-Lite/issues/350), #365, PR #358 | #350 comments 6789506854/6789743317: absent legacy grant maps to Inherit; positive grants become explicit overrides; every account receives Staff Member; all old sessions revoked; account_permissions retained inert. 6789837064: secure existing-account pre-login MFA. 6789935818: server-generated impact, session/action/state proof, transactional stale rejection, audit/session invalidation. 6790757732: additive integration into pinned actual v2.1 Users UI. |
| 2 Optional sections | [#238](https://github.com/Caffoot/Caffoot-Lite/issues/238), final technical contract 6821230015, sign-off 6821305378; PRs #371–375/#376 | Fresh optional sections off; existing installations preserve prior sections on; feature-off composes with RBAC and retains data. Optional basic addresses never auto-allocate. Explicit Link to IPAM; hidden Rack placement survives unrelated edits. |
| 3 People/assets/handovers | [#368](https://github.com/Caffoot/Caffoot-Lite/issues/368), current top specifications #232/#352/#292 | #351 workflow register 6850778787 is an index, not an exhaustive specification; 6850405493 is a historical draft. #368 indexes exact functional previews, Staff/account linkage, employee-safe equipment, canonical identity, stock/circulation, hardware and transaction/history invariants. |
| 4 Purchasing/suppliers/lifecycle | [#369](https://github.com/Caffoot/Caffoot-Lite/issues/369), #349/#286, batches #410–413, PRs #414–416/#418 | Detailed readiness 6971424966, sign-off 7007760294. Later comments supersede body: Purchasing dashboard; Device Supplier on General; Lifecycle on IT Dashboard; company-owned tracked Issues; separate Contact Notes; supplied equipment deduplicated. No quotations/PO/accounts. |
| 5 Service Desk/email | [#419](https://github.com/Caffoot/Caffoot-Lite/issues/419), #233/#355, batches #420–425 | Master includes Work Started once per resolution attempt; reopening event counts; old-custody privacy; effective-dated calendar/TZ/DST; immutable closed attempts; variables/template limits and private eligible notification recipients. Completion #351 7112322428, integration 7771320014e6736212b224e3ef47cf047436dd33. |
| 6 Extensions/acceptance | [#351 seven-workstream plan 7020041373](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7020041373), subsequently eighth audit gate #443 | #347 passwords; #445 imports; #446/#504 recovery; #431/#447 shared Departments; #448 regression; #450–501 native corrections; #366/#503 documentation. Latest explicit owner decisions supersede historical planning headings. |

### Shared Departments and associated accessory privacy

[#431 7128685595](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7128685595) explicitly supersedes its issue body and initial 7112615437 privacy proposal. Eligible Desktop/Laptop/Printer Devices have one Staff Member OR one/multiple equal Departments, no primary owner. Current assigned Departments can access all Department tickets within current physical custody, including tickets predating their addition. Removal revokes access and notifications immediately; re-addition restores current-custody access. Prior personal/physical custody stays private. Employee creation warning applies even to one Department, with no extra checkbox.

[7129279230](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7129279230) and [7129437209](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7129437209): one canonical custody, original stock recipients preserved, accessory issues atomic with associations; Department relationship edits are not physical stock movements.

[7131158752](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7131158752) and [7131342057](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7131342057): current accessories follow Device custody. Historical accessory ticket audience must never expand; if original audience cannot be verified restrict it to authorised IT. Apply to lists/details/replies/direct files and notifications, including queued delivery checks.

## Frozen interface sources

Preserve `docs/milestone-01-stage-2-3-previews` permanently. Original twelve sources are indexed by `docs/development-guide/Approved-HTML-Integration.md` and `interface/design-sources.json`, reference `c26db4a56bbc30f95b56201e81a7a76d13c6037b`.

- Stage 2: `future-design/stage-2-previews/caffoot-optional-features-integrated-settings-review.html` and `caffoot-stage2-ipam-and-device-details-review.html`.
- Stage 3: #368's exact source hierarchy indexes Staff/login/navigation/assignments, Receive Stock, Return/Correct Movement, dashboard/journey and Server previews. Functional references do not replace existing approved visuals.
- Stage 5: four `future-design/stage-5-previews/01-service-desk-it.html` through `04-email-templates-branding.html`.
- Stage 6.4 [7129171072](https://github.com/Caffoot/Caffoot-Lite/issues/431#issuecomment-7129171072): Device Assignment at `d7e44def831c28f63a02a8092e66201281f2e78f`; Departments/My Equipment at `1fb2c6c7323257c4681d4fa70d52f1a36a7c881e`; Department Tickets at `243f1b82baae25dfb2f2759b8bcb97248926c795`. Additions only, no simulation controls.
- Stage 6.6 #456/#461/#458 additions: #351 7163601697, accepted integration 7168830919. #454/#459 bounded visuals/palette: #351 7170773668 and issue decisions 7170755725/7169342260.

## Accepted evidence and limits

| Source | Reusable evidence and explicit limits |
|---|---|
| #351 7133639567, Stage 6.5 | PR #448 head bbb1e810eecc8fc7a766a14f9c4f2aab6bfb617a; `evidence/stage-6-5/README.md`. Reported 257 focused backend passes, Compose persistence and selected HTTPS Chromium/Firefox/automated WebKit. Two private-export cases skipped. Initial Chromium timeout passed unchanged-head rerun; cause unconfirmed. |
| #351 7275947519, final native | Frozen executable/schema32/private ARM64. #452 Tests1–108:107 pass outcomes; original Test105 failure retained with #481 correction acceptance. Native Staff/custody/privacy/MFA/recovery/reporting/iPhone Safari/proxied HTTPS/rack preview within recorded scope. No fresh tests or independent endpoint audit. Physical print/exhaustive permutations and exact browser/cert/health/identity limits retained. |
| #351 7277156477, images | Four exact approved light desktop originals/hashes: named Department, physical assignment, legacy readable expanded details, restricted unavailable values. No fresh capture instrumentation; temporary teststaff permission restoration unconfirmed. |
| #351 7277924160, recovery | #504 head 9dee48092bd4c3af581ec06a175752082c13fe6f, merge f927270a7bdc4ebaf7bfdc2538bd114012bbf678. Exact-source local AMD64 schema10→32 and complete stopped-volume matching-image restore/rollback within fictional fixture. Native Pi/Portainer/ARM64, off-host/host-loss, active-writer/hot/crash/sidecar/graceful-shutdown unverified. Do not repeat absent technical reason. |
| #351 7277941342, exports | Owner accepts retained private-production-export limitation. Genuine published v1.3.3 fictional-export evidence and Test101 owner report reusable; raw runner output/private production exports not supplied. Actual production exports unverified, no blanket compatibility claim. |
| #366 7278926784 and #351 7279000010 | Stage6.7 accepted then #503 merged: 34 documentation/content/image/evidence changes, no runtime/config/workflow changes or fresh tests/post-merge CI claimed. |
| #496 7279061304 | Completed closure accepts ordinary AND expanded readable Audit Trail and 3 genuine incorporated images. Historical fallback/restricted values/history/export/access retained; no fresh runtime/browser or permission-restoration verification. Current claims that Stage6.7 acceptance/#496 closure are outstanding are stale; dated historical evidence remains valid. |

### Screenshot acceptance source register

All refs below are #366 comments. Historical capture-time pending flags do not override later owner decisions.

- 7A: 7211815146; 7B: 7212506766.
- 7C: owner 7218536926, independent review 7218523405. 41 new paths +2 narrow historical reuse; editorial limits reserved Batch8, no recapture.
- 7D: owner 7218601672, review 7218568474. 36 new paths +3 shared 7C; two inadequate saved-lifecycle-date frames retained historically, written explanation/clearer dashboard selected later.
- 7E: owner 7218633099, review 7218618146. 25 new paths/23 distinct contents +2 reuse; R3 IT retention is reported API evidence only. Warning/audience, visible-state, duplicate and category editorial limits retained.
- 7F–H: 7224015412 at 5338f3903d39714999fab068025d99869be44c63; zero new captures,33 reused images/35 placements. Independent review of11 existing illustrations, not exhaustive recertification. First-run/Recording Coverage text-only; no installation/recovery rerun certification.
- Batch8: 7227585243 at 8c680f3cd540a91df50299b8243f480fc9857242; all eight documentation batches owner accepted draft preparation. Independent review did not repeat entire220-document audit. Repository release-file preparation accepted7227869430; integrated all eight at a23670bdd2b520feda6003a35a45be6df7561fc5 per7228963307.

## Remaining intentional release gates

Independent audit, separately approved corrections/reverification, final notices/help repinning, strict final preflight, separate main/release authority, image/publication verification, final publishable website refresh and separate website deployment/privacy/analytics/launch decisions remain. Website #32 exact draft7e6c4d9ffd6c788c3a8cde886abab3430794e9c9; authoritative input943873c317141d2bb23255ced0bcb4e181d29b01; renderer3f59d0f47773e95f1482b1956f1c84457d0087a3. No publication pass follows from offline acceptance.
