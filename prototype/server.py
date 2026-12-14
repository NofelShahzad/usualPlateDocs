"""UsualPlate demo server (prototype only, not production).

Serves the prototype pages and keeps one shared copy of the demo data per
restaurant, so an order placed on a phone shows up on the kitchen TV and the
POS within a second or two. Everything lives in memory and is lost when it stops.

What it shows, in demo form:
- Each restaurant's data is kept apart: /api/db?r=kkk only ever returns kkk.
- POS staff sign in with a demo PIN. Their token belongs to one restaurant and
  one role, and the server refuses writes that role may not make (payments,
  refunds, discounts, cancellations, table assignments, POS settings).
- The super admin can read every restaurant and switch a restaurant's POS off.

Run:  python server.py        (then open http://localhost:8765)
"""
import json
import secrets
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = 8765
ROOT = Path(__file__).resolve().parent
MAX_BODY = 4_000_000

RESTAURANTS = {
    "kkk": {"name": "Khyber Koyla Karahi", "city": "Lahore", "plan": "Standard", "pos": True},
    "lgh": {"name": "Lahore Grill House", "city": "Lahore", "plan": "Premium", "pos": True},
}
# Demo staff and PINs. A real product keeps hashed passwords in a database.
STAFF = {
    "kkk": [("1111", "Nofel", "owner"), ("2222", "Ahmad", "manager"), ("3333", "Haziq", "floor"),
            ("4444", "Imran", "waiter"), ("4445", "Saad", "waiter"), ("5555", "Kashif", "cashier")],
    "lgh": [("1111", "Zara", "owner"), ("2222", "Faisal", "manager"), ("3333", "Rabia", "floor"),
            ("4444", "Danish", "waiter"), ("5555", "Asma", "cashier")],
}
SUPER_PIN = "9999"

# What each role may do on the POS. The page hides what a role can't do; the server refuses it.
CAN = {
    "owner": {"floor", "assign", "order", "send", "modify", "cancel", "checkout", "discount", "refund", "history", "dashboard", "closing", "settings"},
    "manager": {"floor", "assign", "order", "send", "modify", "cancel", "checkout", "discount", "refund", "history", "dashboard", "closing"},
    "floor": {"floor", "assign", "order", "send", "modify", "cancel", "history"},
    "waiter": {"floor", "order", "send", "modify"},
    "cashier": {"floor", "checkout", "discount", "history", "closing"},
}
DISCOUNT_LIMIT = {"owner": 100, "manager": 25, "cashier": 10}  # highest % each role may give

tenants = {r: {"v": 0, "db": None} for r in RESTAURANTS}
sessions = {}  # token -> {"r": restaurant id or "*", "name", "role"}
lock = threading.Lock()


def check(old, new, who):
    """Return None if `who` may turn `old` into `new`, else the reason it may not."""
    role = who["role"] if who else None
    can = CAN.get(role, set())

    def need(p):
        return None if p in can else f"Your role can't {p.replace('checkout', 'take payments')}"

    if old is None:
        return None
    op = {p["id"]: p for p in old.get("paid", [])}
    for p in new.get("paid", []):
        if p["id"] not in op:
            if err := need("checkout"):
                return err
        elif p != op[p["id"]]:
            if err := need("refund"):
                return err
    oo = {o["id"]: o for o in old.get("orders", [])}
    assign = new.get("assign", {})
    for o in new.get("orders", []):
        before = oo.get(o["id"])
        if before == o:
            continue
        if before is None and o.get("src") == "POS" and (err := need("order")):
            return err
        if role == "waiter" and o.get("table") and assign.get(str(o["table"])) != who["name"]:
            return f"Table {o['table']} is not assigned to you"
        old_status = before.get("status") if before else None
        if o.get("status") != old_status:
            if o["status"] == "paid" and (err := need("checkout")):
                return err
            if o["status"] == "cancelled" and old_status not in (None, "draft"):
                customer_own = who is None and old_status == "new" and o.get("src") == "QR"
                if not customer_own and (err := need("cancel")):
                    return err
        disc = o.get("discount")
        if disc != (before or {}).get("discount") and disc:
            if err := need("discount"):
                return err
            pct = disc.get("pct", 0)
            if pct > DISCOUNT_LIMIT.get(role, 0):
                return f"Your role can give at most {DISCOUNT_LIMIT.get(role, 0)}% discount"
    if new.get("assign") != old.get("assign") and (err := need("assign")):
        return err
    if new.get("pos") != old.get("pos") and (err := need("settings")):
        return err
    return None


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

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            raise ValueError("bad size")
        return json.loads(self.rfile.read(n))

    def _who(self):
        return sessions.get(self.headers.get("X-Token", ""))

    def _tenant(self, q, who):
        """The restaurant this request may use, or an error (code, message)."""
        r = (q.get("r") or ["kkk"])[0]
        if r not in RESTAURANTS:
            return None, (404, "No such restaurant")
        if who and who["r"] not in ("*", r):
            return None, (403, "You are signed in to another restaurant")
        return r, None

    def do_GET(self):
        u = urlparse(self.path)
        q, who = parse_qs(u.query), self._who()
        if u.path == "/api/db":
            r, err = self._tenant(q, who)
            if err:
                return self._json(err[0], {"error": err[1]})
            with lock:
                return self._json(200, tenants[r])
        if u.path == "/api/restaurants":  # public: names only
            return self._json(200, [{"id": k, "name": v["name"], "pos": v["pos"]} for k, v in RESTAURANTS.items()])
        if u.path == "/api/staff":  # public: who works there (no PINs)
            r = (q.get("r") or ["kkk"])[0]
            return self._json(200, [{"name": n, "role": ro} for _, n, ro in STAFF.get(r, [])])
        if u.path == "/api/admin":
            if not who or who["role"] != "super":
                return self._json(403, {"error": "Super admin only"})
            with lock:
                return self._json(200, [{"id": k, **v, "db": tenants[k]["db"]} for k, v in RESTAURANTS.items()])
        return super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        q, who = parse_qs(u.query), self._who()
        try:
            body = self._body()
        except (ValueError, TypeError):
            return self._json(400, {"error": "bad body"})
        if u.path == "/api/login":
            pin, r = str(body.get("pin", "")), body.get("r", "")
            if r == "admin":
                if pin != SUPER_PIN:
                    return self._json(401, {"error": "Wrong PIN"})
                tok = secrets.token_urlsafe(16)
                sessions[tok] = {"r": "*", "name": "Super admin", "role": "super"}
                return self._json(200, {"token": tok, **sessions[tok]})
            match = next((s for s in STAFF.get(r, []) if s[0] == pin), None)
            if not match:
                return self._json(401, {"error": "Wrong PIN"})
            if not RESTAURANTS[r]["pos"]:
                return self._json(403, {"error": "POS access is switched off for this restaurant. Contact UsualPlate."})
            tok = secrets.token_urlsafe(16)
            sessions[tok] = {"r": r, "name": match[1], "role": match[2]}
            return self._json(200, {"token": tok, **sessions[tok]})
        if u.path == "/api/reset":  # demo reset from a staff screen
            r, err = self._tenant(q, who)
            if err:
                return self._json(err[0], {"error": err[1]})
            with lock:
                t = tenants[r]
                t["v"] += 1
                t["db"] = body.get("db")
                return self._json(200, {"v": t["v"]})
        if u.path == "/api/admin/pos":
            if not who or who["role"] != "super":
                return self._json(403, {"error": "Super admin only"})
            r = body.get("r")
            if r not in RESTAURANTS:
                return self._json(404, {"error": "No such restaurant"})
            RESTAURANTS[r]["pos"] = bool(body.get("pos"))
            if not RESTAURANTS[r]["pos"]:  # sign everyone out of that restaurant's POS
                for k in [k for k, s in sessions.items() if s["r"] == r]:
                    del sessions[k]
            return self._json(200, {"ok": True})
        return self._json(404, {"error": "not found"})

    def do_PUT(self):
        u = urlparse(self.path)
        if u.path != "/api/db":
            return self._json(404, {"error": "not found"})
        who = self._who()
        if self.headers.get("X-Token") and not who:
            return self._json(401, {"error": "Signed out. Please sign in again."})
        if who and who["role"] == "super":
            return self._json(403, {"error": "Super admin can only view restaurant data"})
        r, err = self._tenant(parse_qs(u.query), who)
        if err:
            return self._json(err[0], {"error": err[1]})
        try:
            body = self._body()
            base, db = int(body["base"]), body["db"]
            if not isinstance(db, dict) or not isinstance(db.get("orders"), list):
                raise ValueError
        except (ValueError, KeyError, TypeError):
            return self._json(400, {"error": "bad body"})
        with lock:
            t = tenants[r]
            # Compare-and-set: refuse a write made from an out-of-date copy.
            if base != t["v"]:
                return self._json(409, t)
            if why := check(t["db"], db, who):
                return self._json(403, {"error": why})
            t["v"] += 1
            t["db"] = db
            return self._json(200, {"v": t["v"]})

    def end_headers(self):
        # Make phones and TVs check for a newer page or script on every load.
        if "Cache-Control" not in "".join(h.decode("latin-1") for h in getattr(self, "_headers_buffer", [])):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        if "/api/" not in str(args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    print(f"UsualPlate demo on http://localhost:{PORT}")
    ThreadingHTTPServer(("", PORT), Handler).serve_forever()
