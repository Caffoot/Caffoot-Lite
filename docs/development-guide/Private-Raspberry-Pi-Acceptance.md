# Private Raspberry Pi Acceptance — Owner Runbook

Use this procedure for each explicitly authorised private acceptance build. Alan and Dave follow the same sequence. Agree the scope with the product owner and explain the purpose and expected result of each test before starting it. Reuse accepted automated and manual results where they still apply. Repeat a successful test only for a technical reason, such as a change to the behaviour it covered.

**Production is outside development testing.** Read its container name, image and mounts only to confirm separation. Do not deploy, sign in to test, change configuration, copy live data or use the production volume. All unrelated stacks are out of scope.

<a id="fixed-test-boundary"></a>
<a id="1-read-only-preflight"></a>

## 1. Confirm The Revision And Test Environment

Confirm the approved branch, full 40-character commit SHA, expected schema and affected acceptance checks. Use the agreed ARM64 Raspberry Pi and existing checkout `~/caffoot-stage2-bda35d`; verify the path before reuse. `main` remains the sole permanent branch. Use the exact approved branch for this build, normally the temporary release development branch. Do not invent a new checkout or deployment route.

From the Pi SSH session, run this read-only batch to list the containers and inspect the test mount.

```sh
docker ps -a --filter name=caffoot --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}'
docker inspect caffoot-test --format '{{.Name}}{{range .Mounts}}{{printf "\n  %s: %s -> %s" .Type .Source .Destination}}{{end}}'
```

Only if the listing shows production is present, run the read-only inspection below. Record its image from the listing and its mount from the inspection for step 5; do not assume a fixed production version. If Steve confirms production is intentionally absent and the listing agrees, record that and skip this command.

```sh
docker inspect caffoot-lite --format '{{.Name}}{{range .Mounts}}{{printf "\n  %s: %s -> %s" .Type .Source .Destination}}{{end}}'
```

Expect the private Portainer stack and container `caffoot-test` on HTTPS port 8445, with `caffoot-test_caffoot_data` mounted at `/data`. When present, production `caffoot-lite` uses port 8443 and `caffoot-lite_caffoot_data` at `/data`. Stop if identities, mounts or isolation differ, storage is insufficient, or the approved branch or revision cannot be confirmed.

## 2. Back Up Test Data Where Required

Confirm which test data is disposable and which needs preserving. Before an update that must preserve records, make a [complete stopped-volume backup](../how-tos/features-and-instructions/v2.3.2/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) of the **test** volume and retain its matching image. Stop the test container only. Keep any backups and matching images needed for recovery. Recovery and rollback rehearsals require a separately agreed, concise procedure; do not start one here or weaken a mandatory release check.

<a id="2-the-four-familiar-ssh-commands"></a>

## 3. Build The Approved Candidate

In the existing SSH session, check the checkout and branch before pulling. Replace `APPROVED_BRANCH` in both commands and `APPROVED_FULL_SHA` with the exact approved values. Keep the manual gates between batches.

```sh
cd ~/caffoot-stage2-bda35d && git status --short --branch
```

Continue only when the checkout is clean and on the approved branch. If the reused checkout tracks only an earlier branch, stop before pulling or building. See the [recorded branch-tracking remedy](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7697458358); Alan must confirm the appropriate additive tracking change for the approved branch before you proceed. Recheck the clean checkout and approved branch afterwards. Do not reset or force-pull.

```sh
git pull --ff-only origin APPROVED_BRANCH && git rev-parse HEAD && git status --short --branch
```

Compare the **full** returned SHA with the owner-approved SHA. Stop on any mismatch, local changes, detached HEAD or failed fast-forward. Do not reset, force-pull or substitute the current checkout SHA for the approved value.

```sh
python3 scripts/build_private_acceptance.py --expected-branch APPROVED_BRANCH --expected-commit APPROVED_FULL_SHA
```

The existing helper independently checks the branch, clean checkout and exact SHA. It builds from the committed Git archive, verifies the full image revision label and reports the image ID. It creates a local tag `caffoot-lite:private-<first-12-characters-of-SHA>` without publishing, updating Portainer or changing a volume. Only use the existing optional `--save` private archive or `--build-ca` trusted proxy CA options when required and agreed.

<a id="3-verify-the-local-image"></a>
<a id="4-update-the-existing-private-stack-in-portainer"></a>

## 4. Update Only The Test Stack Image

Before opening Portainer, verify the local image:

```sh
docker image inspect caffoot-lite:private-APPROVED_SHORT_SHA --format 'ID: {{.Id}} | Architecture: {{.Architecture}} | Revision: {{index .Config.Labels "org.opencontainers.image.revision"}}'
```

Require `arm64` and the approved full revision. Record the image ID for the running-container check.

In **Stacks → caffoot-test → Editor**, replace only the `image:` line with the verified local tag. Keep the port, environment, TLS settings and volume mapping unchanged. Immediately before selecting **Update the stack**, confirm the editor is for `caffoot-test`, never `caffoot-lite`. Then select **Update the stack** with image re-pull disabled. Stop on a registry pull error. Do not publish the image, replace the stack definition or substitute an SSH, API or Compose deployment route.

## 5. Verify The Running Container Immediately

Repeat the read-only container and mount checks from step 1. Then check that the test container is running the exact local image ID inspected in step 4.

```sh
docker inspect caffoot-test --format 'Image ID: {{.Image}} | State: {{.State.Status}}{{if .State.Health}} | Health: {{.State.Health.Status}}{{end}}'
```

Require the original test volume at `/data`, the expected running state and a healthy result where a Docker health check is configured. Check the test HTTPS endpoint with its trusted certificate, application readiness and expected schema. A running container or a matching tag alone is not proof of readiness. If production was present, confirm its image and volume are unchanged. If it was intentionally absent, confirm it is still absent. Stop on an image, mount, TLS, readiness, migration or isolation mismatch.

## 6. Verify Login And Session Behaviour

Use the agreed native browser and test account against the verified test endpoint. Check that sign-in works as expected, including required MFA. Check the agreed session behaviour, such as the expected state of a fresh browser session or a session that should be retained or revoked. State the expected result before testing; do not treat an unexpected session as a pass. Never include credentials, tokens or private environment details in evidence.

## 7. Test Affected Functionality And Existing Records

Check the approved changed journeys and representative existing test records. Use fictional or sanitised data and verify that retained records still behave as expected, including after a reload where persistence matters. Reuse accepted results where they cover the approved revision or unchanged behaviour; do not rerun unrelated successful tests. Stop on an unexpected result and record what happened. Do not improvise a fix, broaden the scope or rehearse recovery.

<a id="5-acceptance-and-evidence"></a>

When onboarding or general requests are in scope, verify a fresh installation separately from the restored-data path. Leave all six features off on the fresh copy; check **Your Workspace**, personal requests and an IT on-behalf request using fictional Staff identities. Check the existing requester and Department visibility rules. For a restored existing copy, check onboarding is not re-offered and existing choices, tickets and attachments remain available to the correct accounts. Reuse accepted test evidence. The full matching-image stopped-volume rehearsal remains a separate release gate.

## 8. Record Results, Tidy Up And Finish

Record the exact commit, image ID and revision, architecture, native browser/device, checks performed and reused, actual outcomes and remaining limitations in the existing acceptance record. Keep unrun or blocked checks separate from passes. Follow the [existing release safeguards](../standards/Security-Fixes-and-Releases.md); private acceptance does not approve release, merge, publication or production deployment.

After owner approval, remove only named obsolete development images and temporary test volumes that are no longer in use or needed for recovery. Keep the active test volume and matching recovery images. Never use global Docker pruning. Stop when the agreed acceptance criteria are met and report any outstanding release gates.

See [Development Status](Development-Status.md) for accepted native results and limitations. Historical references: [approved private testing arrangement](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-6891505360), [Stage 6 plan](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7020041373), [Stage 6.5 sign-off](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7133639567) and the [original dated runbook](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-guide/Private-Raspberry-Pi-Acceptance.md). They record earlier decisions and do not authorise a new acceptance run.
