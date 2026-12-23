"""Opt-in real Docker Compose lifecycle verification.

Run from repository root: CAFFOOT_DOCKER_SMOKE=1 python -m unittest discover -s tests/release -p test_compose_lifecycle.py -v
Requires Docker Compose and access to the local Docker socket.
Checks the project's disposable volume before writing to it or removing it.
"""
import os
import json
import shutil
import socket
import subprocess
import tempfile
import unittest
import uuid
from pathlib import Path


@unittest.skipUnless(os.environ.get("CAFFOOT_DOCKER_SMOKE") == "1",
                     "set CAFFOOT_DOCKER_SMOKE=1 for real Docker lifecycle test")
class ComposeLifecycleTests(unittest.TestCase):
    def test_configurable_port_and_persistent_data_after_restart(self):
        if not shutil.which("docker"):
            self.skipTest("Docker unavailable")
        root = Path(__file__).resolve().parents[2]
        project = "caffoot-smoke-" + uuid.uuid4().hex[:12]
        volume = f"{project}_caffoot_data"
        owner = uuid.uuid4().hex
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        # Keep local installation settings and .env files out of every Compose command.
        env = {key: value for key, value in os.environ.items()
               if key == "DOCKER_CONFIG" or not key.startswith(("COMPOSE_", "DOCKER_", "CAFFOOT_"))}
        env.update(CAFFOOT_DATA_PATH="caffoot_data", CAFFOOT_WEB_ADDRESS=f"https://127.0.0.1:{port}",
                   CAFFOOT_SERVER_ADDRESS="127.0.0.1", CAFFOOT_PORT=str(port))
        temporary = tempfile.TemporaryDirectory(prefix=project + "-")
        self.addCleanup(temporary.cleanup)
        settings = Path(temporary.name)
        env_file = settings / "empty.env"
        env_file.touch()
        override = settings / "test.json"
        # A separate label distinguishes this run even if the project name is reused.
        overrides = {"volumes": {"caffoot_data": {"labels": {"caffoot.smoke": owner}}}}
        if os.environ.get("CAFFOOT_BUILD_CA"):
            certificate = Path(os.environ["CAFFOOT_BUILD_CA"]).resolve(strict=True)
            overrides["services"] = {"caffoot-lite": {"build": {"secrets": ["proxy_ca"]}}}
            overrides["secrets"] = {"proxy_ca": {"file": str(certificate)}}
        override.write_text(json.dumps(overrides))

        def docker(*args):
            result = subprocess.run(["docker", "--host=unix:///var/run/docker.sock", *args],
                                    cwd=settings, env=env, capture_output=True, text=True)
            if result.returncode:
                self.fail(f"Docker {args[0]} failed ({result.returncode})\n{result.stderr}")
            return result.stdout.strip()

        def run(*args):
            return docker("compose", "--env-file", str(env_file), "-p", project,
                          "-f", str(root / "compose.yaml"), "-f", str(override), *args)

        project_filter = f"label=com.docker.compose.project={project}"

        def check_project_absent():
            self.assertEqual(docker("ps", "-aq", "--filter", project_filter), "")
            self.assertEqual(docker("network", "ls", "-q", "--filter", f"name=^{project}_default$"), "")
            self.assertEqual(docker("volume", "ls", "-q", "--filter", f"name=^{volume}$"), "")

        def checked_container():
            # Check the actual mount and its owner before starting a container or removing the project.
            container, = docker("ps", "-aq", "--filter", project_filter).splitlines()
            info, = json.loads(docker("container", "inspect", container))
            self.assertEqual(info["Config"]["Labels"]["com.docker.compose.service"], "caffoot-lite")
            mount, = info["Mounts"]
            self.assertEqual(mount["Type"], "volume")
            self.assertEqual((mount["Name"], mount["Destination"], mount["RW"]), (volume, "/data", True))
            data, = json.loads(docker("volume", "inspect", volume))
            self.assertEqual(data["Name"], volume)
            self.assertEqual(data["Driver"], "local")
            self.assertFalse(data["Options"])
            self.assertEqual(data["Labels"]["com.docker.compose.project"], project)
            self.assertEqual(data["Labels"]["com.docker.compose.volume"], "caffoot_data")
            self.assertEqual(data["Labels"]["caffoot.smoke"], owner)
            return info["Id"]

        def start_application():
            run("create", "--no-build", "--force-recreate")
            checked_container()
            run("up", "-d", "--wait", "--no-build", "--no-recreate")

        def inside(script):
            return run("exec", "-T", "caffoot-lite", "python", "-c", script)

        schema_29_fixture = """
import sqlite3, time
from backend import schema
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at
from backend.permissions import create_user

schema.SCHEMA_VERSION = 29
with sqlite3.connect('/data/caffoot.sqlite3') as db:
    db.execute('PRAGMA foreign_keys=ON')
    schema.initialise_database(db)
    owner, secret = bootstrap_first_admin(db, 'fictional-smoke-owner', 'Fictional-Smoke-Password')
    confirm_admin_mfa(db, owner, code_at(secret, time.time()))
    create_user(db, owner, 'fictional-smoke-worker', 'Fictional-Worker-Original')
    assert db.execute('SELECT max(version) FROM schema_migrations').fetchone() == (29,)
"""
        schema_check = """
import sqlite3
from backend.schema import SCHEMA_VERSION

with sqlite3.connect('file:/data/caffoot.sqlite3?mode=ro', uri=True) as db:
    versions = db.execute('SELECT version FROM schema_migrations ORDER BY version').fetchall()
    assert versions == [(version,) for version in range(1, SCHEMA_VERSION + 1)], versions
    integrity = db.execute('PRAGMA integrity_check').fetchall()
    assert integrity == [('ok',)], integrity
    foreign_keys = db.execute('PRAGMA foreign_key_check').fetchall()
    assert not foreign_keys, foreign_keys
    assert db.execute('SELECT id,complete FROM organisation_onboarding').fetchall() == [(1,1)]
    assert {'ticket_kind','requester_account_id'} <= {row[1] for row in db.execute('PRAGMA table_info(service_desk_tickets)')}
    print(SCHEMA_VERSION)
"""
        password_state_check = """
import sqlite3, time
from backend.mfa import code_at
from backend.sessions import login_session

with sqlite3.connect('/data/caffoot.sqlite3') as db:
    owner, secret, pending = db.execute('SELECT id,mfa_secret,must_change_password FROM accounts WHERE is_admin=1').fetchone()
    assert pending == 0
    assert login_session(db, 'fictional-smoke-owner', 'Fictional-Smoke-Password', mfa_code=code_at(secret, time.time()))
    assert db.execute('SELECT must_change_password FROM accounts WHERE is_admin=0').fetchone() == (1,)
    assert login_session(db, 'fictional-smoke-worker', 'Fictional-Worker-Temporary') is None
    print('persisted')
"""
        config = json.loads(run("config", "--format", "json"))
        self.assertEqual(config["name"], project)
        mount, = config["services"]["caffoot-lite"]["volumes"]
        self.assertEqual((mount["type"], mount["source"], mount["target"]), ("volume", "caffoot_data", "/data"))
        self.assertEqual(config["volumes"], {"caffoot_data": {"name": volume, "labels": {"caffoot.smoke": owner}}})
        check_project_absent()
        run("build")
        # Create the fixture stopped so we can inspect it before SQLite opens.
        fixture = settings / "fixture.json"
        fixture.write_text(json.dumps({"services": {"caffoot-lite": {
            "entrypoint": ["python", "-c", schema_29_fixture], "restart": "no",
        }}}))
        run("-f", str(fixture), "create", "--no-build")
        container = checked_container()
        try:
            docker("start", "--attach", container)
            self.assertEqual(docker("wait", container), "0")
            start_application()
            self.assertEqual(run("port", "caffoot-lite", "8080").split(":")[-1], str(port))
            self.assertEqual(inside(
                "import pathlib; p=pathlib.Path('/opt/caffoot'); "
                "print((p/'inventory.html').is_file() and "
                "(p/'interface/application.js').is_file() and "
                "(p/'interface/screens/device-inventory.html').is_file() and "
                "len(list((p/'interface/screens').glob('*.html'))) >= 12)"), "True")
            fingerprint = inside(
                "import hashlib,pathlib; print(hashlib.sha256(pathlib.Path('/data/tls/server.crt').read_bytes()).hexdigest())")
            inside("import sqlite3; c=sqlite3.connect('/data/caffoot.sqlite3'); "
                   "c.execute('CREATE TABLE IF NOT EXISTS smoke_marker (value TEXT)'); "
                   "c.execute(\"INSERT INTO smoke_marker VALUES ('persisted')\"); c.commit()")
            inside("import sqlite3,time; from backend.permissions import reset_user_password; "
                   "from backend.mfa import code_at; from backend.profiles import save_profile; "
                   "from backend.account_email import issue_email_proof,confirm_email_proof; "
                   "from backend.sessions import login_session; "
                   "c=sqlite3.connect('/data/caffoot.sqlite3'); "
                   "actor,secret=c.execute('SELECT id,mfa_secret FROM accounts WHERE is_admin=1').fetchone(); "
                   "target,flag=c.execute('SELECT id,must_change_password FROM accounts WHERE is_admin=0').fetchone(); "
                   "assert flag==0 and login_session(c,'fictional-smoke-worker','Fictional-Worker-Original'); "
                   "session=login_session(c,'fictional-smoke-owner','Fictional-Smoke-Password',mfa_code=code_at(secret,time.time())); "
                   "reset_user_password(c,actor,session,target,'Fictional-Worker-Temporary','Fictional-Worker-Temporary'); "
                   "save_profile(c,actor,dict(firstName='',lastName='',displayName='',email='smoke@example.test')); "
                   "proof=issue_email_proof(c,actor,'verify'); "
                   "exec(\"try:\\n confirm_email_proof(c,'invalid!','verify',challenge_id=proof[2],account_id=actor)\\nexcept ValueError: pass\")")
            email_key_hash = inside(
                "import hashlib,pathlib; p=pathlib.Path('/data/account-email-secret.key'); "
                "assert p.stat().st_mode&0o777==0o600; print(hashlib.sha256(p.read_bytes()).hexdigest())")
            schema_version = inside(schema_check)
            self.assertEqual(schema_version, "38")
            # Verify the same persisted state after both restart and recreation.
            for operation in ("restart", "recreate"):
                if operation == "restart":
                    run("restart", "caffoot-lite")
                else:
                    start_application()
                self.assertEqual(fingerprint, inside(
                    "import hashlib,pathlib; print(hashlib.sha256(pathlib.Path('/data/tls/server.crt').read_bytes()).hexdigest())"))
                self.assertEqual(inside(
                    "import sqlite3; c=sqlite3.connect('/data/caffoot.sqlite3'); "
                    "print(c.execute('SELECT value FROM smoke_marker').fetchone()[0])"), "persisted")
                self.assertEqual(email_key_hash, inside("import hashlib,pathlib; print(hashlib.sha256(pathlib.Path('/data/account-email-secret.key').read_bytes()).hexdigest())"))
                self.assertEqual(inside("import sqlite3; c=sqlite3.connect('/data/caffoot.sqlite3'); print(c.execute('SELECT count(*) FROM account_email_attempts').fetchone()[0])"), "1")
                self.assertEqual(inside(schema_check), schema_version)
                self.assertEqual(inside(password_state_check), "persisted")
        finally:
            checked_container()
            run("down", "-v", "--remove-orphans")
            check_project_absent()


if __name__ == "__main__":
    unittest.main()
