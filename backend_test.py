"""
Backend test suite for Tayyib Platform.
Tests new features: Vendor Plans, Sponsored Ads, Delivery Commission/Earnings.
Plus regression tests for existing endpoints.
"""
import os
import sys
import json
import requests
from typing import Optional

BASE_URL = os.environ.get("BACKEND_URL", "https://approval-gateway.preview.emergentagent.com")
API = f"{BASE_URL}/api"

ADMIN_CRED = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR_CRED = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER_CRED = {"email": "customer@tayyib.com", "password": "Customer@2026"}
DELIVERY_CRED = {"email": "delivery@tayyib.com", "password": "Delivery@2026"}

results = []  # list of (name, passed:bool, detail)


def record(name, passed, detail=""):
    icon = "PASS" if passed else "FAIL"
    print(f"[{icon}] {name}  {detail}")
    results.append((name, passed, detail))


def login(cred):
    r = requests.post(f"{API}/auth/login", json=cred, timeout=15)
    if r.status_code != 200:
        return None, r
    return r.json(), r


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def main():
    # ---------- 1) Login regression ----------
    admin_data, r = login(ADMIN_CRED)
    record("Auth login admin", r.status_code == 200 and admin_data and admin_data.get("user", {}).get("role") == "admin",
           f"status={r.status_code}")
    if not admin_data:
        print("FATAL: cannot login admin. Aborting.")
        return
    admin_token = admin_data["access_token"]

    vendor_data, r = login(VENDOR_CRED)
    record("Auth login vendor", r.status_code == 200 and vendor_data and vendor_data.get("user", {}).get("role") == "vendor",
           f"status={r.status_code}")
    vendor_token = vendor_data["access_token"] if vendor_data else None

    delivery_data, r = login(DELIVERY_CRED)
    record("Auth login delivery", r.status_code == 200 and delivery_data and delivery_data.get("user", {}).get("role") == "delivery",
           f"status={r.status_code}")
    delivery_token = delivery_data["access_token"] if delivery_data else None

    customer_data, r = login(CUSTOMER_CRED)
    record("Auth login customer", r.status_code == 200 and customer_data,
           f"status={r.status_code}")

    # ---------- 2) Vendor Plans listing ----------
    r = requests.get(f"{API}/vendor-plans", timeout=15)
    plans = r.json() if r.status_code == 200 else []
    record("GET /vendor-plans returns 4 plans",
           r.status_code == 200 and isinstance(plans, list) and len(plans) == 4,
           f"status={r.status_code}, count={len(plans) if isinstance(plans, list) else 'N/A'}")

    tiers_found = {p.get("tier"): p for p in plans} if isinstance(plans, list) else {}
    expected_tiers = {"starter", "growth", "premium", "enterprise"}
    record("Vendor plans cover 4 tiers (starter/growth/premium/enterprise)",
           set(tiers_found.keys()) == expected_tiers,
           f"tiers={list(tiers_found.keys())}")

    # Verify required fields and price/frequency mapping
    required_fields = ["id", "name", "name_ar", "tier", "price", "frequency",
                       "max_products", "max_ads", "featured_listing", "features", "features_ar"]
    missing = []
    for p in plans:
        for f in required_fields:
            if f not in p:
                missing.append(f"{p.get('tier', '?')}.{f}")
    record("Vendor plans contain all required fields", len(missing) == 0,
           f"missing={missing[:5]}")

    # Validate price+frequency for each tier
    expected = {
        "starter": (1.99, "daily"),
        "growth": (9.99, "weekly"),
        "premium": (29.99, "monthly"),
        "enterprise": (299.99, "yearly"),
    }
    bad = []
    for tier, (price, freq) in expected.items():
        p = tiers_found.get(tier)
        if not p:
            bad.append(f"{tier}:missing")
            continue
        if abs(p.get("price", 0) - price) > 0.01 or p.get("frequency") != freq:
            bad.append(f"{tier}: got price={p.get('price')} freq={p.get('frequency')}")
    record("Vendor plan prices & frequencies match spec", len(bad) == 0, str(bad))

    # ---------- 3) Vendor subscribe ----------
    premium_plan_id = tiers_found.get("premium", {}).get("id")
    if vendor_token and premium_plan_id:
        r = requests.post(f"{API}/vendor-plans/subscribe",
                          json={"plan_id": premium_plan_id, "payment_method": "online"},
                          headers=auth_header(vendor_token), timeout=15)
        sub_data = r.json() if r.status_code == 200 else {}
        record("POST /vendor-plans/subscribe (vendor → premium)",
               r.status_code == 200 and sub_data.get("status") == "active" and sub_data.get("expires_at"),
               f"status={r.status_code}, expires_at={sub_data.get('expires_at')}, tier={sub_data.get('tier')}")
        vendor_sub_id = sub_data.get("id")

        # Verify expires_at is ~30 days out (monthly)
        if sub_data.get("expires_at") and sub_data.get("started_at"):
            from datetime import datetime
            exp = datetime.fromisoformat(sub_data["expires_at"].replace("Z", "+00:00"))
            start = datetime.fromisoformat(sub_data["started_at"].replace("Z", "+00:00"))
            diff = (exp - start).days
            record("Premium subscription expires_at is ~30 days", 29 <= diff <= 31, f"diff_days={diff}")
        else:
            record("Premium subscription expires_at present", False, "missing started_at/expires_at")
    else:
        record("POST /vendor-plans/subscribe", False, "no token or no premium plan id")
        vendor_sub_id = None

    # ---------- 4) my vendor plans ----------
    if vendor_token:
        r = requests.get(f"{API}/vendor-plans/my", headers=auth_header(vendor_token), timeout=15)
        my_subs = r.json() if r.status_code == 200 else []
        record("GET /vendor-plans/my returns vendor's subs",
               r.status_code == 200 and isinstance(my_subs, list) and len(my_subs) >= 1,
               f"status={r.status_code}, count={len(my_subs) if isinstance(my_subs, list) else 'N/A'}")

    # ---------- 5) Sponsored Ads featured ----------
    r = requests.get(f"{API}/ads/featured", params={"placement": "home_featured"}, timeout=15)
    ads_featured = r.json() if r.status_code == 200 else []
    record("GET /ads/featured?placement=home_featured returns 2 ads",
           r.status_code == 200 and isinstance(ads_featured, list) and len(ads_featured) == 2,
           f"status={r.status_code}, count={len(ads_featured) if isinstance(ads_featured, list) else 'N/A'}")

    # Verify priority sort (descending)
    priorities = [a.get("priority", 0) for a in ads_featured]
    record("home_featured ads sorted by priority desc",
           priorities == sorted(priorities, reverse=True),
           f"priorities={priorities}")

    r = requests.get(f"{API}/ads/featured", params={"placement": "home_hero"}, timeout=15)
    ads_hero = r.json() if r.status_code == 200 else []
    record("GET /ads/featured?placement=home_hero returns 1 ad",
           r.status_code == 200 and isinstance(ads_hero, list) and len(ads_hero) == 1,
           f"status={r.status_code}, count={len(ads_hero) if isinstance(ads_hero, list) else 'N/A'}")

    # ---------- 6) Create ad as vendor (vendor now has premium plan, max_ads=5) ----------
    # Need vendor_id (one of seeded vendors owned by vendor user)
    vendor_id = None
    if vendor_token:
        r = requests.get(f"{API}/my/vendors", headers=auth_header(vendor_token), timeout=15)
        my_vs = r.json() if r.status_code == 200 else []
        if isinstance(my_vs, list) and my_vs:
            vendor_id = my_vs[0]["id"]
    
    new_ad_id = None
    if vendor_token and vendor_id:
        payload = {
            "vendor_id": vendor_id,
            "target_type": "vendor",
            "target_id": vendor_id,
            "title": "Test ad — Premium Vendor",
            "title_ar": "إعلان تجريبي",
            "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800",
            "placement": "home_featured",
            "budget": 50.0,
            "daily_budget": 5.0,
            "cost_per_click": 0.5,
            "duration_days": 7,
        }
        r = requests.post(f"{API}/ads", json=payload, headers=auth_header(vendor_token), timeout=15)
        ad_data = r.json() if r.status_code == 200 else {}
        record("POST /ads with premium vendor succeeds",
               r.status_code == 200 and ad_data.get("status") == "active",
               f"status={r.status_code}, resp={str(ad_data)[:150]}")
        new_ad_id = ad_data.get("id")
    else:
        record("POST /ads vendor setup", False, f"vendor_token={bool(vendor_token)}, vendor_id={vendor_id}")

    # ---------- 7) Click increments + pause ----------
    if new_ad_id:
        r = requests.post(f"{API}/ads/{new_ad_id}/click", timeout=15)
        record("POST /ads/{id}/click works", r.status_code == 200 and r.json().get("success") is True,
               f"status={r.status_code}")

        # Verify clicks incremented
        r2 = requests.get(f"{API}/ads/my", headers=auth_header(vendor_token), timeout=15)
        my_ads = r2.json() if r2.status_code == 200 else []
        target = next((a for a in my_ads if a["id"] == new_ad_id), None)
        record("Ad clicks incremented & spent updated",
               bool(target) and target.get("clicks", 0) >= 1 and target.get("spent", 0) >= 0.5,
               f"clicks={target.get('clicks') if target else 'NA'}, spent={target.get('spent') if target else 'NA'}")

        r = requests.post(f"{API}/ads/{new_ad_id}/pause", headers=auth_header(vendor_token), timeout=15)
        record("POST /ads/{id}/pause as owner works",
               r.status_code == 200 and r.json().get("success") is True,
               f"status={r.status_code}")

    # ---------- 8) GET /ads/my ----------
    if vendor_token:
        r = requests.get(f"{API}/ads/my", headers=auth_header(vendor_token), timeout=15)
        my_ads = r.json() if r.status_code == 200 else []
        record("GET /ads/my returns list", r.status_code == 200 and isinstance(my_ads, list),
               f"status={r.status_code}, count={len(my_ads) if isinstance(my_ads, list) else 'N/A'}")

    # ---------- 9) POST /ads should return 402 for non-plan vendor ----------
    # Register a new vendor that has no plan
    import uuid as uuidlib
    fresh_email = f"vendor_test_{uuidlib.uuid4().hex[:8]}@tayyib.com"
    rr = requests.post(f"{API}/auth/register",
                       json={"email": fresh_email, "password": "Fresh@2026",
                             "full_name": "Test Fresh Vendor", "role": "vendor"},
                       timeout=15)
    if rr.status_code == 200:
        fresh_token = rr.json()["access_token"]
        # Create a vendor for them
        rv = requests.post(f"{API}/vendors",
                           json={"name": "Fresh Test Store", "type": "store"},
                           headers=auth_header(fresh_token), timeout=15)
        if rv.status_code == 200:
            fresh_vendor_id = rv.json()["id"]
            payload = {
                "vendor_id": fresh_vendor_id, "target_type": "vendor", "target_id": fresh_vendor_id,
                "title": "Should fail", "image_url": "https://x.com/y.png",
                "placement": "home_featured", "budget": 10.0, "duration_days": 3,
            }
            r = requests.post(f"{API}/ads", json=payload, headers=auth_header(fresh_token), timeout=15)
            record("POST /ads returns 402 for vendor without plan", r.status_code == 402,
                   f"status={r.status_code}, resp={r.text[:150]}")
        else:
            record("Setup: register fresh vendor & create store", False, f"create vendor status={rv.status_code}")
    else:
        record("Setup: register fresh vendor", False, f"status={rr.status_code}")

    # ---------- 10) Delivery commission settings ----------
    r = requests.get(f"{API}/delivery/settings", timeout=15)
    settings = r.json() if r.status_code == 200 else {}
    required = ["platform_fee_percent", "driver_commission_percent", "minimum_delivery_fee", "per_km_rate"]
    record("GET /delivery/settings returns all fields",
           r.status_code == 200 and all(k in settings for k in required),
           f"status={r.status_code}, fields={list(settings.keys())}")

    # PUT settings as admin
    new_settings = {
        "platform_fee_percent": 12.0,
        "driver_commission_percent": 80.0,
        "minimum_delivery_fee": 3.0,
        "per_km_rate": 0.6,
    }
    r = requests.put(f"{API}/delivery/settings", json=new_settings,
                     headers=auth_header(admin_token), timeout=15)
    record("PUT /delivery/settings as admin updates",
           r.status_code == 200 and r.json().get("platform_fee_percent") == 12.0,
           f"status={r.status_code}")

    # Verify GET returns updated
    r = requests.get(f"{API}/delivery/settings", timeout=15)
    s2 = r.json() if r.status_code == 200 else {}
    record("GET /delivery/settings reflects updated values",
           s2.get("driver_commission_percent") == 80.0,
           f"driver_commission_percent={s2.get('driver_commission_percent')}")

    # Restore defaults so we don't pollute
    requests.put(f"{API}/delivery/settings",
                 json={"platform_fee_percent": 15.0, "driver_commission_percent": 75.0,
                       "minimum_delivery_fee": 2.0, "per_km_rate": 0.5},
                 headers=auth_header(admin_token), timeout=15)

    # PUT as non-admin should fail
    if vendor_token:
        r = requests.put(f"{API}/delivery/settings", json=new_settings,
                         headers=auth_header(vendor_token), timeout=15)
        record("PUT /delivery/settings as vendor is forbidden", r.status_code == 403,
               f"status={r.status_code}")

    # ---------- 11) Delivery earnings ----------
    if delivery_token:
        r = requests.get(f"{API}/delivery/earnings", headers=auth_header(delivery_token), timeout=15)
        e = r.json() if r.status_code == 200 else {}
        required = ["total_deliveries", "total_earnings", "week_deliveries", "week_earnings", "commission_percent"]
        record("GET /delivery/earnings returns expected structure",
               r.status_code == 200 and all(k in e for k in required),
               f"status={r.status_code}, keys={list(e.keys())}")

    # ---------- 12) Regression tests ----------
    r = requests.get(f"{API}/vendors", timeout=15)
    v_list = r.json() if r.status_code == 200 else []
    record("GET /vendors returns seeded vendors",
           r.status_code == 200 and isinstance(v_list, list) and len(v_list) >= 4,
           f"status={r.status_code}, count={len(v_list) if isinstance(v_list, list) else 'N/A'}")

    r = requests.get(f"{API}/products", timeout=15)
    p_list = r.json() if r.status_code == 200 else []
    record("GET /products returns seeded products",
           r.status_code == 200 and isinstance(p_list, list) and len(p_list) >= 10,
           f"status={r.status_code}, count={len(p_list) if isinstance(p_list, list) else 'N/A'}")

    r = requests.get(f"{API}/recipes", timeout=15)
    rec_list = r.json() if r.status_code == 200 else []
    record("GET /recipes returns recipes",
           r.status_code == 200 and isinstance(rec_list, list) and len(rec_list) >= 3,
           f"status={r.status_code}, count={len(rec_list) if isinstance(rec_list, list) else 'N/A'}")

    r = requests.get(f"{API}/subscriptions/plans", timeout=15)
    s_list = r.json() if r.status_code == 200 else []
    record("GET /subscriptions/plans returns 4 customer food boxes",
           r.status_code == 200 and isinstance(s_list, list) and len(s_list) == 4,
           f"status={r.status_code}, count={len(s_list) if isinstance(s_list, list) else 'N/A'}")

    r = requests.get(f"{API}/search", params={"q": "olive"}, timeout=15)
    search_data = r.json() if r.status_code == 200 else {}
    has_results = (
        isinstance(search_data, dict)
        and (len(search_data.get("products", [])) > 0 or len(search_data.get("vendors", [])) > 0
             or len(search_data.get("recipes", [])) > 0)
    )
    record("GET /search?q=olive returns relevant results",
           r.status_code == 200 and has_results,
           f"status={r.status_code}, products={len(search_data.get('products', []))} vendors={len(search_data.get('vendors', []))} recipes={len(search_data.get('recipes', []))}")

    r = requests.get(f"{API}/posts", timeout=15)
    posts = r.json() if r.status_code == 200 else []
    record("GET /posts returns community posts",
           r.status_code == 200 and isinstance(posts, list) and len(posts) >= 3,
           f"status={r.status_code}, count={len(posts) if isinstance(posts, list) else 'N/A'}")

    # ---------- 13) Cancel vendor subscription ----------
    if vendor_token and vendor_sub_id:
        r = requests.post(f"{API}/vendor-plans/{vendor_sub_id}/cancel",
                          headers=auth_header(vendor_token), timeout=15)
        record("POST /vendor-plans/{sid}/cancel marks cancelled",
               r.status_code == 200 and r.json().get("success") is True,
               f"status={r.status_code}")

    # ---------- Summary ----------
    print("\n" + "=" * 70)
    passed = sum(1 for _, p, _ in results if p)
    failed = sum(1 for _, p, _ in results if not p)
    print(f"TOTAL: {passed} passed, {failed} failed (of {len(results)})")
    print("=" * 70)
    if failed:
        print("\nFailed tests:")
        for name, p, det in results:
            if not p:
                print(f"  - {name}: {det}")
    return failed == 0


if __name__ == "__main__":
    ok = main()
    sys.exit(0 if ok else 1)
