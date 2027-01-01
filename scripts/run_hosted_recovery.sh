#!/usr/bin/env bash
# Run only from the exact, independently verified protected-main workflow.
# The v2.3.4 contract in #686 requires separate approval before execution.
set -euo pipefail
umask 077

phase=${1:-}
case "$phase" in prepare|rehearse|cleanup) ;; *) exit 1 ;; esac
[[ "$GITHUB_REPOSITORY" == Caffoot/Caffoot-Lite &&
   "$GITHUB_EVENT_NAME" == workflow_dispatch &&
   "$GITHUB_REF" == refs/heads/main &&
   "$GITHUB_WORKFLOW_REF" == Caffoot/Caffoot-Lite/.github/workflows/recovery-rehearsal.yml@refs/heads/main &&
   "$GITHUB_ACTOR" == sdelnevo && "$GITHUB_ACTOR_ID" == 23073374 &&
   "$TRIGGERING_ACTOR" == sdelnevo && "$GITHUB_RUN_ATTEMPT" == 1 &&
   "$GITHUB_WORKFLOW_SHA" =~ ^[a-f0-9]{40}$ && "$GITHUB_WORKFLOW_SHA" == "$GITHUB_SHA" &&
   "$RUNNER_ENVIRONMENT" == github-hosted && "$RUNNER_OS" == Linux ]]
[[ "$RELEASE_VERSION" == v2.3.4 && "$PLATFORM" =~ ^(amd64|arm64)$ &&
   "$GITHUB_RUN_ID" =~ ^[1-9][0-9]*$ ]]
root=$(realpath -e -- "$RUNNER_TEMP")
work=$RECOVERY_WORK
prefix="$root/caffoot-recovery-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT."
[[ "$work" == "$prefix"* && "${work#"$prefix"}" =~ ^[A-Za-z0-9]{6}$ &&
   -d "$work" && ! -L "$work" && "$(realpath -e -- "$work")" == "$work" ]]
repo=https://github.com/Caffoot/Caffoot-Lite.git
registry=ghcr.io/caffoot/caffoot-lite
ns="caffoot-recovery-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
probe_net="$ns-probe-net"
probe="$ns-probe"
unset DOCKER_CONTEXT DOCKER_TLS_VERIFY DOCKER_CERT_PATH DOCKER_API_VERSION BUILDX_BUILDER
export DOCKER_HOST=unix:///var/run/docker.sock
docker_local=(docker --host=unix:///var/run/docker.sock)
export PYTHONDONTWRITEBYTECODE=1

# Keep ordinary preparation, rehearsal and cleanup output in Actions.
# Structured receipts and registry credentials are not printed.
exec 3>&1
trap 'rc=$?; printf "Recovery %s: launcher line %s failed (exit %d).\n" "$phase" "$LINENO" "$rc" >&2' ERR
trap 'rc=$?; if ((rc)); then
    if [[ "$phase" == cleanup ]]; then
        if [[ -e "$work" || -L "$work" ]]; then
            printf "Cleanup incomplete (exit %d); disposable VM disposal is the backstop.\n" "$rc" >&3
        fi
    else
        printf "Recovery %s failed (exit %d). See the preceding operation and test output.\n" "$phase" "$rc" >&3
    fi
fi' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
stage() {
    printf '%s\n' "$1" >"$work/stage"
    printf '%s %s\n' "$(date +%s)" "$1" >>"$work/stage-timeline"
    printf 'Recovery stage: %s\n' "$1" >&3
}

select_candidate() {
    # Version-specific approval is maintained in trusted main, not in an
    # editable comment or in values supplied by the candidate branch.
    python3 -I - <<'PY_SELECTION'
import ast, base64, hashlib, json, os, pathlib, re, sys, urllib.parse, urllib.request

base = "https://api.github.com/repos/Caffoot/Caffoot-Lite"

def get(path):
    print(f"Checking GitHub {path}", file=sys.stderr, flush=True)
    request = urllib.request.Request(base + path, headers={
        "Accept": "application/vnd.github+json", "User-Agent": "Caffoot-Recovery",
        "Cache-Control": "no-cache, max-age=0", "Pragma": "no-cache"
    })
    with urllib.request.urlopen(request, timeout=15) as response:
        # A paginated PR result cannot establish uniqueness.
        assert not response.headers.get("Link")
        return json.load(response)

version = os.environ["RELEASE_VERSION"]
platform = os.environ["PLATFORM"]
# Only a separately authorised rehearsal of the integrated release may use these inputs.
assert version == "v2.3.4"
issue, expected_pr = 686, 640
repository = get("")
name = "Caffoot/Caffoot-Lite"
assert repository["full_name"] == name and repository["visibility"] == "public"
assert repository["default_branch"] == "main" and repository["fork"] is False
audit = get(f"/issues/{issue}")
assert audit["number"] == issue and audit["state"] == "open" and "pull_request" not in audit

def validate_pr(pull):
    assert pull["number"] == expected_pr and pull["state"] == "open" and pull["draft"] is True
    assert pull["head"]["repo"]["full_name"] == name and pull["base"]["repo"]["full_name"] == name
    assert pull["head"]["ref"] == version and pull["base"]["ref"] == "main"
    assert re.fullmatch(r"[a-f0-9]{40}", pull["head"]["sha"])
    return pull["head"]["sha"]

query = urllib.parse.urlencode({"state": "open", "head": f"Caffoot:{version}", "base": "main", "per_page": 100})
pulls = get("/pulls?" + query)
assert isinstance(pulls, list) and len(pulls) == 1
candidate = validate_pr(pulls[0])
pull = get(f"/pulls/{expected_pr}")
assert pull["merged"] is False and validate_pr(pull) == candidate
branch = get("/git/ref/heads/" + version)
assert branch["ref"] == "refs/heads/" + version
assert branch["object"]["type"] == "commit" and branch["object"]["sha"] == candidate
commit = get("/git/commits/" + candidate)
assert commit["sha"] == candidate
tree = commit["tree"]["sha"]
assert re.fullmatch(r"[a-f0-9]{40}", tree)
# Use the existing published release record on the verified main checkout.
# Never derive the source from moving main or a mutable package tag alone.
release = get("/releases/latest")
source_tag = release["tag_name"]
def version_parts(tag):
    assert re.fullmatch(r"v[1-9][0-9]*\.[0-9]+\.[0-9]+", tag)
    return tuple(map(int, tag[1:].split(".")))
assert source_tag == "v2.3.3" and version_parts(source_tag) < version_parts(version)
assert release["draft"] is False and release["prerelease"] is False
assert release["name"] == "Caffoot Lite " + source_tag and release["published_at"]
assert type(release["id"]) is int and release["id"] > 0
tagged = get("/releases/tags/" + source_tag)
assert (tagged["id"], tagged["tag_name"], tagged["draft"], tagged["prerelease"]) == (release["id"], source_tag, False, False)
tag = get("/git/ref/tags/" + source_tag)
assert tag["ref"] == "refs/tags/" + source_tag and tag["object"]["type"] == "commit"
source_revision = tag["object"]["sha"]
assert re.fullmatch(r"[a-f0-9]{40}", source_revision)
dependencies = (pathlib.Path(os.environ["RECOVERY_WORK"]) / "trusted/docs/technical-details/Dependencies.md").read_text()
records = re.findall(
    r"^The \[published " + re.escape(source_tag) +
    r" build\]\(https://github\.com/Caffoot/Caffoot-Lite/actions/runs/([1-9][0-9]*)\)[^\n]*?"
    r"`(sha256:[a-f0-9]{64})`", dependencies, re.MULTILINE)
assert len(records) == 1
publication_run, source_index = records[0]
run = get("/actions/runs/" + publication_run)
assert (run["id"], run["head_sha"], run["head_branch"], run["event"], run["status"], run["conclusion"]) == (
    int(publication_run), source_revision, "main", "workflow_dispatch", "completed", "success")
assert run["path"] == ".github/workflows/publish-release.yml"
jobs = get("/actions/runs/" + publication_run + "/jobs")["jobs"]
publication = [job for job in jobs if job["name"] == "Create approved tag, Docker images and GitHub Release"]
assert len(publication) == 1 and publication[0]["status"] == "completed" and publication[0]["conclusion"] == "success"
publication_job = publication[0]["id"]
assert type(publication_job) is int and publication_job > 0

# Read schema declarations as data at the exact commits, not executable code.
def schema_at(revision):
    blob = get("/contents/backend/schema.py?ref=" + revision)
    assert blob["encoding"] == "base64"
    module = ast.parse(base64.b64decode(blob["content"]).decode())
    values = [node.value.value for node in module.body if isinstance(node, ast.Assign)
              and any(isinstance(target, ast.Name) and target.id == "SCHEMA_VERSION" for target in node.targets)
              and isinstance(node.value, ast.Constant)]
    assert len(values) == 1 and type(values[0]) is int and values[0] > 0
    return values[0]
source_schema, target_schema = schema_at(source_revision), schema_at(candidate)
assert (source_schema, target_schema) == (38, 41), "Unsupported reviewed migration contract"
contract = f"{source_schema}-to-{target_schema}"

# The public index was recorded when publication was verified. Check its
# content, the current tag, native manifest and config without pulling layers.
registry = "https://ghcr.io"
package = "caffoot/caffoot-lite"
print("Checking anonymous registry access", file=sys.stderr, flush=True)
with urllib.request.urlopen(registry + "/token?" + urllib.parse.urlencode(
        {"scope": "repository:" + package + ":pull", "service": "ghcr.io"}), timeout=15) as response:
    token = json.load(response)["token"]
assert isinstance(token, str) and token
def registry_get(path, expected=None, manifest=False):
    print(f"Checking registry {path}", file=sys.stderr, flush=True)
    request = urllib.request.Request(registry + "/v2/" + package + "/" + path, headers={
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json",
        "User-Agent": "Caffoot-Recovery",
        "Cache-Control": "no-cache, max-age=0", "Pragma": "no-cache",
    })
    with urllib.request.urlopen(request, timeout=15) as response:
        raw = response.read(2 * 1024 * 1024 + 1)
        assert len(raw) <= 2 * 1024 * 1024
        actual = "sha256:" + hashlib.sha256(raw).hexdigest()
        assert actual == expected
        if manifest:
            assert response.headers.get("Docker-Content-Digest") == actual
    return json.loads(raw)
index = registry_get("manifests/" + source_index, source_index, True)
registry_get("manifests/" + source_tag, source_index, True)
matches = [item for item in index["manifests"] if item.get("platform", {}).get("os") == "linux"
           and item.get("platform", {}).get("architecture") == platform]
assert len(matches) == 1
source_manifest = matches[0]["digest"]
assert re.fullmatch(r"sha256:[a-f0-9]{64}", source_manifest)
manifest = registry_get("manifests/" + source_manifest, source_manifest, True)
source_config = manifest["config"]["digest"]
assert re.fullmatch(r"sha256:[a-f0-9]{64}", source_config)
config = registry_get("blobs/" + source_config, source_config)
assert config["os"] == "linux" and config["architecture"] == platform
assert config["config"]["User"] == "10001:10001"
labels = config["config"]["Labels"]
assert labels["org.opencontainers.image.revision"] == source_revision
assert labels["org.opencontainers.image.version"] == source_tag
assert labels["org.opencontainers.image.source"] == "https://github.com/Caffoot/Caffoot-Lite"

# Fixed field order and typed values; never write shell code or raw API text.
for value in (version, issue, expected_pr, candidate, tree, platform, contract,
              source_tag, source_revision, release["id"], publication_run, publication_job,
              source_index, source_manifest, source_config, source_schema, target_schema):
    print(value)
PY_SELECTION
}

load_binding() {
    local -a values
    local digest kind
    kind=$(path_kind "$work/candidate-binding") || return 1
    [[ "$kind" == file && "${RECOVERY_CANDIDATE_RECEIPT:-}" =~ ^[a-f0-9]{64}$ ]] || return 1
    digest=$(sha256sum -- "$work/candidate-binding" | cut -d ' ' -f1) || return 1
    [[ "$digest" == "$RECOVERY_CANDIDATE_RECEIPT" ]] || return 1
    mapfile -t values <"$work/candidate-binding" || return 1
    [[ "${#values[@]}" == 17 ]] || return 1
    BRANCH=${values[0]}
    ISSUE=${values[1]}
    PULL_REQUEST=${values[2]}
    REV=${values[3]}
    approved_tree=${values[4]}
    source_tag=${values[7]}
    source_rev=${values[8]}
    source_index=${values[12]}
    source_manifest=${values[13]}
    source_config=${values[14]}
    source_schema=${values[15]}
    target_schema=${values[16]}
    [[ "$BRANCH" == "$RELEASE_VERSION" && "${values[5]}" == "$PLATFORM" &&
       "${values[6]}" == 38-to-41 && "$source_schema" == 38 && "$target_schema" == 41 &&
       "$ISSUE" =~ ^[1-9][0-9]*$ && "$PULL_REQUEST" =~ ^[1-9][0-9]*$ &&
       "$REV" =~ ^[a-f0-9]{40}$ && "$approved_tree" =~ ^[a-f0-9]{40}$ &&
       "$source_rev" =~ ^[a-f0-9]{40}$ && "$source_tag" =~ ^v[1-9][0-9]*\.[0-9]+\.[0-9]+$ &&
       "${values[9]}" =~ ^[1-9][0-9]*$ && "${values[10]}" =~ ^[1-9][0-9]*$ && "${values[11]}" =~ ^[1-9][0-9]*$ &&
       "$source_index" =~ ^sha256:[a-f0-9]{64}$ &&
       "$source_manifest" =~ ^sha256:[a-f0-9]{64}$ && "$source_config" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
    published_image="$registry@$source_manifest"
    private_image="caffoot-lite:private-${REV:0:12}"
}

recheck_binding() {
    # Never replace the original receipt with a newer branch or PR head.
    load_binding || return 1
    select_candidate >"$work/candidate-recheck" || return 1
    cmp --silent "$work/candidate-binding" "$work/candidate-recheck" || return 1
    load_binding || return 1
    check_candidate || return 1
    python3 -I -B - "$work/trusted" "$work/repo" "$BRANCH" "$source_tag" <<'PY_BASELINE'
import sys
from pathlib import Path
# Import only the authenticated main verifier, never candidate code.
sys.path.insert(0, sys.argv[1])
from scripts.verify_release import development_baseline
assert development_baseline(Path(sys.argv[2]), sys.argv[3]) == sys.argv[4]
PY_BASELINE
}

tag_commit() {
    local tag=$1
    git ls-remote "$repo" "refs/tags/$tag" "refs/tags/$tag^{}" |
        awk '$2 ~ /\^\{\}$/ {peeled=$1} $2 !~ /\^\{\}$/ {plain=$1} END {print (peeled ? peeled : plain)}'
}
check_candidate() {
    local remote head tree branch status
    remote=$(git ls-remote "$repo" "refs/heads/$BRANCH") || return 1
    [[ "$remote" == "$REV"$'\t'"refs/heads/$BRANCH" ]] || return 1
    cd "$work/repo" || return 1
    head=$(git rev-parse HEAD) || return 1
    tree=$(git rev-parse HEAD^{tree}) || return 1
    branch=$(git branch --show-current) || return 1
    [[ "$head" == "$REV" && "$tree" == "$approved_tree" && "$branch" == "$BRANCH" ]] || return 1
    status=$(git status --porcelain) || return 1
    [[ -z "$status" ]]
}

docker_id() { "${docker_local[@]}" image inspect "$1" --format '{{.Id}}'; }
check_image() {
    local image=$1 expected=$2 platform user revision identity
    platform=$("${docker_local[@]}" image inspect "$image" --format '{{.Os}}/{{.Architecture}}') || return 1
    user=$("${docker_local[@]}" image inspect "$image" --format '{{.Config.User}}') || return 1
    revision=$("${docker_local[@]}" image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}') || return 1
    identity=$(docker_id "$image") || return 1
    [[ "$platform" == "linux/$PLATFORM" && "$user" == 10001:10001 &&
       "$revision" == "$expected" && "$identity" =~ ^sha256:[a-f0-9]{64}$ ]]
}

# Successful inventory, not a failed single-object lookup, establishes absence.
image_inventory() {
    local listed id
    local -a ids=()
    listed=$("${docker_local[@]}" image ls -aq --no-trunc | sort -u) || return 1
    if [[ -z "$listed" ]]; then return 0; fi
    mapfile -t ids <<<"$listed"
    for id in "${ids[@]}"; do [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1; done
    "${docker_local[@]}" image inspect "${ids[@]}" | python3 -I -c '
import json, re, sys
images = json.load(sys.stdin)
expected = set(sys.argv[1:])
assert isinstance(images, list) and len(images) == len(expected)
seen = set()
for image in images:
    identity = image["Id"]
    assert identity in expected and identity not in seen
    seen.add(identity)
    print(identity)
    for field in ("RepoTags", "RepoDigests"):
        refs = image[field]
        if refs is None:
            continue
        assert isinstance(refs, list)
        for ref in refs:
            assert isinstance(ref, str) and re.fullmatch(r"[^\s]+", ref)
            print(identity + " " + ref)
assert seen == expected
' "${ids[@]}"
}

# Only a completed inventory is passed here. An empty result means absent.
image_ref_id() {
    local inventory=$1 ref=$2
    awk -v ref="$ref" '$2==ref {if (++n>1 && $1!=id) exit 2; id=$1} END {if (n) print id}' <<<"$inventory"
}

engine_empty() {
    local containers volumes networks
    containers=$("${docker_local[@]}" ps -aq) || return 1
    volumes=$("${docker_local[@]}" volume ls -q) || return 1
    networks=$("${docker_local[@]}" network ls --format '{{.Name}}' | sort) || return 1
    [[ -z "$containers" && -z "$volumes" && "$networks" == $'bridge\nhost\nnone' ]]
}

engine_identity_matches() {
    local actual_id actual_root
    check_daemon || return 1
    actual_id=$("${docker_local[@]}" info --format '{{.ID}}') || return 1
    actual_root=$("${docker_local[@]}" info --format '{{.DockerRootDir}}') || return 1
    [[ "$actual_id" == "$engine" && "$actual_root" == "$docker_root" ]]
}

# Treat a path as missing only when the system confirms it is absent.
# Reject symbolic links and other errors. Keep the path and result private.
path_kind() {
    local path=$1
    shift
    "$@" python3 -I -c '
import os, stat, sys
path = sys.argv[1]
assert os.path.realpath(path) == path
try:
    mode = os.lstat(path).st_mode
except FileNotFoundError:
    print("absent")
else:
    if stat.S_ISREG(mode):
        print("file")
    elif stat.S_ISDIR(mode):
        print("directory")
    else:
        raise ValueError("Unexpected resource type")
' "$path"
}

namespace_state() {
    local listing
    listing=$(sudo -n ip netns list) || return 1
    awk -v n="$ns" '$1==n {++count} END {if (count>1) exit 2; print (count ? "present" : "absent")}' <<<"$listing"
}

service_inactive() {
    local unit=$1 properties
    properties=$(systemctl show "$unit" --property=LoadState,ActiveState,SubState,MainPID) || return 1
    # Reject missing or contradictory properties, even on a zero exit.
    awk -F= -v service="$unit" '
        $1=="LoadState" {load++; if (NF!=2 || $2!="loaded") bad=1}
        $1=="ActiveState" {active++; if (NF!=2 || $2!="inactive") bad=1}
        $1=="SubState" {substate++; if (NF!=2 || $2!="dead") bad=1}
        $1=="MainPID" {pid++; if (NF!=2 || $2!="0") bad=1}
        END {exit (bad || load!=1 || active!=1 || substate!=1 || pid>1 || (service ~ /[.]service$/ && pid!=1))}
    ' <<<"$properties"
}
check_daemon() {
    local default_id fixed_id os arch security
    [[ -S /var/run/docker.sock ]] || return 1
    default_id=$(docker info --format '{{.ID}}') || return 1
    fixed_id=$("${docker_local[@]}" info --format '{{.ID}}') || return 1
    os=$("${docker_local[@]}" info --format '{{.OSType}}') || return 1
    arch=$("${docker_local[@]}" info --format '{{.Architecture}}') || return 1
    [[ -n "$fixed_id" && "$default_id" == "$fixed_id" && "$os" == linux ]] || return 1
    case "$PLATFORM:$arch" in
        amd64:x86_64|amd64:amd64|arm64:aarch64|arm64:arm64) ;;
        *) return 1 ;;
    esac
    security=$("${docker_local[@]}" info --format '{{json .SecurityOptions}}') || return 1
    python3 -I -c 'import json,sys; options=json.load(sys.stdin); assert isinstance(options,list) and all(isinstance(x,str) and "rootless" not in x for x in options)' <<<"$security"
}
check_capacity() {
    local docker_free work_free docker_dev work_dev
    docker_free=$(sudo -n df -B1 --output=avail "$docker_root" | tail -1 | tr -d ' ') || return 1
    work_free=$(df -B1 --output=avail "$work" | tail -1 | tr -d ' ') || return 1
    docker_dev=$(sudo -n stat -c %d "$docker_root") || return 1
    work_dev=$(stat -c %d "$work") || return 1
    [[ "$docker_free" =~ ^[0-9]+$ && "$work_free" =~ ^[0-9]+$ &&
       "$docker_dev" =~ ^[0-9]+$ && "$work_dev" =~ ^[0-9]+$ ]] || return 1
    if [[ "$docker_dev" == "$work_dev" ]]; then
        (( docker_free >= 8*1024*1024*1024 ))
    else
        (( docker_free >= 6*1024*1024*1024 && work_free >= 2*1024*1024*1024 ))
    fi
}
preflight() {
    case "$PLATFORM:$RUNNER_ARCH:$(uname -m)" in
        amd64:X64:x86_64|arm64:ARM64:aarch64|arm64:ARM64:arm64) ;;
        *) return 1 ;;
    esac
    for tool in git docker python3 tar ip systemctl runuser sudo ss curl findmnt tee; do
        command -v "$tool" >/dev/null
    done
    python3 -I -c 'import sys; assert sys.version_info >= (3,12)'
    tar --version | grep -q 'GNU tar'
    sudo -n true
    check_daemon
    "${docker_local[@]}" version
    "${docker_local[@]}" compose version
    printf '%s\n%s\n%s\n%s\n' "$(uname -m)" "$(python3 --version)" \
        "$("${docker_local[@]}" version --format '{{.Server.Version}}')" \
        "$("${docker_local[@]}" compose version --short)" >"$work/host-facts"
    docker buildx ls
    local builder
    builder=$(docker buildx inspect)
    [[ "$(awk '$1=="Driver:" {print $2}' <<<"$builder")" == docker ]]
    [[ "$(awk '$1=="Endpoint:" {print $2}' <<<"$builder")" =~ ^(default|unix:///var/run/docker.sock)$ ]]
    engine_empty || return 1
    systemctl is-active --quiet docker.service
    systemctl is-active --quiet docker.socket
    systemctl is-active --quiet containerd.service
    # Only local Unix Docker socket, never a TCP daemon.
    local listeners listen
    listen=$(systemctl show docker.socket --property=Listen --value)
    [[ "$listen" == '/run/docker.sock (Stream)' || "$listen" == '/var/run/docker.sock (Stream)' ]]
    listeners=$(sudo -n ss -H -ltnp)
    [[ "$listeners" != *dockerd* && "$listeners" != *containerd* ]]
    engine=$("${docker_local[@]}" info --format '{{.ID}}')
    docker_root=$("${docker_local[@]}" info --format '{{.DockerRootDir}}')
    [[ -n "$engine" && "$docker_root" == /* ]]
    check_capacity
    "${docker_local[@]}" system df
    # Capture authoritative IDs and references before introducing any images.
    local inventory existing
    inventory=$(image_inventory) || return 1
    existing=$(image_ref_id "$inventory" "$private_image") || return 1
    [[ -n "$private_image" && -z "$existing" ]] || return 1
    printf '%s\n' "$inventory" >"$work/baseline-image-inventory"
    printf '%s\n%s\n' "$engine" "$docker_root" >"$work/daemon"
    # From here only this empty, disposable engine may be mutated.
    touch "$work/engine-approved"
}

prepare() {
    local source_commit remote binding_kind image
    stage authorisation
    binding_kind=$(path_kind "$work/candidate-binding")
    [[ -z "${RECOVERY_CANDIDATE_RECEIPT:-}" && "$binding_kind" == absent ]]
    select_candidate >"$work/candidate-binding"
    RECOVERY_CANDIDATE_RECEIPT=$(sha256sum -- "$work/candidate-binding" | cut -d ' ' -f1)
    export RECOVERY_CANDIDATE_RECEIPT
    load_binding
    printf 'RECOVERY_CANDIDATE_RECEIPT=%s\n' "$RECOVERY_CANDIDATE_RECEIPT" >>"$GITHUB_ENV"
    source_commit=$(tag_commit "$source_tag")
    [[ "$source_commit" == "$source_rev" ]]
    stage candidate
    remote=$(git ls-remote "$repo" "refs/heads/$BRANCH")
    [[ "$remote" == "$REV"$'\t'"refs/heads/$BRANCH" ]]
    git clone --quiet --branch "$BRANCH" --single-branch "$repo" "$work/repo"
    recheck_binding
    git cat-file -e "$source_rev^{commit}" || git fetch origin "$source_rev"
    stage preflight
    preflight
    stage source-pull
    "${docker_local[@]}" pull --platform "linux/$PLATFORM" "$published_image"
    stage source-identity
    check_image "$published_image" "$source_rev"
    stage source-digest
    check_published_digest
    stage source-id
    local id_source id_candidate
    id_source=$(docker_id "$published_image") || return 1
    [[ "$id_source" == "$source_config" ]]
    stage candidate-build
    python3 scripts/build_private_acceptance.py --expected-branch "$BRANCH" --expected-commit "$REV"
    stage candidate-identity
    check_image "$private_image" "$REV"
    stage candidate-id
    id_candidate=$(docker_id "$private_image") || return 1
    [[ "$id_candidate" =~ ^sha256:[a-f0-9]{64}$ ]]
    printf '%s\n%s\n' "$id_source" "$id_candidate" >"$work/images"
    # Check the real interpreter in both images before starting the recovery.
    # Use the existing owned probe name so interrupted setup is cleaned up too.
    touch "$work/probe-owned"
    for image in "$id_source" "$id_candidate"; do
        printf 'Checking Python 3.12 in image %s\n' "$image" >&3
        "${docker_local[@]}" run --rm --pull=never --network none --read-only \
            --name "$probe" --label "caffoot.hosted.run=$GITHUB_RUN_ID" \
            --entrypoint /bin/sh "$image" -ec \
            'printf "Python PATH: %s\n" "$PATH"; command -v python; test -x /usr/local/bin/python; python -c "import sys, sqlite3, ssl; assert sys.version_info[:2] == (3, 12); print(sys.version)"' >&3 2>&3
    done
    engine_empty
    stage prepared-capacity
    check_capacity
    touch "$work/prepared"
    stage prepared
}

load_daemon() {
    local -a values
    mapfile -t values <"$work/daemon" || return 1
    [[ "${#values[@]}" == 2 ]] || return 1
    engine=${values[0]}
    docker_root=${values[1]}
    [[ -n "$engine" && "$docker_root" == /* ]]
}
load_images() {
    local -a ids
    mapfile -t ids <"$work/images" || return 1
    [[ "${#ids[@]}" == 2 ]] || return 1
    CAFFOOT_PUBLISHED_TEST_IMAGE=${ids[0]}
    CAFFOOT_FINAL_TEST_IMAGE=${ids[1]}
    [[ "$CAFFOOT_PUBLISHED_TEST_IMAGE" == "$source_config" &&
       "$CAFFOOT_FINAL_TEST_IMAGE" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
    export CAFFOOT_PUBLISHED_TEST_IMAGE CAFFOOT_FINAL_TEST_IMAGE
}
check_published_digest() {
    local source version
    "${docker_local[@]}" image inspect "$published_image" --format '{{range .RepoDigests}}{{println .}}{{end}}' |
        grep -Fx "$published_image" >/dev/null || return 1
    source=$("${docker_local[@]}" image inspect "$published_image" --format '{{index .Config.Labels "org.opencontainers.image.source"}}') || return 1
    version=$("${docker_local[@]}" image inspect "$published_image" --format '{{index .Config.Labels "org.opencontainers.image.version"}}') || return 1
    [[ "$source" == https://github.com/Caffoot/Caffoot-Lite && "$version" == "$source_tag" ]]
}
verify_engine_images() {
    local id_source id_candidate
    engine_identity_matches || return 1
    check_image "$CAFFOOT_PUBLISHED_TEST_IMAGE" "$source_rev" || return 1
    check_image "$CAFFOOT_FINAL_TEST_IMAGE" "$REV" || return 1
    check_published_digest || return 1
    id_source=$(docker_id "$published_image") || return 1
    id_candidate=$(docker_id "$private_image") || return 1
    [[ "$id_source" == "$CAFFOOT_PUBLISHED_TEST_IMAGE" && "$id_source" == "$source_config" &&
       "$id_candidate" == "$CAFFOOT_FINAL_TEST_IMAGE" ]]
}

# Report the operation and its ordinary error output to Actions. These local
# checks use the disposable host and prepared images, not registry credentials.
isolation_failure() {
    local operation=$1 status=$2
    printf 'Isolation operation failed: %s (exit %d).\n' "$operation" "$status" >&3
    return "$status"
}

isolation_step() {
    local operation=$1
    shift
    printf 'Isolation operation: %s\n' "$operation" >&3
    if "$@" 2>&3; then
        return 0
    else
        isolation_failure "$operation" "$?"
    fi
}

# iproute2 returns 2 for a kernel error; accept only the explicit unreachable
# route diagnostic, not permission, namespace, command or parsing failures.
require_no_route() {
    local result rc
    if result=$(LC_ALL=C sudo -n ip -n "$ns" "$@" 2>&1); then
        printf 'Unexpected reachable route: %s\n' "$result" >&2
        return 1
    else
        rc=$?
    fi
    if [[ "$rc" == 2 && "$result" == 'RTNETLINK answers: Network is unreachable' ]]; then
        return 0
    fi
    printf 'Unexpected route error: %s\n' "$result" >&2
    return "$rc"
}

verify_namespace() {
    local mode=${1:-initial} inside outside pid unit service_ns route4 route6 listeners links
    local networks default_bridge probe_info probe_id probe_label probe_driver expected_bridge=
    inside=$(isolation_step namespace-inside sudo -n ip netns exec "$ns" readlink /proc/self/ns/net) || return "$?"
    outside=$(isolation_step namespace-outside readlink /proc/self/ns/net) || return "$?"
    [[ "$inside" =~ ^net:\[[0-9]+\]$ && "$outside" =~ ^net:\[[0-9]+\]$ &&
       "$inside" != "$outside" ]] || { isolation_failure namespace-identity 1; return 1; }
    for unit in docker.service containerd.service; do
        pid=$(isolation_step "${unit%.service}-pid" systemctl show "$unit" --property=MainPID --value) || return "$?"
        [[ "$pid" =~ ^[1-9][0-9]*$ ]] || { isolation_failure "${unit%.service}-pid-check" 1; return 1; }
        service_ns=$(isolation_step "${unit%.service}-namespace" sudo -n readlink "/proc/$pid/ns/net") || return "$?"
        [[ "$service_ns" == "$inside" ]] || { isolation_failure "${unit%.service}-namespace-check" 1; return 1; }
    done
    route4=$(isolation_step namespace-ipv4-default sudo -n ip -n "$ns" route show default) || return "$?"
    route6=$(isolation_step namespace-ipv6-default sudo -n ip -n "$ns" -6 route show default) || return "$?"
    [[ -z "$route4" && -z "$route6" ]] || { isolation_failure namespace-default-route-check 1; return 1; }
    isolation_step namespace-ipv4-unreachable require_no_route route get 192.0.2.53 || return "$?"
    isolation_step namespace-ipv6-unreachable require_no_route -6 route get 2001:db8::53 || return "$?"
    networks=$(isolation_step namespace-network-list "${docker_local[@]}" network ls --format '{{.Name}}') || return "$?"
    networks=$(isolation_step namespace-network-sort sort <<<"$networks") || return "$?"
    default_bridge=$(isolation_step namespace-default-bridge "${docker_local[@]}" network inspect bridge --format '{{.Driver}} {{index .Options "com.docker.network.bridge.name"}}') || return "$?"
    [[ "$default_bridge" == 'bridge docker0' ]] || { isolation_failure namespace-default-bridge-check 1; return 1; }
    case "$mode" in
        initial) [[ "$networks" == $'bridge\nhost\nnone' ]] || { isolation_failure namespace-network-check 1; return 1; } ;;
        probe)
            [[ "$networks" == $'bridge\n'"$probe_net"$'\nhost\nnone' ]] || { isolation_failure probe-network-check 1; return 1; }
            probe_info=$(isolation_step probe-network-inspect "${docker_local[@]}" network inspect "$probe_net" --format '{{.Id}} {{.Driver}} {{index .Labels "caffoot.hosted.run"}}') || return "$?"
            isolation_step probe-network-read read -r probe_id probe_driver probe_label <<<"$probe_info" || return "$?"
            [[ "$probe_id" =~ ^[a-f0-9]{64}$ && "$probe_driver" == bridge && "$probe_label" == "$GITHUB_RUN_ID" ]] ||
                { isolation_failure probe-network-identity 1; return 1; }
            expected_bridge="br-${probe_id:0:12}"
            ;;
        *) isolation_failure namespace-mode 1; return 1 ;;
    esac
    # Allow only the test network bridges and their attached virtual interfaces.
    # Reject any link to a physical network or another environment.
    links=$(isolation_step namespace-link-list sudo -n ip -n "$ns" -j -d link show) || return "$?"
    isolation_step namespace-link-check python3 -I -c '
import json, sys
links=json.load(sys.stdin)
bridges={x["ifname"] for x in links if x.get("linkinfo",{}).get("info_kind")=="bridge"}
expected={"docker0"} | ({sys.argv[1]} if sys.argv[1] else set())
assert bridges == expected
assert len([x for x in links if x["ifname"]=="lo"])==1
for x in links:
    if x["ifname"]=="lo" or x["ifname"] in bridges:
        continue
    assert sys.argv[1] and x.get("linkinfo",{}).get("info_kind")=="veth" and x.get("master")==sys.argv[1]
' "$expected_bridge" <<<"$links" || return "$?"
    listeners=$(isolation_step namespace-listeners sudo -n ip netns exec "$ns" ss -H -ltnp) || return "$?"
    [[ "$listeners" != *dockerd* && "$listeners" != *containerd* ]] || { isolation_failure namespace-daemon-listener-check 1; return 1; }
}

isolate() {
    local state unit drop kind
    isolation_step isolation-empty-engine engine_empty || return "$?"
    state=$(isolation_step isolation-namespace-state namespace_state) || return "$?"
    [[ "$state" == absent ]] || { isolation_failure isolation-namespace-absent 1; return 1; }
    for unit in docker.service containerd.service; do
        drop="/run/systemd/system/$unit.d/90-caffoot-recovery.conf"
        kind=$(isolation_step "${unit%.service}-dropin-state" path_kind "$drop" sudo -n) || return "$?"
        [[ "$kind" == absent ]] || { isolation_failure "${unit%.service}-dropin-absent" 1; return 1; }
    done
    isolation_step isolation-record-ownership touch "$work/isolation-owned" || return "$?"
    isolation_step isolation-namespace-create sudo -n ip netns add "$ns" || return "$?"
    isolation_step isolation-loopback-up sudo -n ip -n "$ns" link set lo up || return "$?"
    isolation_step isolation-record-service-attempt touch "$work/isolation-service-attempted" || return "$?"
    isolation_step isolation-services-stop sudo -n systemctl stop docker.service docker.socket containerd.service || return "$?"
    # Keep Docker and containerd in the same filesystem mount namespace.
    # NetworkNamespacePath otherwise implies private mounts on newer systemd.
    for unit in docker.service containerd.service; do
        isolation_step "${unit%.service}-dropin-directory" sudo -n mkdir -p "/run/systemd/system/$unit.d" || return "$?"
        isolation_step "${unit%.service}-dropin-content" printf '[Service]\nNetworkNamespacePath=/run/netns/%s\nPrivateMounts=no\n' "$ns" |
            isolation_step "${unit%.service}-dropin-write" sudo -n tee "/run/systemd/system/$unit.d/90-caffoot-recovery.conf" >/dev/null || return "$?"
    done
    isolation_step isolation-daemon-reload sudo -n systemctl daemon-reload || return "$?"
    isolation_step isolation-services-start sudo -n systemctl start containerd.service docker.socket docker.service || return "$?"
    verify_namespace || return "$?"
    isolation_step isolation-image-identity verify_engine_images
}

probe_isolation() {
    local bound port listeners ready=0 curl_status=1 i
    isolation_step probe-empty-engine engine_empty || return "$?"
    verify_namespace || return "$?"
    isolation_step probe-record-ownership touch "$work/probe-owned" || return "$?"
    isolation_step probe-network-create "${docker_local[@]}" network create --driver bridge --label "caffoot.hosted.run=$GITHUB_RUN_ID" "$probe_net" || return "$?"
    isolation_step probe-container-start "${docker_local[@]}" run -d --name "$probe" --label "caffoot.hosted.run=$GITHUB_RUN_ID" \
        --pull=never --network "$probe_net" -p 127.0.0.1::8080 \
        --read-only --tmpfs /tmp --entrypoint /usr/local/bin/python "$CAFFOOT_FINAL_TEST_IMAGE" \
        -m http.server 8080 --bind 0.0.0.0 --directory /tmp || return "$?"
    bound=$(isolation_step probe-port-inspect "${docker_local[@]}" port "$probe" 8080/tcp) || return "$?"
    [[ "$bound" =~ ^127\.0\.0\.1:([0-9]+)$ ]] || { isolation_failure probe-loopback-binding 1; return 1; }
    port=${BASH_REMATCH[1]}
    printf 'Isolation operation: probe-http-ready\n' >&3
    for i in {1..15}; do
        if sudo -n ip netns exec "$ns" curl --noproxy '*' --fail --silent --show-error --max-time 2 "http://127.0.0.1:$port/" >/dev/null 2>&3; then
            ready=1
            break
        else
            curl_status=$?
        fi
        isolation_step probe-readiness-wait sleep 1 || return "$?"
    done
    listeners=$(isolation_step probe-host-listeners ss -H -ltn "sport = :$port") || return "$?"
    [[ "$ready" == 1 ]] || { isolation_failure probe-http-ready "$curl_status"; return "$?"; }
    [[ -z "$listeners" ]] || { isolation_failure probe-host-listener-check 1; return 1; }
    verify_namespace probe || return "$?"
    isolation_step probe-outbound-and-dns "${docker_local[@]}" exec "$probe" /usr/local/bin/python -c '
import socket
for host in ("192.0.2.53","2001:db8::53"):
    try:
        with socket.create_connection((host,9),timeout=2): pass
    except OSError: continue
    raise SystemExit("Unexpected outbound connectivity")
try: socket.getaddrinfo("caffoot-recovery-probe.invalid",80)
except OSError: pass
else: raise SystemExit("Unexpected DNS result")
' || return "$?"
    isolation_step probe-container-remove "${docker_local[@]}" rm -f "$probe" || return "$?"
    isolation_step probe-network-remove "${docker_local[@]}" network rm "$probe_net" || return "$?"
    isolation_step probe-final-empty-engine engine_empty || return "$?"
    verify_namespace || return "$?"
    isolation_step isolation-record-verified touch "$work/isolation-verified"
}

# Runner-loopback HTTPS and the driver use the same disconnected namespace.
# The runner process receives no GitHub command files, tokens or host proxy.
run_inside() {
    sudo -n ip netns exec "$ns" runuser -u "$(id -un)" -- env -i \
        HOME="$HOME" PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
        PYTHONPATH=.:tests:tests/release PYTHONDONTWRITEBYTECODE=1 \
        CAFFOOT_FINAL_RECOVERY=1 CAFFOOT_PUBLISHED_TEST_IMAGE="$CAFFOOT_PUBLISHED_TEST_IMAGE" \
        CAFFOOT_PUBLISHED_SOURCE_REVISION="$source_rev" CAFFOOT_SOURCE_SCHEMA="$source_schema" \
        CAFFOOT_TARGET_SCHEMA="$target_schema" CAFFOOT_RECOVERY_PLATFORM="$PLATFORM" \
        CAFFOOT_FINAL_TEST_IMAGE="$CAFFOOT_FINAL_TEST_IMAGE" CAFFOOT_FINAL_EVIDENCE="$evidence" \
        "$@"
}

# Validate literal completion receipts, never print the underlying test logs.
validate_receipt() {
    python3 -I - "$work" "$source_schema" "$target_schema" <<'PY_RECEIPT'
import hashlib, json, pathlib, re, stat, sys
root = pathlib.Path(sys.argv[1])

def private_file(path):
    mode = path.lstat().st_mode
    assert stat.S_ISREG(mode) and not mode & 0o077
    return path

# The same recorded exit must be present both after rehearsal and in cleanup.
assert private_file(root / "release-pair-exit").read_bytes() == b"0\n"
log = private_file(root / "release-pair.log").read_text(errors="replace").splitlines()
markers = (
    "DIRECT SOURCE RESTORE PASS",
    "DIRECT UPGRADE PASS",
    "DIRECT CANDIDATE RESTORE AND RECREATE PASS",
    "INDEPENDENT RECEIPT WRITE PASS",
    "RESERVATION RESTORE PASS: matched stopped archive; live old proof rejected, exact row retained, fresh acquisition released without data changes",
    "CANDIDATE GRANT AND BIND PASS",
    "PREVIOUS RELEASE BACKUP UPGRADE RESTORE ROLLBACK PASS",
)
assert [line for line in log if line in markers] == list(markers)
assert log.count("OK") == 1
assert sum(bool(re.fullmatch(r"Ran 1 test in [0-9]+(?:\.[0-9]+)?s", line)) for line in log) == 1
operations = ("source-population", "source-backup", "source-restore", "upgrade", "migration-reservation",
              "candidate-backup", "candidate-restore", "candidate-restart", "candidate-recreate",
              "independent-receipts", "restored-reservation", "bind-restore", "rollback", "rollback-recreate", "fixture-cleanup")
assert [line.removeprefix("RECOVERY OPERATION ") for line in log if line.startswith("RECOVERY OPERATION ")] == list(operations)
archives = [re.fullmatch(r"PRIVATE ARCHIVE (source|candidate) ([a-f0-9]{64})", line)
            for line in log if line.lstrip().startswith("PRIVATE ARCHIVE")]
assert len(archives) == 2 and all(archives)
assert [match[1] for match in archives] == ["source", "candidate"]

def unique_mapping(pairs):
    # A repeated JSON field must not silently replace earlier evidence.
    result = dict(pairs)
    assert len(result) == len(pairs)
    return result

def digest(value):
    return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{64}", value) is not None

# Match the stopped snapshot produced by the existing driver. All table rows
# have a count and digest; all paths have ownership, mode and content facts.
def snapshot_facts(path, version):
    snapshot = json.loads(private_file(path).read_text(), object_pairs_hook=unique_mapping)
    assert isinstance(snapshot, dict) and set(snapshot) == {"files", "tables", "schema", "version", "python", "sqlite"}
    assert type(snapshot["version"]) is int and snapshot["version"] == version
    assert digest(snapshot["schema"])
    for field in ("python", "sqlite"):
        assert isinstance(snapshot[field], str) and re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", snapshot[field])
    tables, files = snapshot["tables"], snapshot["files"]
    assert isinstance(tables, dict) and isinstance(files, dict)
    # Schema 40 added the connection tables. Schema 41 reserves a text slot.
    assert version in (38, 41) and len(tables) == (68 if version == 38 else 76)
    for name, facts in tables.items():
        assert name and isinstance(facts, list) and len(facts) == 2
        assert type(facts[0]) is int and facts[0] >= 0 and digest(facts[1])
    required_tables = {
        "schema_migrations", "sqlite_sequence", "accounts", "account_sessions",
        "staff_members", "inventory_devices", "inventory_change_history",
        "device_edit_reservations", "device_equipment_associations",
        "device_inventory_view_preferences", "device_duplication_operations",
        "service_desk_attachments", "service_desk_ticket_reads", "service_desk_message_reads",
        "inventory_batch1_devices", "inventory_batch1_subnets", "inventory_batch1_allocations",
    }
    assert required_tables <= tables.keys()
    assert tables["schema_migrations"][0] == version
    for name in ("accounts", "staff_members", "inventory_devices", "inventory_change_history",
                 "device_equipment_associations", "device_inventory_view_preferences",
                 "device_duplication_operations", "service_desk_attachments", "service_desk_ticket_reads",
                 "service_desk_message_reads", "inventory_batch1_devices", "inventory_batch1_subnets",
                 "inventory_batch1_allocations"):
        assert tables[name][0] > 0
    required_files = {".", "tls", ".recovery-fixture", "caffoot.sqlite3", "tls/server.crt",
                      "tls/server.key", "smtp-settings.json", "account-email-secret.key",
                      ".recovery-fixture/marker"}
    assert required_files <= files.keys()
    for name, facts in files.items():
        relative = pathlib.PurePosixPath(name)
        assert name and name == str(relative) and not relative.is_absolute() and ".." not in relative.parts
        assert isinstance(facts, dict) and set(facts) == {"sha256", "mode", "uid", "gid"}
        assert facts["sha256"] is None or digest(facts["sha256"])
        assert type(facts["mode"]) is int and 0 <= facts["mode"] <= (0o7777 if name == "." else 0o777)
        assert all(type(facts[field]) is int and facts[field] >= 0 for field in ("uid", "gid"))
        if name != ".":
            assert str(relative.parent) in files and files[str(relative.parent)]["sha256"] is None
    for name in (".", "tls", ".recovery-fixture"):
        assert files[name]["sha256"] is None
    for name in required_files - {".", "tls", ".recovery-fixture"}:
        assert digest(files[name]["sha256"])
    for name in ("tls/server.key", "smtp-settings.json", "account-email-secret.key"):
        assert (files[name]["mode"], files[name]["uid"], files[name]["gid"]) == (0o600, 10001, 10001)
    return snapshot

# Derive both catalogues here on trusted main. The candidate supplies only
# the observed counts and digests, never the rules for accepting them.
def verify_catalogue_receipts(source, upgraded, candidate):
    # The published fixture has no settings and 16 original lifespan rows.
    published = [
        ("Desktop", 3), ("Laptop", 3), ("Server - Physical", 5), ("Switch", 7),
        ("Tablet", 4), ("Layer 3 Switch", 7), ("Router", 7), ("Firewall", 5),
        ("NAS", 5), ("Printer", 5), ("Scanner", 5), ("Access Point", 5),
        ("Wireless LAN Controller", 7), ("PDU", 7), ("UPS", 5), ("Unknown", None),
    ]
    # The saved list also includes the virtual server. The two IP types
    # and twelve reserved keys follow the published defaults in this order.
    defaults = [
        "Server - Physical", "Server - Virtual", "Desktop", "Laptop", "Tablet",
        "Switch", "Layer 3 Switch", "Router", "Firewall", "NAS", "Printer",
        "Scanner", "Access Point", "Wireless LAN Controller", "PDU", "UPS", "Unknown",
    ]
    registered = [
        "IP Camera", "IP Phone", "__caffoot_builtin_access_control_controller__",
        "__caffoot_builtin_drive_array__", "__caffoot_builtin_environmental_sensor__",
        "__caffoot_builtin_ip_intercom__", "__caffoot_builtin_media_converter__",
        "__caffoot_builtin_modem__", "__caffoot_builtin_nvr__",
        "__caffoot_builtin_poe_injector__", "__caffoot_builtin_print_server__",
        "__caffoot_builtin_tape_drive__", "__caffoot_builtin_voip_gateway__",
        "__caffoot_builtin_wireless_bridge__",
    ]

    def receipt(rows):
        # Preserve the stored settings text inside the compact typed snapshot.
        values = [[[type(item).__name__, item] for item in row] for row in rows]
        raw = json.dumps(values, ensure_ascii=True, separators=(",", ":")).encode()
        return [len(rows), hashlib.sha256(raw).hexdigest()]

    def lifespans(entries):
        return receipt([(index, key, years, 0, key) for index, (key, years) in enumerate(entries, 1)])

    original = {"inventory_settings": receipt([]), "equipment_lifecycle_types": lifespans(published)}
    expected = {
        "inventory_settings": receipt([("deviceTypes", json.dumps(defaults + registered))]),
        "equipment_lifecycle_types": lifespans(published + [(key, None) for key in registered]),
    }
    for tables, required in ((source, original), (upgraded, expected), (candidate, expected)):
        for name, facts in required.items():
            assert tables.get(name) == facts and type(tables[name][0]) is int, name
    return expected

snapshots = []
for match, version in zip(archives, map(int, sys.argv[2:])):
    role, checksum = match.groups()
    with private_file(root / "release-pair" / f"{role}.tar").open("rb") as source:
        assert hashlib.file_digest(source, "sha256").hexdigest() == checksum
    snapshots.append(snapshot_facts(root / "release-pair" / f"{role}-stopped.json", version))

# Check each new table by name and retain all stopped source tables.
source, candidate = snapshots
upgraded = snapshot_facts(root / "release-pair" / "candidate-upgraded.json", candidate["version"])
additional = {"port_tags", "port_memberships", "subnet_vlans", "vlan_definitions",
              "equipment_dependencies", "physical_links", "connection_points", "socket_locations"}
assert source["tables"].keys().isdisjoint(additional)
assert source["tables"].keys() | additional == upgraded["tables"].keys() == candidate["tables"].keys()
assert all(upgraded["tables"][table][0] == 0 for table in additional - {"subnet_vlans", "vlan_definitions"})
assert upgraded["schema"] == candidate["schema"]
assert upgraded["tables"]["account_sessions"][0] == 0
catalogues = verify_catalogue_receipts(source["tables"], upgraded["tables"], candidate["tables"])
for table in source["tables"].keys() - {"schema_migrations", "account_sessions"}:
    assert upgraded["tables"][table] == catalogues.get(table, source["tables"][table]), table
# The driver also proves that files other than SQLite do not change.
def non_database_files(snapshot):
    return {name: facts for name, facts in snapshot["files"].items()
            if not name.startswith("caffoot.sqlite3")}
assert non_database_files(source) == non_database_files(upgraded) == non_database_files(candidate)
assert source["tables"]["device_edit_reservations"][0] == 1
assert candidate["tables"]["device_edit_reservations"][0] == candidate["tables"]["account_sessions"][0] == 0
PY_RECEIPT
}

rehearse() {
    stage revalidate-authorisation
    [[ -f "$work/prepared" && -f "$work/engine-approved" ]]
    recheck_binding
    load_daemon
    load_images
    verify_engine_images
    check_capacity
    stage isolate
    isolate
    probe_isolation
    stage release-pair
    recheck_binding
    verify_namespace
    verify_engine_images
    evidence="$work/release-pair"
    mkdir -m 700 "$evidence"
    run_inside python3 -c 'import sys; assert sys.version_info >= (3,12)'
    [[ "$(run_inside docker --host=unix:///var/run/docker.sock info --format '{{.ID}}')" == "$engine" ]]
    touch "$work/release-pair-started"
    local rc
    # Stream the fictional test output to Actions while retaining the receipt log.
    if run_inside python3 -m unittest -v test_volume_recovery 2>&1 | tee "$work/release-pair.log"; then rc=0; else rc=$?; fi
    printf '%s\n' "$rc" >"$work/release-pair-exit"
    ((rc == 0)) || return "$rc"
    validate_receipt 2>&3
    touch "$work/release-pair-passed"
    stage rehearsal-complete
}

session_names() {
    # The maintained driver emits the exact labelled session before resources.
    python3 -I - "$work" <<'PY_SESSIONS'
from pathlib import Path
import re, stat, sys
root = Path(sys.argv[1])
sessions = set()
for route in ("release-pair",):
    path = root / f"{route}.log"
    try:
        assert stat.S_ISREG(path.lstat().st_mode)
    except FileNotFoundError:
        continue
    for line in path.read_text(errors="replace").splitlines():
        match = re.match(r"^SESSION (caffoot-volume-recovery-[a-f0-9]{12}) Docker ", line)
        if match:
            sessions.add(match.group(1))
for name in sorted(sessions):
    print(name)
PY_SESSIONS
}

remove_fixture_resources() {
    local session container project network volume label p resources rc=0 mounts remaining paths kind probe_kind
    # Enumerate, then match only recorded Compose session/phase labels.
    probe_kind=$(path_kind "$work/probe-owned") || return 1
    [[ "$probe_kind" == file || "$probe_kind" == absent ]] || return 1
    resources=$("${docker_local[@]}" ps -aq) || return 1
    for container in $resources; do
        project=$("${docker_local[@]}" inspect "$container" --format '{{index .Config.Labels "com.docker.compose.project"}}') || { rc=1; continue; }
        for session in "$@"; do
            if [[ "$project" == "$session"-* ]]; then
                "${docker_local[@]}" rm -f "$container" || rc=1
                break
            fi
        done
    done
    if [[ "$probe_kind" == file ]]; then
        resources=$("${docker_local[@]}" ps -a --format '{{.Names}}') || return 1
        if [[ $'\n'"$resources"$'\n' == *$'\n'"$probe"$'\n'* ]]; then
            label=$("${docker_local[@]}" inspect "$probe" --format '{{index .Config.Labels "caffoot.hosted.run"}}') || return 1
            if [[ "$label" == "$GITHUB_RUN_ID" ]]; then
                "${docker_local[@]}" rm -f "$probe" || rc=1
            else
                rc=1
            fi
        fi
    fi
    # Never touch mount contents if any container remains.
    remaining=$("${docker_local[@]}" ps -aq) || return 1
    [[ -z "$remaining" ]] || return 1
    resources=$("${docker_local[@]}" network ls -q) || return 1
    for network in $resources; do
        project=$("${docker_local[@]}" network inspect "$network" --format '{{index .Labels "com.docker.compose.project"}}') || { rc=1; continue; }
        for session in "$@"; do
            if [[ "$project" == "$session"-* ]]; then
                "${docker_local[@]}" network rm "$network" || rc=1
                break
            fi
        done
    done
    if [[ "$probe_kind" == file ]]; then
        resources=$("${docker_local[@]}" network ls --format '{{.Name}}') || return 1
        if [[ $'\n'"$resources"$'\n' == *$'\n'"$probe_net"$'\n'* ]]; then
            label=$("${docker_local[@]}" network inspect "$probe_net" --format '{{index .Labels "caffoot.hosted.run"}}') || return 1
            if [[ "$label" == "$GITHUB_RUN_ID" ]]; then
                "${docker_local[@]}" network rm "$probe_net" || rc=1
            else
                rc=1
            fi
        fi
    fi
    for session in "$@"; do
        resources=$("${docker_local[@]}" volume ls -q --filter "label=caffoot.rehearsal=$session") || { rc=1; continue; }
        for volume in $resources; do
            label=$("${docker_local[@]}" volume inspect "$volume" --format '{{index .Labels "caffoot.rehearsal"}}') || { rc=1; continue; }
            if [[ "$label" == "$session" && "$volume" == "$session"-* ]]; then
                "${docker_local[@]}" volume rm "$volume" || rc=1
            else
                rc=1
            fi
        done
        mounts=$(sudo -n findmnt -rn -o TARGET) || { rc=1; continue; }
        # Existing focused bind and temporary directories: exact session prefix,
        # no symlinks or nested mounts, and no live containers.
        paths=$(sudo -n find /tmp -maxdepth 1 -name "$session-*" -print) || { rc=1; continue; }
        if [[ -n "$paths" ]]; then
            while IFS= read -r p; do
                [[ "$p" == /tmp/"$session"-* && "${p#/tmp/}" != */* ]] || { rc=1; continue; }
                kind=$(path_kind "$p" sudo -n) || { rc=1; continue; }
                if [[ "$kind" == directory && "$mounts" != *"$p"* ]]; then
                    sudo -n rm -rf --one-file-system -- "$p" || rc=1
                    kind=$(path_kind "$p" sudo -n) || { rc=1; continue; }
                    [[ "$kind" == absent ]] || rc=1
                elif [[ "$kind" != absent ]]; then
                    rc=1
                fi
            done <<<"$paths"
        fi
        paths=$(sudo -n find /tmp -maxdepth 1 -name "$session-*" -print) || { rc=1; continue; }
        [[ -z "$paths" ]] || rc=1
    done
    # Initial engine was empty. Verify absence rather than silently accept
    # command failures or use unrelated/global resource deletion.
    remaining=$("${docker_local[@]}" ps -aq) || return 1
    [[ -z "$remaining" ]] || rc=1
    remaining=$("${docker_local[@]}" volume ls -q) || return 1
    [[ -z "$remaining" ]] || rc=1
    remaining=$("${docker_local[@]}" network ls --format '{{.Name}}' | sort) || return 1
    [[ "$remaining" == $'bridge\nhost\nnone' ]] || rc=1
    return "$rc"
}

# This helper only compares previously successful inventories.
inventory_line() {
    [[ $'\n'"$1"$'\n' == *$'\n'"$2"$'\n'* ]]
}

remove_images() {
    local ref rc=0 baseline inventory before_id current_id id entry post recorded recorded_ids
    local -a introduced=() observed_ids=()
    baseline=$(cat "$work/baseline-image-inventory") || return 1
    inventory=$(image_inventory) || return 1
    # Only known candidate/published references introduced by this run.
    # Never remove a reference to a pre-existing ID merely to obtain PASS.
    for ref in "$private_image" "$published_image"; do
        before_id=$(image_ref_id "$baseline" "$ref") || { rc=1; continue; }
        current_id=$(image_ref_id "$inventory" "$ref") || { rc=1; continue; }
        if [[ -n "$before_id" ]]; then
            [[ "$current_id" == "$before_id" ]] || rc=1
            continue
        fi
        if [[ -z "$current_id" ]]; then continue; fi
        introduced+=("$current_id")
        if inventory_line "$baseline" "$current_id"; then
            # Removing the last introduced ref could delete a pre-existing
            # dangling image. Do not attempt that on this disposable daemon.
            rc=1
            continue
        fi
        if [[ "$ref" == "$private_image" ]] && ! check_image "$ref" "$REV"; then
            rc=1
            continue
        fi
        if [[ "$ref" == "$published_image" && "$current_id" != "$source_config" ]]; then
            rc=1
            continue
        fi
        "${docker_local[@]}" image rm "$ref" || rc=1
    done
    # Also account for exact IDs recorded during preparation if a ref vanished.
    recorded=$(path_kind "$work/images") || return 1
    if [[ "$recorded" == file ]]; then
        recorded_ids=$(cat "$work/images") || return 1
        mapfile -t observed_ids <<<"$recorded_ids"
        [[ "${#observed_ids[@]}" == 2 ]] || rc=1
        for id in "${observed_ids[@]}"; do
            [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || { rc=1; continue; }
            if ! inventory_line "$baseline" "$id"; then introduced+=("$id"); fi
        done
    elif [[ "$recorded" != absent ]]; then
        rc=1
    fi
    post=$(image_inventory) || return 1
    for ref in "$private_image" "$published_image"; do
        before_id=$(image_ref_id "$baseline" "$ref") || { rc=1; continue; }
        current_id=$(image_ref_id "$post" "$ref") || { rc=1; continue; }
        [[ "$current_id" == "$before_id" ]] || rc=1
    done
    for id in "${introduced[@]}"; do
        if ! inventory_line "$baseline" "$id" && inventory_line "$post" "$id"; then rc=1; fi
    done
    if [[ -n "$baseline" ]]; then
        while IFS= read -r entry; do inventory_line "$post" "$entry" || rc=1; done <<<"$baseline"
    fi
    return "$rc"
}

remove_isolation() {
    local unit drop content kind state rc=0 owned attempted
    owned=$(path_kind "$work/isolation-owned") || return 1
    attempted=$(path_kind "$work/isolation-service-attempted") || return 1
    [[ "$attempted" == file || "$attempted" == absent ]] || return 1
    if [[ "$owned" == absent ]]; then
        [[ "$attempted" == absent ]] || return 1
        return 0
    fi
    [[ "$owned" == file ]] || return 1
    # Do not remove isolation settings or namespace while service stoppage
    # cannot be established. A stopped service is not an unknown service.
    if [[ "$attempted" == file ]]; then
        sudo -n systemctl stop docker.service docker.socket containerd.service || return 1
        for unit in docker.service docker.socket containerd.service; do
            service_inactive "$unit" || return 1
        done
    fi
    for unit in docker.service containerd.service; do
        drop="/run/systemd/system/$unit.d/90-caffoot-recovery.conf"
        kind=$(path_kind "$drop" sudo -n) || { rc=1; continue; }
        if [[ "$kind" == file ]]; then
            content=$(sudo -n cat "$drop") || { rc=1; continue; }
            if [[ "$content" == "$(printf '[Service]\nNetworkNamespacePath=/run/netns/%s\nPrivateMounts=no' "$ns")" ]]; then
                sudo -n rm -- "$drop" || rc=1
            else
                rc=1
            fi
        elif [[ "$kind" != absent ]]; then
            rc=1
        fi
        kind=$(path_kind "$drop" sudo -n) || { rc=1; continue; }
        [[ "$kind" == absent ]] || rc=1
    done
    ((rc==0)) || return 1
    sudo -n systemctl daemon-reload || return 1
    state=$(namespace_state) || return 1
    if [[ "$state" == present ]]; then
        sudo -n ip netns delete "$ns" || return 1
    elif [[ "$state" != absent ]]; then
        return 1
    fi
    state=$(namespace_state) || return 1
    [[ "$state" == absent ]] || return 1
    if [[ "$attempted" == file ]]; then
        for unit in docker.service docker.socket containerd.service; do service_inactive "$unit" || return 1; done
    fi
}

safe_summary() {
    # Fixed text and typed/digest-only values. Never copy raw log lines, paths,
    # exception messages, fixture documents, raw rows, or private JSON.
    python3 -I - "$work" <<'PY_SUMMARY'
import json, os, pathlib, re, sys
root = pathlib.Path(sys.argv[1])
print("## Recovery Rehearsal")
for label, key, pattern in (
    ("Release version", "RELEASE_VERSION", r"v[0-9]+\.[0-9]+\.[0-9]+"),
    ("Trusted workflow", "GITHUB_WORKFLOW_SHA", r"[a-f0-9]{40}"),
    ("Native platform requested", "PLATFORM", r"amd64|arm64"),
    ("Steve's authorised dispatch", "GITHUB_ACTOR_ID", r"23073374"),
    ("Run", "GITHUB_RUN_ID", r"[1-9][0-9]*"),
):
    v = os.environ[key]
    assert re.fullmatch(pattern,v)
    print(f"- {label}: {v}")
receipt = os.environ.get("RECOVERY_CANDIDATE_RECEIPT")
if receipt:
    import hashlib, stat
    path = root / "candidate-binding"
    assert stat.S_ISREG(path.lstat().st_mode)
    raw = path.read_bytes()
    assert re.fullmatch(r"[a-f0-9]{64}", receipt) and hashlib.sha256(raw).hexdigest() == receipt
    values = raw.decode().splitlines()
    assert len(values) == 17
    for index, label, pattern in (
        (1, "Audit issue", r"[1-9][0-9]*"), (2, "Release PR", r"[1-9][0-9]*"),
        (3, "Candidate", r"[a-f0-9]{40}"), (4, "Candidate tree", r"[a-f0-9]{40}"),
        (6, "Recovery contract", r"38-to-41"),
        (7, "Source release", r"v[1-9][0-9]*\.[0-9]+\.[0-9]+"),
        (8, "Source revision", r"[a-f0-9]{40}"),
        (9, "Source release ID", r"[1-9][0-9]*"),
        (10, "Source publication run", r"[1-9][0-9]*"),
        (11, "Source publication job", r"[1-9][0-9]*"),
        (12, "Source index", r"sha256:[a-f0-9]{64}"), (13, "Source manifest", r"sha256:[a-f0-9]{64}"),
        (14, "Source config", r"sha256:[a-f0-9]{64}"),
        (15, "Source schema", r"38"), (16, "Candidate schema", r"41"),
    ):
        assert re.fullmatch(pattern, values[index])
        print(f"- {label}: {values[index]}")
else:
    print("- Candidate: not bound")
if (root/"prepared").is_file():
    ids = (root/"images").read_text().splitlines()
    assert len(ids)==2 and all(re.fullmatch(r"sha256:[a-f0-9]{64}",i) for i in ids)
    for label, value in zip(("Source image ID","Private candidate image ID"),ids):
        print(f"- {label}: {value}")
facts = root/"host-facts"
if facts.is_file():
    values = facts.read_text().splitlines()
    if len(values) == 4:
        for label, value, pattern in zip(("Host machine","Python","Docker Engine","Compose"),values,(r"x86_64|aarch64|arm64",r"Python [0-9]+\.[0-9]+\.[0-9]+",r"v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+.][A-Za-z0-9.-]+)?",r"v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+.][A-Za-z0-9.-]+)?")):
            if re.fullmatch(pattern,value):
                print(f"- {label}: {value}")
stages = ("authorisation", "candidate", "preflight", "source-pull", "source-identity", "source-digest",
          "source-id", "candidate-build", "candidate-identity", "candidate-id", "prepared-capacity",
          "prepared", "revalidate-authorisation", "isolate", "release-pair", "rehearsal-complete")
timeline = root/"stage-timeline"
if timeline.is_file():
    times = []
    for line in timeline.read_text().splitlines():
        match = re.fullmatch(r"([0-9]{10}) ([a-z-]+)", line)
        if match and match[2] in stages:
            times.append((int(match[1]), match[2]))
    for (start, name), (end, _) in zip(times, times[1:]):
        if 0 <= end-start <= 3600:
            print(f"- {name}: {end-start}s until next stage")
print("- Workload isolation: " + ("verified" if (root/"isolation-verified").is_file() else "not verified"))
stage = (root/"stage").read_text().strip() if (root/"stage").is_file() else ""
if stage in stages:
    print(f"- Last stage: {stage}")
passed = os.environ.get("RECOVERY_RECEIPT_VERIFIED") == "1" and (root/"release-pair-passed").is_file()
started = (root/"release-pair-started").is_file()
print("- Previous release rehearsal: " + ("passed" if passed else "failed or interrupted" if started else "not run"))
path = root/"release-pair-exit"
if passed:
    import stat
    assert stat.S_ISREG(path.lstat().st_mode) and not path.lstat().st_mode & 0o077
    assert path.read_bytes() == b"0\n"
    print("  - Command exit: 0")
elif path.is_file():
    value = path.read_text().strip()
    if re.fullmatch(r"[0-9]{1,3}", value) and int(value) <= 255:
        print(f"  - Command exit: {value}")
log = root/"release-pair.log"
assert not passed or log.is_file()
if log.is_file():
    operations = ("source-population", "source-backup", "source-restore", "upgrade", "migration-reservation",
                  "candidate-backup", "candidate-restore", "candidate-restart", "candidate-recreate",
                  "independent-receipts", "restored-reservation", "bind-restore", "rollback", "rollback-recreate", "fixture-cleanup")
    lines = log.read_text(errors="replace").splitlines()
    observed = [line.removeprefix("RECOVERY OPERATION ") for line in lines if line.startswith("RECOVERY OPERATION ")]
    if observed and observed == list(operations[:len(observed)]):
        print(f"  - Last recovery operation: {observed[-1]}")
    if passed:
        for line in lines:
            match = re.fullmatch(r"PRIVATE ARCHIVE (source|candidate) ([a-f0-9]{64})", line)
            if match:
                print(f"  - {match[1]} SHA-256: {match[2]}")
        for role in ("source", "candidate"):
            snapshot = json.loads((root/"release-pair"/f"{role}-stopped.json").read_text())
            assert type(snapshot["version"]) is int
            print(f"  - {role} schema {snapshot['version']}: {len(snapshot['tables'])} tables, {len(snapshot['files'])} paths")
PY_SUMMARY
}

cleanup() {
    local rc=0 summary result kind engine_kind route_kind
    local -a sessions=()
    if ! engine_kind=$(path_kind "$work/engine-approved"); then
        rc=1
        engine_kind=unknown
    fi
    if [[ "$engine_kind" == file ]]; then
        # Reconfirm the exact originally empty daemon before touching resources.
        if load_binding && load_daemon && engine_identity_matches; then
            if session_names >"$work/sessions"; then
                mapfile -t sessions <"$work/sessions"
                remove_fixture_resources "${sessions[@]}" || rc=1
                if ((rc==0)); then remove_images || rc=1; fi
            else
                rc=1
            fi
        else
            rc=1
        fi
        remove_isolation || rc=1
    elif [[ "$engine_kind" != absent ]]; then
        rc=1
    fi
    # No successful final status unless the entire route actually completed.
    result="Recovery incomplete."
    export RECOVERY_RECEIPT_VERIFIED=0
    if ! route_kind=$(path_kind "$work/release-pair-passed"); then rc=1; route_kind=unknown; fi
    if [[ "$route_kind" == file ]]; then
        if [[ "$engine_kind" == file ]] && load_binding && validate_receipt 2>&3; then
            result="Previous-release recovery passed."
            export RECOVERY_RECEIPT_VERIFIED=1
        else
            rc=1
        fi
    elif [[ "$route_kind" != absent ]]; then
        rc=1
    fi
    if ! summary=$(safe_summary); then
        summary="Recovery evidence could not be sanitised."
        rc=1
    fi
    # Leave the private tree only if explicit deletion fails; VM disposal backstop.
    cd "$root"
    rm -rf --one-file-system -- "$work" || rc=1
    if kind=$(path_kind "$work"); then
        [[ "$kind" == absent ]] || rc=1
    else
        rc=1
    fi
    if ((rc)); then
        printf '%s\n- Cleanup incomplete; disposable VM removal is the backstop. No final recovery pass.\n' "$summary" >&3
        printf '%s\n- Cleanup incomplete; no final recovery pass.\n' "$summary" >>"$GITHUB_STEP_SUMMARY"
        return 1
    fi
    printf '%s\n- Cleanup verified: %s\n' "$summary" "$result" >&3
    printf '%s\n- Cleanup verified: %s\n' "$summary" "$result" >>"$GITHUB_STEP_SUMMARY"
    [[ "$result" == "Previous-release recovery passed." ]]
}

case "$phase" in
    prepare) prepare ;;
    rehearse) rehearse ;;
    cleanup) cleanup ;;
esac
