# Tests for the new Forgot Password / Reset Password flow (T1-T7)
import os
import re
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://approval-gateway.preview.emergentagent.com").rstrip("/")
# Internal URL — bypasses the kube ingress (which strips Origin/Referer headers).
# Used ONLY to verify the backend's Origin-honoring logic in T1 and T7. All other tests
# use the public BASE_URL.
INTERNAL_URL = "http://localhost:8001"
CUSTOMER_EMAIL = "customer@tayyib.com"
ORIGINAL_PW = "Customer@2026"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _login(session, email, password):
    return session.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": email, "password": password},
    )


def _forgot(session, email, origin="http://localhost:3000", use_internal=False):
    url = (INTERNAL_URL if use_internal else BASE_URL) + "/api/auth/forgot-password"
    return session.post(
        url,
        json={"email": email},
        headers={"Content-Type": "application/json", "Origin": origin},
    )


def _reset(session, token, new_password):
    return session.post(
        f"{BASE_URL}/api/auth/reset-password",
        json={"token": token, "new_password": new_password},
    )


def _extract_token(debug_link: str) -> str:
    m = re.search(r"token=([A-Za-z0-9_\-]+)", debug_link or "")
    return m.group(1) if m else ""


# -------- T1: forgot-password returns 200 + debug_link with Origin host --------
# NOTE: We must hit the backend internally for this test because the kube ingress strips
# the Origin and Referer headers (see test_ingress_strips_origin_header for evidence).
def test_T1_forgot_password_returns_debug_link(session):
    r = _forgot(session, CUSTOMER_EMAIL, origin="http://localhost:3000", use_internal=True)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("success") is True
    assert j.get("debug_link"), f"debug_link missing in response: {j}"
    assert "/auth/reset-password?token=" in j["debug_link"]
    assert j["debug_link"].startswith("http://localhost:3000/auth/reset-password?token=")


# -------- T2: non-existent email still 200 (no info leak) --------
def test_T2_nonexistent_email_returns_200(session):
    r = _forgot(session, "no-such-user-xyz-12345@tayyib.com")
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("success") is True
    # No debug_link should be present since user doesn't exist
    assert not j.get("debug_link"), f"debug_link leaked for unknown email: {j}"


# -------- T3: full reset → login with new pw → restore original --------
def test_T3_full_reset_and_login_then_restore(session):
    # Issue token #1 → set NewPassw0rd!
    r1 = _forgot(session, CUSTOMER_EMAIL)
    assert r1.status_code == 200
    tok1 = _extract_token(r1.json().get("debug_link", ""))
    assert tok1, "no token in debug_link"

    new_pw = "NewPassw0rd!"
    rr = _reset(session, tok1, new_pw)
    assert rr.status_code == 200, rr.text

    # Old password should no longer work
    lo_old = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    assert lo_old.status_code != 200, "Old password still works after reset!"

    # Login with NEW password works
    lo_new = _login(requests.Session(), CUSTOMER_EMAIL, new_pw)
    assert lo_new.status_code == 200, f"Login with new pw failed: {lo_new.text}"
    body = lo_new.json()
    # Sanity-check response shape (token-bearing)
    assert any(k in body for k in ("access_token", "token", "user")), body

    # Restore original password by issuing token #2 → reset back to Customer@2026
    r2 = _forgot(session, CUSTOMER_EMAIL)
    assert r2.status_code == 200
    tok2 = _extract_token(r2.json().get("debug_link", ""))
    assert tok2, "no restore token in debug_link"
    rr2 = _reset(session, tok2, ORIGINAL_PW)
    assert rr2.status_code == 200, rr2.text

    # Login with original password works again
    lo_restored = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    assert lo_restored.status_code == 200, "Failed to restore original password"


# -------- T4: token reuse → 400 ("Invalid or already-used token") --------
def test_T4_token_reuse_400(session):
    r1 = _forgot(session, CUSTOMER_EMAIL)
    assert r1.status_code == 200
    tok = _extract_token(r1.json().get("debug_link", ""))
    assert tok

    # First use — set the password to original (idempotent restore)
    rr1 = _reset(session, tok, ORIGINAL_PW)
    assert rr1.status_code == 200

    # Reuse same token → 400
    rr2 = _reset(session, tok, "AnotherPass123")
    assert rr2.status_code == 400, rr2.text
    detail = (rr2.json() or {}).get("detail", "")
    assert "invalid" in detail.lower() or "used" in detail.lower(), f"Unexpected detail: {detail}"

    # IMPORTANT: confirm original password still works (we did not accidentally change it)
    lo = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    assert lo.status_code == 200, "Original password broke during reuse test"


# -------- T5: short password → 400 ("at least 6 characters") --------
def test_T5_short_password_400(session):
    r1 = _forgot(session, CUSTOMER_EMAIL)
    assert r1.status_code == 200
    tok = _extract_token(r1.json().get("debug_link", ""))
    assert tok

    rr = _reset(session, tok, "abc")
    assert rr.status_code == 400, rr.text
    detail = (rr.json() or {}).get("detail", "")
    assert "6 character" in detail.lower() or "at least 6" in detail.lower(), detail

    # Original pw still works (the short-pw attempt did NOT consume the token successfully)
    lo = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    assert lo.status_code == 200


# -------- T6: garbage token → 400 --------
def test_T6_invalid_token_400(session):
    rr = _reset(session, "garbage", "Some$trong1")
    assert rr.status_code == 400, rr.text
    detail = (rr.json() or {}).get("detail", "")
    assert "invalid" in detail.lower(), detail


# -------- T7: Origin header propagates to the reset link host --------
# Tested against the internal port because the kube ingress strips Origin headers.
def test_T7_origin_header_used_for_link_host(session):
    r = _forgot(session, CUSTOMER_EMAIL, origin="http://example.com:3000", use_internal=True)
    assert r.status_code == 200, r.text
    link = r.json().get("debug_link", "")
    assert link.startswith("http://example.com:3000/auth/reset-password?token="), f"Link host wrong: {link}"


# -------- BONUS: document the ingress-strips-Origin behavior as a finding --------
def test_ingress_strips_origin_header(session):
    """Documents that the public kube ingress drops Origin/Referer headers, causing the
    backend to fall through to base_url and leak the internal cluster URL in reset emails."""
    r = _forgot(session, CUSTOMER_EMAIL, origin="http://example.com:3000", use_internal=False)
    assert r.status_code == 200
    link = r.json().get("debug_link", "")
    # If this test ever FAILS (i.e. link DOES start with example.com), it means the ingress
    # started forwarding Origin and the production link bug is gone — flip the assertion.
    assert not link.startswith("http://example.com:3000/"), (
        "Ingress now forwards Origin — update the backend logic / remove this guard test."
    )


# -------- Final safety net: ensure customer password is restored at end of module --------
def test_ZZZ_final_password_is_original(session):
    lo = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    if lo.status_code != 200:
        # Last-ditch restore
        r = _forgot(session, CUSTOMER_EMAIL)
        tok = _extract_token(r.json().get("debug_link", ""))
        _reset(session, tok, ORIGINAL_PW)
        lo = _login(requests.Session(), CUSTOMER_EMAIL, ORIGINAL_PW)
    assert lo.status_code == 200, "FINAL: customer password not restored to Customer@2026"
