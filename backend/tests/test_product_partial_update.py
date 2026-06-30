"""Bug-fix regression tests for PUT /api/products/{pid} partial update.

Covers the admin/vendor edit flow where the previous implementation rejected
payloads missing `vendor_id` / `retail_price` with HTTP 422 (Pydantic).
Tests map to review_request items B1–B10.
"""
import time
import requests
import pytest
from conftest import API


# ---------- helpers ----------
def _list_products_admin(headers):
    r = requests.get(f"{API}/products?include_pending=true", headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()


def _get_product(pid, headers):
    # No public single-product endpoint? Fall back to filter from list.
    items = _list_products_admin(headers)
    for it in items:
        if it.get("id") == pid:
            return it
    return None


@pytest.fixture(scope="module")
def admin_h():
    from conftest import _login
    t = _login({"email": "admin@tayyib.com", "password": "Admin@2026"})
    return {"Authorization": f"Bearer {t}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def vendor_h():
    from conftest import _login
    t = _login({"email": "vendor@tayyib.com", "password": "Vendor@2026"})
    return {"Authorization": f"Bearer {t}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def customer_h():
    from conftest import _login
    t = _login({"email": "customer@tayyib.com", "password": "Customer@2026"})
    return {"Authorization": f"Bearer {t}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def target_product(admin_h):
    """Pick the first product available to admin and remember its original state for restore."""
    items = _list_products_admin(admin_h)
    assert items, "No products in DB to test against"
    p = items[0]
    yield p
    # Restore original values for the fields we touched (best-effort)
    restore = {
        "name": p.get("name"),
        "name_ar": p.get("name_ar") or "",
        "description": p.get("description") or "",
        "image_url": p.get("image_url") or "",
        "category": p.get("category") or "",
        "retail_price": p.get("retail_price") or 0,
        "wholesale_price": p.get("wholesale_price") or 0,
        "stock": p.get("stock") or 0,
        "calories_per_100g": p.get("calories_per_100g") or 0,
    }
    try:
        requests.put(f"{API}/products/{p['id']}", json=restore, headers=admin_h, timeout=30)
    except Exception:
        pass


# ---------- B1: image_url only update ----------
def test_B1_admin_update_image_only(admin_h, target_product):
    pid = target_product["id"]
    new_url = "https://example.com/new.jpg"
    r = requests.put(f"{API}/products/{pid}", json={"image_url": new_url}, headers=admin_h, timeout=30)
    assert r.status_code == 200, f"Expected 200, got {r.status_code}: {r.text}"
    body = r.json()
    assert body.get("image_url") == new_url
    # Persistence check
    again = _get_product(pid, admin_h)
    assert again["image_url"] == new_url


# ---------- B2: numeric string coercion ----------
def test_B2_string_numeric_coercion(admin_h, target_product):
    pid = target_product["id"]
    r = requests.put(f"{API}/products/{pid}", json={"retail_price": "99.5", "stock": "42"},
                     headers=admin_h, timeout=30)
    assert r.status_code == 200, r.text
    body = r.json()
    assert isinstance(body["retail_price"], float)
    assert body["retail_price"] == 99.5
    assert isinstance(body["stock"], int)
    assert body["stock"] == 42


# ---------- B3: legacy "calories" maps to calories_per_100g ----------
def test_B3_legacy_calories_field_mapping(admin_h, target_product):
    pid = target_product["id"]
    r = requests.put(f"{API}/products/{pid}", json={"calories": "180"}, headers=admin_h, timeout=30)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("calories_per_100g") == 180.0 or body.get("calories_per_100g") == 180
    # Ensure stray "calories" field NOT persisted (only mapped key)
    assert "calories" not in body or body.get("calories") in (None, "")


# ---------- B4: empty body → 400 ----------
def test_B4_empty_body_returns_400(admin_h, target_product):
    pid = target_product["id"]
    r = requests.put(f"{API}/products/{pid}", json={}, headers=admin_h, timeout=30)
    assert r.status_code == 400, f"Expected 400 got {r.status_code}: {r.text}"


# ---------- B5: vendor_id is NOT updatable (whitelist enforcement) ----------
def test_B5_vendor_id_not_updatable(admin_h, target_product):
    pid = target_product["id"]
    original_vendor = target_product["vendor_id"]
    r = requests.put(f"{API}/products/{pid}",
                     json={"vendor_id": "hacked-xxx", "image_url": "https://x.com/y.jpg"},
                     headers=admin_h, timeout=30)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["vendor_id"] == original_vendor, "vendor_id MUST NOT change"
    assert body["image_url"] == "https://x.com/y.jpg"


# ---------- B6: multi-field update ----------
def test_B6_multi_field_update(admin_h, target_product):
    pid = target_product["id"]
    payload = {"name": "Edited Name", "category": "fruit", "name_ar": "اسم محدث"}
    r = requests.put(f"{API}/products/{pid}", json=payload, headers=admin_h, timeout=30)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["name"] == "Edited Name"
    assert body["category"] == "fruit"
    assert body["name_ar"] == "اسم محدث"


# ---------- B7: vendor edit triggers re-approval + admin notification ----------
def test_B7_vendor_edit_marks_pending_and_notifies(admin_h, vendor_h):
    # Find a product owned by vendor@tayyib.com
    items = _list_products_admin(admin_h)
    vresp = requests.get(f"{API}/my/vendors", headers=vendor_h, timeout=30)
    if vresp.status_code != 200:
        pytest.skip(f"Cannot resolve vendor record: {vresp.status_code}")
    vendors_list = vresp.json()
    if not vendors_list:
        pytest.skip("Vendor has no vendor records")
    vendor_ids = [v["id"] for v in vendors_list]
    my_products = [p for p in items if p.get("vendor_id") in vendor_ids]
    if not my_products:
        pytest.skip("Vendor has no products to edit")
    pid = my_products[0]["id"]

    # Pre: get notif count for admin
    pre_notifs = requests.get(f"{API}/notifications", headers=admin_h, timeout=30)
    pre_count = 0
    if pre_notifs.status_code == 200:
        pre_count = sum(1 for n in pre_notifs.json()
                        if n.get("type") == "product_pending_approval"
                        and n.get("data", {}).get("product_id") == pid)

    r = requests.put(f"{API}/products/{pid}", json={"name": "New name TEST"}, headers=vendor_h, timeout=30)
    assert r.status_code == 200, f"vendor edit failed: {r.status_code} {r.text}"
    body = r.json()
    assert body.get("approval_status") == "pending", f"expected pending got {body.get('approval_status')}"

    # Notification check
    time.sleep(0.5)
    post_notifs = requests.get(f"{API}/notifications", headers=admin_h, timeout=30)
    if post_notifs.status_code == 200:
        post_count = sum(1 for n in post_notifs.json()
                         if n.get("type") == "product_pending_approval"
                         and n.get("data", {}).get("product_id") == pid)
        assert post_count > pre_count, "no new product_pending_approval notification was created"


# ---------- B8: customer forbidden ----------
def test_B8_customer_put_forbidden(customer_h, target_product):
    pid = target_product["id"]
    r = requests.put(f"{API}/products/{pid}", json={"name": "hack"}, headers=customer_h, timeout=30)
    assert r.status_code == 403, f"Expected 403 got {r.status_code}: {r.text}"


# ---------- B9: non-existent id → 404 ----------
def test_B9_nonexistent_product_404(admin_h):
    r = requests.put(f"{API}/products/this-id-does-not-exist-xyz",
                     json={"name": "x"}, headers=admin_h, timeout=30)
    assert r.status_code == 404, f"Expected 404 got {r.status_code}: {r.text}"


# ---------- B10: regression — previously-broken admin UI shape ----------
def test_B10_regression_admin_ui_shape(admin_h, target_product):
    pid = target_product["id"]
    payload = {
        "name": "Reg Test",
        "name_ar": "اختبار",
        "retail_price": 12.5,
        "wholesale_price": 8.0,
        "stock": 11,
        "quality_grade": 4,
        "calories": 123,        # legacy
        "description": "regression test desc",
    }
    r = requests.put(f"{API}/products/{pid}", json=payload, headers=admin_h, timeout=30)
    assert r.status_code == 200, f"Expected 200 (previously 422) got {r.status_code}: {r.text}"
    body = r.json()
    assert body["name"] == "Reg Test"
    assert body.get("calories_per_100g") == 123 or body.get("calories_per_100g") == 123.0
