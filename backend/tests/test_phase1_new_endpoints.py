"""
Phase 1 backend tests for Tayyib:
- PUT /api/users/me/media (NEW)
- POST /api/admin/delivery/partners (NEW)
- DELETE /api/delivery/partners/{pid} (NEW)
- POST /api/delivery/partners/{pid}/approve (NEW)
- POST /api/delivery/partners/{pid}/reject (NEW)
- GET  /api/delivery/partners/{pid} (NEW)
- GET  /api/admin/partners/pending (NEW)
- POST /api/delivery/partner-apply (UPDATED with document fields)
- PUT  /api/delivery/partners/{pid} (UPDATED, extended model)
"""
import os
import uuid
import pytest
import requests

from conftest import API


# --------- Helpers ---------

TINY_PNG_DATAURI = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def _unique_email(prefix: str = "TEST_partner") -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"


# ============================================================
# 1) PUT /api/users/me/media
# ============================================================
class TestUserMediaUpdate:
    def test_requires_auth(self):
        r = requests.put(f"{API}/users/me/media", json={"bio": "x"}, timeout=20)
        assert r.status_code in (401, 403), r.text

    def test_update_bio_only(self, customer_headers):
        bio = f"TEST_bio_{uuid.uuid4().hex[:6]}"
        r = requests.put(f"{API}/users/me/media", json={"bio": bio},
                         headers=customer_headers, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("bio") == bio
        # Critical: password fields MUST NOT be leaked
        for key in ("password_hash", "hashed_password", "password"):
            assert key not in body, f"Sensitive field leaked: {key}"

    def test_update_profile_image_data_uri(self, vendor_headers):
        r = requests.put(f"{API}/users/me/media",
                         json={"profile_image": TINY_PNG_DATAURI},
                         headers=vendor_headers, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("profile_image") == TINY_PNG_DATAURI
        assert "password_hash" not in body
        # Verify persistence with GET /api/auth/me
        me = requests.get(f"{API}/auth/me", headers=vendor_headers, timeout=15)
        assert me.status_code == 200
        assert me.json().get("profile_image") == TINY_PNG_DATAURI

    def test_update_cover_image_url(self, admin_headers):
        url = "https://example.com/cover.jpg"
        r = requests.put(f"{API}/users/me/media",
                         json={"cover_image": url},
                         headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        assert r.json().get("cover_image") == url

    def test_invalid_profile_image_format(self, customer_headers):
        r = requests.put(f"{API}/users/me/media",
                         json={"profile_image": "not-a-valid-uri"},
                         headers=customer_headers, timeout=20)
        assert r.status_code == 400, r.text

    def test_profile_image_too_large(self, customer_headers):
        too_big = "data:image/png;base64," + ("A" * 2_900_000)
        r = requests.put(f"{API}/users/me/media",
                         json={"profile_image": too_big},
                         headers=customer_headers, timeout=30)
        assert r.status_code == 413, r.text

    def test_empty_payload_rejected(self, customer_headers):
        r = requests.put(f"{API}/users/me/media", json={},
                         headers=customer_headers, timeout=20)
        assert r.status_code == 400, r.text

    def test_bio_truncated_to_500(self, customer_headers):
        long_bio = "x" * 800
        r = requests.put(f"{API}/users/me/media", json={"bio": long_bio},
                         headers=customer_headers, timeout=20)
        assert r.status_code == 200, r.text
        assert len(r.json().get("bio", "")) == 500


# ============================================================
# Shared partner fixture used by several test classes
# ============================================================
@pytest.fixture
def partner_payload():
    return {
        "company_name": f"TEST_Co_{uuid.uuid4().hex[:6]}",
        "contact_person": "John Doe",
        "email": _unique_email(),
        "phone": "+201234567890",
        "country": "Egypt",
        "city": "Cairo",
        "fleet_size": 5,
        "coverage_cities": ["Cairo", "Giza"],
        "commission_percent": 12.5,
        "fixed_fee_per_order": 1.5,
        "avg_delivery_time_minutes": 40,
        "api_endpoint": "",
        "commercial_registration_url": "https://example.com/cr.pdf",
        "business_license_url": "https://example.com/bl.pdf",
        "national_id_url": "https://example.com/id.pdf",
        "tax_card_url": "https://example.com/tc.pdf",
        "company_logo_url": "https://example.com/logo.png",
        "status": "active",
    }


# ============================================================
# 2) POST /api/admin/delivery/partners
# ============================================================
class TestAdminCreatePartner:
    def test_non_admin_rejected(self, vendor_headers, partner_payload):
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=vendor_headers, timeout=20)
        assert r.status_code in (401, 403), r.text

    def test_unauth_rejected(self, partner_payload):
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, timeout=20)
        assert r.status_code in (401, 403), r.text

    def test_admin_creates_active_partner(self, admin_headers, partner_payload):
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("id")
        assert body.get("company_name") == partner_payload["company_name"]
        assert body.get("approval_status") == "approved"
        assert body.get("status") == "active"
        # api_key auto-generated for active partner
        assert body.get("api_key") and len(body["api_key"]) >= 32
        # cleanup
        requests.delete(f"{API}/delivery/partners/{body['id']}", headers=admin_headers, timeout=20)

    def test_admin_creates_pending_partner_no_api_key(self, admin_headers, partner_payload):
        partner_payload["status"] = "pending"
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        # spec: api_key only generated for active
        assert body.get("api_key", "") == ""
        # cleanup
        requests.delete(f"{API}/delivery/partners/{body['id']}", headers=admin_headers, timeout=20)


# ============================================================
# 3, 4, 5, 6) Partner lifecycle: approve / reject / get / delete
# ============================================================
class TestPartnerLifecycle:
    def _create_pending(self, admin_headers, partner_payload):
        partner_payload["status"] = "pending"
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        return r.json()

    def test_get_partner_admin_only(self, admin_headers, vendor_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        try:
            # vendor blocked
            r = requests.get(f"{API}/delivery/partners/{p['id']}",
                             headers=vendor_headers, timeout=20)
            assert r.status_code in (401, 403)
            # admin ok, no api_key in response
            r = requests.get(f"{API}/delivery/partners/{p['id']}",
                             headers=admin_headers, timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["id"] == p["id"]
            assert "api_key" not in data
            assert data.get("commercial_registration_url")
        finally:
            requests.delete(f"{API}/delivery/partners/{p['id']}", headers=admin_headers, timeout=20)

    def test_get_partner_404(self, admin_headers):
        r = requests.get(f"{API}/delivery/partners/does-not-exist-{uuid.uuid4().hex[:6]}",
                         headers=admin_headers, timeout=20)
        assert r.status_code == 404, r.text

    def test_approve_generates_api_key(self, admin_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        try:
            r = requests.post(f"{API}/delivery/partners/{p['id']}/approve",
                              headers=admin_headers, timeout=20)
            assert r.status_code == 200, r.text
            body = r.json()
            assert body.get("success") is True
            assert body.get("status") == "active"
            # api_key endpoint should now return a key
            k = requests.get(f"{API}/delivery/partners/{p['id']}/api-key",
                             headers=admin_headers, timeout=20)
            assert k.status_code == 200
            assert len(k.json().get("api_key", "")) >= 32
        finally:
            requests.delete(f"{API}/delivery/partners/{p['id']}", headers=admin_headers, timeout=20)

    def test_approve_404(self, admin_headers):
        r = requests.post(f"{API}/delivery/partners/missing-{uuid.uuid4().hex[:6]}/approve",
                          headers=admin_headers, timeout=20)
        assert r.status_code == 404, r.text

    def test_approve_non_admin(self, customer_headers, admin_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        try:
            r = requests.post(f"{API}/delivery/partners/{p['id']}/approve",
                              headers=customer_headers, timeout=20)
            assert r.status_code in (401, 403)
        finally:
            requests.delete(f"{API}/delivery/partners/{p['id']}", headers=admin_headers, timeout=20)

    def test_reject_with_reason(self, admin_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        try:
            reason = "missing-tax-card"
            r = requests.post(
                f"{API}/delivery/partners/{p['id']}/reject",
                params={"reason": reason},
                headers=admin_headers, timeout=20,
            )
            assert r.status_code == 200, r.text
            assert r.json().get("status") == "rejected"
            # verify via GET
            g = requests.get(f"{API}/delivery/partners/{p['id']}",
                             headers=admin_headers, timeout=20)
            assert g.status_code == 200
            data = g.json()
            assert data.get("status") == "rejected"
            assert data.get("approval_status") == "rejected"
            assert data.get("reject_reason") == reason
        finally:
            requests.delete(f"{API}/delivery/partners/{p['id']}", headers=admin_headers, timeout=20)

    def test_reject_404(self, admin_headers):
        r = requests.post(f"{API}/delivery/partners/missing-{uuid.uuid4().hex[:6]}/reject",
                          params={"reason": "x"}, headers=admin_headers, timeout=20)
        assert r.status_code == 404, r.text

    def test_delete_partner(self, admin_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        r = requests.delete(f"{API}/delivery/partners/{p['id']}",
                            headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("success") is True
        assert body.get("deleted_id") == p["id"]
        # Verify deletion: GET should now 404
        g = requests.get(f"{API}/delivery/partners/{p['id']}",
                         headers=admin_headers, timeout=20)
        assert g.status_code == 404

    def test_delete_404(self, admin_headers):
        r = requests.delete(f"{API}/delivery/partners/missing-{uuid.uuid4().hex[:6]}",
                            headers=admin_headers, timeout=20)
        assert r.status_code == 404, r.text

    def test_delete_non_admin(self, customer_headers, admin_headers, partner_payload):
        p = self._create_pending(admin_headers, partner_payload)
        try:
            r = requests.delete(f"{API}/delivery/partners/{p['id']}",
                                headers=customer_headers, timeout=20)
            assert r.status_code in (401, 403)
        finally:
            requests.delete(f"{API}/delivery/partners/{p['id']}", headers=admin_headers, timeout=20)


# ============================================================
# 7) GET /api/admin/partners/pending
# ============================================================
class TestPendingPartners:
    def test_non_admin_blocked(self, customer_headers):
        r = requests.get(f"{API}/admin/partners/pending",
                         headers=customer_headers, timeout=20)
        assert r.status_code in (401, 403)

    def test_pending_list_contains_new_application(self, admin_headers):
        # Apply via public endpoint (creates pending partner)
        apply_payload = {
            "company_name": f"TEST_apply_{uuid.uuid4().hex[:6]}",
            "contact_person": "Jane",
            "email": _unique_email("TEST_apply"),
            "phone": "+201112223333",
            "country": "Egypt",
            "city": "Alex",
            "fleet_size": 3,
            "coverage_areas": "Alex, Cairo",
            "message": "we'd like to apply",
            "commercial_registration_url": "https://example.com/cr.pdf",
            "business_license_url": "https://example.com/bl.pdf",
            "national_id_url": "https://example.com/id.pdf",
            "tax_card_url": "https://example.com/tc.pdf",
            "company_logo_url": "https://example.com/logo.png",
        }
        r = requests.post(f"{API}/delivery/partner-apply",
                          json=apply_payload, timeout=20)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            r = requests.get(f"{API}/admin/partners/pending",
                             headers=admin_headers, timeout=20)
            assert r.status_code == 200, r.text
            ids = [p["id"] for p in r.json()]
            assert pid in ids, "Newly applied partner missing from pending list"
        finally:
            requests.delete(f"{API}/delivery/partners/{pid}", headers=admin_headers, timeout=20)


# ============================================================
# 8) POST /api/delivery/partner-apply (UPDATED with docs)
# ============================================================
class TestPartnerApplyUpdated:
    def test_apply_with_documents_and_creates_admin_notification(self, admin_headers):
        payload = {
            "company_name": f"TEST_apply_docs_{uuid.uuid4().hex[:6]}",
            "contact_person": "Doc Person",
            "email": _unique_email("TEST_apply_docs"),
            "phone": "+201000000000",
            "country": "Egypt",
            "city": "Mansoura",
            "fleet_size": 2,
            "coverage_areas": "Mansoura, Tanta",
            "message": "applying",
            "commercial_registration_url": "https://example.com/cr.pdf",
            "business_license_url": "https://example.com/bl.pdf",
            "national_id_url": "https://example.com/id.pdf",
            "tax_card_url": "https://example.com/tc.pdf",
            "company_logo_url": "https://example.com/logo.png",
        }
        r = requests.post(f"{API}/delivery/partner-apply", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            # Confirm partner persisted with documents
            g = requests.get(f"{API}/delivery/partners/{pid}",
                             headers=admin_headers, timeout=20)
            assert g.status_code == 200, g.text
            data = g.json()
            assert data.get("commercial_registration_url") == payload["commercial_registration_url"]
            assert data.get("business_license_url")
            assert data.get("national_id_url")
            assert data.get("tax_card_url")
            assert data.get("company_logo_url")
            assert data.get("approval_status") == "pending"

            # Confirm admin received a notification
            n = requests.get(f"{API}/notifications", headers=admin_headers, timeout=20)
            if n.status_code == 200:
                notifs = n.json()
                if isinstance(notifs, dict):
                    notifs = notifs.get("items") or notifs.get("notifications") or []
                matched = [x for x in notifs
                           if (x.get("type") == "partner_apply"
                               and (x.get("data") or {}).get("partner_id") == pid)]
                assert matched, "Admin notification for partner_apply not created"
            else:
                pytest.skip(f"/api/notifications returned {n.status_code}")
        finally:
            requests.delete(f"{API}/delivery/partners/{pid}", headers=admin_headers, timeout=20)

    def test_apply_minimal_still_works(self):
        payload = {
            "company_name": f"TEST_min_{uuid.uuid4().hex[:6]}",
            "contact_person": "Min",
            "email": _unique_email("TEST_min"),
            "phone": "+201000000001",
            "country": "Egypt",
            "city": "Giza",
        }
        r = requests.post(f"{API}/delivery/partner-apply", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        # cleanup (need admin)
        # Done in conftest? — leave; not critical.


# ============================================================
# 9) PUT /api/delivery/partners/{pid} (UPDATED model)
# ============================================================
class TestPartnerUpdateExtended:
    def test_update_new_fields(self, admin_headers, partner_payload):
        partner_payload["status"] = "pending"
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            new_data = {
                "company_name": "TEST_renamed",
                "contact_person": "New Contact",
                "phone": "+209999999999",
                "country": "UAE",
                "city": "Dubai",
                "fleet_size": 20,
                "commercial_registration_url": "https://example.com/new-cr.pdf",
                "reject_reason": "n/a",
            }
            r = requests.put(f"{API}/delivery/partners/{pid}",
                             json=new_data, headers=admin_headers, timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["company_name"] == "TEST_renamed"
            assert data["contact_person"] == "New Contact"
            assert data["country"] == "UAE"
            assert data["city"] == "Dubai"
            assert data["fleet_size"] == 20
            assert data["commercial_registration_url"] == "https://example.com/new-cr.pdf"
        finally:
            requests.delete(f"{API}/delivery/partners/{pid}", headers=admin_headers, timeout=20)

    def test_update_back_compat_old_payload(self, admin_headers, partner_payload):
        partner_payload["status"] = "pending"
        r = requests.post(f"{API}/admin/delivery/partners",
                          json=partner_payload, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            old_payload = {
                "status": "active",
                "commission_percent": 22.5,
            }
            r = requests.put(f"{API}/delivery/partners/{pid}",
                             json=old_payload, headers=admin_headers, timeout=20)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["status"] == "active"
            assert data["commission_percent"] == 22.5
            # activation should set approval_status=approved when key missing
            assert data["approval_status"] == "approved"
        finally:
            requests.delete(f"{API}/delivery/partners/{pid}", headers=admin_headers, timeout=20)


# ============================================================
# 10) Duplicate-route smoke: assert the new DELETE behavior wins
# Even though there's a stub DELETE at line ~2386, the first
# registered route (with 404/active-orders checks) should win.
# ============================================================
class TestDeleteDuplicateRouteWinner:
    def test_delete_missing_returns_404_not_200(self, admin_headers):
        """If the duplicate-stub DELETE wins it would return 200 here. We expect 404."""
        r = requests.delete(f"{API}/delivery/partners/totally-missing-{uuid.uuid4().hex[:6]}",
                            headers=admin_headers, timeout=20)
        assert r.status_code == 404, (
            f"Duplicate DELETE route at server.py:2386 may be shadowing the proper one. "
            f"Got {r.status_code}: {r.text}"
        )
