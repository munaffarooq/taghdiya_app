# Delivery Partner Dispatch Offers — backend tests (iteration 7)
# Tests for GET /api/delivery/offers and POST /api/delivery/offers/{id}/decide
import os
import pytest
import requests
from datetime import datetime, timezone, timedelta

BASE = "http://localhost:8001"  # internal backend per instructions for setup speed

ADMIN = ("admin@tayyib.com", "Admin@2026")
CUSTOMER = ("customer@tayyib.com", "Customer@2026")
DELIVERY = ("delivery@tayyib.com", "Delivery@2026")
VENDOR = ("vendor@tayyib.com", "Vendor@2026")


def _login(email, pw):
    r = requests.post(f"{BASE}/api/auth/login", json={"email": email, "password": pw}, timeout=15)
    assert r.status_code == 200, f"login failed {email}: {r.status_code} {r.text}"
    return r.json()["access_token"]


def _h(tok):
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module")
def tokens():
    return {
        "admin": _login(*ADMIN),
        "customer": _login(*CUSTOMER),
        "delivery": _login(*DELIVERY),
        "vendor": _login(*VENDOR),
    }


@pytest.fixture(scope="module")
def setup(tokens):
    """Create partner (email=delivery@tayyib.com), customer order, vendor-accept, admin-dispatch."""
    admin, customer, vendor = tokens["admin"], tokens["customer"], tokens["vendor"]

    # 1) Ensure a partner exists with email=delivery@tayyib.com covering Dubai
    plist = requests.get(f"{BASE}/api/delivery/partners", headers=_h(admin)).json()
    partner = next((p for p in plist if p.get("email") == "delivery@tayyib.com"), None)
    if not partner:
        payload = {
            "company_name": "TEST_Tayyib Express",
            "contact_person": "Delivery User",
            "email": "delivery@tayyib.com",
            "phone": "+971500000000",
            "country": "AE",
            "city": "Dubai",
            "fleet_size": 5,
            "coverage_cities": ["Dubai", "Riyadh"],
            "commission_percent": 15.0,
            "status": "active",
        }
        r = requests.post(f"{BASE}/api/admin/delivery/partners", headers=_h(admin), json=payload)
        assert r.status_code == 200, f"partner create failed: {r.status_code} {r.text}"
        partner = r.json()
    else:
        # Ensure active + coverage
        upd = {"status": "active", "coverage_cities": list(set((partner.get("coverage_cities") or []) + ["Dubai", "Riyadh"]))}
        requests.put(f"{BASE}/api/delivery/partners/{partner['id']}", headers=_h(admin), json=upd)

    partner_id = partner["id"]

    # 2) Find any active vendor product
    products = requests.get(f"{BASE}/api/products?limit=20").json()
    assert products, "No approved products in DB to create an order"
    product = products[0]

    # 3) Customer creates an order
    order_payload = {
        "items": [{"product_id": product["id"], "quantity": 1, "is_wholesale": False}],
        "payment_method": "cod",
        "delivery_address": "TEST: 123 Marina Walk, Dubai",
        "phone": "+971500000111",
        "notes": "iteration_7 dispatch offer test",
        "city": "Dubai",
        "country": "AE",
    }
    r = requests.post(f"{BASE}/api/orders", headers=_h(customer), json=order_payload)
    assert r.status_code == 200, f"order create failed: {r.status_code} {r.text}"
    order = r.json()["order"]
    oid = order["id"]

    # 4) Vendor accepts → preparing
    r = requests.post(
        f"{BASE}/api/orders/{oid}/vendor-action",
        headers=_h(vendor),
        json={"action": "accept"},
    )
    # vendor might not own this product → fall back to admin
    if r.status_code != 200:
        r = requests.post(
            f"{BASE}/api/orders/{oid}/vendor-action",
            headers=_h(tokens["admin"]),
            json={"action": "accept"},
        )
    assert r.status_code == 200, f"vendor-action failed: {r.status_code} {r.text}"

    # 5) Admin dispatch → first pending offer
    sched = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    r = requests.post(
        f"{BASE}/api/admin/orders/{oid}/dispatch",
        headers=_h(admin),
        json={
            "delivery_partner_id": partner_id,
            "estimated_minutes": 45,
            "scheduled_at": sched,
            "notes": "iteration_7 test",
        },
    )
    assert r.status_code == 200, f"dispatch failed: {r.status_code} {r.text}"
    offer1 = r.json()["offer"]

    return {
        "partner_id": partner_id,
        "order_id": oid,
        "offer1_id": offer1["id"],
        "scheduled_at": sched,
    }


# ---- B1: delivery lists pending offers ----
def test_B1_delivery_lists_pending_with_summary(tokens, setup):
    r = requests.get(f"{BASE}/api/delivery/offers", headers=_h(tokens["delivery"]))
    assert r.status_code == 200, r.text
    data = r.json()
    assert isinstance(data, list)
    pending = [o for o in data if o["id"] == setup["offer1_id"]]
    assert pending, f"Created offer {setup['offer1_id']} not in pending list"
    o = pending[0]
    assert o["status"] == "pending"
    s = o.get("order_summary") or {}
    assert s.get("id") == setup["order_id"]
    assert s.get("customer_name")
    assert s.get("delivery_address")
    assert s.get("total") is not None
    assert s.get("items_count", 0) >= 1


# ---- B2: status=all returns historical + pending ----
def test_B2_delivery_lists_status_all(tokens, setup):
    r = requests.get(f"{BASE}/api/delivery/offers?status=all", headers=_h(tokens["delivery"]))
    assert r.status_code == 200
    data = r.json()
    ids = [o["id"] for o in data]
    assert setup["offer1_id"] in ids


# ---- B3: reject without reason → 400 ----
def test_B3_reject_without_reason_400(tokens, setup):
    r = requests.post(
        f"{BASE}/api/delivery/offers/{setup['offer1_id']}/decide",
        headers=_h(tokens["delivery"]),
        json={"action": "reject"},
    )
    assert r.status_code == 400, f"expected 400 got {r.status_code}: {r.text}"
    assert "reason" in r.text.lower()


# ---- B4: reject with reason → 200, order updated, admin notif created ----
def test_B4_reject_with_reason_success(tokens, setup):
    reason = "Out of service area"
    r = requests.post(
        f"{BASE}/api/delivery/offers/{setup['offer1_id']}/decide",
        headers=_h(tokens["delivery"]),
        json={"action": "reject", "reason": reason},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "rejected"

    # Verify offer status persisted (history)
    r2 = requests.get(f"{BASE}/api/delivery/offers?status=rejected", headers=_h(tokens["delivery"]))
    rejected = [o for o in r2.json() if o["id"] == setup["offer1_id"]]
    assert rejected and rejected[0]["reject_reason"] == reason

    # Verify order doc updates via admin endpoint
    r3 = requests.get(f"{BASE}/api/admin/orders", headers=_h(tokens["admin"]))
    if r3.status_code == 200:
        order = next((o for o in r3.json() if o.get("id") == setup["order_id"]), None)
        if order:
            assert order.get("pending_dispatch_offer_id") in (None, "", False)
            ldr = order.get("last_dispatch_rejection") or {}
            assert ldr.get("reason") == reason

    # Verify admin notification of type partner_rejected_offer
    r4 = requests.get(f"{BASE}/api/notifications", headers=_h(tokens["admin"]))
    if r4.status_code == 200:
        nots = r4.json() if isinstance(r4.json(), list) else r4.json().get("notifications", [])
        match = [n for n in nots if n.get("type") == "partner_rejected_offer" and (n.get("data") or {}).get("offer_id") == setup["offer1_id"]]
        assert match, "Expected admin notification partner_rejected_offer"


# ---- B5: second offer → accept → order=in_transit ----
@pytest.fixture(scope="module")
def offer2(tokens, setup):
    sched = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    r = requests.post(
        f"{BASE}/api/admin/orders/{setup['order_id']}/dispatch",
        headers=_h(tokens["admin"]),
        json={
            "delivery_partner_id": setup["partner_id"],
            "estimated_minutes": 30,
            "scheduled_at": sched,
            "notes": "second offer",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()["offer"]


def test_B5_accept_offer_success(tokens, setup, offer2):
    r = requests.post(
        f"{BASE}/api/delivery/offers/{offer2['id']}/decide",
        headers=_h(tokens["delivery"]),
        json={"action": "accept"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "accepted"
    assert body.get("phase") == "in_transit"

    # Verify order status & dispatched_at
    r2 = requests.get(f"{BASE}/api/admin/orders", headers=_h(tokens["admin"]))
    if r2.status_code == 200:
        order = next((o for o in r2.json() if o.get("id") == setup["order_id"]), None)
        if order:
            assert order["status"] == "in_transit"
            assert order.get("dispatched_at")

    # Customer should have an "Out for delivery" notification
    r3 = requests.get(f"{BASE}/api/notifications", headers=_h(tokens["customer"]))
    if r3.status_code == 200:
        nots = r3.json() if isinstance(r3.json(), list) else r3.json().get("notifications", [])
        match = [n for n in nots if "delivery" in (n.get("title", "").lower()) and (n.get("data") or {}).get("order_id") == setup["order_id"]]
        assert match, "Expected customer 'Out for delivery' notification"


# ---- B6: re-decide already-accepted → 400 ----
def test_B6_redecide_already_processed(tokens, offer2):
    r = requests.post(
        f"{BASE}/api/delivery/offers/{offer2['id']}/decide",
        headers=_h(tokens["delivery"]),
        json={"action": "accept"},
    )
    assert r.status_code == 400, f"expected 400 got {r.status_code}: {r.text}"
    assert "already" in r.text.lower() or "processed" in r.text.lower()


# ---- B7: non-delivery role → 403 ----
def test_B7_customer_forbidden(tokens):
    r = requests.get(f"{BASE}/api/delivery/offers", headers=_h(tokens["customer"]))
    assert r.status_code == 403, f"expected 403 got {r.status_code}: {r.text}"
