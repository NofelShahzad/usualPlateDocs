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
        role = user.rstrip("2")
        ACCOUNTS[f"{user}@{domain}"] = {"pw": DEMO_PASSWORD, "r": r, "name": name, "role": role, "secret": None, "active": True,
                                        "phone": "0300 " + str(1000000 + len(ACCOUNTS) * 137457)[:7], "joined": "2025-0%d-01" % (1 + len(ACCOUNTS) % 9),
                                        "salary": {"owner": 0, "manager": 90000, "floor": 60000, "waiter": 40000, "cashier": 45000}[role],
                                        "shift": "Evening" if role in ("waiter", "cashier") else "Full day"}
ACCOUNTS["admin@usualplate.test"] = {"pw": DEMO_PASSWORD, "r": "*", "name": "Super admin", "role": "super", "secret": None, "active": True}
ROLES = ("owner", "manager", "floor", "waiter", "cashier")
SHIFTS = ("Morning", "Evening", "Night", "Full day")
HR_FIELDS = ("name", "role", "phone", "joined", "salary", "shift", "active")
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
    "owner": {"floor", "assign", "order", "send", "modify", "cancel", "checkout", "discount", "refund", "history", "dashboard", "closing", "settings", "menu", "hr"},
    "manager": {"floor", "assign", "order", "send", "modify", "cancel", "checkout", "discount", "refund", "history", "dashboard", "closing", "menu", "hr"},
    "floor": {"floor", "assign", "order", "send", "modify", "cancel", "history"},
    "waiter": {"floor", "order", "send", "modify"},
    "cashier": {"floor", "checkout", "discount", "history", "closing"},
}
DISCOUNT_LIMIT = {"owner": 100, "manager": 25, "cashier": 10}  # highest % each role may give

tenants = {r: {"v": 0, "db": None} for r in RESTAURANTS}
sessions = {}  # token -> {"r": restaurant id or "*", "name", "role"}
lock = threading.Lock()


def order_change_problem(before, o, who, can):
    """A placed order's items change only with a record of the change, by the customer while it is new, else by owner, manager or floor manager."""
    oc, nc = before.get("changes") or [], o.get("changes") or []
    if nc[:len(oc)] != oc:
        return "An order's change history can't be edited"
    if before.get("status") == "draft":
        return None
    strip = lambda items: [{k: v for k, v in i.items() if k != "done"} for i in items or []]
    if strip(before.get("items")) == strip(o.get("items")):
        return None
    if len(nc) <= len(oc):
        return "Every change to a placed order must be recorded"
    if who is None and before.get("status") == "new" and o.get("src") == "QR":
        return None  # the customer, before the kitchen starts
    if "cancel" not in can:
        return "Only the owner, manager or floor manager can change an order once it is placed" if who else "The kitchen has started, so staff must make this change"
    return None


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
        if before and (err := order_change_problem(before, o, who, can)):
            return err
        if o.get("status") == "done" and old_status != "done" and (err := need("order")):
            return err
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
    if new.get("menu") != old.get("menu"):
        if err := need("menu"):
            return "Your role can't change the menu"
        if err := menu_problem(new.get("menu")):
            return err
    if new.get("attendance") != old.get("attendance") and need("hr"):
        return "Your role can't change attendance"
    return None


def menu_problem(m):
    """Why a menu is not acceptable, or None."""
    try:
        cats, dishes = m["cats"], m["dishes"]
        assert isinstance(cats, list) and all(isinstance(c, str) and c.strip() for c in cats)
        opts = m.get("opts")
        if opts is not None:
            for k in ("diet", "allergy", "avoid"):
                lst = opts[k]
                assert isinstance(lst, list) and all(isinstance(x, str) and 0 < len(x.strip()) <= 30 for x in lst)
                if len({x.lower() for x in lst}) != len(lst):
                    return "A meal preference appears twice"
        ids = set()
        for d in dishes:
            assert d["id"] not in ids
            ids.add(d["id"])
            if not str(d.get("name", "")).strip():
                return "Every dish needs a name"
            if d.get("cat") not in cats:
                return f"{d['name']}: pick a category from the menu"
            if not d.get("sizes") or any(not str(z.get("l", "")).strip() or not isinstance(z.get("p"), (int, float)) or not 0 < z["p"] <= 1_000_000 for z in d["sizes"]):
                return f"{d['name']}: every size needs a name and a price above Rs 0"
    except (AssertionError, KeyError, TypeError):
        return "The menu is not in the right shape"
    return None


def hr_view(email, a):
    return {"email": email, **{k: a.get(k) for k in HR_FIELDS}, "authenticator": bool(a.get("secret"))}


def hr_change(who, r, op, email, f):
    """Apply one HR change for restaurant r. Returns (status, body)."""
    me = who["role"]
    if me not in ("owner", "manager", "super"):
        return 403, {"error": "Your role can't manage staff"}
    if me != "super" and who["r"] != r:
        return 403, {"error": "You are signed in to another restaurant"}
    acc = ACCOUNTS.get(email)
    if op != "add" and (not acc or acc["r"] != r):
        return 404, {"error": "No such staff member here"}
    # A manager looks after the team; only the owner (or UsualPlate) can touch owners and managers.
    guarded = ("owner", "manager")
    if me == "manager" and ((acc and acc["role"] in guarded) or f.get("role") in guarded):
        return 403, {"error": "Only the owner can add or change owners and managers"}
    if acc and email == who.get("email") and (op == "remove" or f.get("active") is False or f.get("role", acc["role"]) != acc["role"]):
        return 403, {"error": "You can't remove, switch off or change the role of your own account"}
    clean = {}
    for k in HR_FIELDS:
        if k not in f:
            continue
        v = f[k]
        if k == "name":
            v = str(v).strip()[:40]
            if not v:
                return 400, {"error": "Name is needed"}
        elif k == "role" and v not in ROLES:
            return 400, {"error": "Pick a role"}
        elif k == "shift" and v not in SHIFTS:
            return 400, {"error": "Pick a shift"}
        elif k == "phone":
            v = str(v).replace(" ", "").replace("-", "")
            if v and not (v.startswith("03") and len(v) == 11 and v.isdigit()):
                return 400, {"error": "Phone should look like 0300 1234567"}
            v = v and v[:4] + " " + v[4:]
        elif k == "salary":
            if not isinstance(v, (int, float)) or not 0 <= v <= 10_000_000:
                return 400, {"error": "Salary should be a number of rupees"}
            v = int(v)
        elif k == "joined":
            v = str(v)[:10]
        elif k == "active":
            v = bool(v)
        clean[k] = v
    if op == "add":
        email = str(email).strip().lower()
        if "@" not in email or "." not in email.split("@")[-1] or " " in email:
            return 400, {"error": "Enter a valid email"}
        if email in ACCOUNTS:
            return 409, {"error": "Someone already uses this email"}
        if "name" not in clean or "role" not in clean:
            return 400, {"error": "Name and role are needed"}
        ACCOUNTS[email] = {"pw": DEMO_PASSWORD, "r": r, "secret": None, "active": True, "phone": "", "joined": time.strftime("%Y-%m-%d"), "salary": 0, "shift": "Full day", **clean}
        return 200, hr_view(email, ACCOUNTS[email])
    if op == "update":
        acc.update(clean)
        for sess in sessions.values():
            if sess.get("email") == email:
                sess.update(name=acc["name"], role=acc["role"])
    elif op == "remove":
        del ACCOUNTS[email]
    elif op == "reset2fa":
        acc["secret"] = None
    else:
        return 400, {"error": "Unknown change"}
    if op == "remove" or not ACCOUNTS[email]["active"] or op == "reset2fa":  # sign them out
        for k in [k for k, sess in sessions.items() if sess.get("email") == email]:
            del sessions[k]
    return 200, {"ok": True}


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
            return self._json(200, [{"name": a["name"], "role": a["role"]} for a in ACCOUNTS.values() if a["r"] == r and a.get("active", True)])
        if u.path == "/api/hr":  # staff records: owner/manager of that restaurant, or super admin
            r = (q.get("r") or [""])[0]
            if not who or who["role"] not in ("owner", "manager", "super") or who["r"] not in ("*", r):
                return self._json(403, {"error": "Your role can't see staff records"})
            with lock:
                return self._json(200, [hr_view(e, a) for e, a in ACCOUNTS.items() if a["r"] == r])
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
            if not acc.get("active", True):
                return self._json(403, {"error": "This account is switched off. Ask your manager."})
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
        if u.path == "/api/hr":
            if not who:
                return self._json(401, {"error": "Signed out. Please sign in again."})
            r = body.get("r")
            if r not in RESTAURANTS:
                return self._json(404, {"error": "No such restaurant"})
            with lock:
                code, out = hr_change(who, r, body.get("op"), str(body.get("email", "")).strip().lower(), body.get("fields") or {})
            return self._json(code, out)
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
            if who and who["role"] == "super":
                # UsualPlate looks after menus and staff attendance; orders and money stay the restaurant's.
                old = t["db"] or {}
                if any(db.get(k) != old.get(k) for k in set(db) | set(old) if k not in ("menu", "attendance", "log")):
                    return self._json(403, {"error": "Super admin can change only the menu and attendance"})
                if db.get("menu") != old.get("menu") and (why := menu_problem(db.get("menu"))):
                    return self._json(403, {"error": why})
            elif why := check(t["db"], db, who):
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
