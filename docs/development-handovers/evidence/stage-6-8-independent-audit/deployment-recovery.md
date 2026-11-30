# Deployment, recovery and publication safeguards — section checkpoint

Reviewed application: `2c85fbf44f3cefcc924ad138eee32cc3303bc284`, 30 November 2026. Partial audit; no fresh installation/recovery acceptance claimed.

## Completed independent inspection

Read root Dockerfile, both ignore files, compose.yaml, portainer-v2.2.yaml, backend/deployment_settings.py, backend/tls.py, scripts/build_private_acceptance.py, complete scripts/verify_release.py, publication and Compose lifecycle workflows, tests/test_compose_lifecycle.py, tests/test_deployment_settings.py, tests/test_final_schema32_recovery.py and accepted final recovery README/configuration manifest. Reviewed installation and upgrade/recovery guidance; exhaustive file-by-file semantic review remains outstanding.

Runtime packaging uses Python 3.12 Alpine, OpenSSL/tzdata, explicit COPY paths, UID/GID 10001, persistent /data and a fixed internal HTTPS listener on 8080. CAFFOOT_PORT describes the published host port. Root Compose passes TZ without a fallback; guide/Portainer require operator TZ. The private-image placeholder and unreleased notices are intentional at this gate. Health checks explicitly skip trust and prove liveness only; guidance requires independent certificate identity/trust verification. TLS keys are mode 0600, TLS minimum 1.2, certificate identity is persisted and incomplete pairs fail closed.

Private build helper requires clean milestone-1 source, git archive and an OCI source label; it does not publish. Publication is manually invoked from main by the named maintainer, requires existing backend/browser/Docker/documentation/secret-history checks, verifies unchanged main, refuses tag/release collisions, builds AMD64/ARM64 and checks anonymous image inspection before publishing the Release. These are static safeguards, not evidence of an authorised or successful release.

## Actual checks, preserved from initial execution

`python -m unittest tests.test_deployment_settings tests.test_release_preflight tests.test_tls -v`: **42 tests passed**, 2.011 seconds. Full output: deployment-focused-tests.log. No rerun on resume.

`python scripts/verify_release.py`: read-only repository consistency passed for v2.2; no publication.

`python scripts/verify_release.py --version v2.2`: refused unreleased candidate content in README.md, as required. Expected negative check, not a release defect. This script only checks files; no publication workflow was executed.

## Accepted recovery evidence reused

The approved source index links #351 7277924160 and 7277941342. Final local AMD64 schema10→32 stopped-volume restore/rollback evidence and strengthened fixture were inspected, including retained failed attempts, exact-source/image identities, table/file comparisons, receipt independence and cleanup. No recovery rehearsal repeated. Runtime is unchanged from frozen 4c72ffcc6b0799098b3119c0bf577082783f50e2; schema.py declares 32.

Native ARM64/Pi/Portainer recovery, off-host/host-loss tooling, active-writer/hot/crash/sidecar recovery, graceful shutdown and actual private production exports remain unverified/accepted limitations. Do not describe any as passed. Public v2.2 image/release availability and final notices/help repinning remain separately gated.

## Next action

Complete deployment file register and cross-check all guide/Compose examples and supported legacy import evidence. Reuse completed recovery evidence. No findings confirmed in this bounded section; this does not establish whole-deployment or whole-application correctness.
