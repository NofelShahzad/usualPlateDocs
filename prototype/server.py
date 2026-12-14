"""UsualPlate demo server (prototype only, not production).

Serves the prototype pages and keeps one shared copy of the demo data per
restaurant, so an order placed on a phone shows up on the kitchen TV and the
POS within a second or two. Everything lives in memory and is lost when it stops.

What it shows, in demo form:
- Each restaurant's data is kept apart: /api/db?r=kkk only ever returns kkk.
- Staff sign in to the UsualPlate portal with email and password, then a
  6-digit code from Google Authenticator (two-step sign-in). Their token
  belongs to one restaurant and one role, and the server refuses writes that role may not make (payments,
  refunds, discounts, cancellations, table assignments, POS settings).
- The super admin can read every restaurant and switch a restaurant's POS off.

Run:  python server.py        (then open http://localhost:8765)
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import struct
import time
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get("PORT", 8765))
ROOT = Path(__file__).resolve().parent
MAX_BODY = 4_000_000

RESTAURANTS = {
    "kkk": {"name": "Khyber Koyla Karahi", "city": "Lahore", "plan": "Standard", "pos": True},
    "lgh": {"name": "Lahore Grill House", "city": "Lahore", "plan": "Premium", "pos": True},
}
# Demo accounts. A real product keeps hashed passwords in a database.
DEMO_PASSWORD = "demo1234"
ACCOUNTS = {}
for r, domain, people in [
    ("kkk", "khyber.test", [("owner", "Nofel"), ("manager", "Ahmad"), ("floor", "Haziq"), ("waiter", "Imran"), ("waiter2", "Saad"), ("cashier", "Kashif")]),
    ("lgh", "grillhouse.test", [("owner", "Zara"), ("manager", "Faisal"), ("floor", "Rabia"), ("waiter", "Danish"), ("cashier", "Asma")]),
]:
    for user, name in people:
        ACCOUNTS[f"{user}@{domain}"] = {"pw": DEMO_PASSWORD, "r": r, "name": name, "role": user.rstrip("2"), "secret": None}
ACCOUNTS["admin@usualplate.test"] = {"pw": DEMO_PASSWORD, "r": "*", "name": "Super admin", "role": "super", "secret": None}
tickets = {}  # half-done sign-ins waiting for the authenticator code


def totp(secret, at=None):
    """The 6-digit code Google Authenticator shows for this secret (RFC 6238, 30-second steps)."""
    key = base64.b32decode(secret)
    h = hmac.new(key, struct.pack(">Q", int((at or time.time()) // 30)), hashlib.sha1).digest()
    o = h[-1] & 15
    return "%06d" % ((struct.unpack(">I", h[o:o + 4])[0] & 0x7FFFFFFF) % 1_000_000)


def code_ok(secret, code):
    now = time.time()
    return any(hmac.compare_digest(totp(secret, now + d * 30), str(code)) for d in (-1, 0, 1))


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
            return self._json(200, [{"name": a["name"], "role": a["role"]} for a in ACCOUNTS.values() if a["r"] == r])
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
        if u.path == "/api/login":  # step 1: email and password
            email = str(body.get("email", "")).strip().lower()
            acc = ACCOUNTS.get(email)
            if not acc or not hmac.compare_digest(acc["pw"], str(body.get("password", ""))):
                return self._json(401, {"error": "Wrong email or password"})
            if acc["r"] != "*" and not RESTAURANTS[acc["r"]]["pos"]:
                return self._json(403, {"error": "POS access is switched off for this restaurant. Contact UsualPlate."})
            t = secrets.token_urlsafe(16)
            tickets[t] = {"email": email, "exp": time.time() + 300}
            if acc["secret"]:
                return self._json(200, {"ticket": t, "step": "code"})
            # First sign-in: make a secret for Google Authenticator and show it as a QR code.
            tickets[t]["secret"] = base64.b32encode(secrets.token_bytes(20)).decode()
            uri = f"otpauth://totp/UsualPlate:{email}?secret={tickets[t]['secret']}&issuer=UsualPlate&digits=6&period=30"
            return self._json(200, {"ticket": t, "step": "setup", "secret": tickets[t]["secret"], "otpauth": uri})
        if u.path in ("/api/login/code", "/api/login/skip"):  # step 2: the authenticator code
            t = tickets.get(str(body.get("ticket", "")))
            if not t or t["exp"] < time.time():
                return self._json(401, {"error": "Sign-in timed out. Start again."})
            acc = ACCOUNTS[t["email"]]
            if u.path == "/api/login/code":
                secret = acc["secret"] or t.get("secret")
                if not code_ok(secret, str(body.get("code", "")).strip()):
                    return self._json(401, {"error": "That code is not right. Check the time on your phone and try the newest code."})
                acc["secret"] = secret
            elif acc["secret"]:  # skipping is only for accounts that never set it up (demo)
                return self._json(403, {"error": "Two-step sign-in is on for this account. Enter the code."})
            del tickets[str(body.get("ticket"))]
            tok = secrets.token_urlsafe(16)
            sessions[tok] = {"r": acc["r"], "name": acc["name"], "role": acc["role"], "email": t["email"]}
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
