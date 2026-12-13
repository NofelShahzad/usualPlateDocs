"""UsualPlate demo server.

Serves the prototype pages and keeps one shared copy of the demo orders, so an
order placed on a phone shows up on the kitchen TV and the POS within a second
or two. Demo only: everything lives in memory and is lost when it stops.

Run:  python server.py        (then open http://localhost:8765)
"""
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8765
ROOT = Path(__file__).resolve().parent
MAX_BODY = 2_000_000

state = {"v": 0, "db": None}
lock = threading.Lock()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/api/db":
            with lock:
                return self._json(200, state)
        return super().do_GET()

    def do_PUT(self):
        if self.path != "/api/db":
            return self._json(404, {"error": "not found"})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self._json(400, {"error": "bad size"})
        try:
            body = json.loads(self.rfile.read(n))
            base, db = int(body["base"]), body["db"]
            if not isinstance(db, dict) or not isinstance(db.get("orders"), list):
                raise ValueError
        except (ValueError, KeyError, TypeError):
            return self._json(400, {"error": "bad body"})
        with lock:
            # Compare-and-set: refuse a write made from an out-of-date copy.
            if base != state["v"]:
                return self._json(409, state)
            state["v"] += 1
            state["db"] = db
            return self._json(200, {"v": state["v"]})

    def end_headers(self):
        # Make phones and TVs check for a newer page or script on every load.
        if "Cache-Control" not in "".join(h.decode("latin-1") for h in getattr(self, "_headers_buffer", [])):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        if "/api/db" not in (args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    print(f"UsualPlate demo on http://localhost:{PORT}")
    ThreadingHTTPServer(("", PORT), Handler).serve_forever()
