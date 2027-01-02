"""Checks the password reset email on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
import email, email.policy, json, secrets, socket, sys, threading, time, urllib.error, urllib.request
BASE, SU, SUPW, CONFIG = sys.argv[1:5]
assert BASE.startswith("http://127.0.0.1:"), "only ever run against a local test copy"
mails = []

def session(c):
    f = c.makefile("rb"); say = lambda s: c.sendall(s.encode() + b"\r\n"); say("220 test")
    while line := f.readline():
        cmd = line[:4].upper()
        if cmd == b"DATA":
            say("354 go"); data = b""
            while (l := f.readline()) not in (b".\r\n", b""): data += l[1:] if l.startswith(b"..") else l  # SMTP doubles a leading dot
            mails.append(email.message_from_bytes(data, policy=email.policy.default)); say("250 ok")
        elif cmd == b"QUIT": say("221 bye"); break
        else: say("250 ok")
    c.close()
srv = socket.create_server(("127.0.0.1", 0)); PORT = srv.getsockname()[1]
def accept():
    while True: threading.Thread(target=session, args=(srv.accept()[0],), daemon=True).start()
threading.Thread(target=accept, daemon=True).start()

def call(method, path, body=None, token="", pdf=None):
    h = {"Authorization": token}; data = None
    if pdf is not None:
        b = secrets.token_hex(12); h["Content-Type"] = "multipart/form-data; boundary=" + b
        data = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in body.items())
        data += f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="id.pdf"\r\nContent-Type: application/pdf\r\n\r\n'.encode() + pdf + f"\r\n--{b}--\r\n".encode()
    elif body is not None: h["Content-Type"] = "application/json"; data = json.dumps(body).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE + path, method=method, data=data, headers=h), timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: return e.code, json.loads(raw)
        except ValueError: return e.code, {}
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:400])); failed += not ok
C = "/api/collections/"; PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
s, r = call("POST", C + "_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); admin = r.get("token", "")
s, r = call("PATCH", "/api/settings", {"smtp": {"enabled": True, "host": "127.0.0.1", "port": PORT, "username": "", "password": "", "tls": False}}, admin); check("test mail server set", s == 200, r)
if failed: sys.exit(1)  # never switch emails on while the real mail server is still configured
def user(role, by=None):
    mail, pw = f"smoke-{role}-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", C + "users/records", {"email": mail, "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": role}, admin if by is None else by)
    s2, a = call("POST", C + "users/auth-with-password", {"identity": mail, "password": pw}); check(role + " test account", s == s2 == 200, (u, a)); return u.get("id"), a.get("token", ""), mail
import re
for role in ("customer", "mechanic", "owner"):
    _, _, mail = user(role, None if role == "owner" else ""); new = secrets.token_urlsafe(12)
    s, r = call("POST", C + "users/request-password-reset", {"email": mail}); check(role + ": reset requested", s == 204, (s, r)); time.sleep(3)
    found = [m for m in mails if mail in str(m["to"])]; html = found[-1].get_body(("html",)).get_content() if found else ""
    link = re.search(r'https://fixkaro\.store/reset-password#token=([A-Za-z0-9._-]+)"', html); check(role + ": email opens the FixKaro page", bool(link) and "naya password" in str(found[-1]["subject"]), html or "no email")
    token = link.group(1) if link else "x"; done = lambda p: call("POST", C + "users/confirm-password-reset", {"token": token, "password": p, "passwordConfirm": p})
    check(role + ": short password refused", done("abc")[0] == 400); s = done(new); check(role + ": password changed", s[0] == 204, s)
    check(role + ": new password works", call("POST", C + "users/auth-with-password", {"identity": mail, "password": new})[0] == 200); check(role + ": link works only once", done(new + "x")[0] == 400)
n = len(mails); s, r = call("POST", C + "users/request-password-reset", {"email": "nobody-" + secrets.token_hex(4) + "@example.com"}); time.sleep(2); check("unknown email gets nothing and is not revealed", s == 204 and len(mails) == n, (s, r))
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
