# Private Raspberry Pi Acceptance — Owner Runbook

**Development testing only.** Use this procedure only for an explicitly authorised private acceptance build. Confirm the existing private test environment, approved branch and exact revision before reuse. The published v2.2 baseline does not authorise an update, recovery rehearsal or production change. See [Development Status](Development-Status.md) for accepted native results and limitations.

## Fixed Test Boundary

- Existing checkout: `~/caffoot-stage2-bda35d`. Verify this location before reuse. `main` is the sole permanent branch; use an explicitly agreed temporary task branch only when required. Do not invent another checkout or deployment route.
- Existing private Portainer stack: `caffoot-test`, container `caffoot-test`, HTTPS port 8445, named volume `caffoot-test_caffoot_data` at `/data`. The private build and test host use ARM64.
- Production: container `caffoot-lite`, published image `ghcr.io/caffoot/caffoot-lite:v2.2.1` at this checkpoint, HTTPS port 8443, named volume `caffoot-lite_caffoot_data` at `/data`. Production and every unrelated stack are out of scope.
- The owner confirmed the private test data is disposable for authorised testing. Preserve snapshots and matching images needed for any recovery rehearsal. Never delete production data, use global Docker pruning, or reuse the production mount.
- Keep the private stack's existing port, environment, TLS settings and data mapping when changing an image. Do not replace its definition with a generic installation template. Do not share environment secrets, IP addresses, private exports or credentials in evidence.

## 1. Read-Only Preflight

From the Pi SSH session, inspect only the relevant containers and their mounts:

```sh
docker ps -a --filter name=caffoot --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}'
docker inspect caffoot-test caffoot-lite --format '{{.Name}}{{range .Mounts}}{{printf "\n  %s: %s -> %s" .Type .Source .Destination}}{{end}}'
```

Both named volumes above were confirmed separate at the December candidate checkpoint. Repeat this check before every image update. Stop if the stack identities, mounts or isolation differ. Check available storage and retain access to the matching old image. For data that needs preservation, use the [complete stopped-volume backup procedure](../how-tos/features-and-instructions/v2.2/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) before updating.

## 2. The Four Familiar SSH Commands

For an explicitly authorised build from `main`, run these commands in order, checking each result. If a temporary task branch is authorised, use that agreed branch instead of `main`; verify the checkout is on that branch before pulling. Stop if it is not.

```sh
cd ~/caffoot-stage2-bda35d
git status --short --branch
git pull --ff-only origin main
python3 scripts/build_private_acceptance.py --expected-branch main --expected-commit APPROVED_FULL_SHA
```

**Mandatory revision gate between commands 3 and 4:** run `git rev-parse HEAD` and check the complete SHA against the explicitly authorised candidate. Confirm the checkout remains clean and on the explicitly agreed branch. Stop on any mismatch, local changes or failed fast-forward; do not reset, force-pull or build the wrong revision.

Replace `APPROVED_FULL_SHA` with the owner's explicitly approved full 40-character commit SHA. For an approved temporary branch, replace `main` in both the pull command and `--expected-branch` with that exact branch name. Both helper arguments are mandatory: do not fill them automatically from the current checkout, since that would not check it against the approval. A tooling correction does not approve a combined application acceptance revision; obtain that approval separately.

Before invoking Docker, the helper rejects a detached HEAD, a branch or commit mismatch, an incomplete or invalid SHA, and any tracked or untracked working-tree changes. It uses the exact committed Git archive and embeds its full revision label, then verifies the built image's revision before any optional export. Optional `--save /path/to/private-acceptance.tar` exports a private Docker archive; optional `--build-ca /path/to/trusted-ca-bundle.pem` retains the existing private build-proxy CA behaviour. It produces a local `caffoot-lite:private-<first-12-characters-of-SHA>` image. It does not push an image, update Portainer or modify data volumes.

## 3. Verify The Local Image

Inspect the built tag reported by the helper, substituting only the approved revision's first 12 characters:

```sh
docker image inspect caffoot-lite:private-APPROVED_SHORT_SHA --format 'Architecture: {{.Architecture}} | Revision: {{index .Config.Labels "org.opencontainers.image.revision"}}'
```

Compare the full returned revision with the approved commit and require `arm64`. Stop if either differs. A tag alone is not proof of a successful build.

## 4. Update The Existing Private Stack In Portainer

1. Open **Stacks → caffoot-test → Editor**. Check the existing configuration and data mapping.
2. Replace only the existing `image:` line with the exact local `caffoot-lite:private-<first-12-characters-of-approved-SHA>` tag that passed inspection.
3. Select **Update the stack**, leaving the image re-pull option disabled; this image exists locally. If Portainer reports a registry pull error, stop and investigate rather than publishing the image or switching to another stack.
4. After the update, inspect the containers and mounts again with the preflight commands. Verify the private image, running status, correct HTTPS endpoint and expected schema; sign in only after confirming the trusted certificate. Confirm production retains its original image and volume. Stop on migration, startup or isolation errors.

The remembered automatic SSH stack-update command was not recovered. The fourth recovered SSH command builds the image; it does not change the stack. Manual Portainer editing is the documented route. Do not guess a Portainer API call, Compose file location or an alternative automatic deployment command.

## 5. Acceptance And Evidence

Record the exact commit, image revision, architecture, relevant native browser/device, pass/fail results and outstanding limitations. Use fictional records and sanitised results. Do not treat the image build as proof of successful migration, Portainer operation, Safari compatibility, or recovery. Obtain separate approval for any destructive recovery procedure, application correction, merge or publication.

Authority: [approved private testing arrangement](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-6891505360), [Stage 6 plan](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7020041373), [Stage 6.5 sign-off](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7133639567). The [original dated runbook](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-guide/Private-Raspberry-Pi-Acceptance.md) records the historical commands and their limits; new testing needs its own authorisation.
