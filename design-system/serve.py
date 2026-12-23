#!/usr/bin/env python3
"""Local static server that also serves the Enkay design system at /design/.

Usage:
    python3 ~/.agents/design-system/serve.py [root] [--port 8000] [--design PATH]

Serves files from root (default: the current directory) and maps /design/<name>
to the installed design system (default: ~/.agents/design-system). A page served
this way links the HTTP paths:

    <link rel="stylesheet" href="/design/tokens.css">
    <link rel="stylesheet" href="/design/components.css">
    <script src="/design/copy.js" defer></script>

To add the same route to an existing standard-library server, import
serve_design from this file and call it for paths that start with /design/.
"""
from __future__ import annotations

import argparse
import mimetypes
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

DESIGN_DIR = (Path.home() / ".agents" / "design-system").resolve()
EXTRA_TYPES = {
    ".woff2": "font/woff2",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".md": "text/markdown; charset=utf-8",
}


def resolve_design(name: str, design_dir: Path = DESIGN_DIR) -> Path | None:
    """Return the file inside design_dir for a URL name, or None if missing or unsafe."""
    root = design_dir.resolve()
    target = (root / name).resolve()
    try:
        target.relative_to(root)
    except ValueError:
        return None
    if not target.is_file():
        return None
    return target


def serve_design(handler, name: str, design_dir: Path = DESIGN_DIR, head: bool = False) -> None:
    """Answer one /design/<name> request from a BaseHTTPRequestHandler subclass."""
    target = resolve_design(name, design_dir)
    if target is None:
        handler.send_error(HTTPStatus.NOT_FOUND, "Design system file not found")
        return
    data = target.read_bytes()
    content_type = (
        EXTRA_TYPES.get(target.suffix.lower())
        or mimetypes.guess_type(target.name)[0]
        or "application/octet-stream"
    )
    handler.send_response(HTTPStatus.OK)
    handler.send_header("Content-Type", content_type)
    handler.send_header("Content-Length", str(len(data)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    if not head:
        handler.wfile.write(data)


class DesignHandler(SimpleHTTPRequestHandler):
    """Static handler that serves the project root and /design/ from the design system."""

    design_dir: Path = DESIGN_DIR

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith("/design/"):
            serve_design(self, unquote(path[len("/design/"):]), self.design_dir)
            return
        if path == "/design":
            serve_design(self, "", self.design_dir)
            return
        super().do_GET()

    def do_HEAD(self):
        path = urlsplit(self.path).path
        if path.startswith("/design/"):
            serve_design(self, unquote(path[len("/design/"):]), self.design_dir, head=True)
            return
        if path == "/design":
            serve_design(self, "", self.design_dir, head=True)
            return
        super().do_HEAD()


class _ConfiguredHandler(DesignHandler):
    pass


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve a folder plus /design/ from the Enkay design system.")
    parser.add_argument("root", nargs="?", default=".", help="Folder to serve (default: current directory)")
    parser.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000)")
    parser.add_argument("--bind", default="127.0.0.1", help="Address to bind (default: 127.0.0.1)")
    parser.add_argument("--design", default=str(DESIGN_DIR), help="Design system folder (default: ~/.agents/design-system)")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    design = Path(args.design).expanduser().resolve()
    if not root.is_dir():
        parser.error(f"root folder not found: {root}")
    if not (design / "tokens.css").is_file() or not (design / "components.css").is_file():
        parser.error(f"design system not found at {design}; run make install first or pass --design")

    _ConfiguredHandler.design_dir = design
    server = ThreadingHTTPServer((args.bind, args.port), partial(_ConfiguredHandler, directory=str(root)))
    port = server.server_address[1]
    print(f"Serving {root} at http://{args.bind}:{port}/", flush=True)
    print(f"Design system at http://{args.bind}:{port}/design/ from {design}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
