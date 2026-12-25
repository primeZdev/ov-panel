import asyncio
import base64
import hashlib
import re
import secrets
import socket
import threading
import time
from typing import Any
from uuid import uuid4

import paramiko

from backend.logger import logger

INSTALLER_URL = "https://raw.githubusercontent.com/primeZdev/ov-node/main/install.sh"
JOB_TTL_SECONDS = 3600

_jobs: dict[str, dict[str, Any]] = {}
_jobs_lock = threading.Lock()


class FingerprintMismatch(Exception):
    pass


class PinnedHostKeyPolicy(paramiko.MissingHostKeyPolicy):
    def __init__(self, expected_fingerprint: str):
        self.expected_fingerprint = expected_fingerprint

    def missing_host_key(self, client, hostname, key):
        fingerprint = _fingerprint(key)
        if not secrets.compare_digest(fingerprint, self.expected_fingerprint):
            raise FingerprintMismatch("SSH host fingerprint changed")
        client.get_host_keys().add(hostname, key.get_name(), key)


def _fingerprint(key: paramiko.PKey) -> str:
    digest = hashlib.sha256(key.asbytes()).digest()
    return "SHA256:" + base64.b64encode(digest).decode("ascii").rstrip("=")


def _validate_target(host: str, port: int) -> None:
    if not re.fullmatch(r"[A-Za-z0-9.-]{1,253}", host):
        raise ValueError("Enter a hostname or IPv4 address without a URL or path")
    if not 1 <= port <= 65535:
        raise ValueError("SSH port must be between 1 and 65535")


def inspect_ssh_host(host: str, port: int) -> str:
    """Return the SSH host key fingerprint for out-of-band verification."""
    _validate_target(host, port)
    sock = socket.create_connection((host, port), timeout=8)
    transport = paramiko.Transport(sock)
    try:
        transport.start_client(timeout=8)
        server_key = transport.get_remote_server_key()
        if server_key is None:
            raise RuntimeError("SSH server did not provide a host key")
        return _fingerprint(server_key)
    finally:
        transport.close()


def _set_progress(job_id: str, progress: int, stage: str, message: str) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job:
            if progress >= job["progress"]:
                job.update(
                    progress=min(progress, 99),
                    stage=stage,
                    message=message,
                    updated_at=time.time(),
                )


def _set_output(job_id: str, output: str) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job:
            job["output"] = output[-4000:]
            job["last_output_at"] = time.time()
            job["updated_at"] = time.time()


def _update_progress_from_output(job_id: str, text: str) -> None:
    normalized = text.lower()
    stages = (
        ("updating system", 10, "system", "Updating system packages"),
        ("installing uv", 22, "dependencies", "Installing package manager"),
        ("downloading latest release", 38, "download", "Downloading OV-Node"),
        ("extracting", 50, "download", "Extracting OV-Node files"),
        (
            "installing dependencies",
            66,
            "dependencies",
            "Installing OV-Node dependencies",
        ),
        (
            "running ov-node installer",
            78,
            "openvpn",
            "Installing OpenVPN and configuring the node",
        ),
        ("successfully installed", 94, "service", "Starting OV-Node service"),
    )
    for marker, progress, stage, message in stages:
        if marker in normalized:
            _set_progress(job_id, progress, stage, message)


def _run_remote_install(job_id: str, credentials: dict[str, str]) -> None:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(
        PinnedHostKeyPolicy(credentials["expected_fingerprint"])
    )
    try:
        _set_progress(job_id, 4, "ssh", "Connecting to the destination server")
        client.connect(
            hostname=credentials["host"],
            port=credentials["ssh_port"],
            username=credentials["username"],
            password=credentials["password"],
            timeout=10,
            banner_timeout=10,
            auth_timeout=15,
            allow_agent=False,
            look_for_keys=False,
        )
        _stdin, preflight_stdout, _stderr = client.exec_command(
            "if [ -e /etc/openvpn ] || [ -d /opt/ov-node ]; then "
            "printf '__OVPANEL_ALREADY_INSTALLED__'; exit 42; fi; "
            "if [ ! -r /etc/os-release ]; then exit 43; fi; "
            ". /etc/os-release; "
            "case \"$ID $ID_LIKE\" in *ubuntu*|*debian*) printf '__OVPANEL_SUPPORTED__';; "
            "*) exit 44;; esac",
            timeout=10,
        )
        preflight_output = preflight_stdout.read().decode("utf-8", errors="replace")
        preflight_status = preflight_stdout.channel.recv_exit_status()
        if preflight_status == 42:
            _finish_job(
                job_id,
                "failed",
                "preflight",
                "OpenVPN or OV-Node is already installed on this server. Use the existing node registration flow instead.",
            )
            return
        if preflight_status != 0 or "__OVPANEL_SUPPORTED__" not in preflight_output:
            _finish_job(
                job_id,
                "failed",
                "preflight",
                "This installer supports Ubuntu and Debian servers only.",
            )
            return
        _set_progress(
            job_id, 7, "preflight", "SSH connected; starting the official installer"
        )
        installer_script = f"/tmp/ov-node-install-{job_id}.sh"
        installer_body = (
            f"stty -echo; curl -fLsS --connect-timeout 15 --max-time 120 "
            f"-o {installer_script} {INSTALLER_URL} && bash {installer_script}; "
            "installer_status=$?; "
            f"rm -f {installer_script}; "
            "printf '\\n__OVPANEL_EXIT__%s\\n' \"$installer_status\"; "
            'exit "$installer_status"'
        )
        if credentials["username"] == "root":
            command = f"bash -lc '{installer_body}'"
        else:
            command = (
                "stty -echo; sudo -S -p '__OVPANEL_SUDO_PASSWORD__' "
                f"bash -lc '{installer_body}'"
            )
        stdin, stdout, _stderr = client.exec_command(
            command, get_pty=True, timeout=JOB_TTL_SECONDS
        )
        channel = stdout.channel
        channel.settimeout(1.0)
        output_tail = ""
        started_at = time.monotonic()
        sudo_password_sent = credentials["username"] == "root"
        installer_inputs_sent = {
            "node_api_port": False,
            "node_api_key": False,
            "install_choice": False,
            "return_to_menu": False,
            "menu_choice": False,
        }
        menu_prompt_count_at_return = 0
        while not channel.exit_status_ready():
            if channel.recv_ready():
                chunk = channel.recv(8192).decode("utf-8", errors="replace")
                output_tail = (
                    output_tail
                    + chunk.replace(credentials["password"], "[redacted]").replace(
                        credentials["node_api_key"], "[redacted]"
                    )
                )[-12000:]
                clean_output = re.sub(
                    r"\x1b\[[0-?]*[ -/]*[@-~]", "", output_tail
                ).replace("\r", "")
                _set_output(job_id, clean_output)
                normalized = clean_output.lower()
                menu_prompt_count = normalized.count("enter your choice:")
                if not sudo_password_sent and "__ovpanel_sudo_password__" in normalized:
                    stdin.write(credentials["password"] + "\n")
                    stdin.flush()
                    sudo_password_sent = True
                if not installer_inputs_sent["install_choice"] and menu_prompt_count:
                    stdin.write("1\n")
                    stdin.flush()
                    installer_inputs_sent["install_choice"] = True
                if (
                    not installer_inputs_sent["node_api_port"]
                    and "ov-node service port" in normalized
                ):
                    stdin.write(f"{credentials['node_api_port']}\n")
                    stdin.flush()
                    installer_inputs_sent["node_api_port"] = True
                if (
                    not installer_inputs_sent["node_api_key"]
                    and "ov-node api key" in normalized
                ):
                    stdin.write(credentials["node_api_key"] + "\n")
                    stdin.flush()
                    installer_inputs_sent["node_api_key"] = True
                if (
                    not installer_inputs_sent["return_to_menu"]
                    and "press enter to return to the menu" in normalized
                ):
                    menu_prompt_count_at_return = menu_prompt_count
                    stdin.write("\n")
                    stdin.flush()
                    installer_inputs_sent["return_to_menu"] = True
                if (
                    installer_inputs_sent["return_to_menu"]
                    and not installer_inputs_sent["menu_choice"]
                    and menu_prompt_count > menu_prompt_count_at_return
                ):
                    stdin.write("5\n")
                    stdin.flush()
                    installer_inputs_sent["menu_choice"] = True
                _update_progress_from_output(job_id, clean_output)
            if time.monotonic() - started_at > JOB_TTL_SECONDS:
                channel.close()
                raise TimeoutError("Remote installer exceeded the 60-minute time limit")
            if not channel.recv_ready() and not channel.exit_status_ready():
                time.sleep(0.25)

        while channel.recv_ready():
            output_tail = (
                output_tail
                + channel.recv(8192)
                .decode("utf-8", errors="replace")
                .replace(credentials["password"], "[redacted]")
                .replace(credentials["node_api_key"], "[redacted]")
            )[-12000:]
        clean_output = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", output_tail).replace(
            "\r", ""
        )
        _set_output(job_id, clean_output)

        exit_code = channel.recv_exit_status()
        if exit_code != 0:
            safe_tail = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", output_tail).replace(
                "\r", ""
            )
            safe_tail = " ".join(safe_tail.split())[-500:]
            logger.warning(
                "OV-Node remote setup failed (exit %s): %s", exit_code, safe_tail[-500:]
            )
            _finish_job(
                job_id,
                "failed",
                "installer",
                "The OV-Node installer failed. "
                + (
                    safe_tail
                    if safe_tail
                    else "Check SSH access and the remote server logs."
                ),
            )
            return

        _set_progress(
            job_id,
            96,
            "health",
            "Installation completed; choose VPN settings to verify and register the node",
        )
        _finish_job(
            job_id,
            "awaiting_settings",
            "settings",
            "Node is installed. Choose VPN settings to finish registration.",
            progress=98,
        )
    except FingerprintMismatch:
        _finish_job(
            job_id,
            "failed",
            "ssh",
            "SSH host fingerprint changed. Verify the destination host and try again.",
        )
    except paramiko.AuthenticationException:
        _finish_job(
            job_id,
            "failed",
            "ssh",
            "SSH authentication failed. Check the username and password.",
        )
    except (OSError, paramiko.SSHException, TimeoutError, ValueError) as exc:
        logger.warning("OV-Node setup connection failed: %s", type(exc).__name__)
        _finish_job(
            job_id,
            "failed",
            "ssh",
            "Could not complete the SSH installation. Verify the server, SSH access, and supported OS.",
        )
    except Exception:
        logger.exception("Unexpected OV-Node setup error")
        _finish_job(
            job_id,
            "failed",
            "installer",
            "An unexpected error occurred during installation.",
        )
    finally:
        client.close()


def _finish_job(
    job_id: str,
    status: str,
    stage: str,
    message: str,
    progress: int | None = None,
) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job:
            job.update(
                status=status,
                stage=stage,
                message=message,
                progress=progress if progress is not None else job["progress"],
                updated_at=time.time(),
            )
            if status == "failed":
                job["node_api_key"] = ""


def _prune_jobs() -> None:
    cutoff = time.time() - JOB_TTL_SECONDS
    with _jobs_lock:
        expired = [
            job_id for job_id, job in _jobs.items() if job["updated_at"] < cutoff
        ]
        for job_id in expired:
            _jobs.pop(job_id, None)


def start_install_job(
    *,
    owner: str,
    host: str,
    ssh_port: int,
    username: str,
    password: str,
    expected_fingerprint: str,
    node_api_port: int,
) -> str:
    _validate_target(host, ssh_port)
    if not 1 <= node_api_port <= 65535:
        raise ValueError("Node API port must be between 1 and 65535")
    if not re.fullmatch(r"SHA256:[A-Za-z0-9+/]{43}", expected_fingerprint):
        raise ValueError("Enter a valid SHA256 SSH host fingerprint")
    if not username.strip() or len(username) > 64:
        raise ValueError("Enter a valid SSH username")
    if not password or len(password) > 1024:
        raise ValueError("Enter a valid SSH password")
    if "\n" in password or "\r" in password:
        raise ValueError("SSH password cannot contain newline characters")

    _prune_jobs()
    job_id = str(uuid4())
    node_api_key = str(uuid4())
    job = {
        "id": job_id,
        "owner": owner,
        "host": host,
        "ssh_port": ssh_port,
        "node_api_port": node_api_port,
        "node_api_key": node_api_key,
        "status": "running",
        "progress": 1,
        "stage": "queued",
        "message": "Preparing secure SSH connection",
        "output": "",
        "last_output_at": time.time(),
        "updated_at": time.time(),
    }
    credentials = {
        "host": host,
        "ssh_port": ssh_port,
        "username": username,
        "password": password,
        "expected_fingerprint": expected_fingerprint,
        "node_api_port": node_api_port,
        "node_api_key": node_api_key,
    }
    with _jobs_lock:
        _jobs[job_id] = job
    asyncio.create_task(asyncio.to_thread(_run_remote_install, job_id, credentials))
    return job_id


def get_setup_job(job_id: str, owner: str) -> dict[str, Any] | None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job or job["owner"] != owner:
            return None
        return {
            key: job[key]
            for key in (
                "id",
                "status",
                "progress",
                "stage",
                "message",
                "output",
                "last_output_at",
            )
        }


def get_setup_credentials(job_id: str, owner: str) -> dict[str, Any] | None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job or job["owner"] != owner or job["status"] != "awaiting_settings":
            return None
        return {
            "host": job["host"],
            "node_api_port": job["node_api_port"],
            "node_api_key": job["node_api_key"],
        }


def get_setup_job_for_finish(job_id: str, owner: str) -> dict[str, Any] | None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job or job["owner"] != owner or job["status"] != "awaiting_settings":
            return None
        return {
            "host": job["host"],
            "node_api_port": job["node_api_port"],
            "node_api_key": job["node_api_key"],
        }


def mark_setup_job_complete(job_id: str) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job:
            job.update(
                status="completed",
                stage="complete",
                progress=100,
                message="Node installed, configured, and added to the panel",
                updated_at=time.time(),
                node_api_key="",
            )
