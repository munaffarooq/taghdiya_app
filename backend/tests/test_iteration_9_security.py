"""Iteration 9 — Security regression tests (SEC-001 .. SEC-005 + R1/R2).

Runs against the public preview URL (EXPO_BACKEND_URL). For DB-level assertions
(password_resets shape, wallet seeding, concurrency debit) we also connect
directly to MongoDB via motor using the same env vars as the running server.
"""
import os
import sys
import asyncio
import hashlib
import uuid
import time
from datetime import datetime, timezone, timedelta

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient
from motor.motor_asyncio import AsyncIOMotorClient  # for refreshing server's db across asyncio.run() boundaries

# Load backend .env so MONGO_URL / DB_NAME are available for direct DB tests
sys.path.insert(0, "/app/backend")
load_dotenv("/app/backend/.env")

BASE_URL = (os.environ.get("EXPO_BACKEND_URL") or "https://approval-gateway.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}
DELIVERY = {"email": "delivery@tayyib.com", "password": "Delivery@2026"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"Login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json()["access_token"]


def _h(tok):
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def admin_tok():
    return _login(ADMIN)


@pytest.fixture(scope="session")
def customer_tok():
    return _login(CUSTOMER)


@pytest.fixture(scope="session")
def vendor_tok():
    return _login(VENDOR)


@pytest.fixture(scope="session")
def delivery_tok():
    return _login(DELIVERY)


@pytest.fixture(scope="session")
def mongo():
    """Direct pymongo (sync) client sharing the same DB as the running backend.
    We use sync client so tests can invoke DB ops from asyncio.run() sub-loops without
    binding motor to a specific event loop (which breaks across asyncio.run() calls)."""
    mongo_url = os.environ["MONGO_URL"]
    db_name = os.environ["DB_NAME"]
    client = MongoClient(mongo_url)
    return client[db_name]


def _run(coro):
    return asyncio.get_event_loop().run_until_complete(coro) if False else asyncio.run(coro)


# ============================================================
# SEC-001 — Password reset token leakage
# ============================================================
class TestSEC001_PasswordReset:
    def test_S1a_forgot_password_existing_email_generic_shape(self):
        r = requests.post(f"{API}/auth/forgot-password", json={"email": "customer@tayyib.com"}, timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body == {"success": True, "message": "If the email exists, a reset link was sent."}
        # Must NOT leak any token/link fields.
        for forbidden in ("debug_link", "token", "reset_link", "link"):
            assert forbidden not in body, f"Response leaks '{forbidden}': {body}"

    def test_S1b_forgot_password_non_existent_email_same_shape(self):
        r = requests.post(f"{API}/auth/forgot-password", json={"email": "noone-xyz@example.com"}, timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body == {"success": True, "message": "If the email exists, a reset link was sent."}, body

    def test_S1c_reset_password_invalid_token_400(self):
        r = requests.post(
            f"{API}/auth/reset-password",
            json={"token": "garbage-token-that-doesnt-exist", "new_password": "NewPassword123"},
            timeout=30,
        )
        assert r.status_code == 400, r.text

    def test_S1d_password_resets_stores_hash_not_raw_token(self, mongo):
        # Trigger a forgot-password for the customer, then inspect the newly-created record.
        marker_before = datetime.now(timezone.utc).isoformat()
        time.sleep(0.05)
        r = requests.post(f"{API}/auth/forgot-password", json={"email": "customer@tayyib.com"}, timeout=30)
        assert r.status_code == 200

        async def _fetch():
            rec = mongo.password_resets.find_one(
                {"email": "customer@tayyib.com", "created_at": {"$gt": marker_before}},
                sort=[("created_at", -1)],
            )
            return rec

        rec = asyncio.run(_fetch())
        assert rec is not None, "No password_resets record created after forgot-password"
        assert "token_hash" in rec, f"Missing token_hash: keys={list(rec.keys())}"
        assert isinstance(rec["token_hash"], str) and len(rec["token_hash"]) == 64, "token_hash must be 64-char hex"
        int(rec["token_hash"], 16)  # is-hex check
        assert "token" not in rec, f"Legacy raw 'token' must not be stored — got: {rec.get('token')}"

    def test_S1e_legacy_plaintext_token_still_works_and_new_password_login(self, mongo):
        """Insert a legacy-shape record, reset via API, login, then restore password."""
        legacy_token = f"legacy-{uuid.uuid4().hex}"
        new_password = "TempPass2026"

        async def _find_customer_id():
            u = mongo.users.find_one({"email": "customer@tayyib.com"}, {"id": 1, "_id": 0})
            return u["id"]

        cust_id = asyncio.run(_find_customer_id())
        expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()

        async def _insert_legacy():
            mongo.password_resets.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": cust_id,
                "email": "customer@tayyib.com",
                # Legacy shape — raw token, no token_hash
                "token": legacy_token,
                "expires_at": expires,
                "used": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

        asyncio.run(_insert_legacy())

        # Reset with the legacy token
        r = requests.post(
            f"{API}/auth/reset-password",
            json={"token": legacy_token, "new_password": new_password},
            timeout=30,
        )
        assert r.status_code == 200, f"legacy fallback failed: {r.status_code} {r.text}"

        # Login with new password
        lr = requests.post(f"{API}/auth/login", json={"email": "customer@tayyib.com", "password": new_password}, timeout=30)
        assert lr.status_code == 200, f"login with new password failed: {lr.text}"

        # Restore
        async def _restore():
            # Directly reset via a new forgot+direct DB legacy token to avoid dependency loops.
            restore_token = f"restore-{uuid.uuid4().hex}"
            mongo.password_resets.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": cust_id,
                "email": "customer@tayyib.com",
                "token": restore_token,
                "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
                "used": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
            return restore_token

        restore_token = asyncio.run(_restore())
        rr = requests.post(
            f"{API}/auth/reset-password",
            json={"token": restore_token, "new_password": "Customer@2026"},
            timeout=30,
        )
        assert rr.status_code == 200, f"restore failed: {rr.text}"

        # Sanity: login with original password again
        lr2 = requests.post(f"{API}/auth/login", json=CUSTOMER, timeout=30)
        assert lr2.status_code == 200, f"restore login failed: {lr2.text}"


# ============================================================
# SEC-002 — Self-register as admin
# ============================================================
class TestSEC002_Register:
    def test_S2a_register_admin_role_blocked(self):
        r = requests.post(
            f"{API}/auth/register",
            json={"email": f"attacker1-{uuid.uuid4().hex[:6]}@x.com", "password": "StrongPass1",
                  "full_name": "A", "role": "admin"},
            timeout=30,
        )
        assert r.status_code == 400, f"expected 400, got {r.status_code} {r.text}"
        assert "self-registration" in r.text.lower() or "only allowed" in r.text.lower(), r.text

    def test_S2b_register_delivery_role_blocked(self):
        r = requests.post(
            f"{API}/auth/register",
            json={"email": f"attacker2-{uuid.uuid4().hex[:6]}@x.com", "password": "StrongPass1",
                  "full_name": "A", "role": "delivery"},
            timeout=30,
        )
        assert r.status_code == 400, r.text

    def test_S2c_short_password_rejected(self):
        r = requests.post(
            f"{API}/auth/register",
            json={"email": f"attacker3-{uuid.uuid4().hex[:6]}@x.com", "password": "short",
                  "full_name": "A", "role": "customer"},
            timeout=30,
        )
        assert r.status_code == 400, r.text

    def test_S2d_valid_customer_register_and_login(self, mongo):
        email = f"ok-{uuid.uuid4().hex[:8]}@x.com"
        r = requests.post(
            f"{API}/auth/register",
            json={"email": email, "password": "StrongPass1", "full_name": "A", "role": "customer"},
            timeout=30,
        )
        assert r.status_code == 200, r.text
        lr = requests.post(f"{API}/auth/login", json={"email": email, "password": "StrongPass1"}, timeout=30)
        assert lr.status_code == 200, lr.text
        # Cleanup
        async def _cleanup():
            mongo.users.delete_one({"email": email})
        asyncio.run(_cleanup())


# ============================================================
# SEC-003 — Seed idempotency + env-driven config
# ============================================================
class TestSEC003_Seed:
    def test_S3a_seed_endpoint_is_idempotent_and_users_still_work(self):
        r = requests.post(f"{API}/seed", timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("message") == "Already seeded", f"expected 'Already seeded', got {body}"
        # All seed users still functional
        for creds in (ADMIN, VENDOR, CUSTOMER, DELIVERY):
            lr = requests.post(f"{API}/auth/login", json=creds, timeout=30)
            assert lr.status_code == 200, f"login broken for {creds['email']}: {lr.text}"

    def test_S3b_seed_code_has_env_override_branches(self):
        code = open("/app/backend/server.py", encoding="utf-8").read()
        assert 'SEED_ADMIN_EMAIL' in code
        assert 'SEED_ADMIN_PASSWORD' in code
        assert 'SEED_ALLOW_DEFAULTS' in code
        assert 'Seed refused' in code


# ============================================================
# SEC-004 — Delivery offer decide ownership check
# ============================================================
class TestSEC004_DeliveryOwnership:
    @pytest.fixture(scope="class")
    def other_partner_setup(self, admin_tok, customer_tok, vendor_tok):
        """Ensure two partners exist. Dispatch an order to the OTHER partner (not delivery@tayyib.com)."""
        # Ensure delivery@tayyib.com's partner exists
        plist = requests.get(f"{API}/delivery/partners", headers=_h(admin_tok)).json()
        own_partner = next((p for p in plist if p.get("email") == "delivery@tayyib.com"), None)
        if not own_partner:
            payload = {
                "company_name": "TEST_Tayyib Own",
                "contact_person": "Delivery User",
                "email": "delivery@tayyib.com",
                "phone": "+971500000001",
                "country": "AE", "city": "Dubai",
                "fleet_size": 5, "coverage_cities": ["Dubai", "Riyadh"],
                "commission_percent": 15.0, "status": "active",
            }
            r = requests.post(f"{API}/admin/delivery/partners", headers=_h(admin_tok), json=payload)
            assert r.status_code == 200, r.text
            own_partner = r.json()
        else:
            requests.put(f"{API}/delivery/partners/{own_partner['id']}",
                         headers=_h(admin_tok),
                         json={"status": "active",
                               "coverage_cities": list(set((own_partner.get("coverage_cities") or []) + ["Dubai", "Riyadh"]))})

        # Ensure OTHER partner exists with a different email
        other_email = "other-partner@tayyib.com"
        other_partner = next((p for p in plist if p.get("email") == other_email), None)
        if not other_partner:
            payload = {
                "company_name": "TEST_Other Partner",
                "contact_person": "Other",
                "email": other_email,
                "phone": "+971500000002",
                "country": "AE", "city": "Dubai",
                "fleet_size": 3, "coverage_cities": ["Dubai", "Riyadh"],
                "commission_percent": 15.0, "status": "active",
            }
            r = requests.post(f"{API}/admin/delivery/partners", headers=_h(admin_tok), json=payload)
            assert r.status_code == 200, f"other partner create failed: {r.text}"
            other_partner = r.json()
        else:
            requests.put(f"{API}/delivery/partners/{other_partner['id']}",
                         headers=_h(admin_tok),
                         json={"status": "active",
                               "coverage_cities": list(set((other_partner.get("coverage_cities") or []) + ["Dubai", "Riyadh"]))})

        # Create an order via customer
        products = requests.get(f"{API}/products?limit=20").json()
        assert products, "No products available for test"
        product = products[0]
        order_payload = {
            "items": [{"product_id": product["id"], "quantity": 1, "is_wholesale": False}],
            "payment_method": "cod",
            "delivery_address": "TEST: SEC-004 sec test address",
            "phone": "+971500000111",
            "notes": "SEC-004",
            "city": "Dubai", "country": "AE",
        }
        r = requests.post(f"{API}/orders", headers=_h(customer_tok), json=order_payload)
        assert r.status_code == 200, f"order create failed: {r.text}"
        oid = r.json()["order"]["id"]

        # Vendor or admin accept
        r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(vendor_tok), json={"action": "accept"})
        if r.status_code != 200:
            r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(admin_tok), json={"action": "accept"})
        assert r.status_code == 200, r.text

        # Admin dispatches to OTHER partner
        sched = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        r = requests.post(f"{API}/admin/orders/{oid}/dispatch", headers=_h(admin_tok), json={
            "delivery_partner_id": other_partner["id"],
            "estimated_minutes": 45,
            "scheduled_at": sched,
            "notes": "SEC-004 hostile-offer test",
        })
        assert r.status_code == 200, f"dispatch to other partner failed: {r.text}"
        offer_id = r.json()["offer"]["id"]

        return {
            "own_partner_id": own_partner["id"],
            "other_partner_id": other_partner["id"],
            "order_id": oid,
            "hostile_offer_id": offer_id,
        }

    def test_S4a_delivery_user_cannot_decide_someone_elses_offer(self, delivery_tok, other_partner_setup):
        r = requests.post(
            f"{API}/delivery/offers/{other_partner_setup['hostile_offer_id']}/decide",
            headers=_h(delivery_tok),
            json={"action": "accept"},
        )
        assert r.status_code == 403, f"expected 403, got {r.status_code} {r.text}"
        assert "not addressed to you" in r.text.lower(), r.text

    def test_S4b_delivery_user_can_accept_own_offer(self, admin_tok, customer_tok, vendor_tok, delivery_tok, other_partner_setup):
        # Create a new order and dispatch to OWN partner
        products = requests.get(f"{API}/products?limit=20").json()
        product = products[0]
        r = requests.post(f"{API}/orders", headers=_h(customer_tok), json={
            "items": [{"product_id": product["id"], "quantity": 1, "is_wholesale": False}],
            "payment_method": "cod",
            "delivery_address": "TEST: SEC-004 own address",
            "phone": "+971500000112",
            "notes": "SEC-004 own",
            "city": "Dubai", "country": "AE",
        })
        assert r.status_code == 200, r.text
        oid = r.json()["order"]["id"]
        r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(vendor_tok), json={"action": "accept"})
        if r.status_code != 200:
            r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(admin_tok), json={"action": "accept"})
        assert r.status_code == 200
        sched = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        r = requests.post(f"{API}/admin/orders/{oid}/dispatch", headers=_h(admin_tok), json={
            "delivery_partner_id": other_partner_setup["own_partner_id"],
            "estimated_minutes": 30,
            "scheduled_at": sched,
        })
        assert r.status_code == 200, r.text
        own_offer_id = r.json()["offer"]["id"]

        # Delivery user accepts
        r = requests.post(f"{API}/delivery/offers/{own_offer_id}/decide", headers=_h(delivery_tok),
                          json={"action": "accept"})
        assert r.status_code == 200, r.text
        assert r.json().get("status") == "accepted"
        # order should be in_transit — /admin/orders/{oid} may not be a route, use list
        orders_list = requests.get(f"{API}/admin/orders", headers=_h(admin_tok)).json()
        od = next((o for o in orders_list if o["id"] == oid), None)
        assert od and od.get("status") == "in_transit", f"order not in_transit: {od}"

    def test_S4c_admin_can_decide_any_offer(self, admin_tok, customer_tok, vendor_tok, other_partner_setup):
        # Create a new order and dispatch to OTHER partner, then admin rejects
        products = requests.get(f"{API}/products?limit=20").json()
        product = products[0]
        r = requests.post(f"{API}/orders", headers=_h(customer_tok), json={
            "items": [{"product_id": product["id"], "quantity": 1, "is_wholesale": False}],
            "payment_method": "cod",
            "delivery_address": "TEST: SEC-004 admin bypass",
            "phone": "+971500000113",
            "notes": "SEC-004 admin bypass",
            "city": "Dubai", "country": "AE",
        })
        assert r.status_code == 200, r.text
        oid = r.json()["order"]["id"]
        r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(vendor_tok), json={"action": "accept"})
        if r.status_code != 200:
            r = requests.post(f"{API}/orders/{oid}/vendor-action", headers=_h(admin_tok), json={"action": "accept"})
        assert r.status_code == 200
        sched = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        r = requests.post(f"{API}/admin/orders/{oid}/dispatch", headers=_h(admin_tok), json={
            "delivery_partner_id": other_partner_setup["other_partner_id"],
            "estimated_minutes": 30,
            "scheduled_at": sched,
        })
        assert r.status_code == 200
        offer_id = r.json()["offer"]["id"]

        # Admin can reject even for a partner not linked to admin email
        r = requests.post(f"{API}/delivery/offers/{offer_id}/decide", headers=_h(admin_tok),
                          json={"action": "reject", "reason": "SEC-004 admin bypass test"})
        assert r.status_code == 200, f"admin bypass failed: {r.text}"


# ============================================================
# SEC-005 — Wallet atomic debit
# ============================================================
def _refresh_motor():
    """Reset server's motor client to bind to the current event loop.
    Motor caches an executor bound to the loop where its first op runs; when we
    call `asyncio.run()` more than once, the previous loop is closed and any
    subsequent motor op raises 'Event loop is closed'."""
    import server as _srv
    _srv.client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    _srv.db = _srv.client[os.environ["DB_NAME"]]


class TestSEC005_WalletAtomic:
    @pytest.fixture(scope="class")
    def wallet_user_id(self, mongo):
        """Create a throwaway user directly in the DB with a fresh wallet."""
        async def _setup():
            uid = str(uuid.uuid4())
            mongo.users.insert_one({
                "id": uid, "email": f"TEST_wallet_{uid[:6]}@x.com",
                "full_name": "TEST wallet", "role": "vendor",
                "password_hash": "x", "created_at": datetime.now(timezone.utc).isoformat(),
            })
            return uid
        return asyncio.run(_setup())

    def test_S5a_sequential_debit_and_overdraft_guard(self, mongo, wallet_user_id):
        """Directly exercise _credit_wallet / _debit_wallet to verify atomicity + overdraft guard."""
        from server import _credit_wallet, _debit_wallet
        from fastapi import HTTPException as FastAPIHTTPException

        uid = wallet_user_id

        async def _run():
            _refresh_motor()
            # Seed to $100
            await _credit_wallet(uid, 100.0, "test_seed", "SEC-005 seed", order_id=None)
            # Debit $50 → 50
            bal = await _debit_wallet(uid, 50.0, "test_debit", "SEC-005 d1")
            assert bal == 50.0, f"expected 50, got {bal}"
            # Attempt debit $60 → HTTPException(400)
            try:
                await _debit_wallet(uid, 60.0, "test_debit", "SEC-005 d2 (overdraft)")
                raise AssertionError("expected overdraft to raise HTTPException")
            except FastAPIHTTPException as e:
                assert e.status_code == 400
                assert "insufficient" in str(e.detail).lower()
            # Debit $40 → 10
            bal2 = await _debit_wallet(uid, 40.0, "test_debit", "SEC-005 d3")
            assert bal2 == 10.0, f"expected 10, got {bal2}"

            # Verify wallet_transactions log has 2 debits for this user (with description prefix)
            txns = list(mongo.wallet_transactions.find({"user_id": uid, "direction": "debit"}))
            assert len(txns) == 2, f"expected 2 successful debits, got {len(txns)}"

        asyncio.run(_run())

    def test_S5b_concurrent_debits_no_overdraft(self, mongo):
        """Fire 10 concurrent debits of $20 against a fresh wallet with $100. Exactly 5 succeed."""
        from server import _credit_wallet, _debit_wallet
        from fastapi import HTTPException as FastAPIHTTPException

        async def _run():
            _refresh_motor()
            uid = str(uuid.uuid4())
            mongo.users.insert_one({
                "id": uid, "email": f"TEST_race_{uid[:6]}@x.com",
                "full_name": "TEST race", "role": "vendor",
                "password_hash": "x", "created_at": datetime.now(timezone.utc).isoformat(),
            })
            await _credit_wallet(uid, 100.0, "seed", "SEC-005b seed")

            async def _try_debit(i):
                try:
                    bal = await _debit_wallet(uid, 20.0, "race", f"SEC-005b #{i}")
                    return ("ok", bal)
                except FastAPIHTTPException as e:
                    return ("fail", e.status_code)

            results = await asyncio.gather(*[_try_debit(i) for i in range(10)])
            oks = [r for r in results if r[0] == "ok"]
            fails = [r for r in results if r[0] == "fail"]
            # Fetch final balance
            w = mongo.wallets.find_one({"user_id": uid}, {"_id": 0})
            final_bal = round(float(w["balance"]), 2)

            assert len(oks) == 5, f"expected 5 successful debits, got {len(oks)}. results={results}"
            assert len(fails) == 5, f"expected 5 failed debits, got {len(fails)}"
            assert all(r[1] == 400 for r in fails), f"non-400 failures: {fails}"
            assert final_bal == 0.0, f"expected final balance 0.0, got {final_bal}"

            # cleanup
            mongo.users.delete_one({"id": uid})

        asyncio.run(_run())

    def test_S5c_debit_returns_new_balance(self, mongo):
        from server import _credit_wallet, _debit_wallet

        async def _run():
            _refresh_motor()
            uid = str(uuid.uuid4())
            mongo.users.insert_one({
                "id": uid, "email": f"TEST_ret_{uid[:6]}@x.com",
                "full_name": "TEST ret", "role": "vendor",
                "password_hash": "x", "created_at": datetime.now(timezone.utc).isoformat(),
            })
            await _credit_wallet(uid, 33.33, "seed", "SEC-005c seed")
            new_bal = await _debit_wallet(uid, 10.0, "debit", "SEC-005c d")
            assert new_bal == 23.33, f"expected 23.33, got {new_bal}"
            # And the txn record's balance_after also matches
            txn = mongo.wallet_transactions.find_one({"user_id": uid, "direction": "debit"})
            assert txn["balance_after"] == 23.33
            mongo.users.delete_one({"id": uid})

        asyncio.run(_run())


# ============================================================
# Regression — R1, R2
# ============================================================
class TestRegression:
    def test_R1_customer_my_orders_still_works(self, customer_tok):
        r = requests.get(f"{API}/my/orders", headers=_h(customer_tok), timeout=30)
        assert r.status_code == 200, r.text
        assert isinstance(r.json(), list)

    def test_R2_admin_partial_product_update(self, admin_tok):
        products = requests.get(f"{API}/products?limit=10").json()
        assert products, "No products to update"
        prod = products[0]
        pid = prod["id"]
        # `price` is not an allowed field — use `retail_price` (the actual editable field).
        current = prod.get("retail_price") or prod.get("price") or 5.0
        r = requests.put(f"{API}/products/{pid}", headers=_h(admin_tok),
                         json={"retail_price": float(current)})
        assert r.status_code == 200, f"partial update failed: {r.status_code} {r.text}"
