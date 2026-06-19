"""
Phase-2 order-lifecycle backend tests for Tayyib.

Covers:
  - GET    /api/orders/{oid}/eligible-partners
  - POST   /api/orders/{oid}/vendor-action      (accept w/ partner id, reject, auto-route fallback)
  - POST   /api/orders/{oid}/confirm-receipt
  - GET    /api/orders/{oid}/return-eligibility
  - POST   /api/orders/{oid}/request-return
  - GET    /api/admin/orders/tracking
  - PUT    /api/delivery/update-status/{oid}    (verifies delivered_at is set)
  - POST   /api/delivery/webhook/status         (verifies delivered_at is set)

Direct MongoDB access is used to (a) seed an active partner with the required
coverage_cities and (b) force an order into phase=delivered / >24h-old to
exercise the time-window logic, exactly as the review-request setup helpers
describe.
"""

import os
import uuid
import time
import pytest
import requests
from datetime import datetime, timedelta, timezone
from pymongo import MongoClient

# ---------- env ----------
_RAW_URL = (
    os.environ.get("EXPO_BACKEND_URL")
    or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    or "https://approval-gateway.preview.emergentagent.com"
)
BASE_URL = _RAW_URL.rstrip("/")
API = f"{BASE_URL}/api"

MONGO_URL = os.environ.get("MONGO_URL") or "mongodb://localhost:27017"
DB_NAME = os.environ.get("DB_NAME") or "nutrition_platform"

ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}
DELIVERY = {"email": "delivery@tayyib.com", "password": "Delivery@2026"}

TEST_CITY = "TEST_City_Phase2"
TEST_COUNTRY = "TestLand"

# Mongo client (sync, only used for setup/teardown)
_mongo = MongoClient(MONGO_URL)
_db = _mongo[DB_NAME]


# ---------- helpers ----------
def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"Login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json()["access_token"]


def _headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ---------- session-scoped tokens ----------
@pytest.fixture(scope="session")
def admin_token():
    return _login(ADMIN)


@pytest.fixture(scope="session")
def vendor_token():
    return _login(VENDOR)


@pytest.fixture(scope="session")
def customer_token():
    return _login(CUSTOMER)


@pytest.fixture(scope="session")
def delivery_token():
    return _login(DELIVERY)


# ---------- helpers to fetch a product + create orders ----------
def _first_product_id():
    p = _db.products.find_one({}, {"_id": 0, "id": 1})
    assert p, "No products seeded in DB"
    return p["id"]


def _create_cod_order(customer_token, city=TEST_CITY, country=TEST_COUNTRY):
    pid = _first_product_id()
    body = {
        "items": [{"product_id": pid, "quantity": 1, "is_wholesale": False}],
        "payment_method": "cod",
        "delivery_address": "TEST 123 Phase-2 St.",
        "phone": "+1000000000",
        "notes": "TEST_phase2",
        "city": city,
        "country": country,
    }
    r = requests.post(f"{API}/orders", json=body, headers=_headers(customer_token), timeout=30)
    assert r.status_code == 200, f"Create order failed: {r.status_code} {r.text}"
    return r.json()["order"]


def _delete_order(oid):
    try:
        _db.orders.delete_one({"id": oid})
        _db.notifications.delete_many({"data.order_id": oid})
    except Exception:
        pass


# ---------- session-scoped partner setup ----------
@pytest.fixture(scope="session")
def active_partner():
    """Active partner that covers TEST_CITY — created via admin endpoint, cleaned up at end."""
    token = _login(ADMIN)
    body = {
        "company_name": f"TEST_phase2_active_{uuid.uuid4().hex[:6]}",
        "contact_person": "QA Bot",
        "phone": "+10000000000",
        "country": TEST_COUNTRY,
        "city": TEST_CITY,
        "coverage_cities": [TEST_CITY],
        "fleet_size": 5,
        "commission_percent": 12,
        "status": "active",
        "rating": 4.8,
        "avg_delivery_time_minutes": 25,
    }
    r = requests.post(f"{API}/admin/delivery/partners", json=body, headers=_headers(token), timeout=30)
    assert r.status_code == 200, f"Create active partner failed: {r.status_code} {r.text}"
    pid = r.json()["id"]
    yield r.json()
    try:
        requests.delete(f"{API}/delivery/partners/{pid}", headers=_headers(token), timeout=20)
    except Exception:
        pass


@pytest.fixture(scope="session")
def inactive_partner():
    """Pending (non-active) partner — used to verify the 400 path."""
    token = _login(ADMIN)
    body = {
        "company_name": f"TEST_phase2_inactive_{uuid.uuid4().hex[:6]}",
        "contact_person": "QA Bot",
        "phone": "+10000000001",
        "country": TEST_COUNTRY,
        "city": TEST_CITY,
        "coverage_cities": [TEST_CITY],
        "fleet_size": 5,
        "commission_percent": 18,
        "status": "pending",
        "rating": 3.0,
        "avg_delivery_time_minutes": 60,
    }
    r = requests.post(f"{API}/admin/delivery/partners", json=body, headers=_headers(token), timeout=30)
    assert r.status_code == 200, f"Create inactive partner failed: {r.status_code} {r.text}"
    pid = r.json()["id"]
    yield r.json()
    try:
        requests.delete(f"{API}/delivery/partners/{pid}", headers=_headers(token), timeout=20)
    except Exception:
        pass


# =====================================================================
# 1. ELIGIBLE PARTNERS
# =====================================================================
class TestEligiblePartners:

    def test_403_for_customer(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(customer_token), timeout=20)
            assert r.status_code == 403, r.text
        finally:
            _delete_order(order["id"])

    def test_403_for_delivery_role(self, customer_token, delivery_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(delivery_token), timeout=20)
            assert r.status_code == 403, r.text
        finally:
            _delete_order(order["id"])

    def test_404_unknown_order(self, vendor_token):
        r = requests.get(f"{API}/orders/nope-{uuid.uuid4().hex[:8]}/eligible-partners",
                         headers=_headers(vendor_token), timeout=20)
        assert r.status_code == 404

    def test_vendor_can_list_and_only_active_returned(self, customer_token, vendor_token,
                                                      active_partner, inactive_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            for key in ("customer_city", "customer_country", "partners", "recommended_partner_id", "count"):
                assert key in data, f"Missing key {key}"
            assert data["customer_city"] == TEST_CITY
            assert data["customer_country"] == TEST_COUNTRY
            assert data["count"] == len(data["partners"])
            # Inactive partner MUST NOT appear; active partner MUST appear
            ids = [p["id"] for p in data["partners"]]
            assert active_partner["id"] in ids, "Active partner missing from eligible list"
            assert inactive_partner["id"] not in ids, "Inactive partner leaked into eligible list"
            # Every returned partner must be status=active
            assert all(p.get("status") == "active" for p in data["partners"])
            # api_key must NOT leak
            assert all("api_key" not in p for p in data["partners"])
        finally:
            _delete_order(order["id"])

    def test_admin_can_list(self, customer_token, admin_token, active_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(admin_token), timeout=20)
            assert r.status_code == 200
            data = r.json()
            assert data["recommended_partner_id"] is not None
        finally:
            _delete_order(order["id"])

    def test_sorting_rating_desc_then_eta_then_commission(self, customer_token, vendor_token,
                                                         active_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 200
            partners = r.json()["partners"]
            # Verify sort is non-increasing rating, then non-decreasing eta, then commission
            for a, b in zip(partners, partners[1:]):
                ra, rb = a.get("rating", 0) or 0, b.get("rating", 0) or 0
                if ra != rb:
                    assert ra >= rb, "Partners not sorted by rating desc"
                    continue
                ea = a.get("avg_delivery_time_minutes", 30)
                eb = b.get("avg_delivery_time_minutes", 30)
                if ea != eb:
                    assert ea <= eb, "Partners not sorted by eta asc"
                    continue
                ca = a.get("commission_percent", 15)
                cb = b.get("commission_percent", 15)
                assert ca <= cb, "Partners not sorted by commission asc"
        finally:
            _delete_order(order["id"])

    def test_city_case_insensitive_match(self, customer_token, vendor_token, active_partner):
        # Same city name but different casing
        order = _create_cod_order(customer_token, city=TEST_CITY.upper())
        try:
            r = requests.get(f"{API}/orders/{order['id']}/eligible-partners",
                             headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 200
            ids = [p["id"] for p in r.json()["partners"]]
            assert active_partner["id"] in ids, "Case-insensitive city regex match failed"
        finally:
            _delete_order(order["id"])


# =====================================================================
# 2. VENDOR ACTION
# =====================================================================
class TestVendorAction:

    def test_403_for_customer(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept"}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 403, r.text
        finally:
            _delete_order(order["id"])

    def test_accept_with_specific_partner_dispatches(self, customer_token, vendor_token,
                                                    active_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept",
                                    "delivery_partner_id": active_partner["id"],
                                    "estimated_minutes": 42},
                              headers=_headers(vendor_token), timeout=30)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["status"] == "in_transit", data
            assert data["phase"] == "in_transit", data
            assert data.get("delivery_partner_id") == active_partner["id"]
            assert data.get("estimated_delivery_minutes") == 42
            # Verify persistence
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved["status"] == "in_transit"
            assert saved["delivery_partner_id"] == active_partner["id"]
            assert "dispatched_at" in saved
        finally:
            _delete_order(order["id"])

    def test_accept_with_inactive_partner_400(self, customer_token, vendor_token, inactive_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept",
                                    "delivery_partner_id": inactive_partner["id"]},
                              headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 400, r.text
        finally:
            _delete_order(order["id"])

    def test_accept_with_unknown_partner_id_400(self, customer_token, vendor_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept",
                                    "delivery_partner_id": f"ghost-{uuid.uuid4().hex[:6]}"},
                              headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 400
        finally:
            _delete_order(order["id"])

    def test_accept_no_partner_falls_back_to_auto_route(self, customer_token, vendor_token,
                                                       active_partner):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept"},
                              headers=_headers(vendor_token), timeout=30)
            assert r.status_code == 200, r.text
            data = r.json()
            # An active partner exists for TEST_CITY -> should dispatch
            assert data["phase"] == "in_transit", data
            assert data.get("delivery_partner_id"), "Auto-route did not pick a partner"
        finally:
            _delete_order(order["id"])

    def test_accept_no_partner_no_coverage_stays_preparing(self, customer_token, vendor_token):
        # City with no coverage -> no partner found -> status preparing
        order = _create_cod_order(customer_token, city=f"TEST_Empty_{uuid.uuid4().hex[:6]}",
                                  country=f"TEST_Empty_{uuid.uuid4().hex[:6]}")
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept"},
                              headers=_headers(vendor_token), timeout=30)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["status"] == "preparing", data
            assert data["phase"] == "preparing", data
            assert "delivery_partner_id" not in data or data.get("delivery_partner_id") in (None, "")
        finally:
            _delete_order(order["id"])

    def test_reject(self, customer_token, vendor_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "reject", "reason": "TEST out of stock"},
                              headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["status"] == "rejected"
            assert data["phase"] == "cancelled"
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved["vendor_reject_reason"] == "TEST out of stock"
        finally:
            _delete_order(order["id"])

    def test_404_unknown_order(self, vendor_token):
        r = requests.post(f"{API}/orders/ghost-{uuid.uuid4().hex[:6]}/vendor-action",
                          json={"action": "accept"}, headers=_headers(vendor_token), timeout=20)
        assert r.status_code == 404


# =====================================================================
# 3. CONFIRM RECEIPT
# =====================================================================
def _force_delivered(oid, hours_ago=0.0, vendor_user_id=None):
    """Set order status=delivered and delivered_at to N hours ago in DB."""
    dt = (datetime.now(timezone.utc) - timedelta(hours=hours_ago)).isoformat()
    upd = {"status": "delivered", "delivered_at": dt, "updated_at": dt}
    if vendor_user_id:
        upd["vendor_user_id"] = vendor_user_id
    _db.orders.update_one({"id": oid}, {"$set": upd})


def _vendor_user_id():
    u = _db.users.find_one({"email": VENDOR["email"]}, {"_id": 0, "id": 1})
    assert u, "Vendor user not seeded"
    return u["id"]


class TestConfirmReceipt:

    def test_400_when_not_delivered(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/confirm-receipt",
                              json={}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 400, r.text
        finally:
            _delete_order(order["id"])

    def test_403_for_non_owner(self, customer_token, vendor_token):
        # Vendor (not customer) cannot confirm — and vendor isn't admin either
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"])
            r = requests.post(f"{API}/orders/{order['id']}/confirm-receipt",
                              json={}, headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 403, r.text
        finally:
            _delete_order(order["id"])

    def test_404_unknown_order(self, customer_token):
        r = requests.post(f"{API}/orders/ghost-{uuid.uuid4().hex[:6]}/confirm-receipt",
                          json={}, headers=_headers(customer_token), timeout=20)
        assert r.status_code == 404

    def test_success_locks_returns_and_notifies_vendor(self, customer_token):
        vendor_uid = _vendor_user_id()
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], vendor_user_id=vendor_uid)
            r = requests.post(f"{API}/orders/{order['id']}/confirm-receipt",
                              json={"rating": 5}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["success"] is True
            assert data["status"] == "confirmed"
            assert data["phase"] == "confirmed"
            assert data["return_eligible"] is False
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved["status"] == "confirmed"
            assert "receipt_confirmed_at" in saved
            assert saved.get("customer_rating") == 5
            assert saved.get("return_eligible") is False
            # Vendor notification with type=order_confirmed
            notes = list(_db.notifications.find(
                {"user_id": vendor_uid, "type": "order_confirmed", "data.order_id": order["id"]}
            ))
            assert len(notes) >= 1, "No 'order_confirmed' notification created for vendor"
        finally:
            _delete_order(order["id"])

    def test_admin_can_confirm_on_behalf(self, customer_token, admin_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"])
            r = requests.post(f"{API}/orders/{order['id']}/confirm-receipt",
                              json={}, headers=_headers(admin_token), timeout=20)
            assert r.status_code == 200, r.text
        finally:
            _delete_order(order["id"])


# =====================================================================
# 4. RETURN ELIGIBILITY
# =====================================================================
class TestReturnEligibility:

    def test_403_for_non_owner(self, customer_token, vendor_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/return-eligibility",
                             headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 403
        finally:
            _delete_order(order["id"])

    def test_404_unknown_order(self, customer_token):
        r = requests.get(f"{API}/orders/ghost-{uuid.uuid4().hex[:6]}/return-eligibility",
                         headers=_headers(customer_token), timeout=20)
        assert r.status_code == 404

    def test_not_eligible_when_pending(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/orders/{order['id']}/return-eligibility",
                             headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200
            data = r.json()
            assert data["eligible"] is False
            assert data["phase"] in ("pending", "new")
        finally:
            _delete_order(order["id"])

    def test_eligible_within_24h(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=2.0)
            r = requests.get(f"{API}/orders/{order['id']}/return-eligibility",
                             headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200
            data = r.json()
            assert data["eligible"] is True
            assert data["phase"] == "delivered"
            assert data["hours_remaining"] > 0
            assert data["hours_remaining"] <= 24
            assert "delivered_at" in data
        finally:
            _delete_order(order["id"])

    def test_not_eligible_after_24h(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=25.0)
            r = requests.get(f"{API}/orders/{order['id']}/return-eligibility",
                             headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200
            data = r.json()
            assert data["eligible"] is False
            assert "expired" in data["reason"].lower()
            assert data["hours_remaining"] == 0
            assert data["phase"] == "delivered"
        finally:
            _delete_order(order["id"])

    def test_not_eligible_when_confirmed(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=1.0)
            # Confirm receipt → phase=confirmed
            requests.post(f"{API}/orders/{order['id']}/confirm-receipt", json={},
                          headers=_headers(customer_token), timeout=20)
            r = requests.get(f"{API}/orders/{order['id']}/return-eligibility",
                             headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200
            data = r.json()
            assert data["eligible"] is False
            assert "confirmed" in data["reason"].lower()
            assert data["phase"] == "confirmed"
        finally:
            _delete_order(order["id"])


# =====================================================================
# 5. REQUEST RETURN
# =====================================================================
class TestRequestReturn:

    def test_400_when_confirmed(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=1.0)
            requests.post(f"{API}/orders/{order['id']}/confirm-receipt", json={},
                          headers=_headers(customer_token), timeout=20)
            r = requests.post(f"{API}/orders/{order['id']}/request-return",
                              json={"reason": "TEST"}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 400
        finally:
            _delete_order(order["id"])

    def test_400_when_not_delivered(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/request-return",
                              json={"reason": "TEST"}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 400
        finally:
            _delete_order(order["id"])

    def test_400_when_past_24h(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=30.0)
            r = requests.post(f"{API}/orders/{order['id']}/request-return",
                              json={"reason": "TEST late"}, headers=_headers(customer_token), timeout=20)
            assert r.status_code == 400
        finally:
            _delete_order(order["id"])

    def test_success_creates_admin_notification(self, customer_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=3.0)
            r = requests.post(f"{API}/orders/{order['id']}/request-return",
                              json={"reason": "TEST damaged item"},
                              headers=_headers(customer_token), timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["success"] is True
            assert data["return_status"] == "pending_admin_review"
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved.get("return_requested") is True
            assert saved.get("return_status") == "pending_admin_review"
            assert saved.get("return_reason") == "TEST damaged item"
            assert "return_requested_at" in saved
            # At least one admin notification of type=return_request
            notes = list(_db.notifications.find(
                {"type": "return_request", "data.order_id": order["id"]}
            ))
            assert len(notes) >= 1, "No return_request notification created"
        finally:
            _delete_order(order["id"])

    def test_403_for_non_owner(self, customer_token, vendor_token):
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=2.0)
            r = requests.post(f"{API}/orders/{order['id']}/request-return",
                              json={"reason": "TEST"}, headers=_headers(vendor_token), timeout=20)
            assert r.status_code == 403
        finally:
            _delete_order(order["id"])


# =====================================================================
# 6. ADMIN ORDERS TRACKING
# =====================================================================
class TestAdminOrdersTracking:

    def test_403_for_non_admin(self, customer_token, vendor_token):
        for tok in (customer_token, vendor_token):
            r = requests.get(f"{API}/admin/orders/tracking",
                             headers=_headers(tok), timeout=20)
            assert r.status_code == 403, f"Expected 403, got {r.status_code} for token {tok[:8]}"

    def test_unfiltered_returns_counts(self, admin_token, customer_token):
        order = _create_cod_order(customer_token)
        try:
            r = requests.get(f"{API}/admin/orders/tracking",
                             headers=_headers(admin_token), timeout=30)
            assert r.status_code == 200, r.text
            data = r.json()
            for key in ("orders", "by_phase", "total"):
                assert key in data
            assert isinstance(data["orders"], list)
            assert data["total"] == len(data["orders"])
            # All phase buckets exist
            for phase in ("pending", "preparing", "in_transit", "delivered", "confirmed", "cancelled"):
                assert phase in data["by_phase"]
            # Every returned order has a phase
            for o in data["orders"]:
                assert "phase" in o, "Order missing 'phase' field"
            # Counts add up
            assert sum(data["by_phase"].values()) == data["total"]
            # Our brand-new order must be present with phase=pending
            mine = next((o for o in data["orders"] if o["id"] == order["id"]), None)
            assert mine is not None, "Just-created order missing from admin tracking"
            assert mine["phase"] == "pending"
        finally:
            _delete_order(order["id"])

    def test_phase_filter(self, admin_token, customer_token):
        # Create one and force it to delivered
        order = _create_cod_order(customer_token)
        try:
            _force_delivered(order["id"], hours_ago=1.0)
            r = requests.get(f"{API}/admin/orders/tracking?phase=delivered",
                             headers=_headers(admin_token), timeout=30)
            assert r.status_code == 200, r.text
            data = r.json()
            # Filtered list: every returned order has phase==delivered
            assert all(o["phase"] == "delivered" for o in data["orders"])
            ids = [o["id"] for o in data["orders"]]
            assert order["id"] in ids
        finally:
            _delete_order(order["id"])

    def test_phase_filter_unknown_value_no_crash(self, admin_token):
        r = requests.get(f"{API}/admin/orders/tracking?phase=nonsense",
                         headers=_headers(admin_token), timeout=20)
        # No raw status maps -> query["status"] not added -> returns all (or could be empty)
        assert r.status_code == 200


# =====================================================================
# 7. DELIVERED_AT IS SET BY existing endpoints
# =====================================================================
class TestDeliveredAtBackfill:

    def test_webhook_sets_delivered_at(self, customer_token, vendor_token, active_partner,
                                       admin_token):
        # We need the partner's api_key — re-fetch from DB (not exposed via admin GET).
        partner_doc = _db.delivery_partners.find_one({"id": active_partner["id"]})
        api_key = partner_doc.get("api_key")
        if not api_key:
            pytest.skip("Active partner has no api_key (admin create did not generate one)")

        # Create order, dispatch via vendor, then webhook 'delivered'
        order = _create_cod_order(customer_token)
        try:
            r = requests.post(f"{API}/orders/{order['id']}/vendor-action",
                              json={"action": "accept",
                                    "delivery_partner_id": active_partner["id"]},
                              headers=_headers(vendor_token), timeout=30)
            assert r.status_code == 200
            wh = requests.post(f"{API}/delivery/webhook/status", json={
                "api_key": api_key,
                "order_id": order["id"],
                "status": "delivered",
            }, timeout=20)
            assert wh.status_code == 200, wh.text
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved["status"] == "delivered"
            assert "delivered_at" in saved and saved["delivered_at"], \
                "Webhook did not set delivered_at on delivered"
        finally:
            _delete_order(order["id"])

    def test_delivery_driver_update_sets_delivered_at(self, customer_token, admin_token):
        """PUT /delivery/update-status/{oid} via admin role also sets delivered_at."""
        order = _create_cod_order(customer_token)
        try:
            r = requests.put(f"{API}/delivery/update-status/{order['id']}",
                             json={"status": "delivered", "note": "TEST"},
                             headers=_headers(admin_token), timeout=20)
            assert r.status_code == 200, r.text
            saved = _db.orders.find_one({"id": order["id"]}, {"_id": 0})
            assert saved["status"] == "delivered"
            assert "delivered_at" in saved and saved["delivered_at"], \
                "update-status did not set delivered_at"
        finally:
            _delete_order(order["id"])
