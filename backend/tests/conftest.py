import os
import pytest
import requests

# Use the public preview URL exactly as users see it
_RAW_URL = (
    os.environ.get("EXPO_BACKEND_URL")
    or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    or "https://approval-gateway.preview.emergentagent.com"
)
BASE_URL = _RAW_URL.rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@tayyib.com", "password": "Admin@2026"}
VENDOR = {"email": "vendor@tayyib.com", "password": "Vendor@2026"}
CUSTOMER = {"email": "customer@tayyib.com", "password": "Customer@2026"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"Login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def admin_token():
    return _login(ADMIN)


@pytest.fixture(scope="session")
def vendor_token():
    return _login(VENDOR)


@pytest.fixture(scope="session")
def customer_token():
    return _login(CUSTOMER)


@pytest.fixture
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture
def vendor_headers(vendor_token):
    return {"Authorization": f"Bearer {vendor_token}", "Content-Type": "application/json"}


@pytest.fixture
def customer_headers(customer_token):
    return {"Authorization": f"Bearer {customer_token}", "Content-Type": "application/json"}
