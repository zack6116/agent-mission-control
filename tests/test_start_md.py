"""Automated contract, path, compliance, and README integrity tests for START.md."""
from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
START_MD = REPO_ROOT / "START.md"
README_MD = REPO_ROOT / "README.md"
SERVER_PY = REPO_ROOT / "server.py"
MCP_PY = REPO_ROOT / "integrations" / "orca-skill-mcp" / "amc_mcp.py"
ORCA_MANIFEST = REPO_ROOT / "integrations" / "orca-plugin" / "orca-plugin.json"
ORCA_PROTOCOL = REPO_ROOT / "integrations" / "orca-plugin" / "src" / "protocol.ts"
GITIGNORE = REPO_ROOT / ".gitignore"

TEXT_EXTENSIONS = {
    ".md",
    ".py",
    ".html",
    ".css",
    ".js",
    ".mjs",
    ".ts",
    ".tsx",
    ".json",
    ".svg",
    ".txt",
}
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".orca"}

# Runtime-only / ignored / user-created example paths that are intentionally not committed.
RUNTIME_ONLY_PATHS = {
    "config.json",
    "inbox",
    "inbox/",
    "gallery",
    "gallery/",
    "inbox/accept",
    "inbox/accept/",
    "inbox/archive",
    "inbox/archive/",
    "design.done",
}

# Encoded forbidden patterns so this test file itself contains 0 raw hits.
FORBIDDEN_LITERALS = [
    "/Users/" + "zack",
    "/home/" + "zack",
    "zk_" + "0123456789",
    # 18 heavy-delivery legacy terms
    "\u4ee3\u642d",
    "\u4ee3\u8fd0\u7ef4",
    "\u9884\u7ea6\u4e13\u5c5e\u642d\u5efa",
    "\u6301\u7eed\u8fd0\u7ef4",
    "\u4e13\u5c5e\u5b9a\u5236",
    "\u9a7b\u573a\u5b9a\u5236",
    "\u4f01\u4e1a\u5b9a\u5236\u4ea4\u4ed8",
    "\u5916\u5305\u4ea4\u4ed8",
    "\u9879\u76ee\u5916\u5305",
    "\u5b9a\u5236\u5916\u5305",
    "\u5168\u5305\u4ea4\u4ed8",
    "\u4ee3\u5f00\u53d1",
    "\u4ee3\u90e8\u7f72",
    "\u9a7b\u573a\u5f00\u53d1",
    "\u9a7b\u573a\u5b9e\u65bd",
    "\u79c1\u4eba\u5b9a\u5236\u642d\u5efa",
    "\u5305\u90e8\u7f72",
    "\u5168\u6743\u6258\u7ba1",
    # Third-party sponsor domains
    "patreon." + "com",
    "opencollective." + "com",
    "ko-fi." + "com",
    "buymeacoffee." + "com",
    "afdian." + "com",
    "github.com/" + "sponsors",
]

SECRET_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bAIza[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]


def _load_mcp_module():
    spec = importlib.util.spec_from_file_location("amc_mcp_under_test", MCP_PY)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _iter_repo_text_files() -> list[Path]:
    files: list[Path] = []
    for path in REPO_ROOT.rglob("*"):
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if not path.is_file():
            continue
        if path.suffix.lower() in TEXT_EXTENSIONS or path.name in {"LICENSE", ".gitignore"}:
            files.append(path)
    return sorted(files)


def _expand_braces(token: str) -> list[str]:
    match = re.search(r"\{([^{}]+)\}", token)
    if not match:
        return [token]
    prefix = token[: match.start()]
    suffix = token[match.end() :]
    return [f"{prefix}{part.strip()}{suffix}" for part in match.group(1).split(",")]


def _extract_doc_relative_paths(text: str) -> set[str]:
    found: set[str] = set()

    # 1. Markdown links and HTML src/href attributes
    for raw in re.findall(r"\]\(([^)]+)\)", text):
        target = raw.strip().split("#", 1)[0].strip()
        if not target or target.startswith(("http://", "https://", "mailto:")):
            continue
        if target.startswith("./"):
            target = target[2:]
        if target:
            found.add(target)

    for raw in re.findall(r'(?:src|href)="([^"]+)"', text):
        target = raw.strip().split("#", 1)[0].strip()
        if not target or target.startswith(("http://", "https://", "mailto:", "data:")):
            continue
        if target.startswith("./"):
            target = target[2:]
        if target:
            found.add(target)

    # 2. Inline code references that look like repo-root files or repo directory paths
    known_root_files = {
        "START.md",
        "README.md",
        "CHANGELOG.md",
        "LICENSE",
        "server.py",
        "index.html",
        "config.example.json",
        ".gitignore",
    }
    repo_prefixes = ("integrations/", "assets/", "tests/")

    for code in re.findall(r"`([^`\n]+)`", text):
        token = code.strip()
        if not token or " " in token or "<" in token or ">" in token or "*" in token:
            continue
        if token.startswith("./"):
            token = token[2:]
        if token in known_root_files:
            found.add(token)
            continue
        if token.startswith(repo_prefixes):
            for expanded in _expand_braces(token):
                found.add(expanded)

    return {p for p in found if p not in RUNTIME_ONLY_PATHS and p.rstrip("/") not in RUNTIME_ONLY_PATHS}


class StartMdAndComplianceTests(unittest.TestCase):
    def test_start_md_exists_and_is_not_gitignored(self) -> None:
        self.assertTrue(START_MD.is_file(), "START.md must exist at repo root")
        gitignore_text = GITIGNORE.read_text(encoding="utf-8")
        self.assertIn("!/START.md", gitignore_text)

        for rel in ("START.md", "tests/test_start_md.py"):
            proc = subprocess.run(
                ["git", "check-ignore", rel],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertNotEqual(
                proc.returncode,
                0,
                f"{rel} must not be ignored by .gitignore (got: {proc.stdout.strip()})",
            )

    def test_all_relative_paths_in_start_and_readme_exist(self) -> None:
        for doc_path in (START_MD, README_MD):
            content = doc_path.read_text(encoding="utf-8")
            paths = _extract_doc_relative_paths(content)
            self.assertGreater(len(paths), 5, f"Expected concrete repo paths in {doc_path.name}")
            missing = [p for p in sorted(paths) if not (REPO_ROOT / p).exists()]
            self.assertEqual(
                missing,
                [],
                f"{doc_path.name} references non-existent repo paths: {missing}",
            )

    def test_start_md_matches_server_and_mcp_source_contracts(self) -> None:
        start_text = START_MD.read_text(encoding="utf-8")
        server_text = SERVER_PY.read_text(encoding="utf-8")
        mcp_text = MCP_PY.read_text(encoding="utf-8")
        mcp_mod = _load_mcp_module()

        # Verify server.py HTTP routes documented in START.md exist in server.py
        expected_routes = [
            ("/", 'self.path == "/"'),
            ("/state", 'self.path == "/state"'),
            ("/api/summary", 'self.path == "/api/summary"'),
            ("/image/", 'self.path.startswith("/image/")'),
            ("/accept", '"/accept"'),
            ("/archive", '"/archive"'),
        ]
        for route, source_marker in expected_routes:
            self.assertIn(route, start_text, f"START.md missing route {route}")
            self.assertIn(source_marker, server_text, f"server.py missing route marker {source_marker}")

        # Verify server.py CLI flags and defaults match START.md
        for cli_flag in ("--demo", "--config", "--port"):
            self.assertIn(cli_flag, start_text, f"START.md missing CLI flag {cli_flag}")
            self.assertIn(f'"{cli_flag}"', server_text, f"server.py missing CLI flag {cli_flag}")
        self.assertIn("default=8790", server_text)
        self.assertIn("8790", start_text)
        self.assertIn("18879", start_text)
        self.assertIn("trusted_origin", start_text)
        self.assertIn("def trusted_origin(", server_text)
        self.assertIn("frame-ancestors 'self' chrome-extension: app:", start_text)
        self.assertIn("frame-ancestors 'self' chrome-extension: app:", server_text)

        # Verify amc_mcp.py tools, CLI flag, and env var match START.md
        real_tool_names = [t["name"] for t in mcp_mod.TOOLS]
        self.assertEqual(real_tool_names, ["amc_get_summary", "amc_get_state", "amc_decide_review"])
        for tool_name in real_tool_names:
            self.assertIn(tool_name, start_text, f"START.md missing MCP tool {tool_name}")
        self.assertIn("--url", start_text)
        self.assertIn('"--url"', mcp_text)
        self.assertIn("AMC_URL", start_text)
        self.assertIn('"AMC_URL"', mcp_text)

        # Verify Orca plugin capabilities, commands, and protocol requests match START.md
        orca_manifest = json.loads(ORCA_MANIFEST.read_text(encoding="utf-8"))
        for cap in orca_manifest["capabilities"]:
            self.assertIn(cap["kind"], start_text, f"START.md missing Orca capability {cap['kind']}")
        for cmd in orca_manifest["contributes"]["commands"]:
            self.assertIn(cmd["id"], start_text, f"START.md missing Orca command {cmd['id']}")
        protocol_text = ORCA_PROTOCOL.read_text(encoding="utf-8")
        for req_name in ("amc.load", "amc.decide", "amc.setUrl", "amc.updated"):
            self.assertIn(req_name, start_text, f"START.md missing Orca protocol {req_name}")
            self.assertIn(f"'{req_name}'", protocol_text, f"protocol.ts missing {req_name}")

        # Verify core START.md sections and Zack consult/showcase links
        for required_phrase in (
            "Non-Negotiables",
            "Recipe 1",
            "Recipe 2",
            "Recipe 3",
            "Recipe 4",
            "https://coderfather.com/products/construction-legion/",
            "https://coderfather.com/consult/",
            "zack6116",
            "python3 -m unittest discover -s tests -v",
        ):
            self.assertIn(required_phrase, start_text)

    def test_full_repo_sanitization_and_compliance_zero_hits(self) -> None:
        violations: list[str] = []
        for path in _iter_repo_text_files():
            rel = path.relative_to(REPO_ROOT).as_posix()
            text = path.read_text(encoding="utf-8", errors="ignore")
            for literal in FORBIDDEN_LITERALS:
                if literal in text:
                    violations.append(f"{rel}: forbidden literal matched ({literal!r})")
            for pattern in SECRET_PATTERNS:
                if pattern.search(text):
                    violations.append(f"{rel}: secret pattern matched ({pattern.pattern})")
        self.assertEqual(violations, [], "Compliance/sanitization violations:\n" + "\n".join(violations))

    def test_readme_top_entry_and_existing_assets_intact(self) -> None:
        readme = README_MD.read_text(encoding="utf-8")
        raw_url = "https://raw.githubusercontent.com/zack6116/agent-mission-control/main/START.md"

        self.assertIn("[START.md](START.md)", readme)
        self.assertIn(raw_url, readme)

        # Ensure START.md entry sits above the demo section
        demo_heading = "## 实机交互演示"
        self.assertIn(demo_heading, readme)
        self.assertLess(
            readme.index(raw_url),
            readme.index(demo_heading),
            "START.md entry must appear near the top of README.md before the demo section",
        )

        # Ensure Hero SVG, all 4 GIFs, QR image, Mermaid diagram, plugins, and anchors remain intact
        required_elements = [
            "./assets/readme/hero-banner.svg",
            "./assets/readme/demo-workflow.gif",
            "./assets/readme/architecture-loop.gif",
            "./assets/readme/multi-industry-lines.gif",
            "assets/readme/construction-legion-loop.gif",
            "./assets/readme/wechat-zack6116-qr.png",
            "zack6116",
            "```mermaid",
            "integrations/orca-plugin/",
            "integrations/obsidian-plugin/",
            "integrations/chrome-extension/",
            "#实机交互演示",
            "#为什么需要总控台",
            "#你能得到什么",
            "#底层工作机制",
            "#多行业扩展-showcase建筑工地数字产品线",
            "#3-步极速上手",
            "#三端原生插件orca--obsidian--chrome",
            "#权限数据隐私与使用边界",
            "#开源定位与-zack说ai-生态",
            "#个人微信与开源交流群",
        ]
        for item in required_elements:
            self.assertIn(item, readme, f"README.md lost required element: {item}")


if __name__ == "__main__":
    unittest.main()
