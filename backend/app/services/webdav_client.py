"""WebDAV client wrapper for sync operations."""
import asyncio
from functools import partial
from webdav3.client import Client


class WebDAVSync:
    def __init__(self, url: str, username: str, password: str, path: str):
        self.path = path
        self.filename = "ai-group-chat-backup.json"
        self.options = {
            "webdav_hostname": url,
            "webdav_login": username,
            "webdav_password": password,
        }

    def _get_client(self) -> Client:
        return Client(self.options)

    async def check_connection(self) -> bool:
        try:
            client = self._get_client()
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(None, client.check)
            return result
        except Exception:
            return False

    async def push(self, content: str):
        """Upload backup content to WebDAV."""
        client = self._get_client()
        loop = asyncio.get_event_loop()

        # Ensure directory exists
        try:
            await loop.run_in_executor(None, partial(client.mkdir, self.path))
        except Exception:
            pass

        remote_path = f"{self.path}{self.filename}"

        # Write to a temporary file-like object and upload
        import tempfile
        import os
        with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False, encoding="utf-8") as f:
            f.write(content)
            tmp_path = f.name

        try:
            await loop.run_in_executor(
                None,
                partial(client.upload_sync, remote_path=remote_path, local_path=tmp_path),
            )
        finally:
            os.unlink(tmp_path)

    async def pull(self) -> str | None:
        """Download backup content from WebDAV."""
        client = self._get_client()
        loop = asyncio.get_event_loop()

        remote_path = f"{self.path}{self.filename}"

        try:
            exists = await loop.run_in_executor(None, partial(client.check, remote_path))
            if not exists:
                return None
        except Exception:
            return None

        import tempfile
        import os
        tmp_path = tempfile.mktemp(suffix=".json")

        try:
            await loop.run_in_executor(
                None,
                partial(client.download_sync, remote_path=remote_path, local_path=tmp_path),
            )
            with open(tmp_path, "r", encoding="utf-8") as f:
                return f.read()
        except Exception:
            return None
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
