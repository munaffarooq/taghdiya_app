"""
Backend tests for newly added Tayyib platform features.
Targets the public preview URL via EXPO_PUBLIC_BACKEND_URL + /api.
"""
import os
import sys
import json
import time
import uuid
import requests
from typing import Dict, Any, Optional

BASE = "https://approval-gateway.preview.emergentagent.com/api"

ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}

PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

results = []  # (name, passed, detail)

def log(name: str, passed: bool, detail: str = ""):
    status = "PASS" if passed else "FAIL"
    print(f"[{status}] {name}  -- {detail}")
    results.append((name, passed, detail))

def login(creds: Dict[str, str]) -> Optional[str]:
    r = requests.post(f"{BASE}/auth/login", json=creds, timeout=30)
    if r.status_code != 200:
        return None
    return r.json().get("access_token")

def auth(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}"}

def main():
    print(f"BASE = {BASE}")

    admin_t = login(ADMIN)
    vendor_t = login(VENDOR)
    customer_t = login(CUSTOMER)
    log("auth login admin", admin_t is not None)
    log("auth login vendor", vendor_t is not None)
    log("auth login customer", customer_t is not None)
    if not (admin_t and vendor_t and customer_t):
        print("Auth failed - aborting"); return

    # 1) AI NUTRITION
    print("\n== 1) AI NUTRITION ==")
    r = requests.post(f"{BASE}/ai/analyze-nutrition",
                      headers=auth(customer_t),
                      json={"food_description": "Grilled chicken with rice", "quantity_grams": 200},
                      timeout=120)
    try:
        body = r.json()
    except Exception:
        body = r.text
    ok = (r.status_code == 200 and isinstance(body, dict) and
          all(k in body for k in ["food_name", "calories", "protein_g", "carbs_g", "fat_g", "quality_grade", "processing_level", "health_notes"]))
    log("AI nutrition: description-based", ok,
        f"status={r.status_code} keys={list(body.keys()) if isinstance(body, dict) else body}")

    r = requests.post(f"{BASE}/ai/analyze-nutrition", headers=auth(customer_t), json={}, timeout=30)
    log("AI nutrition: no input -> 400", r.status_code == 400, f"status={r.status_code} body={r.text[:200]}")

    r = requests.post(f"{BASE}/ai/analyze-nutrition",
                      headers=auth(customer_t),
                      json={"image_base64": PNG_1X1},
                      timeout=120)
    try:
        body2 = r.json()
    except Exception:
        body2 = r.text
    log("AI nutrition: image input", r.status_code == 200 and isinstance(body2, dict),
        f"status={r.status_code} body={str(body2)[:200]}")

    # 2) DELIVERY PARTNERSHIP
    print("\n== 2) DELIVERY PARTNERSHIP ==")
    apply_payload = {
        "company_name": f"Test Delivery Co {uuid.uuid4().hex[:6]}",
        "contact_person": "John Tester",
        "email": f"john+{uuid.uuid4().hex[:6]}@delivery.com",
        "phone": "+966555000",
        "country": "Saudi Arabia",
        "city": "Riyadh",
        "fleet_size": 10,
        "coverage_areas": "Riyadh, Jeddah",
    }
    r = requests.post(f"{BASE}/delivery/partner-apply", json=apply_payload, timeout=30)
    new_pid = r.json().get("id") if r.status_code == 200 else None
    log("Delivery partner-apply (no auth)", r.status_code == 200 and new_pid is not None,
        f"status={r.status_code} id={new_pid}")

    r = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30)
    plist = r.json() if r.status_code == 200 else []
    has_swift = any(p.get("company_name") == "Swift Riders MENA" and p.get("status") == "active" for p in plist)
    has_amman = any(p.get("company_name") == "Amman Express Delivery" and p.get("status") == "pending" for p in plist)
    has_new = any(p.get("id") == new_pid for p in plist) if new_pid else False
    log("GET partners list (admin) - has Swift active", has_swift, f"count={len(plist)}")
    log("GET partners list - has Amman pending", has_amman)
    log("GET partners list - includes new application", has_new)

    swift = next((p for p in plist if p.get("company_name") == "Swift Riders MENA"), None)
    amman = next((p for p in plist if p.get("company_name") == "Amman Express Delivery"), None)
    swift_pid = swift["id"] if swift else None

    if amman:
        # Reset Amman to pending first in case prior test runs activated it
        r = requests.put(f"{BASE}/delivery/partners/{amman['id']}",
                         headers=auth(admin_t),
                         json={"status": "active", "commission_percent": 10.0},
                         timeout=30)
        ok = r.status_code == 200
        body = r.json() if ok else r.text
        has_key = isinstance(body, dict) and bool(body.get("api_key")) and body.get("status") == "active"
        log("PUT activate partner generates api_key", ok and has_key,
            f"status={r.status_code} has_api_key={has_key} commission={body.get('commission_percent') if isinstance(body, dict) else '?'}")

        r = requests.get(f"{BASE}/delivery/partners/{amman['id']}/api-key", headers=auth(admin_t), timeout=30)
        key = r.json().get("api_key") if r.status_code == 200 else None
        log("GET partner api-key", r.status_code == 200 and bool(key), f"status={r.status_code}")

    swift_key = None
    if swift_pid:
        r = requests.get(f"{BASE}/delivery/partners/{swift_pid}/api-key", headers=auth(admin_t), timeout=30)
        if r.status_code == 200:
            swift_key = r.json().get("api_key")

    r = requests.get(f"{BASE}/delivery/auto-route?city=Riyadh", headers=auth(customer_t), timeout=30)
    j = r.json() if r.status_code == 200 else {}
    log("Auto-route Riyadh -> Swift Riders MENA",
        j.get("found") is True and j.get("partner_name") == "Swift Riders MENA",
        f"status={r.status_code} body={j}")

    r = requests.get(f"{BASE}/delivery/auto-route?city=Tokyo", headers=auth(customer_t), timeout=30)
    j2 = r.json() if r.status_code == 200 else {}
    log("Auto-route Tokyo -> found=false", r.status_code == 200 and j2.get("found") is False,
        f"status={r.status_code} body={j2}")

    # 3) ORDER WORKFLOW
    print("\n== 3) ORDER WORKFLOW ==")
    r = requests.get(f"{BASE}/products?limit=1", timeout=30)
    products = r.json() if r.status_code == 200 else []
    test_oid = None
    test_oid2 = None
    if products:
        pid = products[0]["id"]
        order_payload = {
            "items": [{"product_id": pid, "quantity": 1, "is_wholesale": False}],
            "payment_method": "cod",
            "delivery_address": "King Fahd Rd, Riyadh, KSA",
            "phone": "+966555111222",
            "notes": "Test order for vendor-action",
        }
        r = requests.post(f"{BASE}/orders", headers=auth(customer_t), json=order_payload, timeout=30)
        if r.status_code == 200:
            test_oid = r.json().get("order", {}).get("id")
        log("Create test order #1 as customer", test_oid is not None, f"status={r.status_code} oid={test_oid}")

        r = requests.post(f"{BASE}/orders", headers=auth(customer_t),
                          json={
                              "items": [{"product_id": pid, "quantity": 1, "is_wholesale": False}],
                              "payment_method": "cod",
                              "delivery_address": "addr",
                              "phone": "+9665550000",
                          }, timeout=30)
        if r.status_code == 200:
            test_oid2 = r.json().get("order", {}).get("id")
        log("Create test order #2 as customer", test_oid2 is not None, f"status={r.status_code}")
    else:
        log("Create test order", False, "no products found")

    if test_oid:
        r = requests.post(f"{BASE}/orders/{test_oid}/vendor-action",
                          headers=auth(vendor_t),
                          json={"action": "accept"},
                          timeout=30)
        try:
            body = r.json()
        except Exception:
            body = r.text
        status_val = body.get("status") if isinstance(body, dict) else None
        ok = r.status_code == 200 and status_val in ("accepted_by_vendor", "dispatched")
        log("Vendor accept order", ok,
            f"status={r.status_code} new_order_status={status_val} body={str(body)[:300]}")

    if test_oid2:
        r = requests.post(f"{BASE}/orders/{test_oid2}/vendor-action",
                          headers=auth(vendor_t),
                          json={"action": "reject", "reason": "Out of stock"},
                          timeout=30)
        try:
            body = r.json()
        except Exception:
            body = r.text
        ok = r.status_code == 200 and isinstance(body, dict) and body.get("status") == "rejected"
        log("Vendor reject order", ok, f"status={r.status_code} body={str(body)[:300]}")

    # 4) WEBHOOK
    print("\n== 4) PARTNER WEBHOOK ==")
    if swift_key and test_oid:
        r = requests.post(f"{BASE}/delivery/webhook/status",
                          json={"api_key": swift_key, "order_id": test_oid,
                                "status": "picked_up", "driver_name": "Ahmed",
                                "driver_phone": "+9665551234", "eta_minutes": 20},
                          timeout=30)
        log("Webhook picked_up (valid api_key)", r.status_code == 200, f"status={r.status_code} body={r.text[:300]}")

        r = requests.post(f"{BASE}/delivery/webhook/status",
                          json={"api_key": "INVALIDKEY", "order_id": test_oid,
                                "status": "picked_up"}, timeout=30)
        log("Webhook invalid api_key -> 401", r.status_code == 401, f"status={r.status_code}")

        r = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30)
        before = next((p.get("total_deliveries", 0) for p in r.json() if p.get("id") == swift_pid), 0)
        r = requests.post(f"{BASE}/delivery/webhook/status",
                          json={"api_key": swift_key, "order_id": test_oid,
                                "status": "delivered", "driver_name": "Ahmed"},
                          timeout=30)
        webhook_ok = r.status_code == 200
        r = requests.get(f"{BASE}/delivery/partners", headers=auth(admin_t), timeout=30)
        after = next((p.get("total_deliveries", 0) for p in r.json() if p.get("id") == swift_pid), 0)
        log("Webhook delivered increments total_deliveries", webhook_ok and after == before + 1,
            f"before={before} after={after}")
    else:
        log("Webhook tests", False, f"swift_key={bool(swift_key)} test_oid={bool(test_oid)}")

    # 5) VENDOR ANALYTICS
    print("\n== 5) VENDOR ANALYTICS ==")
    r = requests.get(f"{BASE}/vendor/analytics", headers=auth(vendor_t), timeout=30)
    try:
        j = r.json()
    except Exception:
        j = {}
    required = ["has_store", "total_sales", "total_orders", "total_products",
                "favorites_vendor", "favorites_products", "review_count", "rating",
                "ad_impressions", "ad_clicks", "top_products", "daily_sales_7d"]
    missing = [k for k in required if k not in j]
    daily_ok = isinstance(j.get("daily_sales_7d"), list) and len(j.get("daily_sales_7d", [])) == 7
    log("Vendor analytics returns expected keys",
        r.status_code == 200 and not missing and daily_ok,
        f"status={r.status_code} missing={missing} has_store={j.get('has_store')} daily_len={len(j.get('daily_sales_7d', [])) if isinstance(j.get('daily_sales_7d'), list) else 0}")

    # 6) BANKING
    print("\n== 6) BANKING SETTINGS ==")
    r = requests.get(f"{BASE}/admin/banking", headers=auth(admin_t), timeout=30)
    log("GET banking (admin)", r.status_code == 200, f"status={r.status_code}")

    r = requests.put(f"{BASE}/admin/banking",
                     headers=auth(admin_t),
                     json={"bank_name": "Test Bank",
                           "iban": "SA0380000000608010167519",
                           "stripe_secret_key": "sk_test_xxxxxxxxxxxxxxxx"},
                     timeout=30)
    log("PUT banking (admin)", r.status_code == 200, f"status={r.status_code} body={r.text[:200]}")

    r = requests.get(f"{BASE}/admin/banking", headers=auth(admin_t), timeout=30)
    if r.status_code == 200:
        b = r.json()
        plain_ok = b.get("bank_name") == "Test Bank" and b.get("iban") == "SA0380000000608010167519"
        raw = "sk_test_xxxxxxxxxxxxxxxx"
        masked = b.get("stripe_secret_key", "")
        mask_ok = masked != raw and ("•" in masked or "*" in masked) and masked.startswith("sk_t") and masked.endswith("xxxx")
        log("Banking GET: bank/iban plain, stripe masked", plain_ok and mask_ok,
            f"bank_name={b.get('bank_name')} iban={b.get('iban')} stripe='{masked}'")
    else:
        log("Banking GET after PUT", False, f"status={r.status_code}")

    r = requests.put(f"{BASE}/admin/banking", headers=auth(customer_t),
                     json={"bank_name": "X"}, timeout=30)
    log("PUT banking non-admin -> 403", r.status_code == 403, f"status={r.status_code}")

    # 7) REGRESSION
    print("\n== 7) REGRESSION ==")
    r = requests.get(f"{BASE}/vendor-plans", timeout=30)
    log("GET /vendor-plans", r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) >= 4,
        f"status={r.status_code} count={len(r.json()) if r.status_code == 200 else '?'}")

    r = requests.get(f"{BASE}/ads/featured?placement=home_featured", timeout=30)
    log("GET /ads/featured", r.status_code == 200 and isinstance(r.json(), list),
        f"status={r.status_code}")

    r = requests.get(f"{BASE}/delivery/settings", timeout=30)
    log("GET /delivery/settings", r.status_code == 200 and "platform_fee_percent" in r.json(),
        f"status={r.status_code}")

    r = requests.get(f"{BASE}/products?limit=5", timeout=30)
    log("GET /products", r.status_code == 200 and isinstance(r.json(), list),
        f"status={r.status_code}")

    r = requests.get(f"{BASE}/my/orders", headers=auth(customer_t), timeout=30)
    log("GET /my/orders", r.status_code == 200, f"status={r.status_code}")

    r = requests.get(f"{BASE}/auth/me", headers=auth(admin_t), timeout=30)
    log("GET /auth/me", r.status_code == 200, f"status={r.status_code}")

    # SUMMARY
    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f"\n===== {passed}/{total} tests passed =====")
    for n, ok, d in results:
        if not ok:
            print(f"FAIL: {n} :: {d}")

if __name__ == "__main__":
    main()
