#!/usr/bin/env bash
# Run only from the exact, independently verified protected-main workflow.
# See #619, comments 7959408017, 7959714680 and 7962649252.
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
[[ "$RELEASE_VERSION" == v2.3.3 && "$PLATFORM" =~ ^(amd64|arm64)$ &&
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

# Only the original stdout is available for fixed, sanitised status receipts.
exec 3>&1
exec >>"$work/$phase.log" 2>&1
trap 'rc=$?; if ((rc)); then
    if [[ "$phase" == cleanup ]]; then
        if [[ -e "$work" || -L "$work" ]]; then
            printf "Cleanup incomplete (exit %d); disposable VM disposal is the backstop.\n" "$rc" >&3
        fi
    else
        printf "Recovery %s failed (exit %d); raw diagnostics not retained publicly.\n" "$phase" "$rc" >&3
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
import json, os, re, urllib.parse, urllib.request

base = "https://api.github.com/repos/Caffoot/Caffoot-Lite"

def get(path):
    request = urllib.request.Request(base + path, headers={
        "Accept": "application/vnd.github+json", "User-Agent": "Caffoot-Recovery"
    })
    with urllib.request.urlopen(request, timeout=15) as response:
        # A paginated PR result cannot establish uniqueness.
        assert not response.headers.get("Link")
        return json.load(response)

version = os.environ["RELEASE_VERSION"]
platform = os.environ["PLATFORM"]
# Only the approved release and audit contract are supported. Future releases
# need their own reviewed mapping and matching published image identities.
assert version == "v2.3.3"
issue, expected_pr, contract = 619, 612, "37-to-38-historical10"
source_tag, source_revision = "v2.3.2", "a5d5db34b6451a40c68344d48e0662c042280677"
historical_tag, historical_revision = "v2.1", "c3237114108cad9f7d4e57657b6aed5e0091a5ef"
manifests = {
    "amd64": ("00610e3491266760a2d218316f16c685ffd066e901fef345a0c2bafd4a13cd72", "1623a9d1823446e14ae00ceae9be8fa9870a798de1efd1048196d64c1a1eb00b"),
    "arm64": ("7f84861b183c9f464280cd3fbf5fdc402d1b8318d69097f72f72b76c5e363507", "c78caaac108eb45e443215e68c071ae31c7da0d89b01d85e01ce3515b62d119e"),
}
source_manifest, historical_manifest = ("sha256:" + digest for digest in manifests[platform])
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
for tag in (source_tag, historical_tag):
    release = get("/releases/tags/" + tag)
    assert release["tag_name"] == tag and release["draft"] is False and release["prerelease"] is False
# Fixed field order and typed values; never write shell code or raw API text.
for value in (version, issue, expected_pr, candidate, tree, platform, contract,
              source_revision, source_tag, source_manifest,
              historical_revision, historical_tag, historical_manifest):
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
    [[ "${#values[@]}" == 13 ]] || return 1
    BRANCH=${values[0]}
    ISSUE=${values[1]}
    PULL_REQUEST=${values[2]}
    REV=${values[3]}
    approved_tree=${values[4]}
    source_rev=${values[7]}
    source_tag=${values[8]}
    source_manifest=${values[9]}
    historical_rev=${values[10]}
    historical_tag=${values[11]}
    historical_manifest=${values[12]}
    [[ "$BRANCH" == "$RELEASE_VERSION" && "${values[5]}" == "$PLATFORM" &&
       "${values[6]}" == 37-to-38-historical10 &&
       "$ISSUE" =~ ^[1-9][0-9]*$ && "$PULL_REQUEST" =~ ^[1-9][0-9]*$ &&
       "$REV" =~ ^[a-f0-9]{40}$ && "$approved_tree" =~ ^[a-f0-9]{40}$ &&
       "$source_rev" =~ ^[a-f0-9]{40}$ && "$historical_rev" =~ ^[a-f0-9]{40}$ &&
       "$source_tag" =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?$ && "$historical_tag" =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?$ &&
       "$source_manifest" =~ ^sha256:[a-f0-9]{64}$ && "$historical_manifest" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
    published37="$registry@$source_manifest"
    published10="$registry@$historical_manifest"
    private_image="caffoot-lite:private-${REV:0:12}"
}

recheck_binding() {
    # Never replace the original receipt with a newer branch or PR head.
    load_binding || return 1
    select_candidate >"$work/candidate-recheck" || return 1
    cmp --silent "$work/candidate-binding" "$work/candidate-recheck" || return 1
    load_binding || return 1
    check_candidate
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

# lstat succeeds or positively identifies ENOENT; other errors and symlinks
# must not be interpreted as absence. Keep the path and output private.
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
    for tool in git docker python3 tar ip systemctl runuser sudo ss curl findmnt; do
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
    local source_commit historical_commit remote binding_kind
    stage authorisation
    binding_kind=$(path_kind "$work/candidate-binding")
    [[ -z "${RECOVERY_CANDIDATE_RECEIPT:-}" && "$binding_kind" == absent ]]
    select_candidate >"$work/candidate-binding"
    RECOVERY_CANDIDATE_RECEIPT=$(sha256sum -- "$work/candidate-binding" | cut -d ' ' -f1)
    export RECOVERY_CANDIDATE_RECEIPT
    load_binding
    printf 'RECOVERY_CANDIDATE_RECEIPT=%s\n' "$RECOVERY_CANDIDATE_RECEIPT" >>"$GITHUB_ENV"
    source_commit=$(tag_commit "$source_tag")
    historical_commit=$(tag_commit "$historical_tag")
    [[ "$source_commit" == "$source_rev" && "$historical_commit" == "$historical_rev" ]]
    stage candidate
    remote=$(git ls-remote "$repo" "refs/heads/$BRANCH")
    [[ "$remote" == "$REV"$'\t'"refs/heads/$BRANCH" ]]
    git clone --quiet --branch "$BRANCH" --single-branch "$repo" "$work/repo"
    recheck_binding
    git cat-file -e "$source_rev^{commit}" || git fetch origin "$source_rev"
    stage preflight
    preflight
    stage image-preparation
    "${docker_local[@]}" pull --platform "linux/$PLATFORM" "$published37"
    "${docker_local[@]}" pull --platform "linux/$PLATFORM" "$published10"
    python3 scripts/build_private_acceptance.py --expected-branch "$BRANCH" --expected-commit "$REV"
    check_image "$published37" "$source_rev"
    check_image "$published10" "$historical_rev"
    check_image "$private_image" "$REV"
    for ref in "$published37" "$published10"; do
        "${docker_local[@]}" image inspect "$ref" --format '{{range .RepoDigests}}{{println .}}{{end}}' | grep -Fx "$ref" >/dev/null
    done
    local id37 id10 id_candidate id
    id37=$(docker_id "$published37") || return 1
    id10=$(docker_id "$published10") || return 1
    id_candidate=$(docker_id "$private_image") || return 1
    for id in "$id37" "$id10" "$id_candidate"; do [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1; done
    printf '%s\n%s\n%s\n' "$id37" "$id10" "$id_candidate" >"$work/images"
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
    mapfile -t ids <"$work/images"
    [[ "${#ids[@]}" == 3 ]]
    CAFFOOT_PUBLISHED37_IMAGE=${ids[0]}
    CAFFOOT_V21_TEST_IMAGE=${ids[1]}
    CAFFOOT_FINAL_TEST_IMAGE=${ids[2]}
    for id in "${ids[@]}"; do [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]]; done
    export CAFFOOT_PUBLISHED37_IMAGE CAFFOOT_V21_TEST_IMAGE CAFFOOT_FINAL_TEST_IMAGE
}
verify_engine_images() {
    local id37 id10 id_candidate
    engine_identity_matches || return 1
    check_image "$CAFFOOT_PUBLISHED37_IMAGE" "$source_rev" || return 1
    check_image "$CAFFOOT_V21_TEST_IMAGE" "$historical_rev" || return 1
    check_image "$CAFFOOT_FINAL_TEST_IMAGE" "$REV" || return 1
    id37=$(docker_id "$published37") || return 1
    id10=$(docker_id "$published10") || return 1
    id_candidate=$(docker_id "$private_image") || return 1
    [[ "$id37" == "$CAFFOOT_PUBLISHED37_IMAGE" && "$id10" == "$CAFFOOT_V21_TEST_IMAGE" &&
       "$id_candidate" == "$CAFFOOT_FINAL_TEST_IMAGE" ]]
}

# iproute2 returns 2 for a kernel error; accept only the explicit unreachable
# route diagnostic, not permission, namespace, command or parsing failures.
require_no_route() {
    local result rc
    if result=$(LC_ALL=C sudo -n ip -n "$ns" "$@" 2>&1); then
        return 1
    else
        rc=$?
    fi
    [[ "$rc" == 2 && "$result" == 'RTNETLINK answers: Network is unreachable' ]]
}

verify_namespace() {
    local mode=${1:-initial} inside outside pid unit service_ns route4 route6 listeners
    local networks default_bridge probe_info probe_id probe_label probe_driver expected_bridge=
    inside=$(sudo -n ip netns exec "$ns" readlink /proc/self/ns/net) || return 1
    outside=$(readlink /proc/self/ns/net) || return 1
    [[ "$inside" =~ ^net:\[[0-9]+\]$ && "$outside" =~ ^net:\[[0-9]+\]$ &&
       "$inside" != "$outside" ]] || return 1
    for unit in docker.service containerd.service; do
        pid=$(systemctl show "$unit" --property=MainPID --value) || return 1
        [[ "$pid" =~ ^[1-9][0-9]*$ ]] || return 1
        service_ns=$(sudo -n readlink "/proc/$pid/ns/net") || return 1
        [[ "$service_ns" == "$inside" ]] || return 1
    done
    route4=$(sudo -n ip -n "$ns" route show default) || return 1
    route6=$(sudo -n ip -n "$ns" -6 route show default) || return 1
    [[ -z "$route4" && -z "$route6" ]] || return 1
    require_no_route route get 192.0.2.53 || return 1
    require_no_route -6 route get 2001:db8::53 || return 1
    networks=$("${docker_local[@]}" network ls --format '{{.Name}}' | sort) || return 1
    default_bridge=$("${docker_local[@]}" network inspect bridge --format '{{.Driver}} {{index .Options "com.docker.network.bridge.name"}}') || return 1
    [[ "$default_bridge" == 'bridge docker0' ]] || return 1
    case "$mode" in
        initial) [[ "$networks" == $'bridge\nhost\nnone' ]] || return 1 ;;
        probe)
            [[ "$networks" == $'bridge\n'"$probe_net"$'\nhost\nnone' ]] || return 1
            probe_info=$("${docker_local[@]}" network inspect "$probe_net" --format '{{.Id}} {{.Driver}} {{index .Labels "caffoot.hosted.run"}}') || return 1
            read -r probe_id probe_driver probe_label <<<"$probe_info"
            [[ "$probe_id" =~ ^[a-f0-9]{64}$ && "$probe_driver" == bridge && "$probe_label" == "$GITHUB_RUN_ID" ]] || return 1
            expected_bridge="br-${probe_id:0:12}"
            ;;
        *) return 1 ;;
    esac
    # Only the intended daemon/probe bridges and their enslaved veths,
    # never a physical or peer uplink.
    sudo -n ip -n "$ns" -j -d link show | python3 -I -c '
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
' "$expected_bridge" || return 1
    listeners=$(sudo -n ip netns exec "$ns" ss -H -ltnp) || return 1
    [[ "$listeners" != *dockerd* && "$listeners" != *containerd* ]]
}

isolate() {
    local state unit drop kind
    engine_empty || return 1
    state=$(namespace_state) || return 1
    [[ "$state" == absent ]] || return 1
    for unit in docker.service containerd.service; do
        drop="/run/systemd/system/$unit.d/90-caffoot-recovery.conf"
        kind=$(path_kind "$drop" sudo -n) || return 1
        [[ "$kind" == absent ]] || return 1
    done
    touch "$work/isolation-owned"
    sudo -n ip netns add "$ns" || return 1
    sudo -n ip -n "$ns" link set lo up || return 1
    touch "$work/isolation-service-attempted"
    sudo -n systemctl stop docker.service docker.socket containerd.service || return 1
    for unit in docker.service containerd.service; do
        sudo -n mkdir -p "/run/systemd/system/$unit.d" || return 1
        printf '[Service]\nNetworkNamespacePath=/run/netns/%s\n' "$ns" |
            sudo -n tee "/run/systemd/system/$unit.d/90-caffoot-recovery.conf" >/dev/null || return 1
    done
    sudo -n systemctl daemon-reload || return 1
    sudo -n systemctl start containerd.service docker.socket docker.service || return 1
    verify_namespace || return 1
    verify_engine_images
}

probe_isolation() {
    local bound port listeners ready=0
    engine_empty || return 1
    verify_namespace || return 1
    touch "$work/probe-owned"
    "${docker_local[@]}" network create --driver bridge --label "caffoot.hosted.run=$GITHUB_RUN_ID" "$probe_net"
    "${docker_local[@]}" run -d --name "$probe" --label "caffoot.hosted.run=$GITHUB_RUN_ID" \
        --pull=never --network "$probe_net" -p 127.0.0.1::8080 \
        --read-only --tmpfs /tmp --entrypoint python "$CAFFOOT_FINAL_TEST_IMAGE" \
        -m http.server 8080 --bind 0.0.0.0 --directory /tmp
    bound=$("${docker_local[@]}" port "$probe" 8080/tcp)
    [[ "$bound" =~ ^127\.0\.0\.1:([0-9]+)$ ]]
    port=${BASH_REMATCH[1]}
    for i in {1..15}; do
        if sudo -n ip netns exec "$ns" curl --noproxy '*' --fail --silent --max-time 2 "http://127.0.0.1:$port/" >/dev/null; then ready=1; break; fi
        sleep 1
    done
    listeners=$(ss -H -ltn "sport = :$port")
    [[ "$ready" == 1 && -z "$listeners" ]]
    verify_namespace probe
    "${docker_local[@]}" exec "$probe" python -c '
import socket
for host in ("192.0.2.53","2001:db8::53"):
    try:
        with socket.create_connection((host,9),timeout=2): pass
    except OSError: continue
    raise SystemExit("Unexpected outbound connectivity")
try: socket.getaddrinfo("caffoot-recovery-probe.invalid",80)
except OSError: pass
else: raise SystemExit("Unexpected DNS result")
'
    "${docker_local[@]}" rm -f "$probe"
    "${docker_local[@]}" network rm "$probe_net"
    engine_empty || return 1
    verify_namespace || return 1
    touch "$work/isolation-verified"
}

# Runner-loopback HTTPS and the driver use the same disconnected namespace.
# The runner process receives no GitHub command files, tokens or host proxy.
run_inside() {
    sudo -n ip netns exec "$ns" runuser -u "$(id -un)" -- env -i \
        HOME="$HOME" PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
        PYTHONPATH=.:tests:tests/release PYTHONDONTWRITEBYTECODE=1 \
        CAFFOOT_FINAL_RECOVERY=1 CAFFOOT_V21_TEST_IMAGE="$CAFFOOT_V21_TEST_IMAGE" \
        CAFFOOT_PUBLISHED37_IMAGE="$CAFFOOT_PUBLISHED37_IMAGE" \
        CAFFOOT_FINAL_TEST_IMAGE="$CAFFOOT_FINAL_TEST_IMAGE" \
        CAFFOOT_FINAL_EVIDENCE="$evidence" S37="$source_rev" REV="$REV" \
        "$@"
}

direct_rehearsal() {
    # Exact reviewed direct command from #619 comment 7958332941, unchanged.
    run_inside python3 -u - <<'PY_DIRECT'
import hashlib, json, os, subprocess, time
from pathlib import Path
from test_volume_recovery import VolumeRecoveryTests

t = VolumeRecoveryTests("test_complete_named_volume_recovery_and_matching_rollback")
t.setUp()  # existing fixture, existing exact candidate and v2.1 identity checks
old = os.environ["CAFFOOT_PUBLISHED37_IMAGE"]
new = t.review
evidence = Path(os.environ["CAFFOOT_FINAL_EVIDENCE"])
print("DIRECT 37->38", old, new, flush=True)
t.backups = t.volume("archives")
source = t.volume("source37")
seed = t.compose("seed10", t.published, source)
c = t.start(seed, source, t.published)
t.trust_published(c)
t.stop(seed, c)
t.helper(t.published, source, "seed-published")
assert t.snapshot(t.published, source)["version"] == 10
oldstack = t.compose("source37", old, source)
c = t.start(oldstack, source, old)
t.stop(oldstack, c)
assert t.snapshot(old, source)["version"] == 37

# Reuse the exact published v2.3.2 fixture assembly, not a modified candidate.
def published_file(name):
    return subprocess.check_output(["git", "show", os.environ["S37"]+":"+name], text=True)
prefix = "tests/fixtures/"
historical = published_file(prefix+"recovery_inventory.py").split("if __name__ == '__main__':")[0]
pre = "assert db.execute('SELECT max(version) FROM schema_migrations').fetchone() == (28,)"
assert historical.count(pre) == 1
published_fixture = "\n".join([
    published_file(prefix+"upgrade_inventory.py"),
    historical.replace(pre, pre.replace("(28,)", "(37,)")),
    published_file(prefix+"schema32_recovery.py").split("if __name__ == '__main__':")[0],
    published_file(prefix+"schema36_recovery.py"),
    published_file(prefix+"schema37_recovery.py"),
    published_file(prefix+"schema35_recovery.py"),
])
current_fixture = t.fixture
t.fixture = published_fixture
data = json.loads(t.helper(old, source, "seed-final"))
t.fixture = current_fixture

def functional(image, mount):
    t.review, t.restored = image, mount
    try:
        t.functional_final(data)
    finally:
        t.review = new

def retain_archive(image, mount, name):
    checksum = t.helper(image, mount, "save", name)
    target = evidence / (name + ".tar")
    with target.open("xb") as output:
        subprocess.run(
            ["docker", "--host=unix:///var/run/docker.sock", "run", "--rm",
             "--pull=never", "--network=none", "--user", "0:0",
             "--mount", f"type=volume,source={t.backups},target=/backup,readonly",
             "--entrypoint", "python", image, "-c",
             "import shutil,sys; f=open(sys.argv[1],'rb'); shutil.copyfileobj(f,sys.stdout.buffer)",
             "/backup/"+name+".tar"],
            check=True, stdout=output, env=t.env, cwd=t.temporary, timeout=120)
    with target.open("rb") as saved:
        assert hashlib.file_digest(saved,"sha256").hexdigest() == checksum
    assert target.stat().st_mode & 0o077 == 0
    print("PRIVATE ARCHIVE", name, checksum, flush=True)

# Genuine published 37 baseline, including exact original four lock facts.
c = t.start(oldstack, source, old, recreate=True)
functional(old, source)
legacy_session = t.login("restore-owner")
grant, _ = t.request("/api/devices/edit/start", session=legacy_session,
                      payload={"deviceId":"restore-device"})
assert grant["status"] == "reserved" and "reservationId" not in grant
t.stop(oldstack, c)
b37 = t.snapshot(old, source)
p37 = t.read_reservation_facts(old, source)
assert len(p37) == 1 and p37[0][0] == "restore-device"
assert p37[0][2:4] == [grant["expiresAt"], grant["revision"]]
f37 = json.loads(t.helper(old, source, "upgrade-facts"))
loc37 = json.loads(t.helper(old, source, "upgrade-locations"))
assert b37["version"] == 37
t.record_json("schema37-stopped", b37)
retain_archive(old, source, "schema37")

# Prove complete stopped backup restore with the matching source image.
rest37 = t.volume("restore37")
t.helper(old, rest37, "restore", "schema37")
t.compare(t.snapshot(old, rest37), b37)
stack37 = t.compose("restore37", old, rest37)
c = t.start(stack37, rest37, old)
t.request("/api/session", session=legacy_session)
functional(old, rest37)
t.stop(stack37, c)
t.compare(t.snapshot(old, rest37), b37, after_start=True)
print("DIRECT SOURCE RESTORE PASS", flush=True)

# Independent restored copy; change only the image for the direct migration.
up = t.volume("upgrade38")
t.helper(old, up, "restore", "schema37")
t.compare(t.snapshot(old, up), b37)
stack38 = t.compose("upgrade38", new, up)
c = t.start(stack38, up, new)
t.stop(stack38, c)
b38 = t.snapshot(new, up)
rows = t.read_reservation_facts(new, up, complete=True)
t.verify_upgrade_table_facts(f37, json.loads(t.helper(new, up, "upgrade-facts")),
                             p37, t.read_reservation_facts(new, up), rows)
assert b38["version"] == 38 and b38["tables"]["schema_migrations"][0] == 38
assert b38["tables"]["account_sessions"][0] == 0
assert json.loads(t.helper(new, up, "upgrade-locations")) == loc37
assert set(b38["tables"]) == set(b37["tables"])
exceptions = {"schema_migrations","account_sessions","device_edit_reservations"}
for name in b37["tables"].keys()-exceptions:
    assert b38["tables"][name] == b37["tables"][name], name
assert {k:v for k,v in b38["files"].items() if not k.startswith("caffoot.sqlite3")} == {k:v for k,v in b37["files"].items() if not k.startswith("caffoot.sqlite3")}
for key in ("mode","uid","gid"):
    assert b38["files"]["caffoot.sqlite3"][key] == b37["files"]["caffoot.sqlite3"][key]
t.compare(t.snapshot(old, source), b37)
t.record_json("schema38-upgraded", b38)

# Old browser has no issued proof; reject the migrated unissued verifier.
# The live-grant check must complete before original expiry, not merely pass
# because the lock expired. Keep raw proof material out of logs/evidence.
c = t.start(stack38, up, new, recreate=True)
assert time.time() < grant["expiresAt"], "Expired before live migration check"
t.request("/api/session", status=401, session=legacy_session)
owner = t.login("restore-owner")
state, _ = t.request("/api/inventory/state", session=owner)
device, = [d for d in state["devices"] if d["id"]=="restore-device"]
proof = {"deviceId":"restore-device","reservationId":rows[0][4]}
assert t.request("/api/devices/edit/cancel", session=owner, payload=proof)[0] == {"status":"not_current"}
for route, fields in (("/api/devices/edit/save",{"record":device}),("/api/devices/delete",{})):
    assert t.request(route, session=owner, status=409,
                     payload=dict(proof, revision=grant["revision"], **fields))[0]["code"] == "stale_device_reservation"
assert time.time() < grant["expiresAt"], "Grant expired during rejection checks"
t.stop(stack38, c)
assert t.read_reservation_facts(new, up, complete=True) == rows
c = t.start(stack38, up, new, recreate=True)
fresh, _ = t.request("/api/devices/edit/start", session=owner,
                     payload={"deviceId":"restore-device","reservationVersion":1})
assert fresh["status"]=="reserved" and fresh["reservationId"]!=proof["reservationId"]
assert t.request("/api/devices/edit/cancel", session=owner, payload=proof)[0] == {"status":"not_current"}
assert t.request("/api/devices/edit/cancel", session=owner, payload={"deviceId":"restore-device","reservationId":fresh["reservationId"]})[0] == {"status":"released"}
final, _ = t.request("/api/inventory/state", session=owner)
for key in ("devices","ipAllocations","racks","deviceRevisions"):
    assert final[key] == state[key], key
t.request("/api/logout", session=owner, payload={})
functional(new, up)
t.stop(stack38, c)
saved38 = t.snapshot(new, up)
for name in b38["tables"].keys()-{"device_edit_reservations","account_sessions"}:
    assert saved38["tables"][name] == b38["tables"][name], name
t.record_json("schema38-stopped", saved38)
retain_archive(new, up, "schema38")
print("DIRECT UPGRADE PASS", flush=True)

# Fresh matching candidate restore, restart, recreate, complete comparisons.
r38 = t.volume("restore38")
t.helper(new, r38, "restore", "schema38")
t.compare(t.snapshot(new, r38), saved38)
target = t.compose("restore38", new, r38)
c = t.start(target, r38, new)
functional(new, r38)
t.docker(*target, "restart")
t.wait_ready(target)
functional(new, r38)
t.stop(target, c)
t.compare(t.snapshot(new, r38), saved38, after_start=True)
replacement = t.start(target, r38, new, recreate=True)
assert replacement != c
functional(new, r38)
t.stop(target, replacement)
t.compare(t.snapshot(new, r38), saved38, after_start=True)
print("DIRECT CANDIDATE RESTORE AND RECREATE PASS", flush=True)

# Matching prior-image rollback from untouched pre-upgrade archive, not
# downgrading an upgraded DB. Separate storage, original remains untouched.
rb = t.volume("rollback37")
t.helper(old, rb, "restore", "schema37")
t.compare(t.snapshot(old, rb), b37)
rollback = t.compose("rollback37", old, rb)
c = t.start(rollback, rb, old)
t.request("/api/session", session=legacy_session)
functional(old, rb)
t.stop(rollback, c)
replacement = t.start(rollback, rb, old, recreate=True)
assert replacement != c
functional(old, rb)
t.stop(rollback, replacement)
t.compare(t.snapshot(old, rb), b37, after_start=True)
t.compare(t.snapshot(old, source), b37)
t.compare(t.snapshot(new, up), saved38)
assert t.doCleanups()
print("DIRECT 37->38 BACKUP UPGRADE RESTORE ROLLBACK PASS", flush=True)
PY_DIRECT
}

# Validate literal completion receipts, never print the underlying test logs.
validate_receipt() {
    local route=$1
    python3 -I - "$work" "$route" <<'PY_RECEIPT'
import json, pathlib, re, sys
root = pathlib.Path(sys.argv[1])
route = sys.argv[2]
log = (root / f"{route}.log").read_text(errors="replace").splitlines()
if route == "direct37":
    markers = (
        "DIRECT SOURCE RESTORE PASS",
        "DIRECT UPGRADE PASS",
        "DIRECT CANDIDATE RESTORE AND RECREATE PASS",
        "DIRECT 37->38 BACKUP UPGRADE RESTORE ROLLBACK PASS",
    )
    assert all(log.count(marker) == 1 for marker in markers)
    assert [m.group(1) for line in log if (m := re.fullmatch(r"PRIVATE ARCHIVE (schema37|schema38) [a-f0-9]{64}", line))] == ["schema37", "schema38"]
    for version in (37, 38):
        snapshot = json.loads((root / "direct37" / f"schema{version}-stopped.json").read_text())
        assert snapshot["version"] == version and snapshot["tables"] and snapshot["files"]
elif route == "historical10":
    assert log.count("FINAL REHEARSAL PASS") == 1 and log.count("OK") == 1
    assert sum(bool(re.fullmatch(r"Ran 1 test in [0-9]+(?:\.[0-9]+)?s", line)) for line in log) == 1
    assert [m.group(1) for line in log if (m := re.fullmatch(r"ARCHIVE schema=(10|38) sha256=[a-f0-9]{64} tables=[0-9]+ paths=[0-9]+ python=[0-9.]+ sqlite=[0-9.]+ sidecars=.*", line))] == ["10", "38"]
else:
    raise AssertionError("Unknown recovery route")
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
    stage direct37
    recheck_binding
    verify_namespace
    evidence="$work/direct37"
    mkdir -m 700 "$evidence"
    run_inside python3 -c 'import sys; assert sys.version_info >= (3,12)'
    [[ "$(run_inside docker --host=unix:///var/run/docker.sock info --format '{{.ID}}')" == "$engine" ]]
    touch "$work/direct37-started"
    local rc
    if direct_rehearsal >"$work/direct37.log" 2>&1; then rc=0; else rc=$?; fi
    printf '%s\n' "$rc" >"$work/direct37-exit"
    ((rc == 0)) || return "$rc"
    validate_receipt direct37
    touch "$work/direct37-passed"
    stage historical10
    # Outside the namespace, recheck remote candidate before the second route.
    recheck_binding
    verify_namespace
    verify_engine_images
    evidence="$work/historical10"
    mkdir -m 700 "$evidence"
    touch "$work/historical10-started"
    if run_inside python3 -m unittest -v test_volume_recovery >"$work/historical10.log" 2>&1; then rc=0; else rc=$?; fi
    printf '%s\n' "$rc" >"$work/historical10-exit"
    ((rc == 0)) || return "$rc"
    validate_receipt historical10
    touch "$work/historical10-passed"
    stage rehearsal-complete
}

session_names() {
    # The maintained driver emits the exact labelled session before resources.
    python3 -I - "$work" <<'PY_SESSIONS'
from pathlib import Path
import re, stat, sys
root = Path(sys.argv[1])
sessions = set()
for route in ("direct37", "historical10"):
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
    for ref in "$private_image" "$published37" "$published10"; do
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
        "${docker_local[@]}" image rm "$ref" || rc=1
    done
    # Also account for exact IDs recorded during preparation if a ref vanished.
    recorded=$(path_kind "$work/images") || return 1
    if [[ "$recorded" == file ]]; then
        recorded_ids=$(cat "$work/images") || return 1
        mapfile -t observed_ids <<<"$recorded_ids"
        [[ "${#observed_ids[@]}" == 3 ]] || rc=1
        for id in "${observed_ids[@]}"; do
            [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || { rc=1; continue; }
            if ! inventory_line "$baseline" "$id"; then introduced+=("$id"); fi
        done
    elif [[ "$recorded" != absent ]]; then
        rc=1
    fi
    post=$(image_inventory) || return 1
    for ref in "$private_image" "$published37" "$published10"; do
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
            if [[ "$content" == "$(printf '[Service]\nNetworkNamespacePath=/run/netns/%s' "$ns")" ]]; then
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
    assert len(values) == 13
    for index, label, pattern in (
        (1, "Audit issue", r"[1-9][0-9]*"), (2, "Release PR", r"[1-9][0-9]*"),
        (3, "Candidate", r"[a-f0-9]{40}"), (4, "Candidate tree", r"[a-f0-9]{40}"),
        (6, "Recovery contract", r"37-to-38-historical10"),
        (7, "Source revision", r"[a-f0-9]{40}"), (9, "Source manifest", r"sha256:[a-f0-9]{64}"),
        (10, "Historical revision", r"[a-f0-9]{40}"), (12, "Historical manifest", r"sha256:[a-f0-9]{64}"),
    ):
        assert re.fullmatch(pattern, values[index])
        print(f"- {label}: {values[index]}")
else:
    print("- Candidate: not bound")
if (root/"prepared").is_file():
    ids = (root/"images").read_text().splitlines()
    assert len(ids)==3 and all(re.fullmatch(r"sha256:[a-f0-9]{64}",i) for i in ids)
    for label, value in zip(("Source image ID","Historical image ID","Private candidate image ID"),ids):
        print(f"- {label}: {value}")
facts = root/"host-facts"
if facts.is_file():
    values = facts.read_text().splitlines()
    if len(values) == 4:
        for label, value, pattern in zip(("Host machine","Python","Docker Engine","Compose"),values,(r"x86_64|aarch64|arm64",r"Python [0-9]+\.[0-9]+\.[0-9]+",r"v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+.][A-Za-z0-9.-]+)?",r"v?[0-9]+\.[0-9]+\.[0-9]+(?:[-+.][A-Za-z0-9.-]+)?")):
            if re.fullmatch(pattern,value):
                print(f"- {label}: {value}")
timeline = root/"stage-timeline"
if timeline.is_file():
    times = []
    for line in timeline.read_text().splitlines():
        m = re.fullmatch(r"([0-9]{10}) (authorisation|candidate|preflight|image-preparation|prepared|revalidate-authorisation|isolate|direct37|historical10|rehearsal-complete)",line)
        if m:
            times.append((int(m[1]), m[2]))
    for (start, name), (end, _) in zip(times,times[1:]):
        if 0 <= end-start <= 3600:
            print(f"- {name}: {end-start}s until next stage")
print("- Workload isolation: "+("verified" if (root/"isolation-verified").is_file() else "not verified"))
stage = (root/"stage").read_text().strip() if (root/"stage").is_file() else ""
if stage in ("authorisation","candidate","preflight","image-preparation","prepared","revalidate-authorisation","isolate","direct37","historical10","rehearsal-complete"):
    print(f"- Last stage: {stage}")
for route, title in (("direct37","Direct 37 to 38"),("historical10","Historical 10 to 38")):
    passed = (root/f"{route}-passed").is_file()
    started = (root/f"{route}-started").is_file()
    print(f"- {title}: {'passed' if passed else 'failed or interrupted' if started else 'not run'}")
    path = root/f"{route}-exit"
    if path.is_file():
        value = path.read_text().strip()
        if re.fullmatch(r"[0-9]{1,3}",value) and int(value) <= 255:
            print(f"  - Command exit: {value}")
    if not passed:
        continue
    # Report only complete validated archive checksums and counts.
    lines = (root/f"{route}.log").read_text(errors="replace").splitlines()
    if route == "direct37":
        for line in lines:
            m = re.fullmatch(r"PRIVATE ARCHIVE (schema37|schema38) ([a-f0-9]{64})", line)
            if m:
                print(f"  - {m[1]} SHA-256: {m[2]}")
        for version in (37,38):
            j=json.loads((root/route/f"schema{version}-stopped.json").read_text())
            print(f"  - Schema {version}: {len(j['tables'])} tables, {len(j['files'])} paths")
    else:
        for line in lines:
            m=re.fullmatch(r"ARCHIVE schema=(10|38) sha256=([a-f0-9]{64}) tables=([0-9]+) paths=([0-9]+) python=[0-9.]+ sqlite=[0-9.]+ sidecars=.*",line)
            if m:
                print(f"  - Schema {m[1]} SHA-256: {m[2]}; {m[3]} tables, {m[4]} paths")
PY_SUMMARY
}

cleanup() {
    local rc=0 summary result kind engine_kind direct_kind historical_kind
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
    if ! summary=$(safe_summary); then
        summary="Recovery evidence could not be sanitised."
        rc=1
    fi
    # No successful final status unless both routes actually completed.
    result="Recovery incomplete."
    if ! direct_kind=$(path_kind "$work/direct37-passed"); then rc=1; direct_kind=unknown; fi
    if ! historical_kind=$(path_kind "$work/historical10-passed"); then rc=1; historical_kind=unknown; fi
    if [[ "$direct_kind" == file && "$historical_kind" == file ]]; then
        if [[ "$engine_kind" == file ]]; then result="Both recovery routes passed."; else rc=1; fi
    elif [[ "$direct_kind" != absent && "$direct_kind" != file ||
            "$historical_kind" != absent && "$historical_kind" != file ]]; then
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
    [[ "$result" == "Both recovery routes passed." ]]
}

case "$phase" in
    prepare) prepare ;;
    rehearse) rehearse ;;
    cleanup) cleanup ;;
esac
