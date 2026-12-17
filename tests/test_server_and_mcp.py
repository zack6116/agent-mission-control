"""Automated unit and integration tests for server.py and integrations/orca-skill-mcp/amc_mcp.py."""
from __future__ import annotations

import http.client
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SERVER_PY = REPO_ROOT / "server.py"
MCP_PY = REPO_ROOT / "integrations" / "orca-skill-mcp" / "amc_mcp.py"

VALID_CHROME_ORIGIN = "chrome-extension://" + ("a" * 32)
OBSIDIAN_ORIGIN = "app://obsidian.md"


class RunningServer:
    def __init__(self, args: list[str], cwd: Path = REPO_ROOT) -> None:
        self.args = args
        self.cwd = cwd
        self.proc: subprocess.Popen[str] | None = None
        self.base_url = ""
        self.port = 0

    def __enter__(self) -> "RunningServer":
        self.proc = subprocess.Popen(
            [sys.executable, str(SERVER_PY), *self.args],
            cwd=str(self.cwd),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        assert self.proc.stdout is not None
        deadline = time.time() + 5.0
        while time.time() < deadline:
            line = self.proc.stdout.readline().strip()
            if line.startswith("http://127.0.0.1:"):
                self.base_url = line
                self.port = int(line.rsplit(":", 1)[1])
                return self
            if self.proc.poll() is not None:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"server.py exited early: {err}")
        raise TimeoutError("Timed out starting server.py")

    def __exit__(self, *_exc) -> None:
        if self.proc:
            if self.proc.poll() is None:
                self.proc.terminate()
                try:
                    self.proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    self.proc.kill()
                    self.proc.wait(timeout=2)
            if self.proc.stdout:
                self.proc.stdout.close()
            if self.proc.stderr:
                self.proc.stderr.close()

    def request(
        self,
        method: str,
        path: str,
        body: bytes | None = None,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, str], bytes]:
        req_headers = {"Host": f"127.0.0.1:{self.port}"}
        if headers:
            req_headers.update(headers)
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            conn.request(method, path, body=body, headers=req_headers)
            resp = conn.getresponse()
            raw = resp.read()
            resp_headers = {k.lower(): v for k, v in resp.getheaders()}
            return resp.status, resp_headers, raw
        finally:
            conn.close()


class ServerSecurityAndApiTests(unittest.TestCase):
    def test_demo_endpoints_summary_cors_and_security(self) -> None:
        with RunningServer(["--demo", "--port", "0"]) as srv:
            # 1. GET / and CSP frame-ancestors
            status, headers, body = srv.request("GET", "/")
            self.assertEqual(status, 200)
            self.assertIn(b"Agent Mission Control", body)
            self.assertIn(
                "frame-ancestors 'self' chrome-extension: app:",
                headers.get("content-security-policy", ""),
            )
            self.assertNotIn("access-control-allow-origin", headers)

            # 2. GET /state (0 regression)
            status, headers, body = srv.request("GET", "/state")
            self.assertEqual(status, 200)
            st = json.loads(body.decode("utf-8"))
            self.assertEqual(st["studio"], "Solo AI Studio")
            self.assertTrue(st["demo"])
            self.assertEqual(len(st["reviews"]), 4)
            self.assertEqual(len(st["images"]), 4)

            # 3. GET /api/summary initial count = 4
            status, headers, body = srv.request(
                "GET", "/api/summary", headers={"Origin": VALID_CHROME_ORIGIN}
            )
            self.assertEqual(status, 200)
            self.assertEqual(headers.get("access-control-allow-origin"), VALID_CHROME_ORIGIN)
            self.assertEqual(headers.get("vary"), "Origin")
            self.assertIn("POST", headers.get("access-control-allow-methods", ""))
            summary = json.loads(body.decode("utf-8"))
            self.assertEqual(summary["studio"], "Solo AI Studio")
            self.assertTrue(summary["demo"])
            self.assertEqual(summary["core_count"], 3)
            self.assertEqual(summary["lane_count"], 3)
            self.assertEqual(summary["pending_reviews"], 4)
            self.assertEqual(len(summary["review_titles"]), 4)
            self.assertEqual(summary["image_count"], 4)

            # 4. Same-origin request does NOT emit cross-origin ACAO header
            status, headers, _ = srv.request(
                "GET", "/api/summary", headers={"Origin": srv.base_url}
            )
            self.assertEqual(status, 200)
            self.assertNotIn("access-control-allow-origin", headers)

            # 5. OPTIONS preflight for trusted Chrome & Obsidian origins
            for origin in (VALID_CHROME_ORIGIN, OBSIDIAN_ORIGIN):
                status, headers, body = srv.request(
                    "OPTIONS", "/accept", headers={"Origin": origin}
                )
                self.assertEqual(status, 204)
                self.assertEqual(body, b"")
                self.assertEqual(headers.get("access-control-allow-origin"), origin)
                self.assertNotEqual(headers.get("access-control-allow-origin"), "*")
                self.assertEqual(headers.get("vary"), "Origin")

            # 6. Malicious / untrusted Origins & Hosts strictly 403
            bad_origins = [
                "https://evil.example",
                "http://evil.example",
                "null",
                "file://",
                f"http://localhost:{srv.port}",
                "chrome-extension://shortid",
                "chrome-extension://" + ("z" * 32),  # outside a-p
                "chrome-extension://" + ("a" * 33),  # length 52 != 51
                "app://obsidian.md.evil.example",
            ]
            for bad in bad_origins:
                status, headers, _ = srv.request("OPTIONS", "/accept", headers={"Origin": bad})
                self.assertEqual(status, 403, f"OPTIONS should reject origin {bad}")
                status, headers, _ = srv.request(
                    "POST", "/accept", body=st["reviews"][0]["id"].encode("utf-8"), headers={"Origin": bad}
                )
                self.assertEqual(status, 403, f"POST should reject origin {bad}")
                status, headers, _ = srv.request("GET", "/api/summary", headers={"Origin": bad})
                self.assertEqual(status, 200)
                self.assertNotIn(
                    "access-control-allow-origin",
                    headers,
                    f"GET should not echo ACAO for untrusted origin {bad}",
                )

            # Bad Host header (including localhost) -> 403
            for bad_host in (f"localhost:{srv.port}", "evil.example:80"):
                status, _, _ = srv.request("GET", "/api/summary", headers={"Host": bad_host})
                self.assertEqual(status, 403, f"GET should reject host {bad_host}")
                status, _, _ = srv.request(
                    "OPTIONS",
                    "/accept",
                    headers={"Host": bad_host, "Origin": VALID_CHROME_ORIGIN},
                )
                self.assertEqual(status, 403, f"OPTIONS should reject host {bad_host}")
                status, _, _ = srv.request(
                    "POST",
                    "/accept",
                    body=st["reviews"][0]["id"].encode("utf-8"),
                    headers={"Host": bad_host, "Origin": VALID_CHROME_ORIGIN},
                )
                self.assertEqual(status, 403, f"POST should reject host {bad_host}")

            # 7. POST /accept from Chrome extension origin -> 4 -> 3
            first_id = st["reviews"][0]["id"].encode("utf-8")
            status, headers, _ = srv.request(
                "POST", "/accept", body=first_id, headers={"Origin": VALID_CHROME_ORIGIN}
            )
            self.assertEqual(status, 200)
            self.assertEqual(headers.get("access-control-allow-origin"), VALID_CHROME_ORIGIN)

            status, _, body = srv.request("GET", "/api/summary")
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body.decode("utf-8"))["pending_reviews"], 3)

            # 8. POST /archive from Obsidian origin -> 3 -> 2
            second_id = st["reviews"][1]["id"].encode("utf-8")
            status, headers, _ = srv.request(
                "POST", "/archive", body=second_id, headers={"Origin": OBSIDIAN_ORIGIN}
            )
            self.assertEqual(status, 200)
            self.assertEqual(headers.get("access-control-allow-origin"), OBSIDIAN_ORIGIN)

            status, _, body = srv.request("GET", "/api/summary")
            self.assertEqual(json.loads(body.decode("utf-8"))["pending_reviews"], 2)

            # 9. POST /accept from same-origin -> 2 -> 1
            third_id = st["reviews"][2]["id"].encode("utf-8")
            status, headers, _ = srv.request(
                "POST", "/accept", body=third_id, headers={"Origin": srv.base_url}
            )
            self.assertEqual(status, 200)
            self.assertNotIn("access-control-allow-origin", headers)

    def test_local_config_mode_image_summary_and_self_probe_guard(self) -> None:
        with tempfile.TemporaryDirectory(prefix="amc-test-cfg-") as tmpdir:
            root = Path(tmpdir)
            inbox = root / "inbox"
            gallery = root / "gallery"
            inbox.mkdir()
            gallery.mkdir()
            (inbox / "alpha.md").write_text("# Alpha\nDraft body", encoding="utf-8")
            (inbox / "beta.md").write_text("# Beta\nSecond body", encoding="utf-8")
            # Minimal valid 1x1 PNG bytes
            png_bytes = (
                b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
                b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc`\x00\x00"
                b"\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
            )
            (gallery / "sample.png").write_bytes(png_bytes)

            cfg = {
                "studio": "Test Local Studio",
                "inbox": "inbox",
                "gallery": "gallery",
                "core": [
                    {"name": "SelfGuard", "role": "Guard", "http": "http://127.0.0.1:18881/api/summary"},
                    {"name": "StateGuard", "role": "Guard", "http": "http://127.0.0.1:18881/state"},
                ],
                "lanes": [{"name": "Line A", "steps": ["Draft"]}],
                "hub": "Hub",
                "support": ["Local Storage"],
            }
            cfg_path = root / "config.json"
            cfg_path.write_text(json.dumps(cfg), encoding="utf-8")

            with RunningServer(["--config", str(cfg_path), "--port", "0"]) as srv:
                # Self-probe guard marks /api/summary and /state as Invalid
                status, _, body = srv.request("GET", "/state")
                self.assertEqual(status, 200)
                st = json.loads(body.decode("utf-8"))
                self.assertEqual(st["core"][0]["status"], "Invalid")
                self.assertEqual(st["core"][1]["status"], "Invalid")
                self.assertEqual(len(st["reviews"]), 2)

                # Image endpoint works
                hex_name = os.fsencode("sample.png").hex()
                status, headers, raw_img = srv.request("GET", f"/image/{hex_name}")
                self.assertEqual(status, 200)
                self.assertEqual(headers.get("content-type"), "image/png")
                self.assertEqual(raw_img, png_bytes)

                # Summary endpoint works
                status, _, body = srv.request("GET", "/api/summary")
                self.assertEqual(status, 200)
                sm = json.loads(body.decode("utf-8"))
                self.assertEqual(sm["pending_reviews"], 2)
                self.assertEqual(sm["review_titles"], ["alpha", "beta"])
                self.assertEqual(sm["image_count"], 1)

                # Accept moves file into inbox/accept/
                first_id = st["reviews"][0]["id"].encode("utf-8")
                status, _, _ = srv.request(
                    "POST", "/accept", body=first_id, headers={"Origin": OBSIDIAN_ORIGIN}
                )
                self.assertEqual(status, 200)
                self.assertTrue((inbox / "accept" / "alpha.md").exists())
                self.assertFalse((inbox / "alpha.md").exists())


class McpStdioTests(unittest.TestCase):
    def _send_lsp(self, proc: subprocess.Popen[bytes], payload: dict) -> dict:
        assert proc.stdin is not None and proc.stdout is not None
        raw = json.dumps(payload).encode("utf-8")
        proc.stdin.write(f"Content-Length: {len(raw)}\r\n\r\n".encode("ascii") + raw)
        proc.stdin.flush()
        header = proc.stdout.readline()
        self.assertTrue(header.lower().startswith(b"content-length:"))
        length = int(header.split(b":", 1)[1].strip())
        sep = proc.stdout.readline()
        self.assertIn(sep, (b"\r\n", b"\n"))
        body = proc.stdout.read(length)
        return json.loads(body.decode("utf-8"))

    def _send_line(self, proc: subprocess.Popen[bytes], payload: dict) -> dict:
        assert proc.stdin is not None and proc.stdout is not None
        proc.stdin.write(json.dumps(payload).encode("utf-8") + b"\n")
        proc.stdin.flush()
        line = proc.stdout.readline()
        return json.loads(line.decode("utf-8"))

    def test_mcp_stdio_content_length_and_line_jsonrpc(self) -> None:
        with RunningServer(["--demo", "--port", "0"]) as srv:
            # Pass localhost URL to verify localhost -> 127.0.0.1 normalization
            localhost_url = f"http://localhost:{srv.port}"
            proc = subprocess.Popen(
                [sys.executable, str(MCP_PY), "--url", localhost_url],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            try:
                # 1. Content-Length framed initialize
                init = self._send_lsp(
                    proc,
                    {
                        "jsonrpc": "2.0",
                        "id": 1,
                        "method": "initialize",
                        "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test"}},
                    },
                )
                self.assertEqual(init["id"], 1)
                self.assertIn("tools", init["result"]["capabilities"])

                # Notification (no response)
                assert proc.stdin is not None
                notif = json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}).encode("utf-8")
                proc.stdin.write(f"Content-Length: {len(notif)}\r\n\r\n".encode("ascii") + notif)
                proc.stdin.flush()

                # 2. Content-Length framed tools/list
                listed = self._send_lsp(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
                names = [t["name"] for t in listed["result"]["tools"]]
                self.assertEqual(names, ["amc_get_summary", "amc_get_state", "amc_decide_review"])

                # 3. Line-delimited JSON-RPC tools/call amc_get_summary
                sm_resp = self._send_line(
                    proc,
                    {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "amc_get_summary", "arguments": {}}},
                )
                self.assertFalse(sm_resp["result"]["isError"])
                sm_data = json.loads(sm_resp["result"]["content"][0]["text"])
                self.assertEqual(sm_data["base_url"], srv.base_url)
                self.assertEqual(sm_data["summary"]["pending_reviews"], 4)

                # 4. tools/call amc_get_state
                st_resp = self._send_line(
                    proc,
                    {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "amc_get_state", "arguments": {}}},
                )
                st_data = json.loads(st_resp["result"]["content"][0]["text"])
                first_id = st_data["state"]["reviews"][0]["id"]

                # 5. tools/call amc_decide_review (4 -> 3)
                dec_resp = self._send_lsp(
                    proc,
                    {
                        "jsonrpc": "2.0",
                        "id": 5,
                        "method": "tools/call",
                        "params": {
                            "name": "amc_decide_review",
                            "arguments": {"action": "accept", "id": first_id},
                        },
                    },
                )
                self.assertFalse(dec_resp["result"]["isError"])
                dec_data = json.loads(dec_resp["result"]["content"][0]["text"])
                self.assertEqual(dec_data["summary"]["pending_reviews"], 3)

                # 6. External URL rejected safely
                err_resp = self._send_line(
                    proc,
                    {
                        "jsonrpc": "2.0",
                        "id": 6,
                        "method": "tools/call",
                        "params": {
                            "name": "amc_get_summary",
                            "arguments": {"url": "https://evil.example"},
                        },
                    },
                )
                self.assertTrue(err_resp["result"]["isError"])
            finally:
                if proc.stdin:
                    proc.stdin.close()
                proc.wait(timeout=3)
                if proc.stdout:
                    proc.stdout.close()
                if proc.stderr:
                    proc.stderr.close()


if __name__ == "__main__":
    unittest.main()
