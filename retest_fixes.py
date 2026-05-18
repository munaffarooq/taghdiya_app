"""
Retest previously failing endpoints after fixes:
- Test A: Vendor Action ACCEPT (auto-dispatch)
- Test B: Vendor Action REJECT
- Test C: Partner Webhook (picked_up / delivered)
- Test D: AI Vision with fallback to text path
"""
import os, sys, json, uuid, requests, time
from typing import Optional, Dict

BASE = "https://approval-gateway.preview.emergentagent.com/api"
ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}

PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

results = []
def log(name, passed, detail=""):
    status = "PASS" if passed else "FAIL"
    print(f"[{status}] {name} -- {detail}")
    results.append((name, passed, detail))

def login(creds):
    r = requests.post(f"{BASE}/auth/login", json=creds, timeout=30)
    if r.status_code != 200:
        print(f"Login failed for {creds['email']}: {r.status_code} {r.text}")
        return None
    return r.json().get("access_token")

def auth(t): return {"Authorization": f"Bearer {t}"}

def create_order(customer_t) -> Optional[str]:
    # Find at least one product
    pr = requests.get(f"{BASE}/products", timeout=30)
    if pr.status_code != 200 or not pr.json():
        print("No products available")
        return None
    prod = pr.json()[0]
    payload = {
        "items": [{"product_id": prod["id"], "quantity": 2, "is_wholesale": False}],
        "payment_method": "cod",
        "delivery_address": "123 King Fahd Road, Riyadh",
        "phone": "+966500000001",
        "notes": "retest order",
        "city": "Riyadh",
        "country": "Saudi Arabia",
    }
    r = requests.post(f"{BASE}/orders", json=payload, headers=auth(customer_t), timeout=30)
    if r.status_code != 200:
        print(f"Order create failed {r.status_code}: {r.text}")
        return None
    return r.json()["order"]["id"]

def main():
    print(f"BASE = {BASE}\n")
    admin_t = login(ADMIN); vendor_t = login(VENDOR); customer_t = login(CUSTOMER)
    if not (admin_t and vendor_t and customer_t):
        print("Auth failed"); sys.exit(1)

    # ==================== Test A: Vendor accept => auto-dispatch ====================
    print("\n== Test A: Vendor Action ACCEPT (auto-dispatch) ==")
    oid_a = create_order(customer_t)
    log("A.create order with city=Riyadh", oid_a is not None, f"oid={oid_a}")
    if oid_a:
        # Verify city/country persisted
        my = requests.get(f"{BASE}/my/orders", headers=auth(customer_t), timeout=30).json()
        ordA = next((o for o in my if o["id"] == oid_a), None)
        log("A.order persists city/country",
            ordA is not None and ordA.get("city") == "Riyadh" and ordA.get("country") == "Saudi Arabia",
            f"city={ordA.get('city') if ordA else None} country={ordA.get('country') if ordA else None}")

        r = requests.post(f"{BASE}/orders/{oid_a}/vendor-action",
                          json={"action": "accept"}, headers=auth(vendor_t), timeout=30)
        ok = r.status_code == 200
        log("A.vendor-action accept HTTP 200", ok, f"status={r.status_code} body={r.text[:300]}")
        if ok:
            j = r.json()
            log("A.status=dispatched", j.get("status") == "dispatched", f"status={j.get('status')}")
            log("A.delivery_partner_id present", bool(j.get("delivery_partner_id")), f"id={j.get('delivery_partner_id')}")
            log("A.delivery_partner_name=Swift Riders MENA",
                j.get("delivery_partner_name") == "Swift Riders MENA",
                f"name={j.get('delivery_partner_name')}")
            # Check notification created for customer
            time.sleep(0.3)
            n = requests.get(f"{BASE}/notifications", headers=auth(customer_t), timeout=30)
            if n.status_code == 200:
                notifs = n.json()
                has_dispatch_notif = any(
                    "dispatched" in (x.get("body", "").lower())
                    or "swift" in (x.get("body", "").lower())
                    for x in notifs)
                log("A.customer notification created", has_dispatch_notif,
                    f"recent={[x.get('body') for x in notifs[:5]]}")
            else:
                log("A.notifications endpoint", False, f"{n.status_code}")
    dispatched_order_id = oid_a  # used by Test C

    # ==================== Test B: Vendor reject ====================
    print("\n== Test B: Vendor Action REJECT ==")
    oid_b = create_order(customer_t)
    log("B.create order", oid_b is not None, f"oid={oid_b}")
    if oid_b:
        r = requests.post(f"{BASE}/orders/{oid_b}/vendor-action",
                          json={"action": "reject", "reason": "Out of stock"},
                          headers=auth(vendor_t), timeout=30)
        ok = r.status_code == 200
        log("B.vendor-action reject HTTP 200", ok, f"status={r.status_code} body={r.text[:300]}")
        if ok:
            log("B.status=rejected", r.json().get("status") == "rejected", f"resp={r.json()}")
            time.sleep(0.3)
            n = requests.get(f"{BASE}/notifications", headers=auth(customer_t), timeout=30)
            if n.status_code == 200:
                notifs = n.json()
                has_reject = any("Out of stock" in x.get("body", "") or "reject" in x.get("title","").lower() for x in notifs)
                log("B.customer notification created", has_reject, f"recent={[x.get('body') for x in notifs[:5]]}")

    # ==================== Test C: Partner Webhook ====================
    print("\n== Test C: Partner Webhook ==")
    # Find Swift Riders partner id
    plist = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30)
    swift_id = None
    if plist.status_code == 200:
        for p in plist.json():
            if p.get("company_name") == "Swift Riders MENA":
                swift_id = p["id"]; break
    log("C.found Swift Riders partner", swift_id is not None, f"id={swift_id}")

    swift_key = None
    if swift_id:
        rk = requests.get(f"{BASE}/delivery/partners/{swift_id}/api-key", headers=auth(admin_t), timeout=30)
        ok = rk.status_code == 200
        if ok:
            swift_key = rk.json().get("api_key")
        log("C.get api_key", ok and bool(swift_key), f"status={rk.status_code} key_len={len(swift_key) if swift_key else 0}")

    if swift_key and dispatched_order_id:
        # picked_up
        r = requests.post(f"{BASE}/delivery/webhook/status", json={
            "api_key": swift_key,
            "order_id": dispatched_order_id,
            "status": "picked_up",
            "driver_name": "Ahmed",
            "driver_phone": "+966555000000",
            "eta_minutes": 20
        }, timeout=30)
        log("C.webhook picked_up HTTP 200", r.status_code == 200, f"status={r.status_code} body={r.text[:300]}")
        if r.status_code == 200:
            # verify order updated
            my = requests.get(f"{BASE}/my/orders", headers=auth(customer_t), timeout=30).json()
            o = next((x for x in my if x["id"] == dispatched_order_id), None)
            log("C.order status=picked_up",
                o and o.get("status") == "picked_up",
                f"status={o.get('status') if o else None} driver={o.get('driver_name') if o else None}")
            # verify notification
            n = requests.get(f"{BASE}/notifications", headers=auth(customer_t), timeout=30).json()
            has = any("picked_up" in x.get("body","").lower() for x in n)
            log("C.notification for picked_up", has, f"recent_bodies={[x.get('body') for x in n[:5]]}")

        # delivered
        # get partner total_deliveries before
        before = 0
        plist2 = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30).json()
        before = next((p.get("total_deliveries", 0) for p in plist2 if p["id"] == swift_id), 0)

        r2 = requests.post(f"{BASE}/delivery/webhook/status", json={
            "api_key": swift_key,
            "order_id": dispatched_order_id,
            "status": "delivered",
            "driver_name": "Ahmed",
            "driver_phone": "+966555000000"
        }, timeout=30)
        log("C.webhook delivered HTTP 200", r2.status_code == 200, f"status={r2.status_code} body={r2.text[:300]}")
        if r2.status_code == 200:
            my = requests.get(f"{BASE}/my/orders", headers=auth(customer_t), timeout=30).json()
            o = next((x for x in my if x["id"] == dispatched_order_id), None)
            log("C.order status=delivered", o and o.get("status") == "delivered", f"status={o.get('status') if o else None}")
            plist3 = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30).json()
            after = next((p.get("total_deliveries", 0) for p in plist3 if p["id"] == swift_id), 0)
            log("C.partner.total_deliveries incremented", after == before + 1, f"before={before} after={after}")

    # ==================== Test D: AI Vision with fallback ====================
    print("\n== Test D: AI Vision (with fallback) ==")
    r = requests.post(f"{BASE}/ai/analyze-nutrition", json={
        "image_base64": PNG_1X1
    }, headers=auth(customer_t), timeout=120)
    ok = r.status_code == 200
    log("D.analyze-nutrition with image HTTP 200", ok, f"status={r.status_code} body={r.text[:400]}")
    if ok:
        body = r.json()
        required = ["food_name", "calories", "protein_g", "carbs_g", "fat_g"]
        missing = [k for k in required if k not in body]
        log("D.response has required keys", len(missing) == 0, f"missing={missing} body={body}")

    # ========== Summary ==========
    print("\n" + "=" * 60)
    passed = sum(1 for _, p, _ in results if p)
    total = len(results)
    print(f"TOTAL: {passed}/{total} PASSED")
    print("=" * 60)
    for name, p, det in results:
        if not p:
            print(f"  FAIL: {name} -- {det}")

if __name__ == "__main__":
    main()
