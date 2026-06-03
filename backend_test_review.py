"""
Focused re-test for recent backend fixes/features:
1) Reviews owner-path bug fix (PUT/DELETE /api/reviews/{rid})
2) Delivery driver Cancel Order (POST /api/orders/{oid}/cancel)
3) Regression on other CRUD endpoints
"""
import os
import sys
import json
import uuid
import requests
from typing import Optional, Dict, Any

BASE = "https://approval-gateway.preview.emergentagent.com/api"

ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}
DELIVERY = {"email": "delivery@tayyib.com", "password": "Delivery@2026"}

results = []


def log(name: str, passed: bool, detail: str = ""):
    status = "PASS" if passed else "FAIL"
    print(f"[{status}] {name}  -- {detail}")
    results.append((name, passed, detail))


def login(creds):
    r = requests.post(f"{BASE}/auth/login", json=creds, timeout=30)
    if r.status_code != 200:
        print(f"!!! login failed for {creds['email']}: {r.status_code} {r.text[:200]}")
        return None
    return r.json().get("access_token")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def register_customer():
    """Create a fresh customer for 'different user' tests."""
    email = f"sara.test+{uuid.uuid4().hex[:8]}@example.com"
    payload = {
        "email": email,
        "password": "TestPass@2026",
        "full_name": "Sara Test",
        "role": "customer",
        "phone": "+966555000111",
    }
    r = requests.post(f"{BASE}/auth/register", json=payload, timeout=30)
    if r.status_code != 200:
        return None, None
    tok = r.json().get("access_token")
    return tok, email


def main():
    print(f"BASE = {BASE}\n")

    admin_t = login(ADMIN)
    vendor_t = login(VENDOR)
    customer_t = login(CUSTOMER)
    delivery_t = login(DELIVERY)
    log("login admin", admin_t is not None)
    log("login vendor", vendor_t is not None)
    log("login customer", customer_t is not None)
    log("login delivery", delivery_t is not None)
    if not (admin_t and vendor_t and customer_t and delivery_t):
        print("FATAL: login failed"); return

    # ===================================================================
    # PART 1: REVIEWS CRUD - owner-path bug fix
    # ===================================================================
    print("\n========== 1) REVIEWS CRUD (owner-path fix) ==========")

    # Get a vendor target_id (use seeded demo vendor)
    rv = requests.get(f"{BASE}/vendors", timeout=30)
    vendor_list = rv.json() if rv.status_code == 200 else []
    if not vendor_list:
        log("get vendors for review target", False, "no vendors")
        return
    target_vendor_id = vendor_list[0]["id"]
    print(f"target vendor: {vendor_list[0].get('name')} id={target_vendor_id}")

    # Need to make sure customer hasn't already reviewed this vendor.
    # If they have, delete via admin first.
    rlist = requests.get(f"{BASE}/reviews", params={"target_type": "vendor", "target_id": target_vendor_id}, timeout=30)
    existing = rlist.json() if rlist.status_code == 200 else []
    # who am I (customer)?
    me = requests.get(f"{BASE}/auth/me", headers=auth(customer_t), timeout=30).json()
    my_id = me.get("id")
    for rv2 in existing:
        if rv2.get("author_id") == my_id:
            # delete via admin
            requests.delete(f"{BASE}/reviews/{rv2['id']}", headers=auth(admin_t), timeout=30)

    # 1a) Customer creates review on vendor
    rev_payload = {
        "target_type": "vendor",
        "target_id": target_vendor_id,
        "rating": 4,
        "title": "Great vendor",
        "body": "Fresh produce, friendly staff",
    }
    r = requests.post(f"{BASE}/reviews", headers=auth(customer_t), json=rev_payload, timeout=30)
    rid = None
    if r.status_code == 200:
        rid = r.json().get("id")
    log("POST /reviews as customer", rid is not None,
        f"status={r.status_code} rid={rid} body={r.text[:200] if r.status_code != 200 else 'ok'}")
    if not rid:
        return

    # 1b) Owner PUT - should now succeed (was 403 before fix)
    r = requests.put(f"{BASE}/reviews/{rid}", headers=auth(customer_t),
                     json={"rating": 5, "comment": "Excellent! Updated review"}, timeout=30)
    put_ok = r.status_code == 200
    log("PUT /reviews/{rid} as OWNER (was 403, expect 200)", put_ok,
        f"status={r.status_code} body={r.text[:200]}")

    # Verify update persisted (look in raw doc; comment field is 'comment' in update; original schema uses 'body')
    rlist = requests.get(f"{BASE}/reviews",
                        params={"target_type": "vendor", "target_id": target_vendor_id}, timeout=30)
    found = None
    for rv2 in (rlist.json() or []):
        if rv2.get("id") == rid:
            found = rv2; break
    rating_ok = found and found.get("rating") == 5
    comment_persisted = found and found.get("comment") == "Excellent! Updated review"
    log("Review update persisted (rating=5)", bool(rating_ok),
        f"found_rating={found.get('rating') if found else None}")
    log("Review update persisted (comment field saved)", bool(comment_persisted),
        f"found_comment={found.get('comment') if found else None}")

    # 1c) DIFFERENT user (admin? no, different customer) - expect 403
    other_t, other_email = register_customer()
    if other_t:
        r = requests.put(f"{BASE}/reviews/{rid}", headers=auth(other_t),
                         json={"rating": 1, "comment": "Hijack"}, timeout=30)
        log("PUT /reviews/{rid} as OTHER user -> 403", r.status_code == 403,
            f"status={r.status_code}")
        r = requests.delete(f"{BASE}/reviews/{rid}", headers=auth(other_t), timeout=30)
        log("DELETE /reviews/{rid} as OTHER user -> 403", r.status_code == 403,
            f"status={r.status_code}")
    else:
        log("register other customer", False, "register failed")

    # 1d) Admin path still works -- update + then create a NEW review and let admin delete it
    r = requests.put(f"{BASE}/reviews/{rid}", headers=auth(admin_t),
                     json={"rating": 3, "comment": "Admin override"}, timeout=30)
    log("PUT /reviews/{rid} as ADMIN", r.status_code == 200, f"status={r.status_code}")

    # 1e) Owner DELETE - should succeed
    r = requests.delete(f"{BASE}/reviews/{rid}", headers=auth(customer_t), timeout=30)
    del_ok = r.status_code == 200
    log("DELETE /reviews/{rid} as OWNER (was 403, expect 200)", del_ok,
        f"status={r.status_code} body={r.text[:200]}")

    # Verify gone: re-list and ensure rid absent (GET /reviews returns a list, no single-review GET)
    rlist = requests.get(f"{BASE}/reviews",
                        params={"target_type": "vendor", "target_id": target_vendor_id}, timeout=30)
    absent = all(rv2.get("id") != rid for rv2 in (rlist.json() or []))
    log("Review absent after owner DELETE", absent)

    # 1f) Admin path delete (create fresh, delete with admin)
    rev_payload2 = {
        "target_type": "vendor", "target_id": target_vendor_id,
        "rating": 4, "title": "Round 2", "body": "second review"
    }
    r = requests.post(f"{BASE}/reviews", headers=auth(customer_t), json=rev_payload2, timeout=30)
    rid2 = r.json().get("id") if r.status_code == 200 else None
    if rid2:
        r = requests.delete(f"{BASE}/reviews/{rid2}", headers=auth(admin_t), timeout=30)
        log("DELETE /reviews/{rid} as ADMIN on customer's review", r.status_code == 200,
            f"status={r.status_code}")
    else:
        log("create second review for admin delete test", False, f"status={r.status_code} body={r.text[:200]}")

    # ===================================================================
    # PART 2: DELIVERY DRIVER CANCEL ORDER
    # ===================================================================
    print("\n========== 2) DELIVERY DRIVER CANCEL ORDER ==========")

    # Create an order as customer
    rp = requests.get(f"{BASE}/products?limit=1", timeout=30)
    products = rp.json() if rp.status_code == 200 else []
    if not products:
        log("get products for order", False, "no products"); return
    pid = products[0]["id"]

    order_payload = {
        "items": [{"product_id": pid, "quantity": 1, "is_wholesale": False}],
        "payment_method": "cod",
        "delivery_address": "King Fahd Rd, Riyadh, KSA",
        "phone": "+966555000444",
        "city": "Riyadh",
        "country": "Saudi Arabia",
        "notes": "Test - delivery cancel flow",
    }
    r = requests.post(f"{BASE}/orders", headers=auth(customer_t), json=order_payload, timeout=30)
    oid = None
    if r.status_code == 200:
        oid = r.json().get("order", {}).get("id")
    log("Create order as customer", oid is not None, f"status={r.status_code} oid={oid}")
    if not oid: return

    # Vendor accepts (auto-dispatch may set status=dispatched)
    r = requests.post(f"{BASE}/orders/{oid}/vendor-action",
                      headers=auth(vendor_t),
                      json={"action": "accept"}, timeout=30)
    body = r.json() if r.status_code == 200 else {}
    log("Vendor accepts order", r.status_code == 200,
        f"status={r.status_code} order_status={body.get('status') if isinstance(body, dict) else None}")

    # Delivery claims the order
    r = requests.post(f"{BASE}/delivery/claim/{oid}", headers=auth(delivery_t), timeout=30)
    claim_ok = r.status_code == 200
    log("Delivery claims order", claim_ok, f"status={r.status_code} body={r.text[:200]}")

    if not claim_ok:
        # try without vendor accept needed? The endpoint requires status="new" + no assignee.
        # Print order state for debug.
        admin_orders = requests.get(f"{BASE}/admin/orders", headers=auth(admin_t), timeout=30).json()
        ours = next((o for o in admin_orders if o.get("id") == oid), None)
        print(f"   DEBUG order state: status={ours.get('status') if ours else '?'} assignee={ours.get('delivery_assignee') if ours else '?'}")

    # Get delivery user id for verification
    me_d = requests.get(f"{BASE}/auth/me", headers=auth(delivery_t), timeout=30).json()
    delivery_id = me_d.get("id")

    # 2a) Delivery driver cancels their own assigned order
    r = requests.post(f"{BASE}/orders/{oid}/cancel",
                      headers=auth(delivery_t),
                      json={"reason": "Driver unavailable"}, timeout=30)
    cancel_ok = r.status_code == 200
    log("POST /orders/{oid}/cancel as assigned delivery -> 200", cancel_ok,
        f"status={r.status_code} body={r.text[:300]}")

    # Verify order persisted with cancel reason + role
    admin_orders = requests.get(f"{BASE}/admin/orders", headers=auth(admin_t), timeout=30).json()
    ours = next((o for o in admin_orders if o.get("id") == oid), None)
    if ours:
        log("Order status=cancelled after delivery cancel", ours.get("status") == "cancelled",
            f"status={ours.get('status')}")
        log("cancel_reason persisted", ours.get("cancel_reason") == "Driver unavailable",
            f"reason={ours.get('cancel_reason')}")
        log("cancelled_by_role=delivery", ours.get("cancelled_by_role") == "delivery",
            f"role={ours.get('cancelled_by_role')}")
    else:
        log("Order lookup after cancel", False, "order not found")

    # 2b) Notification for customer
    # We have no explicit endpoint to list notifications by user from admin context;
    # check the customer-facing /notifications endpoint.
    rn = requests.get(f"{BASE}/notifications", headers=auth(customer_t), timeout=30)
    if rn.status_code == 200:
        notifs = rn.json() or []
        cancel_notif = next((n for n in notifs if "Cancelled" in (n.get("title") or "") and "Driver unavailable" in (n.get("body") or "")), None)
        log("Customer notified of cancellation", cancel_notif is not None,
            f"found_notif={'yes' if cancel_notif else 'no'}; n_count={len(notifs)}")
    else:
        log("GET /notifications", False, f"status={rn.status_code}")

    # 2c) DIFFERENT customer (not order owner, not assigned driver) -> 403
    # Create a fresh order, then attempt cancel as some other customer (using other_t from earlier).
    r = requests.post(f"{BASE}/orders", headers=auth(customer_t), json=order_payload, timeout=30)
    oid_b = r.json().get("order", {}).get("id") if r.status_code == 200 else None
    if oid_b and other_t:
        r = requests.post(f"{BASE}/orders/{oid_b}/cancel",
                          headers=auth(other_t),
                          json={"reason": "Hijack"}, timeout=30)
        log("POST /orders/{oid}/cancel as different (non-owner) customer -> 403",
            r.status_code == 403, f"status={r.status_code} body={r.text[:200]}")
    else:
        log("create order B for 403 test", oid_b is not None, f"oid_b={oid_b}")

    # 2d) Admin can cancel any order
    if oid_b:
        r = requests.post(f"{BASE}/orders/{oid_b}/cancel",
                          headers=auth(admin_t),
                          json={"reason": "Admin override"}, timeout=30)
        log("POST /orders/{oid}/cancel as ADMIN -> 200", r.status_code == 200,
            f"status={r.status_code} body={r.text[:200]}")

    # ===================================================================
    # PART 3: REGRESSION — OTHER CRUD
    # ===================================================================
    print("\n========== 3) REGRESSION - OTHER CRUD ==========")

    # 3a) GET /api/platform/contact (public)
    r = requests.get(f"{BASE}/platform/contact", timeout=30)
    pc = r.json() if r.status_code == 200 else {}
    keys_needed = ["phone", "whatsapp", "email"]
    ok = r.status_code == 200 and all(k in pc for k in keys_needed)
    log("GET /platform/contact (public)", ok, f"status={r.status_code} keys={list(pc.keys())[:8]}")

    # 3b) PUT /api/admin/platform/contact
    new_phone = f"+9665550{uuid.uuid4().hex[:5]}"
    payload = dict(pc)
    payload["phone"] = new_phone
    r = requests.put(f"{BASE}/admin/platform/contact", headers=auth(admin_t), json=payload, timeout=30)
    log("PUT /admin/platform/contact (admin)", r.status_code == 200, f"status={r.status_code}")
    # Verify
    rget = requests.get(f"{BASE}/platform/contact", timeout=30)
    log("Contact phone persisted", rget.json().get("phone") == new_phone,
        f"got={rget.json().get('phone')}")

    # 3c) PUT/DELETE /admin/users/{uid} - use a throwaway user
    tok_temp, email_temp = register_customer()
    rme = requests.get(f"{BASE}/auth/me", headers=auth(tok_temp), timeout=30) if tok_temp else None
    uid_temp = rme.json().get("id") if rme and rme.status_code == 200 else None
    if uid_temp:
        r = requests.put(f"{BASE}/admin/users/{uid_temp}", headers=auth(admin_t),
                         json={"full_name": "Updated Name", "phone": "+966500111222"}, timeout=30)
        log("PUT /admin/users/{uid}", r.status_code == 200, f"status={r.status_code}")
        r = requests.delete(f"{BASE}/admin/users/{uid_temp}", headers=auth(admin_t), timeout=30)
        log("DELETE /admin/users/{uid}", r.status_code == 200, f"status={r.status_code}")
        r = requests.get(f"{BASE}/admin/users/{uid_temp}", headers=auth(admin_t), timeout=30)
        log("GET deleted user -> 404", r.status_code == 404, f"status={r.status_code}")
    else:
        log("temp user for admin user CRUD", False, "could not register")

    # 3d) PUT /admin/vendors/{vid} + cascade delete - we won't delete the demo vendor (other tests rely on it).
    # Instead, create a new vendor (admin acting as a vendor account is messy; just create via API as vendor user
    # who registered fresh)
    # Simpler approach: just PUT update on existing vendor (and revert), and verify DELETE works by creating
    # a vendor via admin? No clear "admin create vendor" route. Skip DELETE cascade to avoid breaking other tests,
    # but do PUT.
    if vendor_list:
        vid = vendor_list[0]["id"]
        original_name = vendor_list[0].get("name")
        r = requests.put(f"{BASE}/admin/vendors/{vid}", headers=auth(admin_t),
                         json={"verified": True}, timeout=30)
        log("PUT /admin/vendors/{vid}", r.status_code == 200, f"status={r.status_code}")

    # 3e) PUT /admin/orders/{oid}/status (use the already-cancelled oid)
    r = requests.put(f"{BASE}/admin/orders/{oid}/status", headers=auth(admin_t),
                     json={"status": "accepted", "note": "admin override note"}, timeout=30)
    log("PUT /admin/orders/{oid}/status (admin)", r.status_code == 200, f"status={r.status_code}")

    # 3f) DELETE /admin/orders/{oid}
    r = requests.delete(f"{BASE}/admin/orders/{oid}", headers=auth(admin_t), timeout=30)
    log("DELETE /admin/orders/{oid} (admin)", r.status_code == 200, f"status={r.status_code}")

    # 3g) Re-seed ads (since prior tests may have deleted)
    print("\n  --- Ensuring ads exist for PUT/DELETE tests ---")
    rads = requests.get(f"{BASE}/ads/featured?placement=home_featured", timeout=30)
    ads_list = rads.json() if rads.status_code == 200 else []
    if not ads_list:
        rads_all = requests.get(f"{BASE}/ads/my", headers=auth(vendor_t), timeout=30)
        ads_list = rads_all.json() if rads_all.status_code == 200 else []
    test_ad_id = None
    if ads_list:
        test_ad_id = ads_list[0].get("id")
        print(f"   using existing ad id={test_ad_id}")
    else:
        # Create a new ad as vendor (vendor must have an active premium plan).
        # We try creating one — if 402 (needs subscription), subscribe first.
        # Find premium plan id.
        plans = requests.get(f"{BASE}/vendor-plans", timeout=30).json()
        premium = next((p for p in plans if p.get("tier") == "premium"), None)
        if premium:
            sub = requests.post(f"{BASE}/vendor-plans/subscribe", headers=auth(vendor_t),
                                json={"plan_id": premium["id"]}, timeout=30)
            print(f"   subscribed vendor to premium: status={sub.status_code}")
        ad_payload = {
            "title": "Fresh Farm Sale",
            "title_ar": "تخفيضات المزرعة",
            "image_url": "https://example.com/ad.jpg",
            "placement": "home_featured",
            "budget": 50.0,
            "priority": 5,
        }
        rcre = requests.post(f"{BASE}/ads", headers=auth(vendor_t), json=ad_payload, timeout=30)
        if rcre.status_code == 200:
            test_ad_id = rcre.json().get("id")
            print(f"   created new ad id={test_ad_id}")
        else:
            print(f"   ad create failed: {rcre.status_code} {rcre.text[:200]}")

    # 3h) PUT /api/ads/{aid} (admin)
    if test_ad_id:
        r = requests.put(f"{BASE}/ads/{test_ad_id}", headers=auth(admin_t),
                         json={"title": "Updated Ad Title", "budget": 100.0, "status": "active"}, timeout=30)
        log("PUT /ads/{aid} (admin)", r.status_code == 200, f"status={r.status_code} body={r.text[:200]}")

        # 3i) DELETE /api/ads/{aid} (admin)
        r = requests.delete(f"{BASE}/ads/{test_ad_id}", headers=auth(admin_t), timeout=30)
        log("DELETE /ads/{aid} (admin)", r.status_code == 200, f"status={r.status_code}")
        r = requests.delete(f"{BASE}/ads/{test_ad_id}", headers=auth(admin_t), timeout=30)
        log("DELETE /ads/{aid} again -> 404", r.status_code == 404, f"status={r.status_code}")
    else:
        log("Have an ad for PUT/DELETE", False, "no ad available — skipped")

    # 3j) DELETE /delivery/partners/{pid} (admin) - create a partner first via apply, then delete
    apply_payload = {
        "company_name": f"Throwaway Delivery {uuid.uuid4().hex[:6]}",
        "contact_person": "Test Contact",
        "email": f"throwaway+{uuid.uuid4().hex[:6]}@d.com",
        "phone": "+966555900",
        "country": "Saudi Arabia",
        "city": "Riyadh",
        "fleet_size": 5,
        "coverage_areas": "Riyadh",
    }
    r = requests.post(f"{BASE}/delivery/partner-apply", json=apply_payload, timeout=30)
    throw_pid = r.json().get("id") if r.status_code == 200 else None
    if throw_pid:
        r = requests.delete(f"{BASE}/delivery/partners/{throw_pid}", headers=auth(admin_t), timeout=30)
        log("DELETE /delivery/partners/{pid} (admin)", r.status_code == 200, f"status={r.status_code}")
        # Verify partner not in list
        plist = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30).json()
        absent = all(p.get("id") != throw_pid for p in plist)
        log("Deleted partner absent from list", absent)
    else:
        log("Apply for throwaway partner", False)

    # ===================================================================
    # SUMMARY
    # ===================================================================
    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f"\n========== {passed}/{total} tests passed ==========")
    print("\nFAILURES:" if passed < total else "\nAll tests passed.")
    for n, ok, d in results:
        if not ok:
            print(f"  FAIL: {n} :: {d}")


if __name__ == "__main__":
    main()
