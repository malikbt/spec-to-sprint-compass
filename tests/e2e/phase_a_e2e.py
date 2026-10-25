"""DayDay Phase A end-to-end security checks.

Runs against the local dev server with SYNTHETIC accounts (qaowner / qastaff).
Requires a database with NO owner yet. Remove the synthetic accounts afterwards.
Usage: python3 tests/e2e/phase_a_e2e.py
"""
import asyncio, base64, json, os, requests
from pathlib import Path
from playwright.async_api import async_playwright

SS = Path("/tmp/browser/phasea/shots"); SS.mkdir(parents=True, exist_ok=True)
BASE = "http://localhost:8080"; SB = os.environ["VITE_SUPABASE_URL"]; KEY = os.environ["VITE_SUPABASE_PUBLISHABLE_KEY"]
OWNER = ("qaowner", "QA Owner", "dayday.qa.owner@example.com", "OwnerPass#2026x")
STAFF = ("qastaff", "QA Staff", "TempPass#2026", "StaffPass#2026y")
R = []
AUTH_H = {"apikey": KEY, "Content-Type": "application/json"}


def check(name, ok, detail=""):
    R.append((name, ok)); print(("PASS" if ok else "FAIL"), name, detail)


def rest(method, path, token=None, **kw):
    h = dict(AUTH_H)
    if token: h["Authorization"] = "Bearer " + token
    return requests.request(method, SB + "/rest/v1/" + path, headers=h, **kw)


def refresh(rt):
    return requests.post(SB + "/auth/v1/token?grant_type=refresh_token", headers=AUTH_H, json={"refresh_token": rt})


def direct_password(email, pw):
    return requests.post(SB + "/auth/v1/token?grant_type=password", headers=AUTH_H, json={"email": email, "password": pw})


async def token_of(page):
    return await page.evaluate("()=>{for(const k of Object.keys(localStorage)){if(k.includes('auth-token')){return JSON.parse(localStorage.getItem(k))}}return null}")


async def ready(page, url):
    await page.goto(BASE + url); await page.wait_for_load_state("networkidle"); await page.wait_for_timeout(1200)


async def login(page, u, p):
    await ready(page, "/login")
    await page.fill("#username", u); await page.fill("#password", p)
    await page.click("button[type=submit]"); await page.wait_for_timeout(3000)


async def alert(page):
    return await page.locator("[role=alert]").first.inner_text() if await page.locator("[role=alert]").count() else ""


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(headless=True)
        oc = await b.new_context(viewport={"width": 1280, "height": 1800}); op = await oc.new_page()
        await ready(op, "/setup")
        for k, v in zip(["username", "displayName", "email", "password", "confirm"], [OWNER[0], OWNER[1], OWNER[2], OWNER[3], OWNER[3]]):
            await op.fill("#" + k, v)
        await op.click("button[type=submit]"); await op.wait_for_timeout(3500)
        check("setup creates owner and returns to sign-in", op.url.endswith("/login"), op.url)
        await ready(op, "/setup"); await op.wait_for_timeout(1500)
        check("setup cannot be repeated once an owner exists", op.url.endswith("/login"), op.url)
        await login(op, OWNER[0], OWNER[3])
        check("owner signs in with username (real email resolved server-side)", op.url.endswith("/dashboard"), op.url)
        await op.screenshot(path=str(SS / "owner_dash.png"))
        otok = (await token_of(op))["access_token"]

        await ready(op, "/users"); await op.get_by_role("button", name="زيد خدّام").click()
        await op.fill("#su", STAFF[0]); await op.fill("#sd", STAFF[1]); await op.fill("#sp", STAFF[2])
        await op.locator("form button[type=submit]").click(); await op.wait_for_timeout(3500)
        check("owner creates staff account", await op.get_by_text("@" + STAFF[0]).count() > 0)
        await op.screenshot(path=str(SS / "users.png"))

        sc = await b.new_context(viewport={"width": 390, "height": 844}); sp = await sc.new_page()
        await login(sp, STAFF[0], STAFF[2]); await sp.wait_for_timeout(1500)
        check("staff with temporary password is sent to change it", sp.url.endswith("/change-password"), sp.url)
        await ready(sp, "/dashboard"); await sp.wait_for_timeout(1500)
        check("forced change cannot be skipped", sp.url.endswith("/change-password"), sp.url)
        await sp.fill("#cur", STAFF[2]); await sp.fill("#pw", STAFF[3]); await sp.fill("#c", STAFF[3]); await sp.click("button[type=submit]"); await sp.wait_for_timeout(2500)
        check("after changing, staff reaches dashboard", sp.url.endswith("/dashboard"), sp.url + " " + str(await sp.locator("[data-sonner-toast]").all_inner_texts()))
        await sp.screenshot(path=str(SS / "after_change.png"))
        await sp.screenshot(path=str(SS / "staff_dash_mobile.png"))
        st = await token_of(sp); stok = st["access_token"]; suid = st["user"]["id"]

        r = rest("GET", "audit_log?select=id", stok); check("13/24 staff cannot read the audit log", r.status_code == 200 and r.json() == [], f"{r.status_code} {r.text[:80]}")
        r = rest("GET", "profiles?select=username", stok); check("14 staff sees only their own profile", r.status_code == 200 and [x["username"] for x in r.json()] == [STAFF[0]], r.text[:120])
        r = rest("POST", "user_roles", stok, json={"user_id": suid, "role": "owner"}); check("15 staff cannot assign themselves a role", r.status_code in (401, 403), f"{r.status_code}")
        r = rest("PATCH", f"profiles?id=eq.{suid}", stok, json={"display_name": "hacked", "created_by": None}); chk = rest("GET", "profiles?select=display_name", stok).json()
        check("15 staff cannot edit profile or attribution directly", r.status_code in (401, 403) or chk == [{"display_name": STAFF[1]}], f"{r.status_code} {chk}")
        r = rest("POST", "rpc/write_audit", stok, json={"_actor": None, "_category": "system", "_action": "x", "_entity_type": None, "_entity_id": None, "_summary": "fake"}); check("staff cannot write audit entries", r.status_code in (401, 403, 404), f"{r.status_code}")
        r = rest("POST", "rpc/owner_list_sessions", stok, json={}); check("staff cannot list sessions", r.status_code >= 400, f"{r.status_code}")
        r = rest("POST", "rpc/revoke_all_sessions", stok, json={"_user_id": suid}); check("staff cannot call server-only session revoke", r.status_code >= 400, f"{r.status_code}")
        r = rest("POST", "rpc/update_my_preferences", stok, json={"_language": "fr"}); check("staff can change own language", r.status_code in (200, 204), f"{r.status_code}")
        rest("POST", "rpc/update_my_preferences", stok, json={"_language": "ar"})
        for t in ["profiles", "user_roles", "audit_log", "login_attempts", "action_failures"]:
            r = rest("GET", t + "?select=*"); check(f"17 signed-out visitor cannot read {t}", r.status_code in (401, 403) or r.json() == [], f"{r.status_code} {r.text[:60]}")
            r = rest("GET", t + "?select=*", stok)
            if t in ("login_attempts", "action_failures", "audit_log"):
                check(f"18 staff cannot read {t}", r.status_code in (401, 403) or r.json() == [], f"{r.status_code}")
        r = rest("PATCH", "audit_log?id=gt.0", otok, json={"summary": "x"}); r2 = rest("DELETE", "audit_log?id=gt.0", otok)
        n_after = len(rest("GET", "audit_log?select=id&summary=eq.x", otok).json()); total = len(rest("GET", "audit_log?select=id", otok).json())
        check("24 even the owner cannot edit or delete audit records", (r.status_code in (401, 403) or n_after == 0) and (r2.status_code in (401, 403) or total > 0), f"{r.status_code}/{r2.status_code} edited={n_after} remaining={total}")

        # session revoke
        await ready(op, "/sessions"); await op.wait_for_timeout(1500); await op.screenshot(path=str(SS / "sessions.png"))
        sid = json.loads(base64.urlsafe_b64decode(stok.split(".")[1] + "==")).get("session_id")
        r = rest("POST", "rpc/owner_list_sessions", otok, json={}); ids = [x["session_id"] for x in r.json()]
        check("owner sees the staff session", sid in ids, f"{len(ids)} sessions")
        r = rest("POST", "rpc/owner_revoke_session", otok, json={"_session_id": sid}); check("owner revokes one session", r.status_code in (200, 204), f"{r.status_code} {r.text[:80]}")
        r = rest("GET", "profiles?select=username", stok); check("16 revoked session: same token gets no data at next request", r.status_code == 200 and r.json() == [], r.text[:80])
        check("16 revoked session cannot be refreshed", refresh(st["refresh_token"]).status_code >= 400)
        await sp.reload(); await sp.wait_for_timeout(5000)
        check("revoked device is signed out in the app", sp.url.endswith("/login"), sp.url)

        # disable
        await login(sp, STAFF[0], STAFF[3]); st = await token_of(sp); stok = st["access_token"]
        check("staff signs in again", sp.url.endswith("/dashboard"), sp.url)
        await ready(op, "/users")
        await op.get_by_role("button", name="وقّف").first.click(); await op.wait_for_timeout(600)
        await op.get_by_role("alertdialog").get_by_role("button", name="وقّف").click(); await op.wait_for_timeout(3500)
        r = rest("GET", "profiles?select=username", stok); check("16 disabled account: existing token gets no data", r.status_code == 200 and r.json() == [], r.text[:80])
        r = rest("POST", "rpc/update_my_preferences", stok, json={"_language": "en"}); check("16 disabled account: protected functions refused", r.status_code >= 400, f"{r.status_code}")
        check("16 disabled account: session cannot be refreshed", refresh(st["refresh_token"]).status_code >= 400)
        await sp.reload(); await sp.wait_for_timeout(5000)
        check("disabled device is signed out in the app", sp.url.endswith("/login"), sp.url)
        await login(sp, STAFF[0], STAFF[3]); m = await alert(sp)
        check("disabled account cannot sign in through the app", sp.url.endswith("/login") and "موقّف" in m, m)
        check("disabled account cannot sign in directly against the auth service", direct_password(STAFF[0] + "@dayday.internal", STAFF[3]).status_code >= 400)

        # re-enable, then lockout
        await ready(op, "/users"); await op.get_by_role("button", name="فعّل").first.click(); await op.wait_for_timeout(3000)
        msgs = []
        for i in range(5):
            await login(sp, STAFF[0], "wrong-password-" + str(i)); msgs.append(await alert(sp))
        check("failures 1-4 report wrong password", all("غالطين" in x for x in msgs[:4]), str(msgs[:4]))
        check("5th consecutive failure locks the username", "برشا محاولات" in msgs[4], msgs[4])
        await login(sp, STAFF[0], STAFF[3]); m = await alert(sp)
        check("correct password refused while locked (through the app)", "برشا محاولات" in m and sp.url.endswith("/login"), m)
        await sp.screenshot(path=str(SS / "locked.png"))
        rr = direct_password(STAFF[0] + "@dayday.internal", STAFF[3])
        print("LIMITATION: direct auth-service sign-in with correct password during lock ->", rr.status_code, "(200 = lock bypassed)")
        rr = direct_password(STAFF[0] + "@dayday.internal", "wrong")
        print("LIMITATION: direct wrong-password attempt ->", rr.status_code, "(not counted by app lockout)")

        r = rest("GET", "audit_log?select=action&order=id", otok); acts = [x["action"] for x in r.json()]
        print("audit actions:", acts)
        need = ["owner_created", "staff_created", "password_changed", "session_revoked", "account_disabled", "account_enabled", "login_locked", "login_disabled_account"]
        check("audit log recorded all account and security events", all(a in acts for a in need), str([a for a in need if a not in acts]))

        await ready(op, "/settings"); await op.get_by_role("button", name="English").click(); await op.wait_for_timeout(800)
        await op.get_by_role("button", name="Dark").click(); await op.wait_for_timeout(1500)
        d = await op.evaluate("()=>[document.documentElement.dir, document.documentElement.classList.contains('dark')]")
        check("switch to English (left-to-right) and dark", d == ["ltr", True], str(d))
        await op.screenshot(path=str(SS / "owner_en_dark.png"))
        await op.reload(); await op.wait_for_timeout(3500)
        d = await op.evaluate("()=>[document.documentElement.dir, document.documentElement.classList.contains('dark')]")
        check("language and theme remembered after reload", d == ["ltr", True], str(d))

        # offline form preservation on the add-staff form
        await ready(op, "/users"); await op.get_by_role("button", name="Add staff member").click()
        await op.fill("#su", "draftuser"); await op.fill("#sd", "Draft Person")
        await oc.set_offline(True); await op.wait_for_timeout(500)
        dis = await op.locator("form button[type=submit]").is_disabled()
        banner = await op.get_by_role("status").count()
        check("offline: banner shown and save disabled", dis and banner > 0, f"disabled={dis} banner={banner}")
        await oc.set_offline(False); await op.reload(); await op.wait_for_timeout(3000)
        await op.get_by_role("button", name="Add staff member").click(); await op.wait_for_timeout(500)
        v = await op.input_value("#su")
        check("form entries survive reload as a local draft", v == "draftuser", v)
        await op.screenshot(path=str(SS / "draft_restored.png"))
        await b.close()
    print("SUMMARY", sum(1 for _, o in R if o), "pass /", sum(1 for _, o in R if not o), "fail")


asyncio.run(main())
