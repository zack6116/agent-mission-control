#!/usr/bin/env python3
"""Zero-dependency stdio MCP server for Agent Mission Control."""
from __future__ import annotations

import argparse
import http.client
import json
import os
import sys
from typing import Any
from urllib.parse import urlsplit

DEFAULT_URL = "http://127.0.0.1:18879"
SERVER_INFO = {"name": "agent-mission-control-mcp", "version": "0.1.0"}
PROTOCOL_VERSION = "2024-11-05"

TOOLS = [
    {
        "name": "amc_get_summary",
        "description": "Get a lightweight summary of Agent Mission Control (studio, mode, core/lane counts, pending review count and titles, image count).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "url": {
                    "type": "string",
                    "description": "Optional loopback server URL override (http://127.0.0.1:<port> or http://localhost:<port>).",
                }
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "amc_get_state",
        "description": "Get full Agent Mission Control state including probe statuses, lanes, review bodies, and gallery assets.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "url": {
                    "type": "string",
                    "description": "Optional loopback server URL override (http://127.0.0.1:<port> or http://localhost:<port>).",
                }
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "amc_decide_review",
        "description": "Accept or archive a pending review draft by id. Only call after explicit human confirmation.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["accept", "archive"],
                    "description": "Decision action to perform on the draft.",
                },
                "id": {
                    "type": "string",
                    "description": "Exact review draft id from amc_get_state.",
                },
                "url": {
                    "type": "string",
                    "description": "Optional loopback server URL override (http://127.0.0.1:<port> or http://localhost:<port>).",
                },
            },
            "required": ["action", "id"],
            "additionalProperties": False,
        },
    },
]


def normalize_base_url(raw: str | None) -> tuple[str, int]:
    text = (raw or DEFAULT_URL).strip().rstrip("/")
    if not text:
        raise ValueError("Server URL cannot be empty.")
    parsed = urlsplit(text)
    if parsed.scheme != "http":
        raise ValueError("Only http:// loopback URLs are allowed.")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in URL are not allowed.")
    host = (parsed.hostname or "").lower()
    if host not in ("127.0.0.1", "localhost"):
        raise ValueError("Only loopback hosts (127.0.0.1 or localhost) are allowed.")
    if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("Server URL must not contain path, query, or fragment.")
    port = parsed.port or 80
    if not (1 <= port <= 65535):
        raise ValueError("Invalid port number.")
    return f"http://127.0.0.1:{port}", port


def http_request(
    base_url: str,
    port: int,
    method: str,
    path: str,
    body: bytes | None = None,
    timeout: float = 3.0,
) -> tuple[int, bytes]:
    headers = {
        "Host": f"127.0.0.1:{port}",
        "Origin": base_url,
    }
    if body is not None:
        headers["Content-Type"] = "text/plain; charset=utf-8"
        headers["Content-Length"] = str(len(body))
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
    try:
        conn.request(method, path, body=body, headers=headers)
        resp = conn.getresponse()
        return resp.status, resp.read()
    finally:
        conn.close()


def summary_from_state(data: dict[str, Any]) -> dict[str, Any]:
    reviews = data.get("reviews", [])
    return {
        "studio": data.get("studio", ""),
        "demo": bool(data.get("demo", False)),
        "core_count": len(data.get("core", [])),
        "lane_count": len(data.get("lanes", [])),
        "pending_reviews": len(reviews),
        "review_titles": [r.get("title", "") for r in reviews if isinstance(r, dict)],
        "image_count": len(data.get("images", [])),
    }


def call_tool(name: str, arguments: dict[str, Any], default_url: str) -> dict[str, Any]:
    target_raw = arguments.get("url") if isinstance(arguments, dict) else None
    base_url, port = normalize_base_url(target_raw or default_url)

    if name == "amc_get_summary":
        status, raw = http_request(base_url, port, "GET", "/api/summary")
        if status == 404:
            status, raw = http_request(base_url, port, "GET", "/state")
            if status != 200:
                raise RuntimeError(f"HTTP {status} fetching /state from {base_url}")
            payload = summary_from_state(json.loads(raw.decode("utf-8")))
        elif status != 200:
            raise RuntimeError(f"HTTP {status} fetching /api/summary from {base_url}")
        else:
            payload = json.loads(raw.decode("utf-8"))
        return {"base_url": base_url, "summary": payload}

    if name == "amc_get_state":
        status, raw = http_request(base_url, port, "GET", "/state")
        if status != 200:
            raise RuntimeError(f"HTTP {status} fetching /state from {base_url}")
        return {"base_url": base_url, "state": json.loads(raw.decode("utf-8"))}

    if name == "amc_decide_review":
        action = arguments.get("action")
        ident = arguments.get("id")
        if action not in ("accept", "archive"):
            raise ValueError("action must be 'accept' or 'archive'.")
        if not isinstance(ident, str) or not ident:
            raise ValueError("id must be a non-empty string.")
        status, _ = http_request(
            base_url,
            port,
            "POST",
            f"/{action}",
            body=ident.encode("utf-8"),
        )
        if status != 200:
            raise RuntimeError(f"HTTP {status} executing /{action} on {base_url}")
        s_status, s_raw = http_request(base_url, port, "GET", "/api/summary")
        if s_status == 200:
            summary = json.loads(s_raw.decode("utf-8"))
        else:
            _, st_raw = http_request(base_url, port, "GET", "/state")
            summary = summary_from_state(json.loads(st_raw.decode("utf-8")))
        return {"ok": True, "action": action, "id": ident, "base_url": base_url, "summary": summary}

    raise KeyError(f"Unknown tool: {name}")


def read_message(stdin: Any) -> tuple[dict[str, Any] | None, str]:
    """Read one JSON-RPC message using either Content-Length framing or NDJSON line."""
    while True:
        line = stdin.readline()
        if not line:
            return None, "line"
        stripped = line.strip()
        if not stripped:
            continue

        lower = stripped.lower()
        if lower.startswith(b"content-length:"):
            length = int(stripped.split(b":", 1)[1].strip())
            while True:
                header_line = stdin.readline()
                if not header_line or header_line in (b"\r\n", b"\n"):
                    break
            body = stdin.read(length)
            if not body:
                return None, "lsp"
            return json.loads(body.decode("utf-8")), "lsp"

        return json.loads(stripped.decode("utf-8")), "line"


def write_message(stdout: Any, message: dict[str, Any], framing: str) -> None:
    encoded = json.dumps(message, ensure_ascii=False).encode("utf-8")
    if framing == "lsp":
        header = f"Content-Length: {len(encoded)}\r\n\r\n".encode("ascii")
        stdout.write(header + encoded)
    else:
        stdout.write(encoded + b"\n")
    stdout.flush()


def handle_request(req: dict[str, Any], default_url: str) -> dict[str, Any] | None:
    req_id = req.get("id")
    method = req.get("method")
    params = req.get("params") or {}

    if method == "notifications/initialized":
        return None

    if method == "initialize":
        client_version = params.get("protocolVersion") if isinstance(params, dict) else None
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": client_version or PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": SERVER_INFO,
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}

    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}

    if method == "tools/call":
        if not isinstance(params, dict):
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32602, "message": "Invalid params"},
            }
        tool_name = params.get("name", "")
        arguments = params.get("arguments") or {}
        try:
            result = call_tool(tool_name, arguments, default_url)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [
                        {"type": "text", "text": json.dumps(result, ensure_ascii=False, indent=2)}
                    ],
                    "isError": False,
                },
            }
        except KeyError as exc:
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32601, "message": str(exc)},
            }
        except Exception as exc:
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            }

    if req_id is None:
        return None
    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Agent Mission Control stdio MCP server")
    parser.add_argument(
        "--url",
        default=os.environ.get("AMC_URL", DEFAULT_URL),
        help=f"Loopback AMC server URL (default: {DEFAULT_URL} or AMC_URL env var)",
    )
    args = parser.parse_args()
    default_url, _ = normalize_base_url(args.url)

    stdin = sys.stdin.buffer
    stdout = sys.stdout.buffer
    while True:
        try:
            msg, framing = read_message(stdin)
        except Exception as exc:
            write_message(
                stdout,
                {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(exc)}},
                "line",
            )
            continue
        if msg is None:
            break
        response = handle_request(msg, default_url)
        if response is not None:
            write_message(stdout, response, framing)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
