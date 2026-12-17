"""Single-user local studio dashboard."""
import argparse
import hashlib
import http.client
import json
import os
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import stat
import subprocess
from threading import Lock
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
LOCK = Lock()
IMAGES = {".png": "image/png", ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg", ".webp": "image/webp"}
DEMO = {
    "把一周工作压缩成一张图": "VIDEO / 01\n从周一的空白画布切入，逐层点亮本周完成的任务。最后停在完整拓扑，留三秒给观众阅读。",
    "一个人的设计系统": "DESIGN / 02\n先确定字号与间距，再用三张不同密度的卡片检验视觉层级。",
    "研究笔记如何变成选题": "CONTENT / 03\n挑一条反常识观察，补上证据和一个读者能亲手验证的步骤。",
    "本地优先的工作流": "LAB / 04\n断网后哪些步骤仍能继续？从采集、整理和交付三个环节逐一检查。",
}
ART = ["Orbit", "Wave", "Bloom", "Phase"]


def probe(node):
    if "schedule" in node:
        clock = datetime.strptime(node["schedule"], "%H:%M").time()
        if "heartbeat" not in node:
            return clock.strftime("%H:%M")
        now = datetime.now()
        due = datetime.combine(now.date(), clock)
        if due > now:
            due -= timedelta(days=1)
        try:
            info = (base / node["heartbeat"]).lstat()
            ok = stat.S_ISREG(info.st_mode) and due.timestamp() <= info.st_mtime <= now.timestamp()
        except OSError:
            ok = False
        return "On time" if ok else "Overdue"
    try:
        if "process" in node:
            names = subprocess.check_output(["ps", "-A", "-o", "comm="],
                                            text=True, errors="replace", timeout=2)
            ok = any(Path(n.strip()).name == node["process"] for n in names.splitlines())
        elif "http" in node:
            url = urlsplit(node["http"])
            if url.scheme != "http" or url.hostname != HOST or url.path in ("/state", "/api/summary"):
                return "Invalid"
            conn = http.client.HTTPConnection(HOST, url.port or 80, timeout=1)
            try:
                conn.request("GET", url.path or "/")
                ok = 200 <= conn.getresponse().status < 300
            finally:
                conn.close()
        else:
            return "Manual"
        return "Online" if ok else "Offline"
    except (OSError, ValueError, subprocess.SubprocessError, http.client.HTTPException):
        return "Offline"


def describe(item):
    node = item if isinstance(item, dict) else {"name": item}
    return dict(name=node["name"], role=node.get("role", ""),
                status="Simulated" if demo else probe(node))


def directory(field):
    path = base / cfg[field]
    return os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)


def read_file(folder, name, limit):
    fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=folder)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > limit:
            raise ValueError
        return stream.read(limit + 1)


def collect(folder, extensions, limit):
    for name in sorted(os.listdir(folder)):
        if name.startswith(".") or Path(name).suffix.lower() not in extensions:
            continue
        try:
            data = read_file(folder, name, limit)
        except (ValueError, OSError):
            continue
        yield name, data


def digest(name, data):
    return hashlib.sha256(os.fsencode(name) + b"\0" + data).hexdigest()


def reviews():
    if demo:
        return [dict(id=k, title=k, body=v) for k, v in DEMO.items()]
    return [dict(id=digest(n, b), title=n[:-3], body=b.decode(errors="replace"))
            for n, b in collect(inbox, {".md"}, 262144)]


def decide(action, ident):
    if demo:
        if ident not in DEMO:
            raise ValueError
        del DEMO[ident]
        return
    for name, data in collect(inbox, {".md"}, 262144):
        if digest(name, data) != ident:
            continue
        try:
            os.mkdir(action, mode=0o700, dir_fd=inbox)
        except FileExistsError:
            pass
        dest = os.open(action, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=inbox)
        try:
            os.link(name, name, src_dir_fd=inbox, dst_dir_fd=dest, follow_symlinks=False)
            os.unlink(name, dir_fd=inbox)
        finally:
            os.close(dest)
        return
    raise ValueError


def scan_names(folder, extensions, limit):
    names = []
    for name in sorted(os.listdir(folder)):
        if name.startswith(".") or Path(name).suffix.lower() not in extensions:
            continue
        try:
            info = os.stat(name, dir_fd=folder, follow_symlinks=False)
            if stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size <= limit:
                names.append(name)
        except OSError:
            continue
    return names


def trusted_origin(origin):
    if not origin:
        return False
    if origin in ("http://" + address, "app://obsidian.md"):
        return True
    return (origin.startswith("chrome-extension://") and len(origin) == 51
            and all("a" <= c <= "p" for c in origin[19:]))


def summary():
    with LOCK:
        if demo:
            titles = list(DEMO.keys())
            image_count = len(ART)
        else:
            titles = [n[:-3] for n in scan_names(inbox, {".md"}, 262144)]
            image_count = len(scan_names(gallery, IMAGES, 8388608))
        return dict(studio=cfg["studio"], demo=demo, core_count=len(cfg["core"]),
                    lane_count=len(cfg["lanes"]), pending_reviews=len(titles),
                    review_titles=titles, image_count=image_count)


def state():
    core = list(map(describe, cfg["core"]))
    lanes = [dict(name=row["name"], steps=list(map(describe, row["steps"])))
             for row in cfg["lanes"]]
    with LOCK:
        images = ART if demo else [n for n, _ in collect(gallery, IMAGES, 8388608)]
        return dict(studio=cfg["studio"], core=core, lanes=lanes, hub=cfg["hub"],
                    support=cfg["support"], reviews=reviews(), images=images, demo=demo)


class Handler(BaseHTTPRequestHandler):
    def log_request(self, code=None, size=None):
        pass

    def reply(self, data, mime="application/json", code=200):
        self.send_response(code)
        if code != 204:
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self' chrome-extension: app:")
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + address and trusted_origin(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Vary", "Origin")
        self.end_headers()
        if data:
            self.wfile.write(data)

    def do_OPTIONS(self):
        if self.headers.get("Host") != address or not trusted_origin(self.headers.get("Origin")):
            return self.send_error(403)
        self.reply(b"", code=204)

    def do_GET(self):
        if self.headers.get("Host") != address:
            return self.send_error(403)
        if self.path == "/":
            return self.reply((ROOT / "index.html").read_bytes(), "text/html; charset=utf-8")
        if self.path == "/state":
            return self.reply(json.dumps(state()).encode())
        if self.path == "/api/summary":
            return self.reply(json.dumps(summary()).encode())
        if not demo and self.path.startswith("/image/"):
            for name, data in collect(gallery, IMAGES, 8388608):
                if self.path == "/image/" + os.fsencode(name).hex():
                    return self.reply(data, IMAGES[Path(name).suffix.lower()])
        self.send_error(404)

    def do_POST(self):
        if (self.headers.get("Host") != address or
                not trusted_origin(self.headers.get("Origin")) or
                self.path not in ("/accept", "/archive")):
            return self.send_error(403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 512:
                raise ValueError
            with LOCK:
                decide(self.path[1:], self.rfile.read(length).decode())
        except (ValueError, OSError):
            return self.send_error(409)
        self.reply(b"{}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--demo", action="store_true")
    mode.add_argument("--config", type=Path)
    parser.add_argument("--port", type=int, default=8790)
    args = parser.parse_args()
    demo = args.demo
    source = args.config or ROOT / "config.example.json"
    cfg = json.loads(source.read_text(encoding="utf-8"))
    base = source.resolve().parent
    if not demo:
        inbox, gallery = directory("inbox"), directory("gallery")
    state()
    with ThreadingHTTPServer((HOST, args.port), Handler) as server:
        address = f"{HOST}:{server.server_port}"
        print("http://" + address, flush=True)
        server.serve_forever()
