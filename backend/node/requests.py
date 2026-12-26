import time

import requests
from fastapi.responses import Response
from backend.logger import logger


class NodeRequests:
    """Handles requests to the node API."""

    def __init__(
        self,
        address: str,
        port: int,
        api_key: str,
        tunnel_address: str = "ovpanel.com",
        protocol: str = "tcp",
        ovpn_port: int = 1194,
        set_new_setting: bool = False,
    ):
        self.address = f"{address}:{port}"
        self.headers = {"key": api_key}
        self.tunnel_address = tunnel_address
        self.protocol = protocol
        self.ovpn_port = ovpn_port
        self.set_new_setting = set_new_setting
        self.last_error = ""

    @staticmethod
    def _response_error(response: requests.Response) -> str:
        try:
            payload = response.json()
        except Exception:
            payload = None
        if isinstance(payload, dict):
            message = (
                payload.get("detail") or payload.get("msg") or payload.get("message")
            )
            if message:
                return f"HTTP {response.status_code}: {message}"
        text = response.text.strip()
        if text:
            return f"HTTP {response.status_code}: {text[:300]}"
        return f"HTTP {response.status_code}"

    def check_node(self) -> bool:
        """Check node status using the request schema expected by OV-Node."""
        api = f"http://{self.address}/sync/status"
        data = {
            "tunnel_address": self.tunnel_address,
            "protocol": self.protocol,
            "ovpn_port": self.ovpn_port,
            "set_new_setting": False,
        }
        for attempt in range(3):
            try:
                response = requests.get(
                    api, headers=self.headers, json=data, timeout=(3, 30)
                )
                if response.status_code == 200:
                    try:
                        payload = response.json()
                    except Exception:
                        payload = None
                    if isinstance(payload, dict) and payload.get("success"):
                        self.last_error = ""
                        return True
                    self.last_error = self._response_error(response)
                else:
                    self.last_error = self._response_error(response)
            except Exception as exc:
                self.last_error = f"{type(exc).__name__}: {exc}"
            if attempt < 2:
                time.sleep(3)
        logger.error("Node %s is not reachable: %s", self.address, self.last_error)
        return False

    def get_health_data(self) -> dict | None:
        """Perform one short-timeout health probe and return the node's status data."""
        api = f"http://{self.address}/sync/status"
        data = {
            "tunnel_address": self.tunnel_address,
            "protocol": self.protocol,
            "ovpn_port": self.ovpn_port,
            "set_new_setting": False,
        }
        try:
            response = requests.get(
                api, headers=self.headers, json=data, timeout=(2, 4)
            )
            if response.status_code == 200:
                payload = response.json()
                if isinstance(payload, dict) and payload.get("success"):
                    self.last_error = ""
                    return payload.get("data") or {}
            self.last_error = self._response_error(response)
        except Exception as exc:
            self.last_error = f"{type(exc).__name__}: {exc}"
        logger.warning("Node %s health probe failed: %s", self.address, self.last_error)
        return None

    def get_node_info(self) -> dict:
        api = f"http://{self.address}/sync/status"
        data = {
            "tunnel_address": self.tunnel_address,
            "protocol": self.protocol,
            "ovpn_port": self.ovpn_port,
            "set_new_setting": False,
        }
        try:
            response = requests.get(
                api, headers=self.headers, json=data, timeout=(3, 30)
            )
            if response.status_code == 200:
                payload = response.json()
                if payload.get("success"):
                    return payload.get("data")
                self.last_error = self._response_error(response)
            else:
                self.last_error = self._response_error(response)
        except Exception as exc:
            self.last_error = f"{type(exc).__name__}: {exc}"
        logger.error("Failed to get node info on %s: %s", self.address, self.last_error)
        return False

    def apply_settings(self) -> bool:
        """Apply OpenVPN settings through the authenticated node API."""
        api = f"http://{self.address}/sync/settings"
        data = {
            "tunnel_address": self.tunnel_address,
            "protocol": self.protocol,
            "ovpn_port": self.ovpn_port,
            "set_new_setting": self.set_new_setting,
        }
        for attempt in range(3):
            try:
                response = requests.post(
                    api, headers=self.headers, json=data, timeout=(3, 60)
                )
                if response.status_code in (404, 405):
                    status_api = f"http://{self.address}/sync/status"
                    response = requests.get(
                        status_api,
                        headers=self.headers,
                        json=data,
                        timeout=(3, 60),
                    )
                if response.status_code == 200:
                    try:
                        payload = response.json()
                    except Exception:
                        payload = None
                    if isinstance(payload, dict) and payload.get("success"):
                        self.last_error = ""
                        return True
                    self.last_error = self._response_error(response)
                else:
                    self.last_error = self._response_error(response)
            except Exception as exc:
                self.last_error = f"{type(exc).__name__}: {exc}"
            logger.warning(
                "Failed to apply OpenVPN settings on node %s (attempt %s/3): %s",
                self.address,
                attempt + 1,
                self.last_error,
            )
            if attempt < 2:
                time.sleep(3)
        return False

    def create_user(self, name: str) -> bool:
        api = f"http://{self.address}/sync/user"
        data = {"name": name}
        try:
            response = requests.post(
                api, headers=self.headers, json=data, timeout=(3, 25)
            ).json()
            if response.get("success"):
                return True
            else:
                logger.error(
                    f"Failed to create user on node {self.address}: {response.get('msg')}"
                )
                return False
        except Exception as e:
            logger.error(f"Error creating user on node {self.address}: {e}")
            return False

    def change_user_status(self, name, status):
        api = f"http://{self.address}/sync/user"
        try:
            data = {"name": name, "status": "activate" if status else "deactivate"}
            response = requests.put(
                api, headers=self.headers, json=data, timeout=(3, 10)
            ).json()

            if response.get("success"):
                return True
            else:
                logger.error(
                    f"Failed to change user status on node {self.address}: {response.get('msg')}"
                )
                return False
        except Exception as e:
            logger.error(f"Error change user status on node {self.address}: {e}")
            return False

    def download_ovpn_client(self, name: str) -> Response:
        api = f"http://{self.address}/sync/download/ovpn/{name}"
        try:
            response = requests.get(api, headers=self.headers, timeout=(3, 25))
            if response.status_code == 200:
                return Response(
                    content=response.content,
                    media_type="application/x-openvpn-profile",
                    headers={
                        "Content-Disposition": f"attachment; filename={name}.ovpn"
                    },
                )
        except Exception as e:
            logger.error(f"Error downloading OVPN client from node {self.address}: {e}")
        return None

    def delete_user(self, name: str) -> bool:
        api = f"http://{self.address}/sync/user/{name}"
        try:
            response = requests.delete(
                api, headers=self.headers, timeout=(3, 25)
            ).json()
            if response.get("success"):
                return True
            else:
                logger.error(
                    f"Failed to delete user on node {self.address}: {response.get('msg')}"
                )
                return False
        except Exception as e:
            logger.error(f"Error deleting user on node {self.address}: {e}")
            return False

    def get_users_usage(self) -> dict | bool:
        api = f"http://{self.address}/sync/usage"
        try:
            response = requests.get(api, headers=self.headers, timeout=(3, 25)).json()
            if response.get("success"):
                logger.info(
                    f"get users usage on node {self.address}: {response.get('msg')}"
                )
                return response.get("data")
            else:
                logger.error(
                    f"Failed to get users usage on node {self.address}: {response.get('msg')}"
                )
                return False
        except Exception as e:
            logger.error(f"Error when getting users usage on node {self.address}: {e}")
            return False

    def get_logs(
        self, lines: int = 100, follow: bool = False, level: str = ""
    ) -> dict | bool:
        api = f"http://{self.address}/sync/logs"
        try:
            params = {"lines": lines, "follow": str(follow).lower()}
            if level:
                params["level"] = level
            response = requests.get(
                api, headers=self.headers, params=params, timeout=(3, 10)
            ).json()
            if response.get("success"):
                return response.get("data")
            else:
                logger.error(
                    f"Failed to get logs from node {self.address}: {response.get('msg')}"
                )
                return False
        except Exception as e:
            logger.error(f"Error getting logs from node {self.address}: {e}")
            return False
