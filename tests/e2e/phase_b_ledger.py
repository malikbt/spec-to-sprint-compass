"""DayDay Phase B ledger / permission tests (server-side, through the real database API).

Creates SYNTHETIC staff accounts (qbstaff, qbstaff2) and "QB ..." data, runs the checks, then deletes every record it created.
Owner: if an owner exists, uses a session minted with `lovable auth-session --json` (~/.cache/lovable-auth/session.json);
otherwise creates a synthetic owner (qbowner). Audit entries remain (append-only by design) and are prefixed "QB".
Usage: python3 tests/e2e/phase_b_ledger.py
"""
import os, sys, uuid, json, datetime, requests

SB = os.environ["SUPABASE_URL"]; KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]; SR = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
R = []
def check(name, ok, detail=""):
    R.append((name, bool(ok))); print(("PASS" if ok else "FAIL"), name, ("" if ok else detail))

ADM = {"apikey": SR, "Authorization": "Bearer " + SR, "Content-Type": "application/json"}
def admin(method, path, **kw):
    return requests.request(method, SB + path, headers={**ADM, "Prefer": "return=representation"}, **kw)

def rpc(tok, fn, **args):
    h = {"apikey": KEY, "Content-Type": "application/json"}
    if tok: h["Authorization"] = "Bearer " + tok
    r = requests.post(f"{SB}/rest/v1/rpc/{fn}", headers=h, json=args)
    return r

def ok(r):
    if r.status_code >= 300: raise RuntimeError(r.text)
    return r.json()

def err(r): return r.json().get("message", "") if r.status_code >= 300 else ""

def get(tok, path):
    return requests.get(f"{SB}/rest/v1/{path}", headers={"apikey": KEY, "Authorization": "Bearer " + tok}).json()

today = (datetime.datetime.utcnow() + datetime.timedelta(hours=1)).date()
D = lambda n=0: str(today - datetime.timedelta(days=n))
U = lambda: str(uuid.uuid4())
created_users = []

def mkuser(username, role, pw="QbPass#2026xyz"):
    email = f"{username}@dayday.internal"
    u = admin("POST", "/auth/v1/admin/users", json={"email": email, "password": pw, "email_confirm": True}).json()
    uid = u["id"]; created_users.append(uid)
    admin("POST", "/rest/v1/profiles", json={"id": uid, "username": username, "display_name": username})
    admin("POST", "/rest/v1/user_roles", json={"user_id": uid, "role": role})
    t = requests.post(SB + "/auth/v1/token?grant_type=password", headers={"apikey": KEY}, json={"email": email, "password": pw}).json()
    return uid, t["access_token"]

def save(tok, fn, p, ack=None):
    """Call a create_* function, acknowledging whatever warnings come back. Returns (first_response, final_response)."""
    first = ok(rpc(tok, fn, _p=p, _ack=ack or []))
    if first["status"] == "warnings" and ack is None:
        codes = [w["code"] for w in first["warnings"]]
        return first, ok(rpc(tok, fn, _p=p, _ack=codes))
    return first, first

def bal(tok, sid): return float(ok(rpc(tok, "supplier_balance", _sid=sid)))

def main():
    TRACK["audit_start"] = (admin("GET", "/rest/v1/audit_log?select=id&order=id.desc&limit=1").json() or [{"id": 0}])[0]["id"]
    owners = admin("GET", "/rest/v1/user_roles?role=eq.owner&select=user_id").json()
    if owners:
        o_id = owners[0]["user_id"]
        # Use only the authorized CLI session; never mint owner links or change credentials.
        with open(os.path.expanduser("~/.cache/lovable-auth/session.json")) as f:
            session = json.load(f)
        auth = session.get("session", session)
        OW = auth.get("access_token") or auth.get("accessToken")
        if not OW: raise RuntimeError("Run lovable auth-session before these tests")
        active = rpc(OW, "is_active_session")
        if active.status_code >= 300 or active.json() is not True:
            raise RuntimeError("Consented testing token lacks an active DayDay session; owner database checks are not run. Never bypass session consent.")
        TRACK["owner_token"] = OW
    else:
        o_id, OW = mkuser("qbowner", "owner")
    TRACK["owner"] = o_id
    s_id, ST = mkuser("qbstaff", "staff")
    s2_id, ST2 = mkuser("qbstaff2", "staff")

    # catalogue
    sup = U(); save(ST, "create_supplier", {"id": sup, "name": "QB Fresh Farm", "phone": "+216 22 333 444"})
    item = U(); save(ST, "create_item", {"id": item, "name": "QB Tomatoes", "unit": "kg"})
    item2 = U(); save(ST, "create_item", {"id": item2, "name": "QB Eggs", "unit": "piece"})
    w = ok(rpc(ST, "create_item", _p={"id": U(), "name": "  qb  TOMATOES ", "unit": "kg"}, _ack=[]))
    check("Duplicate item name warns before saving", w["status"] == "warnings" and w["warnings"][0]["code"] == "duplicate_item")
    w = ok(rpc(ST, "create_supplier", _p={"id": U(), "name": "Other", "phone": "22333444"}, _ack=[]))
    check("Duplicate supplier phone warns", w["status"] == "warnings" and w["warnings"][0]["matches"][0]["match"] == "phone")

    optional_sup = U()
    r = ok(rpc(ST, "create_supplier", _p={"id": optional_sup, "name": "QB Optional Phone"}, _ack=[]))
    check("Supplier phone may be omitted", r["status"] == "saved")
    r = ok(rpc(ST, "update_supplier", _p={"id": optional_sup, "name": "QB Optional Phone", "phone": ""}, _ack=[]))
    check("Supplier phone may be cleared", r["status"] == "saved")

    # 1-3 opening 0 + purchase 100
    ok(rpc(OW, "set_opening_balance", _sid=sup, _amount="0.000", _effective_date=D(), _notes=None, _reason=None))
    check("T1 supplier with 0.000 opening balance", bal(ST, sup) == 0.0)
    p1 = U()
    first, fin = save(ST, "create_purchase", {"id": p1, "supplier_id": sup, "effective_date": D(), "mode": "standard", "invoice_ref": "INV-1",
        "lines": [{"id": U(), "item_id": item, "quantity": "10", "unit_price": "10.000", "stock_count": "2.5"}]})
    check("T2 purchase 100.000 saved", fin["status"] == "saved")
    check("T3 balance 100.000", bal(ST, sup) == 100.0)
    # 27 idempotent retry
    again = ok(rpc(ST, "create_purchase", _p={"id": p1, "supplier_id": sup, "effective_date": D(), "lines": []}, _ack=[]))
    cnt = len(get(OW, f"purchases?supplier_id=eq.{sup}&select=id"))
    check("T27 retry with same transaction ID does not double-record", again.get("replayed") is True and cnt == 1 and bal(ST, sup) == 100.0)
    # 25 duplicate purchase warning
    w = ok(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(), "mode": "standard",
        "lines": [{"id": U(), "item_id": item, "quantity": "10", "unit_price": "10", "stock_count": "0"}]}, _ack=[]))
    codes = {x["code"]: x for x in w.get("warnings", [])}
    m = codes.get("duplicate_purchase", {}).get("matches", [{}])[0]
    check("T25 duplicate purchase warning shows existing purchase details",
          w["status"] == "warnings" and m.get("invoice_ref") == "INV-1" and float(m.get("total", 0)) == 100 and m["lines"][0]["item_name"] == "QB Tomatoes")
    check("Exact duplicate line detected", "duplicate_line" in codes)
    check("Unconfirmed duplicate is not saved", len(get(OW, f"purchases?supplier_id=eq.{sup}&select=id")) == 1)
    w = ok(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": optional_sup, "effective_date": D(), "invoice_ref": "INV-1", "lines": [{"item_id": item, "quantity": "1", "unit_price": "2", "stock_count": "0"}]}, _ack=[]))
    check("Same invoice number at another supplier does not warn", not any(x["code"] == "duplicate_purchase" for x in w.get("warnings", [])))
    admin("DELETE", f"/rest/v1/purchase_lines?purchase_id=eq.{w.get("id")}")
    admin("DELETE", f"/rest/v1/purchases?id=eq.{w.get("id")}")
    w = ok(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(1), "invoice_ref": "INV-1", "lines": [{"item_id": item, "quantity": "1", "unit_price": "2", "stock_count": "0"}]}, _ack=[]))
    check("Same supplier invoice number warns even on another date", any(x["code"] == "duplicate_purchase" for x in w.get("warnings", [])))
    for fn, args in [("correct_purchase", {"_pid": p1}), ("correct_payment", {"_id": U()}), ("correct_return", {"_id": U()})]:
        e = err(rpc(ST, fn, _correction_id=U(), _p={}, _reason="  ", **args))
        check(fn + " requires a nonblank correction reason", "reason_required" in e, e)

    # validation
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": str(today + datetime.timedelta(days=2)),
        "lines": [{"item_id": item, "quantity": "1", "unit_price": "1", "stock_count": "0"}]}, _ack=[]))
    check("Future date blocked", "future_date" in e, e)
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(),
        "lines": [{"item_id": item, "quantity": "1.0005", "unit_price": "1", "stock_count": "0"}]}, _ack=[]))
    check("T12 more than 3 decimals rejected (never silently rounded)", "quantity_precision" in e, e)
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(),
        "lines": [{"item_id": item2, "quantity": "1.5", "unit_price": "1", "stock_count": "0"}]}, _ack=[]))
    check("Whole-item unit requires integer quantity", "quantity_integer" in e, e)
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(),
        "lines": [{"item_id": item, "quantity": "1", "unit_price": "1"}]}, _ack=[]))
    check("Stock count required on every line (D5)", "stock_count_required" in e, e)
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(), "mode": "quick",
        "lines": [{"item_id": item, "quantity": "1", "unit_price": "10", "stock_count": "0"}]}, _ack=[]))
    check("Quick entry needs price confirmation", "price_confirmation_required" in e, e)
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(),
        "lines": [{"item_id": item, "quantity": "1", "unit_price": "10", "stock_count": "0", "override_total": "9"}]}, _ack=[]))
    check("Line-total override needs a reason", "override_reason_required" in e, e)
    w = ok(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(9),
        "lines": [{"item_id": item2, "quantity": "1", "unit_price": "1", "stock_count": "0"}]}, _ack=[]))
    check("Backdated >7 days warns", any(x["code"] == "backdated_7" for x in w.get("warnings", [])))
    # override stored with calculated total kept
    po = U(); save(ST, "create_purchase", {"id": po, "supplier_id": sup, "effective_date": D(), "mode": "quick", "price_confirmed": True,
        "lines": [{"item_id": item2, "quantity": "3", "unit_price": "0.333", "stock_count": "12", "override_total": "1.000", "override_reason": "Invoice rounding"}]})
    ln = get(OW, f"purchase_lines?purchase_id=eq.{po}&select=calculated_total,override_total,line_total,override_by,override_reason")[0]
    check("Override keeps calculated + overridden total, who and why",
          float(ln["calculated_total"]) == 0.999 and float(ln["line_total"]) == 1.0 and ln["override_by"] == s_id and ln["override_reason"])
    check("T12 3-decimal precision kept (101.000)", bal(ST, sup) == 101.0)

    # 4-7 payment, return
    pay = U(); save(ST, "create_payment", {"id": pay, "supplier_id": sup, "amount": "40.000", "effective_date": D(), "reference": "CHQ-9"})
    check("T4-5 payment 40 -> balance 61.000 (100+1-40)", bal(ST, sup) == 61.0)
    w = ok(rpc(ST, "create_payment", _p={"id": U(), "supplier_id": sup, "amount": "40", "effective_date": D(), "reference": "chq-9"}, _ack=[]))
    check("T26 duplicate payment warning", any(x["code"] == "duplicate_payment" for x in w.get("warnings", [])))
    w = ok(rpc(ST, "create_payment", _p={"id": U(), "supplier_id": sup, "amount": "70", "effective_date": D()}, _ack=[]))
    ov = [x for x in w.get("warnings", []) if x["code"] == "overpayment"]
    check("Overpayment warns and shows excess 9.000", ov and float(ov[0]["excess"]) == 9.0)
    ret = U(); first, fin = save(ST, "create_return", {"id": ret, "supplier_id": sup, "item_id": item, "quantity": "1", "total_value": "11.000", "effective_date": D(), "reason": "Spoiled"})
    check("Implied return price differing from last price warns", any(x["code"] == "implied_price" for x in first.get("warnings", [])))
    check("T6-7 return 11 -> balance 50.000", bal(ST, sup) == 50.0)
    e = err(rpc(ST, "create_return", _p={"id": U(), "supplier_id": sup, "item_id": item, "quantity": "1", "total_value": "1", "effective_date": D(), "reason": ""}, _ack=[]))
    check("Return reason mandatory", "reason_required" in e, e)

    # 8 opening balance affects balance not spending
    sp0 = float(ok(rpc(OW, "purchase_spending", _from=D(30), _to=D())))
    ok(rpc(OW, "set_opening_balance", _sid=sup, _amount="25.500", _effective_date=D(20), _notes=None, _reason="Paper ledger"))
    sp1 = float(ok(rpc(OW, "purchase_spending", _from=D(30), _to=D())))
    check("T8 opening balance changes balance (75.500) but not spending", bal(ST, sup) == 75.5 and sp0 == sp1 == 101.0)
    corr = get(OW, f"corrections?entity_type=eq.opening_balance&select=before_data")
    check("Opening balance correction keeps original 0.000", corr and float(corr[0]["before_data"]["amount"]) == 0)
    e = err(rpc(OW, "set_opening_balance", _sid=sup, _amount="-1", _effective_date=D(), _notes=None, _reason=None))
    check("D4 negative opening balance rejected", "amount_positive" in e, e)
    e = err(rpc(ST, "set_opening_balance", _sid=sup, _amount="5", _effective_date=D(), _notes=None, _reason=None))
    check("Staff cannot set opening balance", "not_allowed" in e, e)

    # 9 pending supplier purchase
    psup = U(); r = ok(rpc(ST, "create_supplier", _p={"id": psup, "name": "qb fresh farm", "phone": "98765432", "context": "purchase"}, _ack=["duplicate_supplier"]))
    check("Staff-created possible duplicate during purchase is pending", r["supplier_status"] == "pending")
    pp = U(); save(ST, "create_purchase", {"id": pp, "supplier_id": psup, "effective_date": D(),
        "lines": [{"item_id": item, "quantity": "2", "unit_price": "5", "stock_count": "1"}]})
    sp2 = float(ok(rpc(OW, "purchase_spending", _from=D(30), _to=D())))
    check("T9 pending purchase affects neither balance nor spending", bal(OW, psup) == 0 and sp2 == 101.0)
    check("Pending supplier hidden from other staff", get(ST2, f"suppliers?id=eq.{psup}&select=id") == [])
    ok(rpc(OW, "decide_supplier", _sid=psup, _approve=True, _reason=None))
    check("Approval finalizes pending purchase (balance 10.000)", bal(OW, psup) == 10.0)
    notes = get(ST, "notifications?kind=eq.supplier_approved&select=id")
    check("Requester notified of supplier decision", len(notes) == 1)

    # 10 cancellation and correction recalc exactly once
    e = err(rpc(ST2, "request_purchase_cancellation", _request_id=U(), _pid=p1, _reason="x"))
    check("T14 staff cannot request cancellation of colleague's purchase", "not_your_record" in e, e)
    req = U(); ok(rpc(ST, "request_purchase_cancellation", _request_id=req, _pid=po, _reason="Entered twice"))
    check("Cancellation request leaves balance unchanged", bal(ST, sup) == 75.5)
    e = err(rpc(ST, "decide_purchase_cancellation", _request_id=req, _approve=True, _reason=None))
    check("Staff cannot approve cancellation", "not_allowed" in e, e)
    ok(rpc(OW, "decide_purchase_cancellation", _request_id=req, _approve=True, _reason=None))
    check("T10 approved cancellation removes 1.000 once (74.500)", bal(ST, sup) == 74.5)
    check("Cancelled purchase record preserved", get(OW, f"purchases?id=eq.{po}&select=status")[0]["status"] == "cancelled")
    p1line = get(OW, f"purchase_lines?purchase_id=eq.{p1}&select=id")[0]["id"]
    cid = U(); fix = {"effective_date": D(), "invoice_ref": "INV-1", "lines": [{"id": p1line, "item_id": item, "quantity": "10", "unit_price": "12.000", "stock_count": "2.5"}]}
    ok(rpc(ST, "correct_purchase", _correction_id=cid, _pid=p1, _p=fix, _reason="Price typo"))
    ok(rpc(ST, "correct_purchase", _correction_id=cid, _pid=p1, _p=fix, _reason="Price typo"))  # retry
    check("T10/T19 own correction within 48h applied once (+20 -> 94.500)", bal(ST, sup) == 94.5)
    c = get(OW, f"corrections?entity_id=eq.{p1}&select=before_data,after_data,corrected_by")
    check("T22 original values recoverable", len(c) == 1 and float(c[0]["before_data"]["total"]) == 100 and float(c[0]["after_data"]["total"]) == 120)
    n = get(OW, "notifications?kind=eq.purchase_corrected&select=params")
    check("T23 correction notifies owner", len(n) == 1)
    e = err(rpc(ST2, "correct_purchase", _correction_id=U(), _pid=p1, _p=fix, _reason="QB correction reason"))
    check("T14 staff cannot correct colleague's record", "not_your_record" in e, e)
    # 48h window
    old = (datetime.datetime.utcnow() - datetime.timedelta(hours=49)).isoformat() + "Z"
    admin("PATCH", f"/rest/v1/payments?id=eq.{pay}", json={"created_at": old})
    e = err(rpc(ST, "correct_payment", _correction_id=U(), _id=pay, _p={"amount": "41", "effective_date": D(), "reference": "CHQ-9"}, _reason="QB correction reason"))
    check("T20 staff cannot correct after 48 hours", "correction_window_closed" in e, e)
    ok(rpc(OW, "correct_payment", _correction_id=U(), _id=pay, _p={"amount": "41.000", "effective_date": D(), "reference": "CHQ-9"}, _reason="Bank slip"))
    c = get(OW, f"corrections?entity_id=eq.{pay}&select=before_data,corrected_by")
    check("T21 owner corrects older record with full history", bal(ST, sup) == 93.5 and float(c[0]["before_data"]["amount"]) == 40 and c[0]["corrected_by"] == o_id)
    ok(rpc(ST, "correct_return", _correction_id=U(), _id=ret, _p={"item_id": item, "quantity": "1", "total_value": "12.000", "effective_date": D(), "reason": "Spoiled"}, _reason="QB correction reason"))
    check("Return correction recalculates once (92.500)", bal(ST, sup) == 92.5)
    check("T23 return correction notifies owner", len(get(OW, "notifications?kind=eq.return_corrected&select=id")) == 1)

    # 11 allocation
    before_paid = sum(float(x["amount"]) for x in get(OW, f"payments?supplier_id=eq.{sup}&select=amount"))
    ok(rpc(OW, "set_payment_allocations", _payment_id=pay, _allocations=[{"purchase_id": p1, "amount": "30"}]))
    ok(rpc(OW, "set_payment_allocations", _payment_id=pay, _allocations=[{"purchase_id": p1, "amount": "41"}]))
    after_paid = sum(float(x["amount"]) for x in get(OW, f"payments?supplier_id=eq.{sup}&select=amount"))
    check("T11 allocation/reallocation leaves total paid and balance unchanged", before_paid == after_paid == 41 and bal(ST, sup) == 92.5)
    e = err(rpc(OW, "set_payment_allocations", _payment_id=pay, _allocations=[{"purchase_id": p1, "amount": "42"}]))
    check("Allocation above payment rejected", "allocation_exceeds" in e, e)
    e = err(rpc(ST, "set_payment_allocations", _payment_id=pay, _allocations=[]))
    check("Staff cannot allocate", "not_allowed" in e, e)

    # ledger
    led = ok(rpc(ST, "supplier_ledger", _sid=sup))
    check("Running ledger final balance equals supplier balance", led and float(led[-1]["balance"]) == 92.5)
    check("Ledger lists opening, purchases, payment, return, allocation",
          {"opening", "purchase", "payment", "return", "allocation"} <= {x["entry_type"] for x in led})

    # permissions
    check("T13 staff cannot read spending report", "not_allowed" in err(rpc(ST, "purchase_spending", _from=D(30), _to=D())))
    r = rpc(None, "supplier_balances")
    check("T17 unauthenticated cannot call ledger functions", r.status_code >= 400)
    anon = requests.get(f"{SB}/rest/v1/purchases?select=id", headers={"apikey": KEY}).json()
    check("T17 unauthenticated reads no purchases", not isinstance(anon, list) or anon == [])
    for tbl in ["purchases", "payments", "supplier_returns", "suppliers", "items", "purchase_lines", "payment_allocations", "corrections"]:
        h = {"apikey": KEY, "Authorization": "Bearer " + ST, "Content-Type": "application/json", "Prefer": "return=representation"}
        u = requests.patch(f"{SB}/rest/v1/{tbl}?id=not.is.null", headers=h, json={"created_by": s_id})
        d = requests.delete(f"{SB}/rest/v1/{tbl}?id=not.is.null", headers=h)
        check(f"T14/T15 staff cannot directly update/delete {tbl}", u.status_code >= 400 and d.status_code >= 400, f"{u.status_code} {d.status_code}")
    check("T18 staff cannot read others' cancellation requests", get(ST2, f"cancellation_requests?select=id") == [])
    check("Staff only see own notifications", get(ST2, "notifications?select=id") == [])

    # items
    e = err(rpc(ST, "update_item", _p={"id": item, "name": "QB Tomato X", "unit": "kg"}, _ack=[]))
    check("Staff cannot rename used item (needs approval)", "rename_needs_approval" in e, e)
    e = err(rpc(OW, "update_item", _p={"id": item, "name": "QB Tomatoes", "unit": "g"}, _ack=[]))
    check("Unit locked once used", "unit_locked" in e, e)
    e = err(rpc(OW, "delete_unused_item", _iid=item, _confirm_name="QB Tomatoes"))
    check("D6 used item cannot be deleted", "item_has_history" in e, e)
    tmp = U(); save(ST, "create_item", {"id": tmp, "name": "QB Unused", "unit": "kg"})
    ok(rpc(OW, "delete_unused_item", _iid=tmp, _confirm_name="QB Unused"))
    check("D6 unused item deleted by owner", get(OW, f"items?id=eq.{tmp}&select=id") == [])
    ok(rpc(OW, "bulk_update_items", _changes=[{"id": item2, "is_active": False}], _ack=[]))
    e = err(rpc(ST, "create_purchase", _p={"id": U(), "supplier_id": sup, "effective_date": D(),
        "lines": [{"item_id": item2, "quantity": "1", "unit_price": "1", "stock_count": "0"}]}, _ack=[]))
    check("Inactive item cannot be used in new purchase", "item_inactive" in e, e)
    e = err(rpc(ST, "bulk_update_items", _changes=[{"id": item, "is_active": False}], _ack=[]))
    check("Staff cannot bulk-edit", "not_allowed" in e, e)

    # supplier disable
    r = ok(rpc(OW, "set_supplier_status", _sid=sup, _active=False, _pending_decision=None, _ack=[]))
    check("Disabling supplier with balance warns with amount", r["status"] == "warnings" and float(r["warnings"][0]["balance"]) == 92.5)
    ok(rpc(OW, "set_supplier_status", _sid=sup, _active=False, _pending_decision=None, _ack=["outstanding_balance"]))
    e = err(rpc(ST, "create_payment", _p={"id": U(), "supplier_id": sup, "amount": "1", "effective_date": D()}, _ack=[]))
    bl = {x["supplier_id"]: float(x["balance"]) for x in ok(rpc(OW, "supplier_balances"))}
    check("Disabled supplier blocks new transactions but debt still counted", "supplier_unavailable" in e and bl.get(sup) == 92.5)

    # 16 disabled user
    admin("PATCH", f"/rest/v1/profiles?id=eq.{s2_id}", json={"is_active": False})
    e = err(rpc(ST2, "create_payment", _p={"id": U(), "supplier_id": psup, "amount": "1", "effective_date": D()}, _ack=[]))
    check("T16 disabled user's live session cannot record transactions", "not_allowed" in e, e)

TRACK = {}

def cleanup():
    """Deletes only records belonging to suppliers/items created by the synthetic staff accounts (never the owner's real data)."""
    ids = ",".join(created_users)
    # Captured audit lower bound, not a broad prefix/time guess.
    for row in admin("GET", f"/rest/v1/audit_log?id=gt.{TRACK.get('audit_start', 0)}&select=id,actor_id,summary,before_data,after_data").json():
        if row.get("actor_id") not in created_users + [TRACK.get("owner")] and "QB" not in str(row).upper(): continue
        admin("POST", "/rest/v1/audit_test_labels", json={"audit_id": row["id"], "test_run": "QB Phase B regression checks", "label": "TEST ACTIVITY — NOT A BUSINESS TRANSACTION"})
    if not ids: return
    sel = lambda path: [x["id"] for x in admin("GET", path).json()]
    inn = lambda xs: "in.(" + ",".join(xs) + ")"
    sups = sel(f"/rest/v1/suppliers?created_by=in.({ids})&select=id")
    items = sel(f"/rest/v1/items?created_by=in.({ids})&select=id")
    purch = sel(f"/rest/v1/purchases?supplier_id={inn(sups)}&select=id") if sups else []
    pays = sel(f"/rest/v1/payments?supplier_id={inn(sups)}&select=id") if sups else []
    rets = sel(f"/rest/v1/supplier_returns?supplier_id={inn(sups)}&select=id") if sups else []
    obs = sel(f"/rest/v1/opening_balances?supplier_id={inn(sups)}&select=id") if sups else []
    ents = sups + items + purch + pays + rets + obs
    steps = []
    if ents: steps += [f"/rest/v1/notifications?entity_id={inn(ents)}", f"/rest/v1/corrections?entity_id={inn(ents)}"]
    steps.append(f"/rest/v1/notifications?recipient_id=in.({ids})")
    if pays: steps.append(f"/rest/v1/payment_allocations?payment_id={inn(pays)}")
    if purch: steps += [f"/rest/v1/cancellation_requests?purchase_id={inn(purch)}", f"/rest/v1/purchase_lines?purchase_id={inn(purch)}"]
    if ents: steps.append(f"/rest/v1/attachments?entity_id={inn(ents)}")
    if sups: steps += [f"/rest/v1/purchases?supplier_id={inn(sups)}", f"/rest/v1/payments?supplier_id={inn(sups)}",
                       f"/rest/v1/supplier_returns?supplier_id={inn(sups)}", f"/rest/v1/balance_verifications?supplier_id={inn(sups)}",
                       f"/rest/v1/opening_balances?supplier_id={inn(sups)}"]
    if items: steps.append(f"/rest/v1/items?id={inn(items)}")
    if sups: steps.append(f"/rest/v1/suppliers?id={inn(sups)}")
    for path in steps:
        r = admin("DELETE", path)
        if r.status_code >= 300: print("cleanup error", path.split("?")[0], r.text[:200])
    for uid in created_users:
        admin("DELETE", f"/auth/v1/admin/users/{uid}")
    if TRACK.get("owner_token"):
        requests.post(SB + "/auth/v1/logout?scope=local", headers={"apikey": KEY, "Authorization": "Bearer " + TRACK["owner_token"]})

try:
    main()
except Exception as ex:
    import traceback; traceback.print_exc(); check("test run completed without crashing", False, str(ex))
finally:
    cleanup()
    left = admin("GET", "/rest/v1/profiles?username=like.qb*&select=id").json()
    leftsup = admin("GET", "/rest/v1/suppliers?name=ilike.qb*&select=id").json()
    print(f"cleanup: synthetic accounts left = {len(left)}, QB suppliers left = {len(leftsup)}")
    p = sum(1 for _, x in R if x); print(f"\n{p} passed, {len(R) - p} failed")
    sys.exit(0 if p == len(R) else 1)
