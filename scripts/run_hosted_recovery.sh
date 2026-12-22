#!/usr/bin/env bash
# Run only from the exact, independently verified protected-main workflow.
# See #619, comments 7959408017 and 7959714680, for the approved design.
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
[[ "$ISSUE" =~ ^[1-9][0-9]*$ && "$APPROVAL" =~ ^[1-9][0-9]*$ &&
   "$BRANCH" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && "$REV" =~ ^[a-f0-9]{40}$ &&
   "$PLATFORM" =~ ^(amd64|arm64)$ &&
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
private_image="caffoot-lite:private-${REV:0:12}"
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

approve() {
    # Read and validate Steve's exact public approval. Never evaluate comment content.
    python3 -I - <<'PY_APPROVAL'
import json, os, re, urllib.request
base = "https://api.github.com/repos/Caffoot/Caffoot-Lite"
def get(path):
    req = urllib.request.Request(base+path, headers={"Accept":"application/vnd.github+json","User-Agent":"Caffoot-Recovery"})
    with urllib.request.urlopen(req, timeout=15) as res:
        return json.load(res)
issue = int(os.environ["ISSUE"]); cid = int(os.environ["APPROVAL"])
repo = get("")
assert repo["full_name"] == "Caffoot/Caffoot-Lite" and repo["visibility"] == "public" and repo["default_branch"] == "main" and repo["fork"] is False
assert get(f"/issues/{issue}")["state"] == "open"
c = get(f"/issues/comments/{cid}")
assert c["issue_url"] == base+f"/issues/{issue}"
assert c["user"]["id"] == 23073374 and c["user"]["login"] == "sdelnevo"
assert c["created_at"] == c["updated_at"]
marker, raw = c["body"].split("\n", 1)
assert marker == "CAFFOOT_RECOVERY_EXECUTION_APPROVED_V1"
def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        assert key not in result, "Ambiguous approval field"
        result[key] = value
    return result
a = json.loads(raw, object_pairs_hook=unique_fields)
assert set(a) == {"repository","branch","candidate","tree","pull_request","platform","contract","source_revision","source_tag","source_manifest","historical_revision","historical_tag","historical_manifest"}
assert a["repository"] == repo["full_name"]
assert (a["branch"],a["candidate"],a["platform"]) == (os.environ["BRANCH"],os.environ["REV"],os.environ["PLATFORM"])
assert re.fullmatch(r"[a-f0-9]{40}", a["tree"])
assert type(a["pull_request"]) is int and a["pull_request"] > 0
p = get(f'/pulls/{a["pull_request"]}')
assert p["state"] == "open" and p["draft"] and not p["merged"]
assert p["head"]["repo"]["full_name"] == repo["full_name"] and p["base"]["repo"]["full_name"] == repo["full_name"]
assert p["head"]["ref"] == a["branch"] and p["head"]["sha"] == a["candidate"] and p["base"]["ref"] == "main"
assert a["contract"] == "37-to-38-historical10"
assert (a["source_tag"],a["source_revision"]) == ("v2.3.2","a5d5db34b6451a40c68344d48e0662c042280677")
assert (a["historical_tag"],a["historical_revision"]) == ("v2.1","c3237114108cad9f7d4e57657b6aed5e0091a5ef")
manifests = {
 "amd64": ("00610e3491266760a2d218316f16c685ffd066e901fef345a0c2bafd4a13cd72","1623a9d1823446e14ae00ceae9be8fa9870a798de1efd1048196d64c1a1eb00b"),
 "arm64": ("7f84861b183c9f464280cd3fbf5fdc402d1b8318d69097f72f72b76c5e363507","c78caaac108eb45e443215e68c071ae31c7da0d89b01d85e01ce3515b62d119e")
}
assert (a["source_manifest"],a["historical_manifest"]) == tuple("sha256:"+d for d in manifests[a["platform"]])
for tag in (a["source_tag"],a["historical_tag"]):
    rel = get("/releases/tags/"+tag)
    assert rel["tag_name"] == tag and not rel["draft"] and not rel["prerelease"]
# Emit separately validated data values, never shell code.
for k in ("tree","source_revision","source_tag","source_manifest","historical_revision","historical_tag","historical_manifest"):
    print(a[k])
PY_APPROVAL
}

load_approval() {
    local -a values
    mapfile -t values <"$work/approved-values"
    [[ "${#values[@]}" == 7 ]]
    approved_tree=${values[0]}
    source_rev=${values[1]}
    source_tag=${values[2]}
    source_manifest=${values[3]}
    historical_rev=${values[4]}
    historical_tag=${values[5]}
    historical_manifest=${values[6]}
    [[ "$approved_tree" =~ ^[a-f0-9]{40}$ &&
       "$source_rev" =~ ^[a-f0-9]{40}$ && "$historical_rev" =~ ^[a-f0-9]{40}$ &&
       "$source_tag" =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?$ && "$historical_tag" =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?$ &&
       "$source_manifest" =~ ^sha256:[a-f0-9]{64}$ && "$historical_manifest" =~ ^sha256:[a-f0-9]{64}$ ]]
    published37="$registry@$source_manifest"
    published10="$registry@$historical_manifest"
}

tag_commit() {
    local tag=$1
    git ls-remote "$repo" "refs/tags/$tag" "refs/tags/$tag^{}" |
        awk '$2 ~ /\^\{\}$/ {peeled=$1} $2 !~ /\^\{\}$/ {plain=$1} END {print (peeled ? peeled : plain)}'
}
check_candidate() {
    [[ "$(git ls-remote "$repo" "refs/heads/$BRANCH" | cut -f1)" == "$REV" ]]
    cd "$work/repo"
    [[ "$(git rev-parse HEAD)" == "$REV" &&
       "$(git rev-parse HEAD^{tree})" == "$approved_tree" &&
       "$(git branch --show-current)" == "$BRANCH" ]]
    local status
    status=$(git status --porcelain) || return 1
    [[ -z "$status" ]]
}

docker_id() { "${docker_local[@]}" image inspect "$1" --format '{{.Id}}'; }
check_image() {
    local image=$1 expected=$2
    [[ "$("${docker_local[@]}" image inspect "$image" --format '{{.Os}}/{{.Architecture}}')" == "linux/$PLATFORM" &&
       "$("${docker_local[@]}" image inspect "$image" --format '{{.Config.User}}')" == 10001:10001 &&
       "$("${docker_local[@]}" image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')" == "$expected" ]] || return 1
    [[ "$(docker_id "$image")" =~ ^sha256:[a-f0-9]{64}$ ]]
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
    [[ "$security" != *rootless* ]]
}
check_capacity() {
    local docker_free work_free docker_dev work_dev
    docker_free=$(sudo -n df -B1 --output=avail "$docker_root" | tail -1 | tr -d ' ')
    work_free=$(df -B1 --output=avail "$work" | tail -1 | tr -d ' ')
    docker_dev=$(sudo -n stat -c %d "$docker_root")
    work_dev=$(stat -c %d "$work")
    [[ "$docker_free" =~ ^[0-9]+$ && "$work_free" =~ ^[0-9]+$ ]]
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
    [[ -z "$("${docker_local[@]}" ps -aq)" && -z "$("${docker_local[@]}" volume ls -q)" ]]
    [[ "$("${docker_local[@]}" network ls --format '{{.Name}}' | sort)" == $'bridge\nhost\nnone' ]]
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
    # Capture only IDs and whether exact image refs already exist.
    "${docker_local[@]}" image ls -q --no-trunc | sort -u >"$work/baseline-images"
    [[ -n "$private_image" ]]
    if "${docker_local[@]}" image inspect "$private_image" >/dev/null 2>&1; then return 1; fi
    for ref in "$published37" "$published10"; do
        if "${docker_local[@]}" image inspect "$ref" >/dev/null 2>&1; then
            printf '%s\n' "$ref" >>"$work/baseline-refs"
        fi
    done
    printf '%s\n%s\n' "$engine" "$docker_root" >"$work/daemon"
    # From here only this empty, disposable engine may be mutated.
    touch "$work/engine-approved"
}

prepare() {
    stage authorisation
    approve >"$work/approved-values"
    load_approval
    [[ "$(tag_commit "$source_tag")" == "$source_rev" &&
       "$(tag_commit "$historical_tag")" == "$historical_rev" ]]
    stage candidate
    [[ "$(git ls-remote "$repo" "refs/heads/$BRANCH" | cut -f1)" == "$REV" ]]
    git clone --quiet --branch "$BRANCH" --single-branch "$repo" "$work/repo"
    check_candidate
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
    printf '%s\n%s\n%s\n' "$(docker_id "$published37")" "$(docker_id "$published10")" "$(docker_id "$private_image")" >"$work/images"
    check_capacity
    touch "$work/prepared"
    stage prepared
}

load_daemon() {
    local -a values
    mapfile -t values <"$work/daemon"
    [[ "${#values[@]}" == 2 ]]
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
    check_daemon
    [[ "$("${docker_local[@]}" info --format '{{.ID}}')" == "$engine" &&
       "$("${docker_local[@]}" info --format '{{.DockerRootDir}}')" == "$docker_root" ]]
    check_image "$CAFFOOT_PUBLISHED37_IMAGE" "$source_rev"
    check_image "$CAFFOOT_V21_TEST_IMAGE" "$historical_rev"
    check_image "$CAFFOOT_FINAL_TEST_IMAGE" "$REV"
    [[ "$(docker_id "$published37")" == "$CAFFOOT_PUBLISHED37_IMAGE" &&
       "$(docker_id "$published10")" == "$CAFFOOT_V21_TEST_IMAGE" &&
       "$(docker_id "$private_image")" == "$CAFFOOT_FINAL_TEST_IMAGE" ]]
}

verify_namespace() {
    local inside outside pid unit route4 route6 listeners
    inside=$(sudo -n ip netns exec "$ns" readlink /proc/self/ns/net)
    outside=$(readlink /proc/self/ns/net)
    [[ "$inside" != "$outside" ]]
    for unit in docker.service containerd.service; do
        pid=$(systemctl show "$unit" --property=MainPID --value)
        [[ "$pid" =~ ^[1-9][0-9]*$ &&
           "$(sudo -n readlink "/proc/$pid/ns/net")" == "$inside" ]]
    done
    route4=$(sudo -n ip -n "$ns" route show default)
    route6=$(sudo -n ip -n "$ns" -6 route show default)
    [[ -z "$route4" && -z "$route6" ]]
    if sudo -n ip -n "$ns" route get 192.0.2.53 >/dev/null 2>&1; then return 1; fi
    if sudo -n ip -n "$ns" -6 route get 2001:db8::53 >/dev/null 2>&1; then return 1; fi
    # Only bridge devices and their enslaved veths, never an uplink.
    sudo -n ip -n "$ns" -j -d link show | python3 -I -c '
import json, sys
links=json.load(sys.stdin)
bridges={x["ifname"] for x in links if x.get("linkinfo",{}).get("info_kind")=="bridge"}
assert len([x for x in links if x["ifname"]=="lo"])==1
for x in links:
    if x["ifname"]=="lo" or x["ifname"] in bridges:
        continue
    assert x.get("linkinfo",{}).get("info_kind")=="veth" and x.get("master") in bridges
'
    listeners=$(sudo -n ip netns exec "$ns" ss -H -ltnp)
    [[ "$listeners" != *dockerd* && "$listeners" != *containerd* ]]
}

isolate() {
    [[ -z "$("${docker_local[@]}" ps -aq)" && -z "$("${docker_local[@]}" volume ls -q)" ]]
    [[ -z "$(sudo -n ip netns list | awk -v n="$ns" '$1==n')" ]]
    for unit in docker.service containerd.service; do
        sudo -n test ! -e "/run/systemd/system/$unit.d/90-caffoot-recovery.conf"
    done
    touch "$work/isolation-owned"
    sudo -n ip netns add "$ns"
    sudo -n ip -n "$ns" link set lo up
    touch "$work/isolation-service-attempted"
    sudo -n systemctl stop docker.service docker.socket containerd.service
    for unit in docker.service containerd.service; do
        sudo -n mkdir -p "/run/systemd/system/$unit.d"
        printf '[Service]\nNetworkNamespacePath=/run/netns/%s\n' "$ns" |
            sudo -n tee "/run/systemd/system/$unit.d/90-caffoot-recovery.conf" >/dev/null
    done
    sudo -n systemctl daemon-reload
    sudo -n systemctl start containerd.service docker.socket docker.service
    verify_namespace
    verify_engine_images
}

probe_isolation() {
    local bound port listeners ready=0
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
    verify_namespace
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
    approve >"$work/approval-recheck"
    cmp --silent "$work/approved-values" "$work/approval-recheck"
    load_approval
    check_candidate
    load_daemon
    load_images
    verify_engine_images
    check_capacity
    stage isolate
    isolate
    probe_isolation
    stage direct37
    check_candidate
    approve >"$work/approval-recheck"
    cmp --silent "$work/approved-values" "$work/approval-recheck"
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
    check_candidate
    approve >"$work/approval-recheck"
    cmp --silent "$work/approved-values" "$work/approval-recheck"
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
import re, sys
root = Path(sys.argv[1])
sessions = set()
for route in ("direct37", "historical10"):
    path = root / f"{route}.log"
    if path.is_file():
        for line in path.read_text(errors="replace").splitlines():
            match = re.match(r"^SESSION (caffoot-volume-recovery-[a-f0-9]{12}) Docker ", line)
            if match:
                sessions.add(match.group(1))
for name in sorted(sessions):
    print(name)
PY_SESSIONS
}

remove_fixture_resources() {
    local session container project network volume label p resources rc=0 mounts remaining
    # Enumerate, then match only recorded Compose session/phase labels.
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
    if [[ -f "$work/probe-owned" ]]; then
        if "${docker_local[@]}" inspect "$probe" >/dev/null 2>&1; then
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
    if [[ -f "$work/probe-owned" ]] && "${docker_local[@]}" network inspect "$probe_net" >/dev/null 2>&1; then
        label=$("${docker_local[@]}" network inspect "$probe_net" --format '{{index .Labels "caffoot.hosted.run"}}') || return 1
        if [[ "$label" == "$GITHUB_RUN_ID" ]]; then
            "${docker_local[@]}" network rm "$probe_net" || rc=1
        else
            rc=1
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
        for p in /tmp/"$session"-*; do
            [[ -e "$p" || -L "$p" ]] || continue
            if [[ -d "$p" && ! -L "$p" && "$(realpath -e -- "$p")" == "$p" ]] &&
               ! grep -F -e "$p" <<<"$mounts" >/dev/null; then
                sudo -n rm -rf --one-file-system -- "$p" || rc=1
                [[ ! -e "$p" && ! -L "$p" ]] || rc=1
            else
                rc=1
            fi
        done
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

remove_images() {
    local ref rc=0
    # The exact candidate tag was absent initially; published refs may have
    # been present and must not be removed. Preserve pre-existing image IDs.
    if "${docker_local[@]}" image inspect "$private_image" >/dev/null 2>&1; then
        if check_image "$private_image" "$REV" &&
           ! grep -Fx "$(docker_id "$private_image")" "$work/baseline-images" >/dev/null; then
            "${docker_local[@]}" image rm "$private_image" || rc=1
        else
            rc=1
        fi
    fi
    for ref in "$published37" "$published10"; do
        if "${docker_local[@]}" image inspect "$ref" >/dev/null 2>&1; then
            if [[ -f "$work/baseline-refs" ]] && grep -Fx "$ref" "$work/baseline-refs" >/dev/null; then continue; fi
            "${docker_local[@]}" image rm "$ref" || rc=1
        fi
    done
    return "$rc"
}
remove_isolation() {
    local unit drop content rc=0
    [[ -f "$work/isolation-owned" ]] || return 0
    # Stop, never reconnect, the dedicated engine after cleanup. If creation
    # failed before service isolation was attempted, leave services alone.
    if [[ -f "$work/isolation-service-attempted" ]]; then
        sudo -n systemctl stop docker.service docker.socket containerd.service || rc=1
        for unit in docker.service docker.socket containerd.service; do
            if systemctl is-active --quiet "$unit"; then rc=1; fi
        done
    fi
    for unit in docker.service containerd.service; do
        drop="/run/systemd/system/$unit.d/90-caffoot-recovery.conf"
        if sudo -n test -e "$drop"; then
            content=$(sudo -n cat "$drop") || { rc=1; continue; }
            if [[ "$content" == "$(printf '[Service]\nNetworkNamespacePath=/run/netns/%s' "$ns")" ]]; then
                sudo -n rm -- "$drop" || rc=1
            else
                rc=1
            fi
        fi
        sudo -n test ! -e "$drop" || rc=1
    done
    sudo -n systemctl daemon-reload || rc=1
    if sudo -n ip netns list | awk -v n="$ns" '$1==n {found=1} END {exit !found}'; then
        sudo -n ip netns delete "$ns" || rc=1
    fi
    if sudo -n ip netns list | awk -v n="$ns" '$1==n {found=1} END {exit !found}'; then rc=1; fi
    return "$rc"
}

safe_summary() {
    # Fixed text and typed/digest-only values. Never copy raw log lines, paths,
    # exception messages, fixture documents, raw rows, or private JSON.
    python3 -I - "$work" <<'PY_SUMMARY'
import json, os, pathlib, re, sys
root = pathlib.Path(sys.argv[1])
print("## Recovery Rehearsal")
for label, key, pattern in (
    ("Candidate", "REV", r"[a-f0-9]{40}"),
    ("Trusted workflow", "GITHUB_WORKFLOW_SHA", r"[a-f0-9]{40}"),
    ("Native platform requested", "PLATFORM", r"amd64|arm64"),
    ("Steve's approval comment", "APPROVAL", r"[1-9][0-9]*"),
    ("Run", "GITHUB_RUN_ID", r"[1-9][0-9]*"),
):
    v = os.environ[key]
    assert re.fullmatch(pattern,v)
    print(f"- {label}: {v}")
path = root / "approved-values"
if path.is_file():
    values = path.read_text().splitlines()
    if len(values)==7 and re.fullmatch(r"[a-f0-9]{40}",values[0]):
        print(f"- Approved tree: {values[0]}")
    for i, label, fmt in ((1,"Source revision",r"[a-f0-9]{40}"),(3,"Source manifest",r"sha256:[a-f0-9]{64}"),(4,"Historical revision",r"[a-f0-9]{40}"),(6,"Historical manifest",r"sha256:[a-f0-9]{64}")):
        if len(values)==7 and re.fullmatch(fmt,values[i]):
            print(f"- {label}: {values[i]}")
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
    local rc=0 summary result
    local -a sessions=()
    if [[ -f "$work/engine-approved" ]]; then
        # Reconfirm the exact originally empty daemon before touching resources.
        load_approval
        load_daemon
        if check_daemon && [[ "$("${docker_local[@]}" info --format '{{.ID}}')" == "$engine" &&
                             "$("${docker_local[@]}" info --format '{{.DockerRootDir}}')" == "$docker_root" ]]; then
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
    fi
    if ! summary=$(safe_summary); then
        summary="Recovery evidence could not be sanitised."
        rc=1
    fi
    # No successful final status unless both routes actually completed.
    result="Recovery incomplete."
    if [[ -f "$work/direct37-passed" && -f "$work/historical10-passed" ]]; then
        result="Both recovery routes passed."
    fi
    # Leave the private tree only if explicit deletion fails; VM disposal backstop.
    cd "$root"
    if ! rm -rf --one-file-system -- "$work" || [[ -e "$work" || -L "$work" ]]; then rc=1; fi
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
