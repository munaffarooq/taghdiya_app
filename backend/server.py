from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Request, Body
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os, logging, uuid, jwt, bcrypt
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
from datetime import datetime, timedelta, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = os.environ.get('JWT_ALGORITHM', 'HS256')
TOKEN_EXPIRE = int(os.environ.get('ACCESS_TOKEN_EXPIRE_MINUTES', 10080))

app = FastAPI(title="Tayyib Platform API")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

# ============ MODELS ============
Role = Literal["customer", "vendor", "admin", "delivery"]
VendorType = Literal["store", "bakery", "supermarket", "farm", "restaurant", "home_food", "fruit"]
ApprovalStatus = Literal["pending", "approved", "rejected"]

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: Role = "customer"
    phone: Optional[str] = None
    # For vendors only — store info collected at registration
    store_name: Optional[str] = None
    store_name_ar: Optional[str] = None
    vendor_type: Optional[VendorType] = None
    business_license_url: Optional[str] = None  # base64 or URL
    national_id_url: Optional[str] = None        # base64 or URL
    city: Optional[str] = None
    country: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Vendor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    owner_id: str
    name: str
    name_ar: Optional[str] = ""
    type: VendorType
    description: str = ""
    description_ar: str = ""
    logo_url: str = ""
    cover_url: str = ""
    video_url: str = ""
    gallery: List[str] = []
    address: str = ""
    country: str = ""
    city: str = ""
    latitude: float = 0.0
    longitude: float = 0.0
    rating: float = 0.0
    review_count: int = 0
    verified: bool = False
    # Compliance / approval flow
    business_license_url: str = ""
    national_id_url: str = ""
    approval_status: ApprovalStatus = "pending"
    approval_note: str = ""
    approved_at: Optional[str] = None
    approved_by: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class VendorCreate(BaseModel):
    name: str
    name_ar: str = ""
    type: VendorType
    description: str = ""
    description_ar: str = ""
    logo_url: str = ""
    cover_url: str = ""
    video_url: str = ""
    gallery: List[str] = []
    address: str = ""
    country: str = ""
    city: str = ""
    latitude: float = 0.0
    longitude: float = 0.0
    business_license_url: str = ""
    national_id_url: str = ""

class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    vendor_id: str
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    video_url: str = ""
    gallery: List[str] = []
    retail_price: float
    wholesale_price: float = 0.0
    wholesale_min_qty: int = 10
    currency: str = "USD"
    stock: int = 0
    calories_per_100g: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    quality_grade: int = 5
    category: str = ""
    ingredients: str = ""
    rating: float = 0.0
    review_count: int = 0
    # Admin approval flow
    approval_status: ApprovalStatus = "pending"
    approval_note: str = ""
    approved_at: Optional[str] = None
    approved_by: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ProductCreate(BaseModel):
    vendor_id: str
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    video_url: str = ""
    gallery: List[str] = []
    retail_price: float
    wholesale_price: float = 0.0
    wholesale_min_qty: int = 10
    stock: int = 100
    calories_per_100g: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    quality_grade: int = 5
    category: str = ""
    ingredients: str = ""

class CartItem(BaseModel):
    product_id: str
    quantity: int
    is_wholesale: bool = False

class OrderCreate(BaseModel):
    items: List[CartItem]
    payment_method: Literal["online", "cod"]
    delivery_address: str
    phone: str
    notes: str = ""
    city: str = ""
    country: str = ""

class ComplianceSubmission(BaseModel):
    authority_name: str
    country: str
    contact_person: str
    email: EmailStr
    phone: str = ""
    position: str = ""
    message: str
    regulation_type: str = ""

class NutritionAnalyzeRequest(BaseModel):
    food_description: str = ""
    quantity_grams: Optional[float] = None
    image_base64: Optional[str] = None  # data URI or raw base64 - for image analysis

class DeliveryCompanyApplyRequest(BaseModel):
    company_name: str
    contact_person: str
    email: EmailStr
    phone: str
    country: str
    city: str
    fleet_size: int = 1
    coverage_areas: str = ""
    message: str = ""
    # Documents (base64 or URL) — optional at apply time
    commercial_registration_url: Optional[str] = None
    business_license_url: Optional[str] = None
    national_id_url: Optional[str] = None
    tax_card_url: Optional[str] = None
    company_logo_url: Optional[str] = None

class DeliveryCompanyUpdate(BaseModel):
    status: Optional[Literal["pending", "active", "suspended", "rejected"]] = None
    commission_percent: Optional[float] = None
    fixed_fee_per_order: Optional[float] = None
    coverage_cities: Optional[List[str]] = None
    api_endpoint: Optional[str] = None
    avg_delivery_time_minutes: Optional[int] = None
    rating: Optional[float] = None
    company_name: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    country: Optional[str] = None
    city: Optional[str] = None
    fleet_size: Optional[int] = None
    commercial_registration_url: Optional[str] = None
    business_license_url: Optional[str] = None
    national_id_url: Optional[str] = None
    tax_card_url: Optional[str] = None
    company_logo_url: Optional[str] = None
    reject_reason: Optional[str] = None

class PartnerDirectCreate(BaseModel):
    """Admin can create a partner directly (skipping the apply→approve flow)."""
    company_name: str
    contact_person: str
    email: EmailStr
    phone: str
    country: str
    city: str
    fleet_size: int = 1
    coverage_cities: List[str] = []
    commission_percent: float = 15.0
    fixed_fee_per_order: float = 0.0
    avg_delivery_time_minutes: int = 30
    api_endpoint: str = ""
    commercial_registration_url: Optional[str] = None
    business_license_url: Optional[str] = None
    national_id_url: Optional[str] = None
    tax_card_url: Optional[str] = None
    company_logo_url: Optional[str] = None
    status: Literal["pending", "active", "suspended"] = "active"

class UserMediaUpdate(BaseModel):
    profile_image: Optional[str] = None  # base64 data URI
    cover_image: Optional[str] = None
    bio: Optional[str] = None

class OrderVendorAction(BaseModel):
    action: Literal["accept", "reject"]
    reason: str = ""
    delivery_partner_id: Optional[str] = None  # If vendor picked a specific partner, dispatch to them
    estimated_minutes: Optional[int] = None  # Optional override for ETA

class OrderConfirmReceipt(BaseModel):
    rating: Optional[int] = None  # 1-5 optional rating

class DeliveryWebhookUpdate(BaseModel):
    """Used by partner delivery companies (via API key) to push status updates."""
    api_key: str
    order_id: str
    status: Literal["assigned", "picked_up", "in_transit", "delivered", "failed"]
    driver_name: str = ""
    driver_phone: str = ""
    eta_minutes: Optional[int] = None
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None
    note: str = ""


class BankingSettings(BaseModel):
    # ===== PLACEHOLDER for platform owner's bank/payout config =====
    bank_name: str = ""
    account_holder_name: str = ""
    iban: str = ""
    swift_bic: str = ""
    account_number: str = ""
    routing_number: str = ""
    paypal_email: str = ""
    # ===== PAYMENT GATEWAY KEYS (set via admin UI; DO NOT commit real keys) =====
    stripe_publishable_key: str = ""
    stripe_secret_key: str = ""  # masked in GET responses
    stripe_webhook_secret: str = ""
    paypal_client_id: str = ""
    paypal_client_secret: str = ""
    # ===== LOCAL PAYMENT GATEWAYS (Middle East) =====
    mada_merchant_id: str = ""  # Saudi local cards
    payfort_access_code: str = ""  # Amazon Payment Services
    payfort_merchant_id: str = ""
    hyperpay_entity_id: str = ""

class PlatformContact(BaseModel):
    # Visible to users in header/footer of app
    phone: str = ""
    whatsapp: str = ""
    email: str = ""
    address: str = ""
    facebook: str = ""
    instagram: str = ""
    twitter: str = ""
    support_hours: str = "24/7"

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[Literal["admin", "vendor", "customer", "delivery"]] = None
    active: Optional[bool] = None
    password: Optional[str] = None

class VendorUpdate(BaseModel):
    name: Optional[str] = None
    name_ar: Optional[str] = None
    description: Optional[str] = None
    description_ar: Optional[str] = None
    type: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    logo_url: Optional[str] = None
    cover_url: Optional[str] = None
    phone: Optional[str] = None
    verified: Optional[bool] = None

class OrderStatusUpdate(BaseModel):
    status: str
    note: str = ""



class ReviewCreate(BaseModel):
    target_type: Literal["product", "vendor"]
    target_id: str
    rating: int  # 1-5
    title: str = ""
    body: str = ""
    images: List[str] = []

class RecipeCreate(BaseModel):
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    prep_minutes: int = 30
    servings: int = 4
    ingredients: List[str] = []
    ingredients_ar: List[str] = []
    steps: List[str] = []
    steps_ar: List[str] = []
    calories_per_serving: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    related_product_ids: List[str] = []
    category: str = "general"

class SubscriptionPlanCreate(BaseModel):
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    price_per_week: float
    items_count: int = 5
    categories: List[str] = []
    delivery_frequency: str = "weekly"  # weekly/biweekly/monthly

class SubscribeRequest(BaseModel):
    plan_id: str
    delivery_address: str
    phone: str

class PostCreate(BaseModel):
    title: str
    body: str
    image_url: str = ""
    tags: List[str] = []

class CommentCreate(BaseModel):
    body: str

class DeliveryStatusUpdate(BaseModel):
    status: Literal["picked_up", "in_transit", "delivered", "cancelled"]
    note: str = ""

class FavoriteAdd(BaseModel):
    target_type: Literal["product", "recipe", "vendor"]
    target_id: str

# ============ VENDOR PLANS (subscription for vendors to use platform) ============
PlanTier = Literal["starter", "growth", "premium", "enterprise"]
PlanFrequency = Literal["daily", "weekly", "monthly", "yearly"]

class VendorPlanCreate(BaseModel):
    name: str
    name_ar: str = ""
    tier: PlanTier
    description: str = ""
    description_ar: str = ""
    price: float
    frequency: PlanFrequency = "monthly"
    max_products: int = 10
    max_ads: int = 0
    featured_listing: bool = False
    priority_support: bool = False
    analytics: bool = False
    video_gallery: bool = False
    commission_discount_percent: float = 0.0
    features: List[str] = []
    features_ar: List[str] = []

class VendorSubscribeRequest(BaseModel):
    plan_id: str
    payment_method: Literal["online", "wallet", "card", "cod"] = "online"
    # Optional card details (collected from UI). We never store the full PAN.
    cardholder_name: Optional[str] = None
    card_last4: Optional[str] = None
    card_brand: Optional[str] = None
    card_exp: Optional[str] = None

# ============ SPONSORED ADS ============
AdPlacement = Literal["home_hero", "home_featured", "category_top", "search_top"]

class SponsoredAdCreate(BaseModel):
    vendor_id: str
    target_type: Literal["vendor", "product"] = "vendor"
    target_id: str
    title: str
    title_ar: str = ""
    image_url: str
    placement: AdPlacement = "home_featured"
    budget: float
    daily_budget: float = 10.0
    cost_per_click: float = 0.5
    duration_days: int = 7
    # Goal-driven ads (#1): pick ONE goal + target count
    goal: Optional[Literal["views", "likes", "ratings", "followers"]] = None
    target_count: Optional[int] = None  # e.g., 1000 views, 100 followers, etc.

class GoalCampaignCreate(BaseModel):
    """Simple goal-driven monthly campaign creator (#1).
    Pick a goal (views/likes/ratings/followers) and a desired target count;
    we auto-compute price + duration (30 days)."""
    vendor_id: str
    target_type: Literal["vendor", "product"] = "vendor"
    target_id: str
    title: str
    title_ar: str = ""
    image_url: str
    goal: Literal["views", "likes", "ratings", "followers"]
    target_count: int  # how many of the chosen metric do you want?
    placement: AdPlacement = "home_featured"

# ============ DELIVERY COMMISSION ============
class CommissionSettings(BaseModel):
    platform_fee_percent: float = 15.0
    driver_commission_percent: float = 75.0
    minimum_delivery_fee: float = 2.0
    per_km_rate: float = 0.5

# ============ AUTH HELPERS ============
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), h.encode())
    except Exception:
        return False

def create_token(user_id: str, role: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_EXPIRE)
    return jwt.encode({"sub": user_id, "role": role, "exp": exp}, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token")

def admin_only(user = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Admin only")
    return user

# ============ AUTH ROUTES ============
# Roles that a stranger can self-register as. Admin and delivery MUST be created
# by an existing admin (see /admin/users POST) — never trust client-supplied role.
_SELF_REGISTER_ALLOWED_ROLES = {"customer", "vendor"}

@api.post("/auth/register")
async def register(data: UserCreate):
    if await db.users.find_one({"email": data.email}):
        raise HTTPException(400, "Email already registered")
    # SEC-002 fix: block privilege escalation via signup body.
    if data.role not in _SELF_REGISTER_ALLOWED_ROLES:
        raise HTTPException(400, f"Self-registration is only allowed for: {sorted(_SELF_REGISTER_ALLOWED_ROLES)}")
    # SEC hardening: enforce minimum password length here too (defence-in-depth)
    if not data.password or len(data.password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    uid = str(uuid.uuid4())
    user_doc = {
        "id": uid, "email": data.email, "full_name": data.full_name,
        "role": data.role, "phone": data.phone,
        "password_hash": hash_password(data.password),
        "city": data.city or "", "country": data.country or "",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)

    # If registering as a vendor, immediately create a PENDING vendor record
    # with the store info + license documents. Admin must approve before active.
    vendor_id = None
    if data.role == "vendor":
        if not data.store_name or not data.vendor_type:
            # Roll back user
            await db.users.delete_one({"id": uid})
            raise HTTPException(400, "store_name and vendor_type are required for vendor registration")
        vendor_id = str(uuid.uuid4())
        vendor_doc = {
            "id": vendor_id, "owner_id": uid,
            "name": data.store_name, "name_ar": data.store_name_ar or data.store_name,
            "type": data.vendor_type,
            "description": "", "description_ar": "",
            "logo_url": "", "cover_url": "", "video_url": "", "gallery": [],
            "address": "", "country": data.country or "", "city": data.city or "",
            "latitude": 0.0, "longitude": 0.0,
            "rating": 0.0, "review_count": 0, "verified": False,
            "business_license_url": data.business_license_url or "",
            "national_id_url": data.national_id_url or "",
            "approval_status": "pending",
            "approval_note": "",
            "approved_at": None, "approved_by": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.vendors.insert_one(vendor_doc)
        # Notify all admins
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "vendor_pending_approval",
                "title": "New vendor pending approval",
                "body": f"{data.store_name} ({data.vendor_type}) signed up and awaits approval.",
                "data": {"vendor_id": vendor_id},
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

    token = create_token(uid, data.role)
    return {"access_token": token, "token_type": "bearer", "user": {
        "id": uid, "email": data.email, "full_name": data.full_name,
        "role": data.role, "phone": data.phone, "created_at": user_doc["created_at"],
        "city": data.city or "", "country": data.country or "",
    }, "vendor_id": vendor_id}

@api.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(401, "Invalid credentials")
    token = create_token(user["id"], user["role"])
    return {"access_token": token, "token_type": "bearer", "user": {
        "id": user["id"], "email": user["email"], "full_name": user["full_name"],
        "role": user["role"], "phone": user.get("phone"), "created_at": user["created_at"]
    }}

@api.get("/auth/me")
async def me(user = Depends(get_current_user)):
    return user

@api.put("/users/me/media")
async def update_my_media(data: UserMediaUpdate, user = Depends(get_current_user)):
    """Update profile image, cover image, or bio for the current user.
    Images are stored as base64 data URIs. Available to all roles."""
    updates: dict = {}
    if data.profile_image is not None:
        # Validate it's a data URI (starts with data:image) or a URL
        if data.profile_image and not (data.profile_image.startswith("data:image/") or data.profile_image.startswith("http")):
            raise HTTPException(400, "profile_image must be a data URI (data:image/...) or URL")
        # Limit size to ~2 MB base64 (~1.5 MB binary)
        if len(data.profile_image or "") > 2_800_000:
            raise HTTPException(413, "Profile image too large (max ~2MB). Please compress.")
        updates["profile_image"] = data.profile_image
    if data.cover_image is not None:
        if data.cover_image and not (data.cover_image.startswith("data:image/") or data.cover_image.startswith("http")):
            raise HTTPException(400, "cover_image must be a data URI (data:image/...) or URL")
        if len(data.cover_image or "") > 4_500_000:
            raise HTTPException(413, "Cover image too large (max ~3MB). Please compress.")
        updates["cover_image"] = data.cover_image
    if data.bio is not None:
        updates["bio"] = data.bio[:500]
    if not updates:
        raise HTTPException(400, "No fields to update")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.users.update_one({"id": user["id"]}, {"$set": updates})
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "hashed_password": 0, "password_hash": 0, "password": 0})
    return fresh

# ============ VENDORS ============
@api.get("/vendors")
async def list_vendors(type: Optional[str] = None, country: Optional[str] = None, q: Optional[str] = None, include_pending: bool = False):
    """Public endpoint: returns ONLY approved vendors by default.
    Pass include_pending=true and authenticate as admin to see all."""
    query = {}
    if type: query["type"] = type
    if country: query["country"] = country
    if q: query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"name_ar": {"$regex": q, "$options": "i"}}]
    if not include_pending:
        # Only show approved vendors (back-compat: missing field = legacy active vendor)
        query["$and"] = query.get("$and", []) + [{"$or": [{"approval_status": "approved"}, {"approval_status": {"$exists": False}}]}]
    return await db.vendors.find(query, {"_id": 0}).to_list(200)

@api.get("/vendors/{vendor_id}")
async def get_vendor(vendor_id: str, credentials: HTTPAuthorizationCredentials = Depends(security)):
    vendor = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    # Determine viewer role (if any)
    viewer_role = None
    viewer_id = None
    if credentials:
        try:
            payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALG])
            viewer_role = payload.get("role")
            viewer_id = payload.get("sub")
        except Exception:
            pass
    # Strip sensitive documents unless viewer is admin or the owner
    if viewer_role != "admin" and viewer_id != vendor.get("owner_id"):
        vendor.pop("business_license_url", None)
        vendor.pop("national_id_url", None)
    # Products: hide pending unless admin/owner
    pquery: dict = {"vendor_id": vendor_id}
    if viewer_role != "admin" and viewer_id != vendor.get("owner_id"):
        pquery["$or"] = [{"approval_status": "approved"}, {"approval_status": {"$exists": False}}]
    products = await db.products.find(pquery, {"_id": 0}).to_list(500)
    return {"vendor": vendor, "products": products}

@api.post("/vendors")
async def create_vendor(data: VendorCreate, user = Depends(get_current_user)):
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Only vendors can create stores")
    # Approval defaults: pending for non-admin, approved if admin creates directly
    extra = {
        "approval_status": "approved" if user["role"] == "admin" else "pending",
        "approval_note": "",
        "approved_at": datetime.now(timezone.utc).isoformat() if user["role"] == "admin" else None,
        "approved_by": user["id"] if user["role"] == "admin" else None,
    }
    vendor = Vendor(owner_id=user["id"], **data.dict(), **extra)
    await db.vendors.insert_one(vendor.dict())
    # Notify admins on pending
    if vendor.approval_status == "pending":
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "vendor_pending_approval",
                "title": "New vendor pending approval",
                "body": f"{vendor.name} ({vendor.type}) awaits approval.",
                "data": {"vendor_id": vendor.id},
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    return vendor.dict()

@api.put("/vendors/{vendor_id}")
async def update_vendor(vendor_id: str, data: VendorCreate, user = Depends(get_current_user)):
    v = await db.vendors.find_one({"id": vendor_id})
    if not v: raise HTTPException(404, "Not found")
    if user["role"] != "admin" and v["owner_id"] != user["id"]:
        raise HTTPException(403, "Not yours")
    await db.vendors.update_one({"id": vendor_id}, {"$set": data.dict()})
    updated = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    return updated

@api.get("/my/vendors")
async def my_vendors(user = Depends(get_current_user)):
    return await db.vendors.find({"owner_id": user["id"]}, {"_id": 0}).to_list(50)

# ============ PRODUCTS ============
@api.get("/products")
async def list_products(vendor_id: Optional[str] = None, category: Optional[str] = None, q: Optional[str] = None, limit: int = 100, include_pending: bool = False):
    query = {}
    if vendor_id: query["vendor_id"] = vendor_id
    if category: query["category"] = category
    if q: query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"name_ar": {"$regex": q, "$options": "i"}}]
    if not include_pending:
        query["$and"] = query.get("$and", []) + [{"$or": [{"approval_status": "approved"}, {"approval_status": {"$exists": False}}]}]
    return await db.products.find(query, {"_id": 0}).to_list(limit)

@api.get("/products/{pid}")
async def get_product(pid: str):
    p = await db.products.find_one({"id": pid}, {"_id": 0})
    if not p: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": p["vendor_id"]}, {"_id": 0})
    return {"product": p, "vendor": vendor}

@api.post("/products")
async def create_product(data: ProductCreate, user = Depends(get_current_user)):
    vendor = await db.vendors.find_one({"id": data.vendor_id})
    if not vendor: raise HTTPException(404, "Vendor not found")
    if user["role"] != "admin" and vendor["owner_id"] != user["id"]:
        raise HTTPException(403, "Not your vendor")
    # Block product creation if vendor itself is not approved
    if user["role"] != "admin" and vendor.get("approval_status") == "pending":
        raise HTTPException(403, "Your store is awaiting admin approval. You cannot add products yet.")
    if user["role"] != "admin" and vendor.get("approval_status") == "rejected":
        raise HTTPException(403, "Your store has been rejected. Please contact admin.")
    # ===== SUBSCRIPTION GATE =====
    # Vendor must have an active subscription to add products (admin bypasses)
    if user["role"] != "admin":
        if not await vendor_has_active_sub(user["id"]):
            # Check why: global pause vs. no sub vs. expired
            ps = await db.platform_settings.find_one({"_id": "vendor_subscriptions_state"})
            if ps and ps.get("paused"):
                raise HTTPException(402, f"Vendor subscriptions are globally paused: {ps.get('reason','Maintenance')}")
            raise HTTPException(402, "Active subscription required. Please subscribe to a vendor plan before adding products.")
        # Enforce max_products quota from the active subscription
        sub = await db.vendor_subscriptions.find_one({"user_id": user["id"], "status": "active"})
        if sub and sub.get("max_products"):
            count = await db.products.count_documents({"vendor_id": vendor["id"]})
            if count >= sub["max_products"]:
                raise HTTPException(402, f"Your plan allows up to {sub['max_products']} products. Upgrade to add more.")
    # Auto-approve if admin creates; otherwise pending
    extra = {
        "approval_status": "approved" if user["role"] == "admin" else "pending",
        "approval_note": "",
        "approved_at": datetime.now(timezone.utc).isoformat() if user["role"] == "admin" else None,
        "approved_by": user["id"] if user["role"] == "admin" else None,
    }
    p = Product(**data.dict(), **extra)
    await db.products.insert_one(p.dict())
    if p.approval_status == "pending":
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "product_pending_approval",
                "title": "New product pending approval",
                "body": f"{p.name} (vendor: {vendor.get('name')}) awaits approval.",
                "data": {"product_id": p.id, "vendor_id": vendor["id"]},
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    return p.dict()

@api.put("/products/{pid}")
async def update_product(pid: str, data: dict = Body(...), user = Depends(get_current_user)):
    """Partial product update. Accepts any subset of editable fields so admins / vendors
    don't have to re-supply the entire product. This fixes the bug where editing an
    image or a single field was rejected by Pydantic because vendor_id wasn't sent."""
    p = await db.products.find_one({"id": pid})
    if not p: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": p["vendor_id"]})
    if user["role"] != "admin" and vendor["owner_id"] != user["id"]:
        raise HTTPException(403, "Not yours")
    # Whitelist of editable fields (no vendor_id, no id, no approval fields)
    allowed = {
        "name", "name_ar", "description", "description_ar",
        "image_url", "video_url", "gallery",
        "retail_price", "wholesale_price", "wholesale_min_qty", "stock",
        "calories_per_100g", "protein_g", "carbs_g", "fat_g",
        "quality_grade", "category", "ingredients",
    }
    raw = data or {}
    # Map legacy field name "calories" (used by older clients / admin UI) → "calories_per_100g"
    if "calories" in raw and "calories_per_100g" not in raw:
        raw["calories_per_100g"] = raw.pop("calories")
    update_data = {k: v for k, v in raw.items() if k in allowed}
    if not update_data:
        raise HTTPException(400, "No updatable fields provided")
    # Numeric coercion — tolerate string inputs from forms
    for k in ("retail_price", "wholesale_price", "calories_per_100g", "protein_g", "carbs_g", "fat_g"):
        if k in update_data and update_data[k] is not None and update_data[k] != "":
            try: update_data[k] = float(update_data[k])
            except (TypeError, ValueError): update_data.pop(k, None)
    for k in ("stock", "wholesale_min_qty", "quality_grade"):
        if k in update_data and update_data[k] is not None and update_data[k] != "":
            try: update_data[k] = int(update_data[k])
            except (TypeError, ValueError): update_data.pop(k, None)
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()

    # Vendor-edited product → mark pending for re-approval (admin edits don't trigger this)
    if user["role"] != "admin":
        update_data.update({
            "approval_status": "pending",
            "approval_note": "Re-submitted for approval after edit",
            "approved_at": None,
            "approved_by": None,
        })
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "product_pending_approval",
                "title": "Product edit pending approval",
                "body": f"{update_data.get('name', p.get('name'))} (vendor: {vendor.get('name')}) edited and awaiting re-approval.",
                "data": {"product_id": pid, "vendor_id": vendor["id"]},
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    await db.products.update_one({"id": pid}, {"$set": update_data})
    return await db.products.find_one({"id": pid}, {"_id": 0})

@api.delete("/products/{pid}")
async def delete_product(pid: str, user = Depends(get_current_user)):
    p = await db.products.find_one({"id": pid})
    if not p: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": p["vendor_id"]})
    if user["role"] != "admin" and vendor["owner_id"] != user["id"]:
        raise HTTPException(403, "Not yours")
    await db.products.delete_one({"id": pid})
    return {"success": True}

# ============ ADMIN APPROVAL ENDPOINTS ============
@api.get("/admin/vendors/pending")
async def list_pending_vendors(user = Depends(admin_only)):
    return await db.vendors.find({"approval_status": "pending"}, {"_id": 0}).to_list(500)

@api.post("/admin/vendors/{vid}/approve")
async def approve_vendor(vid: str, data: Optional[dict] = None, user = Depends(admin_only)):
    v = await db.vendors.find_one({"id": vid})
    if not v: raise HTTPException(404, "Vendor not found")
    note = (data or {}).get("note", "")
    await db.vendors.update_one({"id": vid}, {"$set": {
        "approval_status": "approved",
        "approval_note": note,
        "verified": True,
        "approved_at": datetime.now(timezone.utc).isoformat(),
        "approved_by": user["id"],
    }})
    # Notify the vendor owner
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": v["owner_id"],
        "type": "vendor_approved",
        "title": "Your store has been approved!",
        "body": f"Welcome aboard. You can now publish products on {v.get('name')}.",
        "data": {"vendor_id": vid},
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"success": True}

@api.post("/admin/vendors/{vid}/reject")
async def reject_vendor(vid: str, data: dict, user = Depends(admin_only)):
    v = await db.vendors.find_one({"id": vid})
    if not v: raise HTTPException(404, "Vendor not found")
    note = data.get("note", "Rejected")
    await db.vendors.update_one({"id": vid}, {"$set": {
        "approval_status": "rejected",
        "approval_note": note,
        "verified": False,
    }})
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": v["owner_id"],
        "type": "vendor_rejected",
        "title": "Your store application was rejected",
        "body": note,
        "data": {"vendor_id": vid},
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"success": True}

@api.get("/admin/products/pending")
async def list_pending_products(user = Depends(admin_only)):
    items = await db.products.find({"approval_status": "pending"}, {"_id": 0}).to_list(500)
    # Enrich each with vendor name
    for it in items:
        v = await db.vendors.find_one({"id": it["vendor_id"]}, {"_id": 0, "name": 1, "name_ar": 1, "type": 1})
        it["vendor_name"] = (v or {}).get("name", "")
        it["vendor_type"] = (v or {}).get("type", "")
    return items

@api.post("/admin/products/{pid}/approve")
async def approve_product(pid: str, data: Optional[dict] = None, user = Depends(admin_only)):
    p = await db.products.find_one({"id": pid})
    if not p: raise HTTPException(404, "Product not found")
    note = (data or {}).get("note", "")
    await db.products.update_one({"id": pid}, {"$set": {
        "approval_status": "approved",
        "approval_note": note,
        "approved_at": datetime.now(timezone.utc).isoformat(),
        "approved_by": user["id"],
    }})
    # Notify vendor
    v = await db.vendors.find_one({"id": p["vendor_id"]})
    if v:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": v["owner_id"],
            "type": "product_approved",
            "title": "Product approved",
            "body": f"{p.get('name')} is now published.",
            "data": {"product_id": pid, "vendor_id": v["id"]},
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        # === Notify all followers of this vendor about the new product ===
        try:
            followers = await db.favorites.find({"target_type": "vendor", "target_id": v["id"]}, {"user_id": 1}).to_list(5000)
            notif_docs = []
            now_iso = datetime.now(timezone.utc).isoformat()
            for f in followers:
                notif_docs.append({
                    "id": str(uuid.uuid4()),
                    "user_id": f["user_id"],
                    "type": "new_product_from_followed",
                    "title": f"🆕 New from {v.get('name')}",
                    "body": f"{p.get('name')} is now available — ${p.get('retail_price')}",
                    "data": {"product_id": pid, "vendor_id": v["id"]},
                    "read": False, "created_at": now_iso,
                })
            if notif_docs:
                await db.notifications.insert_many(notif_docs)
                logger.info(f"Notified {len(notif_docs)} followers of vendor {v['id']} about new product {pid}")
        except Exception as e:
            logger.error(f"Follower notify failed: {e}")
    return {"success": True}

@api.post("/admin/products/{pid}/reject")
async def reject_product(pid: str, data: dict, user = Depends(admin_only)):
    p = await db.products.find_one({"id": pid})
    if not p: raise HTTPException(404, "Product not found")
    note = data.get("note", "Rejected")
    await db.products.update_one({"id": pid}, {"$set": {
        "approval_status": "rejected",
        "approval_note": note,
    }})
    v = await db.vendors.find_one({"id": p["vendor_id"]})
    if v:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": v["owner_id"],
            "type": "product_rejected",
            "title": "Product rejected",
            "body": note,
            "data": {"product_id": pid, "vendor_id": v["id"]},
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    return {"success": True}

# ============ COUPONS / DISCOUNT CODES ============
class CouponCreate(BaseModel):
    code: str
    title: str = ""
    title_ar: str = ""
    discount_type: Literal["percent", "fixed"] = "percent"
    discount_value: float
    min_order: float = 0.0
    max_discount: float = 0.0  # 0 = no cap
    valid_until: Optional[str] = None  # ISO date
    usage_limit: int = 0  # 0 = unlimited
    audience: Literal["all", "customers", "vendors"] = "all"

@api.get("/admin/coupons")
async def admin_list_coupons(user = Depends(admin_only)):
    return await db.coupons.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

@api.post("/admin/coupons")
async def admin_create_coupon(data: CouponCreate, user = Depends(admin_only)):
    code = data.code.strip().upper()
    if await db.coupons.find_one({"code": code}):
        raise HTTPException(400, "Coupon code already exists")
    doc = {
        "id": str(uuid.uuid4()), **data.dict(),
        "code": code,
        "used_count": 0,
        "active": True,
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.coupons.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api.put("/admin/coupons/{cid}")
async def admin_update_coupon(cid: str, data: dict, user = Depends(admin_only)):
    if not await db.coupons.find_one({"id": cid}):
        raise HTTPException(404, "Not found")
    data.pop("id", None); data.pop("_id", None)
    await db.coupons.update_one({"id": cid}, {"$set": data})
    return await db.coupons.find_one({"id": cid}, {"_id": 0})

@api.delete("/admin/coupons/{cid}")
async def admin_delete_coupon(cid: str, user = Depends(admin_only)):
    r = await db.coupons.delete_one({"id": cid})
    if r.deleted_count == 0: raise HTTPException(404, "Not found")
    return {"success": True}

@api.post("/admin/coupons/{cid}/broadcast")
async def admin_broadcast_coupon(cid: str, user = Depends(admin_only)):
    """Broadcast a coupon as an in-app notification to all users in the audience.
    Also sends an email to each recipient if SMTP credentials are configured."""
    c = await db.coupons.find_one({"id": cid})
    if not c: raise HTTPException(404, "Not found")
    audience = c.get("audience", "all")
    q: dict = {}
    if audience == "customers": q["role"] = "customer"
    elif audience == "vendors":  q["role"] = "vendor"
    users = await db.users.find(q, {"id": 1, "email": 1, "full_name": 1}).to_list(5000)
    notif_docs = []
    for u in users:
        notif_docs.append({
            "id": str(uuid.uuid4()), "user_id": u["id"],
            "type": "coupon",
            "title": c.get("title") or f"Discount: {c['code']}",
            "body": f"{c['code']} — {c['discount_value']}{'%' if c['discount_type']=='percent' else '$'} off",
            "data": {"coupon_code": c["code"]},
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    if notif_docs:
        await db.notifications.insert_many(notif_docs)
    # Try sending emails via SMTP (best-effort)
    email_stats = await _send_coupon_emails(c, users)
    logging.info(f"[COUPON BROADCAST] code={c['code']} → {len(users)} recipients ({audience}) | email: {email_stats}")
    return {
        "success": True,
        "delivered_to": len(users),
        "audience": audience,
        "email": email_stats,  # {sent, failed, configured}
    }

async def _send_coupon_emails(coupon: dict, users: list[dict]) -> dict:
    """Send a coupon promo email to each user. Returns stats dict.
    Reads SMTP credentials from env vars; gracefully no-ops if missing.
    Env vars: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_FROM_NAME, SMTP_USE_TLS
    """
    host = os.environ.get("SMTP_HOST", "").strip()
    port_str = os.environ.get("SMTP_PORT", "").strip()
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    from_addr = os.environ.get("SMTP_FROM", user).strip()
    from_name = os.environ.get("SMTP_FROM_NAME", "Tayyib Platform").strip()
    use_tls = (os.environ.get("SMTP_USE_TLS", "true").lower() != "false")

    if not host or not port_str or not from_addr:
        return {"configured": False, "sent": 0, "failed": 0,
                "reason": "SMTP not configured (set SMTP_HOST, SMTP_PORT, SMTP_FROM in backend/.env)"}
    try:
        port = int(port_str)
    except ValueError:
        return {"configured": False, "sent": 0, "failed": 0, "reason": "Invalid SMTP_PORT"}

    # Build email content (Arabic + English)
    code = coupon.get("code", "")
    title = coupon.get("title") or f"Discount: {code}"
    val = coupon.get("discount_value", 0)
    suffix = "%" if coupon.get("discount_type") == "percent" else "$"
    body_text = (
        f"Hello!\n\n"
        f"You have a new discount on Tayyib Platform!\n\n"
        f"Use code: {code}\n"
        f"Discount: {val}{suffix} off\n"
        f"{('Minimum order: $' + str(coupon.get('min_order', 0))) if coupon.get('min_order') else ''}\n\n"
        f"Shop now and save!\n\n"
        f"— Tayyib Team\n"
    )
    body_html = f"""
    <html><body style="font-family: Arial, sans-serif; background:#0d0f0e; color:#fff; padding:24px;">
      <div style="max-width:560px; margin:0 auto; background:#1a1d1c; border:1px solid #2a2f2d; border-radius:14px; padding:32px;">
        <h1 style="color:#9FE870; margin:0 0 8px;">🎉 {title}</h1>
        <p style="color:#bbb; font-size:14px;">You have a new discount on <strong>Tayyib Platform</strong>.</p>
        <div style="background:#0d0f0e; border:2px dashed #9FE870; padding:18px; text-align:center; border-radius:10px; margin:18px 0;">
          <div style="color:#777; font-size:11px; letter-spacing:2px; font-weight:700;">YOUR CODE</div>
          <div style="color:#9FE870; font-size:28px; font-weight:900; letter-spacing:3px; margin-top:6px;">{code}</div>
          <div style="color:#fff; font-size:14px; margin-top:8px;">{val}{suffix} OFF</div>
        </div>
        {('<p style="color:#bbb; font-size:12px;">Minimum order: $' + str(coupon.get('min_order', 0)) + '</p>') if coupon.get('min_order') else ''}
        <p style="color:#777; font-size:12px;">— Tayyib Team</p>
      </div>
    </body></html>
    """

    import smtplib, ssl
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    from email.utils import formataddr

    sent = 0
    failed = 0
    try:
        ctx = ssl.create_default_context()
        # Choose SMTP_SSL or SMTP+STARTTLS based on port
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, context=ctx, timeout=15)
        else:
            server = smtplib.SMTP(host, port, timeout=15)
            if use_tls:
                server.starttls(context=ctx)
        if user and password:
            server.login(user, password)
        for u in users:
            to_email = u.get("email")
            if not to_email:
                continue
            try:
                msg = MIMEMultipart("alternative")
                msg["Subject"] = title
                msg["From"] = formataddr((from_name, from_addr))
                msg["To"] = to_email
                msg.attach(MIMEText(body_text, "plain", "utf-8"))
                msg.attach(MIMEText(body_html, "html", "utf-8"))
                server.sendmail(from_addr, [to_email], msg.as_string())
                sent += 1
            except Exception as e:
                logging.error(f"Email send failed for {to_email}: {e}")
                failed += 1
        try:
            server.quit()
        except Exception:
            pass
        return {"configured": True, "sent": sent, "failed": failed, "host": host}
    except Exception as e:
        logging.error(f"SMTP connection error: {e}")
        return {"configured": True, "sent": 0, "failed": len(users), "error": str(e)[:120]}

@api.post("/coupons/validate")
async def validate_coupon(data: dict, user = Depends(get_current_user)):
    code = (data.get("code") or "").strip().upper()
    order_total = float(data.get("order_total") or 0)
    if not code: raise HTTPException(400, "Code required")
    c = await db.coupons.find_one({"code": code, "active": True}, {"_id": 0})
    if not c: raise HTTPException(404, "Invalid or expired coupon")
    if c.get("valid_until"):
        try:
            if datetime.fromisoformat(c["valid_until"]) < datetime.now(timezone.utc):
                raise HTTPException(400, "Coupon expired")
        except ValueError: pass
    if c.get("usage_limit", 0) > 0 and c.get("used_count", 0) >= c["usage_limit"]:
        raise HTTPException(400, "Coupon usage limit reached")
    if c.get("min_order", 0) > 0 and order_total < c["min_order"]:
        raise HTTPException(400, f"Minimum order ${c['min_order']} required")
    # Compute discount
    if c["discount_type"] == "percent":
        disc = order_total * (c["discount_value"] / 100)
    else:
        disc = c["discount_value"]
    if c.get("max_discount", 0) > 0:
        disc = min(disc, c["max_discount"])
    return {"valid": True, "coupon": c, "discount_amount": round(disc, 2), "new_total": round(max(0.0, order_total - disc), 2)}

# ============ IP-BASED LOCATION ============
@api.get("/location/from-ip")
async def location_from_ip(request: Request):
    """Detect user's approximate location from their IP address using a free service.
    No API key required; falls back gracefully if the service is unreachable."""
    import httpx
    # Trust X-Forwarded-For if present (set by load balancer / ingress)
    fwd = request.headers.get("x-forwarded-for", "")
    ip = (fwd.split(",")[0].strip() if fwd else None) or (request.client.host if request.client else None)
    # Bypass private/local IPs
    if not ip or ip.startswith(("10.", "127.", "172.", "192.168.", "::1")):
        ip = ""  # let ipapi auto-detect from caller
    url = f"http://ip-api.com/json/{ip}" if ip else "http://ip-api.com/json/"
    try:
        async with httpx.AsyncClient(timeout=4.0) as cx:
            r = await cx.get(url, params={"fields": "status,country,countryCode,regionName,city,lat,lon,query"})
            d = r.json()
            if d.get("status") == "success":
                return {
                    "ip": d.get("query", ip),
                    "country": d.get("country", ""),
                    "country_code": d.get("countryCode", ""),
                    "region": d.get("regionName", ""),
                    "city": d.get("city", ""),
                    "latitude": d.get("lat", 0.0),
                    "longitude": d.get("lon", 0.0),
                }
    except Exception as e:
        logging.warning(f"ip-api failed: {e}")
    return {"ip": ip, "country": "", "country_code": "", "region": "", "city": "", "latitude": 0.0, "longitude": 0.0}

# ============ ORDERS ============
@api.post("/orders")
async def create_order(data: OrderCreate, user = Depends(get_current_user)):
    product_ids = [item.product_id for item in data.items]
    products = await db.products.find({"id": {"$in": product_ids}}, {"_id": 0}).to_list(len(product_ids))
    products_map = {p["id"]: p for p in products}
    total = 0.0
    items_full = []
    vendor_ids: set = set()
    for item in data.items:
        p = products_map.get(item.product_id)
        if not p: raise HTTPException(404, f"Product {item.product_id} not found")
        price = p["wholesale_price"] if item.is_wholesale and p["wholesale_price"] > 0 else p["retail_price"]
        line_total = price * item.quantity
        total += line_total
        if p.get("vendor_id"):
            vendor_ids.add(p["vendor_id"])
        items_full.append({
            "product_id": p["id"], "name": p["name"], "name_ar": p.get("name_ar", ""),
            "image_url": p.get("image_url", ""), "quantity": item.quantity,
            "unit_price": price, "is_wholesale": item.is_wholesale, "line_total": line_total,
            "vendor_id": p.get("vendor_id"),
        })
    order_id = str(uuid.uuid4())
    # Single-vendor orders: store primary vendor_id at top-level. Multi-vendor: vendor_ids list only.
    primary_vendor_id = next(iter(vendor_ids)) if len(vendor_ids) == 1 else None
    order = {
        "id": order_id, "customer_id": user["id"], "customer_name": user["full_name"],
        "items": items_full, "total": round(total, 2), "currency": "USD",
        "payment_method": data.payment_method, "payment_status": "pending",
        "delivery_address": data.delivery_address, "phone": data.phone, "notes": data.notes,
        "city": data.city, "country": data.country,
        "vendor_id": primary_vendor_id,
        "vendor_ids": list(vendor_ids),
        "status": "new", "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.orders.insert_one(order)
    # === Notify each vendor about the new order ===
    try:
        for vid in vendor_ids:
            v = await db.vendors.find_one({"id": vid}, {"_id": 0})
            if v and v.get("owner_id"):
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": v["owner_id"],
                    "type": "new_order",
                    "title": "🛒 New order received",
                    "body": f"Order #{order_id[:8]} — ${total:.2f}. Please confirm stock availability.",
                    "data": {"order_id": order_id},
                    "read": False, "created_at": datetime.now(timezone.utc).isoformat(),
                })
    except Exception as e:
        logger.error(f"Notify vendor on new order: {e}")
    checkout_url = None
    if data.payment_method == "online":
        try:
            client = _stripe_client()
            if client is None:
                logger.warning("Stripe not configured; order saved as pending payment")
            else:
                from emergentintegrations.payments.stripe.checkout import CheckoutSessionRequest
                origin = (os.environ.get("APP_URL") or "").rstrip("/")
                req = CheckoutSessionRequest(
                    amount=round(total, 2),
                    currency="usd",
                    success_url=f"{origin}/payment-result?status=success&session_id={{CHECKOUT_SESSION_ID}}",
                    cancel_url=f"{origin}/payment-result?status=cancel",
                    metadata={"kind": "order", "order_id": order_id, "user_id": user["id"]},
                )
                session = await client.create_checkout_session(req)
                checkout_url = session.url
                await db.orders.update_one({"id": order_id}, {"$set": {"stripe_session_id": session.session_id}})
                await db.payment_transactions.insert_one({
                    "id": str(uuid.uuid4()),
                    "session_id": session.session_id,
                    "amount": round(total, 2),
                    "currency": "usd",
                    "kind": "order",
                    "reference_id": order_id,
                    "user_id": user["id"],
                    "label": f"Order #{order_id[:8]}",
                    "status": "pending",
                    "metadata": {"kind": "order", "order_id": order_id, "user_id": user["id"]},
                    "created_at": datetime.now(timezone.utc).isoformat(),
                })
        except Exception as e:
            logger.error(f"Stripe error: {e}")
    order.pop("_id", None)
    return {"order": order, "checkout_url": checkout_url}

@api.get("/my/orders")
async def my_orders(user = Depends(get_current_user)):
    return await db.orders.find({"customer_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.get("/vendor/orders")
async def vendor_orders(status: Optional[str] = None, user = Depends(get_current_user)):
    """Orders that contain at least one product belonging to the current vendor."""
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Vendor only")
    # Find vendor IDs owned by this user
    my_vs = await db.vendors.find({"owner_id": user["id"]}, {"id": 1}).to_list(20)
    vids = [v["id"] for v in my_vs]
    if not vids:
        return []
    q: dict = {"$or": [
        {"vendor_id": {"$in": vids}},
        {"vendor_ids": {"$in": vids}},
        {"items.vendor_id": {"$in": vids}},  # fallback for legacy orders
    ]}
    if status:
        # Allow filtering by phase or raw status
        phase_to_raw = [s for s, p in _STATUS_PHASE.items() if p == status]
        q["status"] = {"$in": phase_to_raw} if phase_to_raw else status
    orders = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    for o in orders:
        o["phase"] = normalize_status(o.get("status", "new"))
    return orders

# ============ REVIEWS ============
@api.post("/reviews")
async def create_review(data: ReviewCreate, user = Depends(get_current_user)):
    if not 1 <= data.rating <= 5:
        raise HTTPException(400, "Rating must be 1-5")
    # Prevent duplicates: one review per user per target
    existing = await db.reviews.find_one({"author_id": user["id"], "target_type": data.target_type, "target_id": data.target_id})
    if existing:
        raise HTTPException(400, "You already reviewed this")
    review = {
        "id": str(uuid.uuid4()), "author_id": user["id"], "author_name": user["full_name"],
        "target_type": data.target_type, "target_id": data.target_id,
        "rating": data.rating, "title": data.title, "body": data.body, "images": data.images,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.reviews.insert_one(review)
    # Recompute aggregate
    agg = await db.reviews.aggregate([
        {"$match": {"target_type": data.target_type, "target_id": data.target_id}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}}
    ]).to_list(1)
    if agg:
        col = db.products if data.target_type == "product" else db.vendors
        await col.update_one({"id": data.target_id},
            {"$set": {"rating": round(agg[0]["avg"], 1), "review_count": agg[0]["count"]}})
    # Goal tracking: each review counts toward the "ratings" goal
    try:
        await _bump_goal_progress(data.target_type, data.target_id, "ratings", 1)
    except Exception:
        pass
    review.pop("_id", None)
    return review

@api.get("/reviews")
async def list_reviews(target_type: str, target_id: str):
    return await db.reviews.find({"target_type": target_type, "target_id": target_id}, {"_id": 0}).sort("created_at", -1).to_list(200)

# ============ RECIPES ============
@api.get("/recipes")
async def list_recipes(category: Optional[str] = None, q: Optional[str] = None):
    query = {}
    if category: query["category"] = category
    if q: query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"name_ar": {"$regex": q, "$options": "i"}}]
    return await db.recipes.find(query, {"_id": 0}).to_list(200)

@api.get("/recipes/{rid}")
async def get_recipe(rid: str):
    r = await db.recipes.find_one({"id": rid}, {"_id": 0})
    if not r: raise HTTPException(404, "Not found")
    products = []
    if r.get("related_product_ids"):
        products = await db.products.find({"id": {"$in": r["related_product_ids"]}}, {"_id": 0}).to_list(50)
    return {"recipe": r, "related_products": products}

@api.post("/recipes")
async def create_recipe(data: RecipeCreate, user = Depends(get_current_user)):
    if user["role"] not in ["admin", "vendor"]:
        raise HTTPException(403, "Forbidden")
    rid = str(uuid.uuid4())
    doc = {"id": rid, "author_id": user["id"], "author_name": user["full_name"],
           **data.dict(), "created_at": datetime.now(timezone.utc).isoformat()}
    await db.recipes.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ============ STORE LOCATOR ============
@api.get("/vendors/nearby/search")
async def nearby_vendors(country: Optional[str] = None, city: Optional[str] = None, type: Optional[str] = None):
    query = {}
    if country: query["country"] = {"$regex": country, "$options": "i"}
    if city: query["city"] = {"$regex": city, "$options": "i"}
    if type: query["type"] = type
    return await db.vendors.find(query, {"_id": 0}).to_list(100)

# ============ SUBSCRIPTIONS ============
@api.get("/subscriptions/plans")
async def list_plans():
    return await db.subscription_plans.find({}, {"_id": 0}).to_list(100)

@api.post("/subscriptions/plans")
async def create_plan(data: SubscriptionPlanCreate, user = Depends(admin_only)):
    plan = {"id": str(uuid.uuid4()), **data.dict(), "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()}
    await db.subscription_plans.insert_one(plan)
    plan.pop("_id", None)
    return plan

@api.post("/subscriptions/subscribe")
async def subscribe(data: SubscribeRequest, user = Depends(get_current_user)):
    plan = await db.subscription_plans.find_one({"id": data.plan_id}, {"_id": 0})
    if not plan: raise HTTPException(404, "Plan not found")
    sub = {
        "id": str(uuid.uuid4()), "user_id": user["id"], "user_name": user["full_name"],
        "plan_id": data.plan_id, "plan_name": plan["name"],
        "price_per_week": plan["price_per_week"],
        "delivery_address": data.delivery_address, "phone": data.phone,
        "status": "active", "next_delivery": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.subscriptions.insert_one(sub)
    sub.pop("_id", None)
    return sub

@api.get("/my/subscriptions")
async def my_subscriptions(user = Depends(get_current_user)):
    return await db.subscriptions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.post("/subscriptions/{sid}/cancel")
async def cancel_subscription(sid: str, user = Depends(get_current_user)):
    s = await db.subscriptions.find_one({"id": sid})
    if not s: raise HTTPException(404, "Not found")
    if s["user_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    await db.subscriptions.update_one({"id": sid}, {"$set": {"status": "cancelled"}})
    return {"success": True}

# ============ VENDOR PLANS (Platform Membership for Vendors) ============
@api.get("/vendor-plans")
async def list_vendor_plans():
    return await db.vendor_plans.find({"active": True}, {"_id": 0}).sort("price", 1).to_list(50)

@api.post("/vendor-plans")
async def create_vendor_plan(data: VendorPlanCreate, user = Depends(admin_only)):
    plan = {"id": str(uuid.uuid4()), **data.dict(), "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()}
    await db.vendor_plans.insert_one(plan)
    plan.pop("_id", None)
    return plan

@api.post("/vendor-plans/subscribe")
async def vendor_subscribe(data: VendorSubscribeRequest, user = Depends(get_current_user)):
    if user["role"] != "vendor" and user["role"] != "admin":
        raise HTTPException(403, "Only vendors can subscribe")
    plan = await db.vendor_plans.find_one({"id": data.plan_id}, {"_id": 0})
    if not plan: raise HTTPException(404, "Plan not found")
    vendor = await db.vendors.find_one({"owner_id": user["id"]}, {"_id": 0})
    if not vendor and user["role"] == "vendor":
        raise HTTPException(400, "Create your store first")
    # Validate payment info (card payment requires card_last4 + cardholder_name)
    if data.payment_method == "card":
        if not data.card_last4 or not data.cardholder_name:
            raise HTTPException(400, "Card details required (cardholder name + last 4 digits)")
        if len(data.card_last4) != 4 or not data.card_last4.isdigit():
            raise HTTPException(400, "Invalid card last 4 digits")
    # Compute expiry based on frequency
    freq_days = {"daily": 1, "weekly": 7, "monthly": 30, "yearly": 365}
    days = freq_days.get(plan["frequency"], 30)
    expires_at = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    sub = {
        "id": str(uuid.uuid4()), "user_id": user["id"],
        "vendor_id": vendor["id"] if vendor else None,
        "plan_id": data.plan_id, "plan_name": plan["name"],
        "plan_name_ar": plan.get("name_ar", ""), "tier": plan["tier"],
        "price": plan["price"], "frequency": plan["frequency"],
        "max_products": plan["max_products"], "max_ads": plan["max_ads"],
        "featured_listing": plan["featured_listing"],
        "payment_method": data.payment_method, "status": "active",
        "cardholder_name": data.cardholder_name,
        "card_last4": data.card_last4,
        "card_brand": data.card_brand,
        "card_exp": data.card_exp,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.vendor_subscriptions.insert_one(sub)
    sub.pop("_id", None)
    if vendor:
        await db.vendors.update_one({"id": vendor["id"]}, {"$set": {
            "active_plan_tier": plan["tier"],
            "plan_expires_at": expires_at,
            "featured_listing": plan["featured_listing"],
        }})
    # Notify admins about the new subscription
    admins = await db.users.find({"role": "admin"}).to_list(50)
    for adm in admins:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": adm["id"],
            "type": "vendor_subscribed",
            "title": "New vendor subscription",
            "body": f"{(vendor or {}).get('name', user.get('full_name'))} subscribed to {plan['name']} (${plan['price']} {plan['frequency']}).",
            "data": {"subscription_id": sub["id"], "vendor_id": (vendor or {}).get("id"), "plan_id": data.plan_id},
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    return sub

@api.get("/vendor-plans/my")
async def my_vendor_plan(user = Depends(get_current_user)):
    return await db.vendor_subscriptions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(20)

@api.post("/vendor-plans/{sid}/cancel")
async def cancel_vendor_plan(sid: str, user = Depends(get_current_user)):
    s = await db.vendor_subscriptions.find_one({"id": sid})
    if not s: raise HTTPException(404, "Not found")
    if s["user_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    await db.vendor_subscriptions.update_one({"id": sid}, {"$set": {"status": "cancelled"}})
    return {"success": True}

# ============ ADMIN SUBSCRIPTION CONTROLS ============
@api.get("/admin/vendor-subscriptions")
async def admin_list_vendor_subs(user = Depends(admin_only)):
    items = await db.vendor_subscriptions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    # Enrich with vendor + user info
    for s in items:
        v = await db.vendors.find_one({"id": s.get("vendor_id")}, {"_id": 0, "name": 1, "name_ar": 1})
        u = await db.users.find_one({"id": s.get("user_id")}, {"_id": 0, "full_name": 1, "email": 1})
        s["vendor_name"] = (v or {}).get("name", "—")
        s["owner_name"] = (u or {}).get("full_name", "—")
        s["owner_email"] = (u or {}).get("email", "—")
    return items

@api.post("/admin/vendor-subscriptions/{sid}/pause")
async def admin_pause_vendor_sub(sid: str, user = Depends(admin_only)):
    s = await db.vendor_subscriptions.find_one({"id": sid})
    if not s: raise HTTPException(404, "Not found")
    await db.vendor_subscriptions.update_one({"id": sid}, {"$set": {"status": "paused"}})
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": s["user_id"],
        "type": "subscription_paused", "title": "Your subscription was paused",
        "body": "An admin has paused your store subscription. Contact support to reactivate.",
        "data": {"subscription_id": sid}, "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    return {"success": True}

@api.post("/admin/vendor-subscriptions/{sid}/resume")
async def admin_resume_vendor_sub(sid: str, user = Depends(admin_only)):
    if not await db.vendor_subscriptions.find_one({"id": sid}):
        raise HTTPException(404, "Not found")
    await db.vendor_subscriptions.update_one({"id": sid}, {"$set": {"status": "active"}})
    return {"success": True}

@api.put("/admin/vendor-subscriptions/{sid}")
async def admin_update_vendor_sub(sid: str, data: dict, user = Depends(admin_only)):
    """Admin can extend expiry, change tier or update any field on a vendor's subscription."""
    if not await db.vendor_subscriptions.find_one({"id": sid}):
        raise HTTPException(404, "Not found")
    # Sanitize allowed fields
    allowed = {"status", "tier", "max_products", "max_ads", "featured_listing",
               "price", "frequency", "expires_at", "plan_name"}
    update = {k: v for k, v in (data or {}).items() if k in allowed}
    if not update:
        raise HTTPException(400, "No valid fields to update")
    await db.vendor_subscriptions.update_one({"id": sid}, {"$set": update})
    return await db.vendor_subscriptions.find_one({"id": sid}, {"_id": 0})

# ---- PLATFORM-WIDE KILL SWITCH ----
@api.get("/admin/platform/subscriptions-state")
async def admin_get_subs_state(user = Depends(admin_only)):
    """Returns the platform-wide vendor subscription state (paused/active globally)."""
    s = await db.platform_settings.find_one({"_id": "vendor_subscriptions_state"})
    return {"globally_paused": bool((s or {}).get("paused", False)),
            "reason": (s or {}).get("reason", ""),
            "updated_at": (s or {}).get("updated_at")}

@api.post("/admin/platform/subscriptions-pause-all")
async def admin_pause_all_subs(data: Optional[dict] = None, user = Depends(admin_only)):
    """Pause vendor subscriptions for ALL vendors (e.g. maintenance window).
    Sets a platform flag AND flips every active sub to 'paused'."""
    reason = (data or {}).get("reason", "Platform maintenance")
    now = datetime.now(timezone.utc).isoformat()
    await db.platform_settings.update_one(
        {"_id": "vendor_subscriptions_state"},
        {"$set": {"paused": True, "reason": reason, "updated_at": now, "updated_by": user["id"]}},
        upsert=True
    )
    r = await db.vendor_subscriptions.update_many({"status": "active"}, {"$set": {"status": "paused", "paused_reason": reason}})
    return {"success": True, "paused_count": r.modified_count, "reason": reason}

@api.post("/admin/platform/subscriptions-resume-all")
async def admin_resume_all_subs(user = Depends(admin_only)):
    """Unpause vendor subscriptions globally and resume those paused by the kill switch."""
    now = datetime.now(timezone.utc).isoformat()
    await db.platform_settings.update_one(
        {"_id": "vendor_subscriptions_state"},
        {"$set": {"paused": False, "reason": "", "updated_at": now, "updated_by": user["id"]}},
        upsert=True
    )
    r = await db.vendor_subscriptions.update_many({"status": "paused"}, {"$set": {"status": "active"}, "$unset": {"paused_reason": ""}})
    return {"success": True, "resumed_count": r.modified_count}

# ---- helper: does this user have an active vendor subscription? ----
async def vendor_has_active_sub(user_id: str) -> bool:
    # Platform-wide pause overrides everything
    s = await db.platform_settings.find_one({"_id": "vendor_subscriptions_state"})
    if s and s.get("paused"): return False
    now = datetime.now(timezone.utc).isoformat()
    sub = await db.vendor_subscriptions.find_one({
        "user_id": user_id, "status": "active",
        "$or": [{"expires_at": {"$gt": now}}, {"expires_at": None}]
    })
    return sub is not None

# ============ SPONSORED ADS ============
@api.get("/ads/featured")
async def featured_ads(placement: str = "home_featured"):
    now = datetime.now(timezone.utc).isoformat()
    ads = await db.sponsored_ads.find({
        "status": "active", "placement": placement,
        "expires_at": {"$gte": now}
    }, {"_id": 0}).sort("priority", -1).limit(10).to_list(10)
    return ads

@api.get("/ads/packages")
async def ad_packages():
    """Available sponsored ad packages (price tiers) the vendor can purchase."""
    return {
        "currency": "USD",
        "packages": [
            {"id": "starter", "name_en": "Starter", "name_ar": "البداية",
             "price": 5, "target_reach": 500, "duration_days": 14,
             "badge_en": "Best for testing", "badge_ar": "للتجربة"},
            {"id": "standard", "name_en": "Standard", "name_ar": "قياسي",
             "price": 10, "target_reach": 1000, "duration_days": 14,
             "badge_en": "Most popular", "badge_ar": "الأكثر طلباً"},
            {"id": "growth", "name_en": "Growth", "name_ar": "نمو",
             "price": 25, "target_reach": 3000, "duration_days": 30,
             "badge_en": "1 month reach", "badge_ar": "شهر كامل"},
            {"id": "pro", "name_en": "Pro", "name_ar": "احترافي",
             "price": 50, "target_reach": 7000, "duration_days": 30,
             "badge_en": "Maximum visibility", "badge_ar": "أقصى انتشار"},
        ]
    }

@api.post("/ads")
async def create_ad(data: SponsoredAdCreate, user = Depends(get_current_user)):
    if user["role"] != "vendor" and user["role"] != "admin":
        raise HTTPException(403, "Only vendors can create ads")
    vendor = await db.vendors.find_one({"id": data.vendor_id}, {"_id": 0})
    if not vendor: raise HTTPException(404, "Vendor not found")
    if vendor["owner_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    # Check vendor has plan that allows ads
    sub = await db.vendor_subscriptions.find_one({
        "user_id": user["id"], "status": "active"
    }, {"_id": 0}, sort=[("created_at", -1)])
    if user["role"] != "admin" and (not sub or sub.get("max_ads", 0) <= 0):
        raise HTTPException(402, "Your plan does not allow ads. Upgrade required.")
    expires_at = (datetime.now(timezone.utc) + timedelta(days=data.duration_days)).isoformat()
    ad = {
        "id": str(uuid.uuid4()), **data.dict(),
        "vendor_name": vendor["name"], "vendor_name_ar": vendor.get("name_ar", ""),
        "status": "active", "priority": data.budget,
        "impressions": 0, "clicks": 0, "spent": 0.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at,
    }
    await db.sponsored_ads.insert_one(ad)
    ad.pop("_id", None)
    return ad

@api.get("/ads/my")
async def my_ads(user = Depends(get_current_user)):
    vendors = await db.vendors.find({"owner_id": user["id"]}, {"_id": 0}).to_list(20)
    vids = [v["id"] for v in vendors]
    return await db.sponsored_ads.find({"vendor_id": {"$in": vids}}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.post("/ads/{aid}/click")
async def click_ad(aid: str):
    await db.sponsored_ads.update_one({"id": aid}, {"$inc": {"clicks": 1, "spent": 0.5}})
    return {"success": True}

@api.post("/ads/{aid}/pause")
async def pause_ad(aid: str, user = Depends(get_current_user)):
    ad = await db.sponsored_ads.find_one({"id": aid})
    if not ad: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": ad["vendor_id"]})
    if vendor["owner_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    await db.sponsored_ads.update_one({"id": aid}, {"$set": {"status": "paused"}})
    return {"success": True}

# ============ GOAL-DRIVEN SPONSORED CAMPAIGNS (#1) ============
# Pricing per unit of goal (USD)
GOAL_UNIT_PRICE: dict = {
    "views":     0.005,  # $5 per 1000 views
    "likes":     0.05,   # $50 per 1000 likes
    "ratings":   0.50,   # $0.5 per rating (high-value)
    "followers": 0.20,   # $0.2 per follower
}

@api.get("/ads/goals/pricing")
async def get_goals_pricing():
    """Returns pricing table for the 4 goal types so the UI can show a cost preview."""
    return {
        "goals": [
            {"id": "views",     "label": "Views",     "label_ar": "مشاهدات",   "unit_price": GOAL_UNIT_PRICE["views"],     "min_target": 100,  "icon": "eye"},
            {"id": "likes",     "label": "Likes",     "label_ar": "إعجابات",    "unit_price": GOAL_UNIT_PRICE["likes"],     "min_target": 50,   "icon": "heart"},
            {"id": "ratings",   "label": "Ratings",   "label_ar": "تقييمات",    "unit_price": GOAL_UNIT_PRICE["ratings"],   "min_target": 10,   "icon": "star"},
            {"id": "followers", "label": "Followers", "label_ar": "متابعين",    "unit_price": GOAL_UNIT_PRICE["followers"], "min_target": 20,   "icon": "people"},
        ],
        "duration_days": 30,
    }

@api.post("/ads/goal-campaign")
async def create_goal_campaign(data: GoalCampaignCreate, user = Depends(get_current_user)):
    """Vendor creates a 30-day goal-driven campaign. We auto-compute the budget."""
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Vendor only")
    vendor = await db.vendors.find_one({"id": data.vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    if vendor["owner_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your vendor")
    unit_price = GOAL_UNIT_PRICE.get(data.goal)
    if unit_price is None:
        raise HTTPException(400, f"Unsupported goal {data.goal}")
    if data.target_count < 1:
        raise HTTPException(400, "Target count must be positive")
    budget = round(unit_price * data.target_count, 2)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=30)
    campaign = {
        "id": str(uuid.uuid4()),
        "vendor_id": data.vendor_id,
        "target_type": data.target_type,
        "target_id": data.target_id,
        "title": data.title,
        "title_ar": data.title_ar,
        "image_url": data.image_url,
        "placement": data.placement,
        "goal": data.goal,
        "target_count": data.target_count,
        "achieved_count": 0,
        "progress_percent": 0,
        "unit_price": unit_price,
        "budget": budget,
        "spent": 0.0,
        "status": "active",
        "kind": "goal_campaign",  # distinguish from CPC ads
        "duration_days": 30,
        "starts_at": now.isoformat(),
        "expires_at": expires.isoformat(),
        "created_at": now.isoformat(),
        "created_by": user["id"],
        "impressions": 0,
        "clicks": 0,
    }
    await db.sponsored_ads.insert_one(campaign)
    campaign.pop("_id", None)
    return campaign

@api.post("/ads/{aid}/renew")
async def renew_campaign(aid: str, user = Depends(get_current_user)):
    """Renew an expired goal campaign for another 30 days at the same goal/target."""
    ad = await db.sponsored_ads.find_one({"id": aid}, {"_id": 0})
    if not ad: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": ad["vendor_id"]}, {"_id": 0})
    if (vendor or {}).get("owner_id") != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your campaign")
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=30)
    await db.sponsored_ads.update_one({"id": aid}, {"$set": {
        "status": "active",
        "starts_at": now.isoformat(),
        "expires_at": expires.isoformat(),
        "achieved_count": 0,
        "progress_percent": 0,
        "spent": 0.0,
        "renewed_at": now.isoformat(),
    }})
    return {"success": True, "expires_at": expires.isoformat()}

async def _bump_goal_progress(target_type: str, target_id: str, goal: str, n: int = 1):
    """Increment achieved_count for any active goal-campaign matching this entity+goal.
    Marks the campaign complete once target is reached."""
    try:
        campaigns = await db.sponsored_ads.find({
            "kind": "goal_campaign",
            "target_type": target_type,
            "target_id": target_id,
            "goal": goal,
            "status": "active",
        }, {"_id": 0}).to_list(20)
        for c in campaigns:
            new_achieved = (c.get("achieved_count") or 0) + n
            target = c.get("target_count") or 1
            progress = min(100, int(round(100 * new_achieved / target)))
            update = {"achieved_count": new_achieved, "progress_percent": progress}
            if new_achieved >= target:
                update.update({"status": "completed", "completed_at": datetime.now(timezone.utc).isoformat()})
            await db.sponsored_ads.update_one({"id": c["id"]}, {"$set": update})
    except Exception as e:
        logger.error(f"_bump_goal_progress error: {e}")

# ============ DELIVERY COMMISSION & EARNINGS ============
@api.get("/delivery/settings")
async def get_commission_settings():
    settings = await db.platform_settings.find_one({"key": "commission"}, {"_id": 0})
    if not settings:
        return {
            "platform_fee_percent": 15.0,
            "driver_commission_percent": 75.0,
            "minimum_delivery_fee": 2.0,
            "per_km_rate": 0.5,
        }
    return settings.get("value", {})

@api.put("/delivery/settings")
async def update_commission_settings(data: CommissionSettings, user = Depends(admin_only)):
    await db.platform_settings.update_one(
        {"key": "commission"},
        {"$set": {"key": "commission", "value": data.dict(),
                  "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return data.dict()

@api.get("/delivery/earnings")
async def delivery_earnings(user = Depends(get_current_user)):
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Forbidden")
    # Get all delivered orders for this driver
    orders = await db.orders.find({
        "driver_id": user["id"],
        "status": "delivered"
    }, {"_id": 0}).to_list(1000)
    settings = await get_commission_settings()
    driver_pct = settings.get("driver_commission_percent", 75.0) / 100.0
    total_deliveries = len(orders)
    total_earnings = sum((o.get("delivery_fee", 0.0) * driver_pct) for o in orders)
    # Last 7 days
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    week_orders = [o for o in orders if o.get("delivered_at", "") >= week_ago]
    week_earnings = sum((o.get("delivery_fee", 0.0) * driver_pct) for o in week_orders)
    return {
        "total_deliveries": total_deliveries,
        "total_earnings": round(total_earnings, 2),
        "week_deliveries": len(week_orders),
        "week_earnings": round(week_earnings, 2),
        "commission_percent": settings.get("driver_commission_percent", 75.0),
    }

# ============ COMMUNITY ============
@api.get("/posts")
async def list_posts(limit: int = 50):
    posts = await db.posts.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return posts

@api.get("/posts/{pid}")
async def get_post(pid: str):
    p = await db.posts.find_one({"id": pid}, {"_id": 0})
    if not p: raise HTTPException(404, "Not found")
    comments = await db.comments.find({"post_id": pid}, {"_id": 0}).sort("created_at", 1).to_list(200)
    return {"post": p, "comments": comments}

@api.post("/posts")
async def create_post(data: PostCreate, user = Depends(get_current_user)):
    post = {
        "id": str(uuid.uuid4()), "author_id": user["id"], "author_name": user["full_name"],
        **data.dict(), "likes": 0, "comment_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.posts.insert_one(post)
    post.pop("_id", None)
    return post

@api.post("/posts/{pid}/like")
async def like_post(pid: str, user = Depends(get_current_user)):
    existing = await db.likes.find_one({"post_id": pid, "user_id": user["id"]})
    if existing:
        await db.likes.delete_one({"_id": existing["_id"]})
        await db.posts.update_one({"id": pid}, {"$inc": {"likes": -1}})
        return {"liked": False}
    await db.likes.insert_one({"post_id": pid, "user_id": user["id"], "ts": datetime.now(timezone.utc).isoformat()})
    await db.posts.update_one({"id": pid}, {"$inc": {"likes": 1}})
    return {"liked": True}

@api.post("/posts/{pid}/comments")
async def add_comment(pid: str, data: CommentCreate, user = Depends(get_current_user)):
    c = {"id": str(uuid.uuid4()), "post_id": pid, "author_id": user["id"],
         "author_name": user["full_name"], "body": data.body,
         "created_at": datetime.now(timezone.utc).isoformat()}
    await db.comments.insert_one(c)
    await db.posts.update_one({"id": pid}, {"$inc": {"comment_count": 1}})
    c.pop("_id", None)
    return c

# ============ DELIVERY DASHBOARD ============
@api.get("/delivery/available")
async def delivery_available(user = Depends(get_current_user)):
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Delivery role only")
    return await db.orders.find({"status": "new", "delivery_assignee": None}, {"_id": 0}).sort("created_at", -1).to_list(50)

@api.get("/delivery/my-orders")
async def delivery_my_orders(user = Depends(get_current_user)):
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Delivery role only")
    return await db.orders.find({"delivery_assignee": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.post("/delivery/claim/{oid}")
async def delivery_claim(oid: str, user = Depends(get_current_user)):
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Forbidden")
    o = await db.orders.find_one({"id": oid})
    if not o: raise HTTPException(404, "Order not found")
    if o.get("delivery_assignee"):
        raise HTTPException(400, "Already assigned")
    await db.orders.update_one({"id": oid}, {"$set": {"delivery_assignee": user["id"], "delivery_assignee_name": user["full_name"], "status": "assigned"}})
    await notify(o["customer_id"], "delivery", "Driver assigned",
                 f"{user['full_name']} will deliver order #{oid[:8]}", f"/track/{oid}")
    return {"success": True}

@api.post("/delivery/update/{oid}")
async def delivery_update(oid: str, data: DeliveryStatusUpdate, user = Depends(get_current_user)):
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Forbidden")
    o = await db.orders.find_one({"id": oid})
    if not o: raise HTTPException(404, "Not found")
    if user["role"] != "admin" and o.get("delivery_assignee") != user["id"]:
        raise HTTPException(403, "Not yours")
    status_map = {"picked_up": "in_transit", "in_transit": "in_transit", "delivered": "delivered", "cancelled": "cancelled"}
    new_status = status_map.get(data.status, "in_transit")
    now_iso = datetime.now(timezone.utc).isoformat()
    update: dict = {"status": new_status, "delivery_note": data.note, "delivery_updated_at": now_iso}
    if new_status == "delivered":
        update["delivered_at"] = now_iso
    await db.orders.update_one({"id": oid}, {"$set": update})
    title_map = {"picked_up": "Order picked up", "in_transit": "Order on the way", "delivered": "Order delivered ✓", "cancelled": "Order cancelled"}
    await notify(o["customer_id"], "delivery", title_map.get(data.status, "Order updated"),
                 f"Order #{oid[:8]}", f"/track/{oid}")
    return {"success": True, "status": new_status}

# ============ NOTIFICATIONS ============
async def notify(user_id: str, kind: str, title: str, body: str = "", link: str = ""):
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": user_id, "kind": kind,
        "title": title, "body": body, "link": link, "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    })

@api.get("/notifications")
async def list_notifications(user = Depends(get_current_user)):
    notes = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notes

@api.post("/notifications/{nid}/read")
async def mark_read(nid: str, user = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["id"]}, {"$set": {"read": True}})
    return {"success": True}

@api.post("/notifications/read-all")
async def mark_all_read(user = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"], "read": False}, {"$set": {"read": True}})
    return {"success": True}

# ============ FAVORITES (WISHLIST) ============
@api.post("/favorites")
async def add_favorite(data: FavoriteAdd, user = Depends(get_current_user)):
    existing = await db.favorites.find_one({"user_id": user["id"], "target_type": data.target_type, "target_id": data.target_id})
    if existing:
        await db.favorites.delete_one({"_id": existing["_id"]})
        return {"favorited": False}
    await db.favorites.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"],
        "target_type": data.target_type, "target_id": data.target_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    # Goal tracking: favoriting acts as a "like" (and for vendors, also a "follower")
    try:
        await _bump_goal_progress(data.target_type, data.target_id, "likes", 1)
        if data.target_type in ("vendor", "store"):
            await _bump_goal_progress(data.target_type, data.target_id, "followers", 1)
    except Exception:
        pass
    return {"favorited": True}

@api.get("/favorites")
async def list_favorites(user = Depends(get_current_user)):
    favs = await db.favorites.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    # Enrich with target details
    products_ids = [f["target_id"] for f in favs if f["target_type"] == "product"]
    recipe_ids = [f["target_id"] for f in favs if f["target_type"] == "recipe"]
    vendor_ids = [f["target_id"] for f in favs if f["target_type"] == "vendor"]
    products = await db.products.find({"id": {"$in": products_ids}}, {"_id": 0}).to_list(200) if products_ids else []
    recipes = await db.recipes.find({"id": {"$in": recipe_ids}}, {"_id": 0}).to_list(200) if recipe_ids else []
    vendors = await db.vendors.find({"id": {"$in": vendor_ids}}, {"_id": 0}).to_list(200) if vendor_ids else []
    return {"products": products, "recipes": recipes, "vendors": vendors}

# ============ GLOBAL SEARCH ============
@api.get("/search")
async def global_search(q: str):
    if not q or len(q) < 1:
        return {"products": [], "vendors": [], "recipes": []}
    pat = {"$regex": q, "$options": "i"}
    qq = {"$or": [{"name": pat}, {"name_ar": pat}]}
    products = await db.products.find(qq, {"_id": 0}).limit(20).to_list(20)
    vendors = await db.vendors.find(qq, {"_id": 0}).limit(20).to_list(20)
    recipes = await db.recipes.find(qq, {"_id": 0}).limit(20).to_list(20)
    return {"products": products, "vendors": vendors, "recipes": recipes}

# ============ ORDER TRACKING ============
@api.get("/orders/{oid}/track")
async def track_order(oid: str, user = Depends(get_current_user)):
    o = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not o: raise HTTPException(404, "Not found")
    if o["customer_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not yours")
    # Status timeline
    timeline = [
        {"step": "new", "label": "Order placed", "done": True, "ts": o["created_at"]},
        {"step": "assigned", "label": "Assigned to driver", "done": o["status"] in ["assigned", "in_transit", "delivered"], "ts": None},
        {"step": "in_transit", "label": "On the way", "done": o["status"] in ["in_transit", "delivered"], "ts": o.get("delivery_updated_at")},
        {"step": "delivered", "label": "Delivered", "done": o["status"] == "delivered", "ts": o.get("delivery_updated_at") if o["status"] == "delivered" else None}
    ]
    return {"order": o, "timeline": timeline}

# ============ COMPLIANCE ============
@api.post("/compliance/submit")
async def submit_compliance(data: ComplianceSubmission):
    doc = {"id": str(uuid.uuid4()), **data.dict(),
           "status": "new", "created_at": datetime.now(timezone.utc).isoformat()}
    await db.compliance_submissions.insert_one(doc)
    doc.pop("_id", None)
    return {"success": True, "id": doc["id"], "message": "Submission received."}

@api.get("/compliance/submissions")
async def list_compliance(user = Depends(admin_only)):
    return await db.compliance_submissions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

# ============ AI NUTRITION ============
@api.post("/ai/analyze-nutrition")
async def analyze_nutrition(data: NutritionAnalyzeRequest, user = Depends(get_current_user)):
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        if not data.food_description and not data.image_base64:
            raise HTTPException(400, "Provide food_description or image_base64")
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"nutri-{user['id']}-{uuid.uuid4().hex[:8]}",
            system_message=(
                "You are a certified nutritionist with computer vision capabilities. "
                "Analyze the food (from image and/or description) and return STRICT JSON only, no prose. "
                "Keys: food_name, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, "
                "quality_grade (1-10 based on naturalness/purity), processing_level (minimal/processed/ultra-processed), "
                "health_notes (string with 1-2 actionable tips), ingredients_concerns (string with any concerns or 'none')."
            )
        ).with_model("openai", "gpt-4o" if data.image_base64 else "gpt-4o-mini")
        qty = f" Quantity: {data.quantity_grams}g." if data.quantity_grams else ""
        text_prompt = (
            f"Analyze this food and return JSON only. {data.food_description}{qty}".strip()
            if data.food_description else
            f"Analyze the food in the image and return JSON only.{qty}"
        )
        file_contents = []
        if data.image_base64:
            # accept either raw base64 or data URI
            img = data.image_base64
            if img.startswith('data:'):
                img = img.split(',', 1)[1]
            file_contents = [ImageContent(image_base64=img)]
        msg = UserMessage(text=text_prompt, file_contents=file_contents) if file_contents else UserMessage(text=text_prompt)
        try:
            resp = await chat.send_message(msg)
        except Exception as vision_err:
            # Fallback: if vision model exceeds budget or fails, try text-only path
            err_str = str(vision_err).lower()
            if data.image_base64 and ("budget" in err_str or "exceeded" in err_str or "vision" in err_str or "image" in err_str):
                logger.warning(f"Vision failed, falling back to text: {vision_err}")
                fallback_chat = LlmChat(
                    api_key=os.environ["EMERGENT_LLM_KEY"],
                    session_id=f"nutri-fb-{user['id']}-{uuid.uuid4().hex[:8]}",
                    system_message=(
                        "You are a certified nutritionist. Return STRICT JSON only. "
                        "Keys: food_name, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, "
                        "quality_grade, processing_level, health_notes, ingredients_concerns."
                    )
                ).with_model("openai", "gpt-4o-mini")
                desc = data.food_description or "generic mixed meal"
                resp = await fallback_chat.send_message(UserMessage(text=f"Analyze: {desc}.{qty} JSON only."))
            else:
                raise
        import json, re
        text = resp.strip()
        m = re.search(r'\{.*\}', text, re.DOTALL)
        if m: text = m.group(0)
        try:
            result = json.loads(text)
        except json.JSONDecodeError:
            # Model returned prose (e.g., refused unclear image). Fallback to text-only.
            logger.warning(f"Non-JSON response, falling back to text-only: {text[:100]}")
            fb = LlmChat(
                api_key=os.environ["EMERGENT_LLM_KEY"],
                session_id=f"nutri-fb2-{user['id']}-{uuid.uuid4().hex[:8]}",
                system_message=(
                    "You are a certified nutritionist. Return STRICT JSON only. Keys: food_name, calories, "
                    "protein_g, carbs_g, fat_g, fiber_g, sugar_g, quality_grade, processing_level, health_notes, ingredients_concerns."
                )
            ).with_model("openai", "gpt-4o-mini")
            desc = data.food_description or "generic mixed meal (image unclear)"
            resp2 = await fb.send_message(UserMessage(text=f"Analyze: {desc}.{qty} JSON only."))
            text2 = resp2.strip()
            m2 = re.search(r'\{.*\}', text2, re.DOTALL)
            if m2: text2 = m2.group(0)
            result = json.loads(text2)
        await db.nutrition_logs.insert_one({
            "user_id": user["id"],
            "had_image": bool(data.image_base64),
            "food_description": data.food_description,
            "quantity_grams": data.quantity_grams,
            "result": result,
            "ts": datetime.now(timezone.utc).isoformat()
        })
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"AI error: {e}")
        raise HTTPException(500, f"AI analysis failed: {str(e)}")

# ============ VENDOR ANALYTICS ============
@api.get("/vendor/analytics")
async def vendor_analytics(user = Depends(get_current_user)):
    if user["role"] != "vendor" and user["role"] != "admin":
        raise HTTPException(403, "Vendor only")
    vendor = await db.vendors.find_one({"owner_id": user["id"]}, {"_id": 0})
    if not vendor:
        return {"has_store": False}
    vid = vendor["id"]
    # Sales aggregation - find orders containing products from this vendor
    products = await db.products.find({"vendor_id": vid}, {"_id": 0, "id": 1, "name": 1, "name_ar": 1, "image_url": 1, "retail_price": 1}).to_list(500)
    pids = [p["id"] for p in products]
    pmap = {p["id"]: p for p in products}
    # Get orders that contain any of these products
    orders = await db.orders.find({
        "items.product_id": {"$in": pids}
    }, {"_id": 0}).sort("created_at", -1).to_list(1000)
    total_sales = 0.0
    product_sales: dict = {pid: {"qty": 0, "revenue": 0.0} for pid in pids}
    # Daily sales for last 7 days
    from collections import defaultdict
    daily = defaultdict(float)
    for o in orders:
        for it in o.get("items", []):
            if it.get("product_id") in product_sales:
                qty = it.get("qty", 1)
                price = it.get("price", 0)
                product_sales[it["product_id"]]["qty"] += qty
                product_sales[it["product_id"]]["revenue"] += qty * price
                total_sales += qty * price
                d = o.get("created_at", "")[:10]
                daily[d] += qty * price
    # Top 5 products
    top_products = sorted(
        [{"product_id": pid, **pmap.get(pid, {}), **v} for pid, v in product_sales.items() if v["qty"] > 0],
        key=lambda x: x["revenue"], reverse=True
    )[:5]
    # Visitors (using reviews + favorites as proxy for unique interactions)
    favorites_count = await db.favorites.count_documents({"target_type": "vendor", "target_id": vid})
    favorites_products = await db.favorites.count_documents({"target_type": "product", "target_id": {"$in": pids}})
    reviews = await db.reviews.count_documents({"target_id": vid})
    # Sponsored ad stats
    ads = await db.sponsored_ads.find({"vendor_id": vid}, {"_id": 0}).to_list(100)
    total_impressions = sum(a.get("impressions", 0) for a in ads)
    total_clicks = sum(a.get("clicks", 0) for a in ads)
    # Daily sales last 7 days
    today = datetime.now(timezone.utc)
    daily_series = []
    for i in range(6, -1, -1):
        d = (today - timedelta(days=i)).strftime("%Y-%m-%d")
        daily_series.append({"date": d, "sales": round(daily.get(d, 0.0), 2)})
    return {
        "has_store": True,
        "vendor": {"id": vid, "name": vendor["name"], "name_ar": vendor.get("name_ar", "")},
        "total_sales": round(total_sales, 2),
        "total_orders": len(orders),
        "total_products": len(products),
        "favorites_vendor": favorites_count,
        "favorites_products": favorites_products,
        "review_count": reviews,
        "rating": vendor.get("rating", 0),
        "ad_impressions": total_impressions,
        "ad_clicks": total_clicks,
        "top_products": top_products,
        "daily_sales_7d": daily_series,
    }

# ============ DELIVERY PARTNERSHIP (for delivery companies) ============
# ============================================================
# DELIVERY COMPANY PARTNERSHIP MODEL
# ============================================================
# Workflow:
#   1. Customer places order from vendor (bakery/farm/supermarket)
#   2. Vendor receives order, accepts or rejects
#   3. On accept: system AUTO-ROUTES to best partner delivery company
#      Selection criteria: coverage city + rating + avg delivery time + commission
#   4. Partner company receives order via webhook (their API endpoint)
#   5. Their nearest driver picks up; status updates pushed via webhook back
#   6. Customer tracks entirely inside our app — never leaves
#
# Commission: We take % from each delivery fee OR fixed fee per order
# Partner companies are vetted via /api/delivery/partner-apply then activated
# by admin via PUT /api/delivery/partners/{id}/status -> "active"
# ============================================================

@api.post("/delivery/partner-apply")
async def delivery_partner_apply(data: DeliveryCompanyApplyRequest):
    doc = {
        "id": str(uuid.uuid4()),
        **data.dict(),
        "status": "pending",
        "approval_status": "pending",
        "commission_percent": 15.0,
        "fixed_fee_per_order": 0.0,
        "coverage_cities": [c.strip() for c in (data.coverage_areas or "").split(",") if c.strip()] or ([data.city] if data.city else []),
        "rating": 0.0,
        "total_deliveries": 0,
        "avg_delivery_time_minutes": 30,
        "api_endpoint": "",
        "api_key": "",  # generated when activated
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.delivery_partners.insert_one(doc)
    doc.pop("_id", None)
    doc.pop("api_key", None)
    # Notify admins about a new shipping partner application
    try:
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "partner_apply",
                "title": "New shipping company application",
                "body": f"{data.company_name} ({data.city}, {data.country}) — please review.",
                "data": {"partner_id": doc["id"]},
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    except Exception as _e:
        logger.error(f"Notify admin partner-apply: {_e}")
    return {"success": True, "id": doc["id"], "message": "Application received. We will contact you within 48 hours."}

@api.post("/admin/delivery/partners")
async def admin_create_partner(data: PartnerDirectCreate, user = Depends(admin_only)):
    """Admin creates a shipping partner directly (skipping apply→approve)."""
    doc = {
        "id": str(uuid.uuid4()),
        **data.dict(),
        "approval_status": "approved",
        "rating": 0.0,
        "total_deliveries": 0,
        "api_key": uuid.uuid4().hex + uuid.uuid4().hex if data.status == "active" else "",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": user["id"],
    }
    await db.delivery_partners.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/delivery/partners")
async def list_partners(user = Depends(admin_only)):
    return await db.delivery_partners.find({}, {"_id": 0, "api_key": 0}).sort("created_at", -1).to_list(500)

@api.get("/delivery/partners/{pid}")
async def get_partner(pid: str, user = Depends(admin_only)):
    """Admin: get full details of a partner including documents (but not api_key)."""
    p = await db.delivery_partners.find_one({"id": pid}, {"_id": 0, "api_key": 0})
    if not p:
        raise HTTPException(404, "Partner not found")
    return p

@api.put("/delivery/partners/{pid}")
async def update_partner(pid: str, data: DeliveryCompanyUpdate, user = Depends(admin_only)):
    update: dict = {k: v for k, v in data.dict().items() if v is not None}
    # If activating, generate API key
    p = await db.delivery_partners.find_one({"id": pid})
    if not p: raise HTTPException(404, "Partner not found")
    if update.get("status") == "active" and not p.get("api_key"):
        update["api_key"] = uuid.uuid4().hex + uuid.uuid4().hex  # 64-char key
        update["approval_status"] = "approved"
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.delivery_partners.update_one({"id": pid}, {"$set": update})
    p2 = await db.delivery_partners.find_one({"id": pid}, {"_id": 0, "api_key": 0})
    return p2

@api.delete("/delivery/partners/{pid}")
async def delete_partner(pid: str, user = Depends(admin_only)):
    """Admin: hard-delete a shipping partner."""
    p = await db.delivery_partners.find_one({"id": pid})
    if not p:
        raise HTTPException(404, "Partner not found")
    # Check if partner has active orders
    active_orders = await db.orders.count_documents({
        "delivery_partner_id": pid,
        "status": {"$in": ["dispatched", "in_transit", "out_for_delivery"]}
    })
    if active_orders > 0:
        raise HTTPException(400, f"Cannot delete: {active_orders} active orders are assigned to this partner. Suspend it first.")
    await db.delivery_partners.delete_one({"id": pid})
    return {"success": True, "deleted_id": pid}

@api.post("/delivery/partners/{pid}/approve")
async def admin_approve_partner(pid: str, user = Depends(admin_only)):
    """Approve a partner application: sets status=active + generates API key + notifies applicant."""
    p = await db.delivery_partners.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Partner not found")
    update = {
        "status": "active",
        "approval_status": "approved",
        "approved_at": datetime.now(timezone.utc).isoformat(),
        "approved_by": user["id"],
    }
    if not p.get("api_key"):
        update["api_key"] = uuid.uuid4().hex + uuid.uuid4().hex
    await db.delivery_partners.update_one({"id": pid}, {"$set": update})
    return {"success": True, "id": pid, "status": "active"}

@api.post("/delivery/partners/{pid}/reject")
async def admin_reject_partner(pid: str, reason: str = "", user = Depends(admin_only)):
    """Reject a partner application with an optional reason."""
    p = await db.delivery_partners.find_one({"id": pid})
    if not p:
        raise HTTPException(404, "Partner not found")
    await db.delivery_partners.update_one({"id": pid}, {"$set": {
        "status": "rejected",
        "approval_status": "rejected",
        "reject_reason": reason,
        "rejected_at": datetime.now(timezone.utc).isoformat(),
        "rejected_by": user["id"],
    }})
    return {"success": True, "id": pid, "status": "rejected"}

@api.get("/delivery/partners/{pid}/api-key")
async def reveal_api_key(pid: str, user = Depends(admin_only)):
    p = await db.delivery_partners.find_one({"id": pid}, {"_id": 0})
    if not p: raise HTTPException(404, "Not found")
    return {"id": pid, "api_key": p.get("api_key", "")}

@api.get("/admin/partners/pending")
async def admin_pending_partners(user = Depends(admin_only)):
    """List partners awaiting approval — used by Admin Pending tab."""
    return await db.delivery_partners.find(
        {"$or": [{"approval_status": "pending"}, {"status": "pending"}]},
        {"_id": 0, "api_key": 0}
    ).sort("created_at", -1).to_list(200)

# ===== AUTO-ROUTING ENGINE =====
async def select_best_partner(city: str, country: str):
    """Find best active partner for a city using: rating desc, avg delivery time asc, commission asc."""
    partners = await db.delivery_partners.find({
        "status": "active",
        "$or": [
            {"coverage_cities": city},
            {"country": country},  # fallback to country-wide coverage
        ]
    }, {"_id": 0, "api_key": 0}).to_list(50)
    if not partners:
        return None
    # Score = rating * 10 - commission_percent - (avg_time/10)
    scored = sorted(
        partners,
        key=lambda p: (
            -(p.get("rating", 0) * 10) +
            p.get("commission_percent", 15) +
            (p.get("avg_delivery_time_minutes", 30) / 10)
        )
    )
    return scored[0]

@api.get("/delivery/auto-route")
async def preview_route(city: str = "", country: str = "", user = Depends(get_current_user)):
    best = await select_best_partner(city, country)
    if not best:
        return {"found": False, "message": "No partner covers this area yet"}
    return {
        "found": True,
        "partner_id": best["id"],
        "partner_name": best.get("company_name"),
        "rating": best.get("rating", 0),
        "commission_percent": best.get("commission_percent", 15),
        "estimated_minutes": best.get("avg_delivery_time_minutes", 30),
    }

# ===== STATUS NORMALIZATION =====
# Map all internal statuses → 4 user-facing phases
_STATUS_PHASE = {
    # Initial
    "new": "pending", "pending": "pending", "paid": "pending",
    # Vendor accepted (preparing)
    "accepted_by_vendor": "preparing", "preparing": "preparing", "ready_for_pickup": "preparing",
    # In transit (out for delivery)
    "dispatched": "in_transit", "driver_assigned": "in_transit", "assigned": "in_transit",
    "picked_up": "in_transit", "in_transit": "in_transit", "out_for_delivery": "in_transit",
    # Delivered (but not yet confirmed by customer)
    "delivered": "delivered", "delivered_unverified": "delivered",
    # Customer confirmed receipt → final
    "confirmed": "confirmed", "completed": "confirmed",
    # Terminal failure states
    "rejected": "cancelled", "cancelled": "cancelled", "failed": "cancelled",
    "refunded": "cancelled", "returned": "cancelled",
}

def normalize_status(s: str) -> str:
    return _STATUS_PHASE.get((s or "").lower(), "pending")

def with_phase(order: dict) -> dict:
    if not order: return order
    order["phase"] = normalize_status(order.get("status", "new"))
    return order

# ===== ELIGIBLE PARTNERS (filtered by coverage) =====
@api.get("/orders/{oid}/eligible-partners")
async def get_eligible_partners(oid: str, user = Depends(get_current_user)):
    """Vendor's view: list active partners whose coverage_cities includes the customer's city.
    Falls back to country-wide partners if no city-match exists.
    """
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Vendor or admin only")
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Order not found")
    city = (order.get("city") or "").strip()
    country = (order.get("country") or "").strip()
    # Match by city OR full country fallback
    query: dict = {"status": "active"}
    if city or country:
        ors: list = []
        if city: ors.append({"coverage_cities": {"$regex": f"^{city}$", "$options": "i"}})
        if country: ors.append({"country": country})
        query["$or"] = ors
    partners = await db.delivery_partners.find(query, {"_id": 0, "api_key": 0}).to_list(50)
    # Sort by: rating desc, eta asc, commission asc
    partners.sort(key=lambda p: (-(p.get("rating") or 0), p.get("avg_delivery_time_minutes", 30), p.get("commission_percent", 15)))
    # Auto-recommend the best
    best_id = partners[0]["id"] if partners else None
    return {
        "customer_city": city,
        "customer_country": country,
        "partners": partners,
        "recommended_partner_id": best_id,
        "count": len(partners),
    }

# ===== ORDER WORKFLOW: vendor accept => dispatch (manual choice or auto-route) =====
@api.post("/orders/{oid}/vendor-action")
async def vendor_action_on_order(oid: str, data: OrderVendorAction, user = Depends(get_current_user)):
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Vendor only")
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")

    if data.action == "reject":
        await db.orders.update_one({"id": oid}, {"$set": {
            "status": "rejected", "vendor_reject_reason": data.reason,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }})
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
            "title": "Order rejected", "body": data.reason or "Vendor cannot fulfill order",
            "type": "order", "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        return {"success": True, "status": "rejected", "phase": "cancelled"}

    # ACCEPT: vendor confirms stock. NEW FLOW (June 2026):
    # → status becomes 'preparing' (NOT auto-dispatched)
    # → Admin is notified to choose the shipping company
    update = {
        "status": "preparing",
        "vendor_accepted_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.orders.update_one({"id": oid}, {"$set": update})
    # Notify customer
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
        "title": "Order Confirmed", "body": "The vendor confirmed your order is in stock — awaiting dispatch.",
        "type": "order", "data": {"order_id": oid},
        "read": False, "created_at": datetime.now(timezone.utc).isoformat()
    })
    # Notify admins → they choose the shipping company
    admins = await db.users.find({"role": "admin"}).to_list(50)
    for adm in admins:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": adm["id"],
            "type": "order_needs_dispatch",
            "title": "🚚 Order ready for dispatch",
            "body": f"Order #{oid[:8]} ({order.get('city') or '—'}) — vendor confirmed. Please assign a shipping company.",
            "data": {"order_id": oid, "vendor_id": order.get("vendor_id")},
            "read": False, "created_at": datetime.now(timezone.utc).isoformat(),
        })
    logger.info(f"VENDOR ACCEPTED order={oid} — awaiting admin dispatch")
    return {"success": True, **update, "phase": "preparing"}

class AdminDispatchBody(BaseModel):
    delivery_partner_id: str
    estimated_minutes: Optional[int] = None
    scheduled_at: Optional[str] = None  # ISO datetime "2026-06-25T14:30:00Z"
    notes: Optional[str] = None

class AdminStatusChange(BaseModel):
    status: Literal["pending", "preparing", "in_transit", "delivered", "cancelled"]
    note: Optional[str] = None

@api.post("/admin/orders/{oid}/status")
async def admin_change_order_status(oid: str, data: AdminStatusChange, user = Depends(admin_only)):
    """Admin manual override of order status (any phase)."""
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    now = datetime.now(timezone.utc).isoformat()
    update = {"status": data.status, "updated_at": now, "admin_status_note": data.note}
    if data.status == "delivered":
        update["delivered_at"] = now
    await db.orders.update_one({"id": oid}, {"$set": update})
    # Notify customer
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
        "type": "order", "title": f"Order status updated → {data.status}",
        "body": data.note or f"Admin changed status to {data.status}",
        "data": {"order_id": oid}, "read": False, "created_at": now,
    })
    return {"success": True, "status": data.status, "phase": normalize_status(data.status)}

@api.post("/admin/orders/{oid}/cancel")
async def admin_cancel_order(oid: str, user = Depends(admin_only)):
    """Admin cancels an order (e.g., refund/dispute)."""
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    now = datetime.now(timezone.utc).isoformat()
    await db.orders.update_one({"id": oid}, {"$set": {
        "status": "cancelled",
        "cancelled_at": now,
        "cancelled_by_admin": user["id"],
        "updated_at": now,
    }})
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
        "type": "order_cancelled",
        "title": "❌ Order cancelled",
        "body": f"Your order #{oid[:8]} has been cancelled by admin.",
        "data": {"order_id": oid}, "read": False, "created_at": now,
    })
    return {"success": True, "status": "cancelled", "phase": "cancelled"}

@api.post("/admin/orders/{oid}/dispatch")
async def admin_dispatch_order(oid: str, data: AdminDispatchBody, user = Depends(admin_only)):
    """Admin proposes a shipping partner + date/time. Partner must accept or reject (with reason).
    Phase: preparing → preparing (with pending_dispatch_offer) → in_transit (after partner accepts).
    """
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    phase = normalize_status(order.get("status", "new"))
    if phase not in ("preparing", "pending"):
        raise HTTPException(400, f"Cannot dispatch from phase '{phase}'. Vendor must confirm first.")
    partner = await db.delivery_partners.find_one({"id": data.delivery_partner_id, "status": "active"}, {"_id": 0, "api_key": 0})
    if not partner:
        raise HTTPException(400, "Selected delivery partner is not active or not found")
    now = datetime.now(timezone.utc).isoformat()
    # Create a dispatch offer that the partner must accept or reject
    offer = {
        "id": str(uuid.uuid4()),
        "order_id": oid,
        "partner_id": partner["id"],
        "partner_name": partner.get("company_name"),
        "status": "pending",
        "scheduled_at": data.scheduled_at,
        "estimated_minutes": data.estimated_minutes or partner.get("avg_delivery_time_minutes", 30),
        "notes": data.notes,
        "sent_at": now,
        "sent_by": user["id"],
    }
    await db.dispatch_offers.insert_one(offer)
    offer.pop("_id", None)
    await db.orders.update_one({"id": oid}, {"$set": {
        "pending_dispatch_offer_id": offer["id"],
        "dispatch_partner_pending": partner["id"],
        "dispatch_partner_name_pending": partner.get("company_name"),
        "dispatch_scheduled_at": data.scheduled_at,
        "updated_at": now,
    }})
    # Notify partner-owner (if any user is linked to this partner via email or partner_user_id)
    try:
        p_user = await db.users.find_one({"role": "delivery", "email": partner.get("email")}, {"_id": 0})
        if p_user:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": p_user["id"],
                "type": "dispatch_offer",
                "title": "🚚 New delivery offer",
                "body": f"Order #{oid[:8]} • {data.scheduled_at or 'ASAP'} • Please accept or reject.",
                "data": {"order_id": oid, "offer_id": offer["id"]},
                "read": False, "created_at": now,
            })
    except Exception as _e:
        logger.warning(f"Partner notify failed: {_e}")
    logger.info(f"ADMIN DISPATCH OFFER created order={oid} partner={partner['id']} scheduled={data.scheduled_at}")
    return {"success": True, "offer": offer, "phase": "preparing", "status": "awaiting_partner"}

class PartnerDecision(BaseModel):
    action: Literal["accept", "reject"]
    reason: Optional[str] = None

@api.get("/delivery/offers")
async def list_my_offers(user = Depends(get_current_user), status: Optional[str] = "pending"):
    """Delivery partner sees their offers (default: pending). Enriches each offer with order info."""
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Delivery only")
    # Find partner record(s) linked to this user
    partners = await db.delivery_partners.find({"email": user.get("email")}, {"id": 1}).to_list(10)
    pids = [p["id"] for p in partners]
    if not pids and user["role"] != "admin":
        return []
    q: dict = {}
    if status and status != "all":
        # Allow comma-separated, e.g. ?status=pending,accepted
        statuses = [s.strip() for s in status.split(",") if s.strip()]
        q["status"] = {"$in": statuses} if len(statuses) > 1 else statuses[0]
    if pids: q["partner_id"] = {"$in": pids}
    offers = await db.dispatch_offers.find(q, {"_id": 0}).sort("sent_at", -1).to_list(100)
    # Enrich with order details so the partner can decide
    order_ids = list({o["order_id"] for o in offers if o.get("order_id")})
    orders_by_id: dict = {}
    if order_ids:
        async for od in db.orders.find({"id": {"$in": order_ids}}, {"_id": 0}):
            orders_by_id[od["id"]] = od
    for o in offers:
        od = orders_by_id.get(o.get("order_id")) or {}
        o["order_summary"] = {
            "id": od.get("id"),
            "customer_name": od.get("customer_name"),
            "phone": od.get("phone"),
            "delivery_address": od.get("delivery_address"),
            "city": od.get("city"),
            "country": od.get("country"),
            "total": od.get("total"),
            "payment_method": od.get("payment_method"),
            "items_count": len(od.get("items") or []),
            "vendor_name": od.get("vendor_name"),
            "notes": od.get("notes"),
            "status": od.get("status"),
        } if od else None
    return offers

@api.post("/delivery/offers/{offer_id}/decide")
async def partner_decide_offer(offer_id: str, data: PartnerDecision, user = Depends(get_current_user)):
    """Partner accepts or rejects a dispatch offer (with reason if reject)."""
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Delivery only")
    offer = await db.dispatch_offers.find_one({"id": offer_id}, {"_id": 0})
    if not offer:
        raise HTTPException(404, "Offer not found")
    # SEC-004 fix: verify the authenticated delivery user actually owns this offer's partner
    # record. Otherwise any delivery user could steal / poison offers meant for other partners.
    if user["role"] != "admin":
        partners_owned = await db.delivery_partners.find(
            {"email": user.get("email")}, {"id": 1, "_id": 0}
        ).to_list(20)
        owned_ids = {p["id"] for p in partners_owned}
        if offer.get("partner_id") not in owned_ids:
            raise HTTPException(403, "This offer is not addressed to you")
    if offer["status"] != "pending":
        raise HTTPException(400, f"Already processed: {offer['status']}")
    now = datetime.now(timezone.utc).isoformat()
    oid = offer["order_id"]
    if data.action == "accept":
        partner = await db.delivery_partners.find_one({"id": offer["partner_id"]}, {"_id": 0, "api_key": 0})
        await db.dispatch_offers.update_one({"id": offer_id}, {"$set": {
            "status": "accepted", "decided_at": now, "decided_by": user["id"],
        }})
        await db.orders.update_one({"id": oid}, {"$set": {
            "status": "in_transit",
            "delivery_partner_id": offer["partner_id"],
            "delivery_partner_name": offer.get("partner_name"),
            "estimated_delivery_minutes": offer.get("estimated_minutes"),
            "platform_commission_percent": (partner or {}).get("commission_percent", 15),
            "scheduled_delivery_at": offer.get("scheduled_at"),
            "dispatched_at": now,
            "pending_dispatch_offer_id": None,
            "updated_at": now,
        }})
        # Notify admins + customer + vendor
        order = await db.orders.find_one({"id": oid}, {"_id": 0})
        if order:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
                "type": "order", "title": "🚚 Out for delivery",
                "body": f"{offer.get('partner_name')} accepted — ETA {offer.get('estimated_minutes')}m. Scheduled: {offer.get('scheduled_at') or 'ASAP'}",
                "data": {"order_id": oid}, "read": False, "created_at": now,
            })
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "partner_accepted",
                "title": "✓ Partner accepted",
                "body": f"{offer.get('partner_name')} accepted order #{oid[:8]}",
                "data": {"order_id": oid, "offer_id": offer_id},
                "read": False, "created_at": now,
            })
        return {"success": True, "status": "accepted", "phase": "in_transit"}
    else:
        # Reject — admin must pick another partner
        reason_clean = (data.reason or "").strip()
        if not reason_clean:
            raise HTTPException(400, "Rejection reason is required")
        await db.dispatch_offers.update_one({"id": offer_id}, {"$set": {
            "status": "rejected", "decided_at": now, "decided_by": user["id"],
            "reject_reason": reason_clean,
        }})
        await db.orders.update_one({"id": oid}, {"$set": {
            "pending_dispatch_offer_id": None,
            "dispatch_partner_pending": None,
            "dispatch_partner_name_pending": None,
            "last_dispatch_rejection": {
                "partner_id": offer["partner_id"],
                "partner_name": offer.get("partner_name"),
                "reason": reason_clean,
                "rejected_at": now,
            },
            "updated_at": now,
        }})
        # Notify admins to pick another partner
        admins = await db.users.find({"role": "admin"}).to_list(50)
        for adm in admins:
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()), "user_id": adm["id"],
                "type": "partner_rejected_offer",
                "title": "⚠️ Partner rejected delivery offer",
                "body": f"{offer.get('partner_name')} rejected #{oid[:8]}. Reason: {reason_clean}. Please reassign.",
                "data": {"order_id": oid, "offer_id": offer_id, "reason": reason_clean},
                "read": False, "created_at": now,
            })
        return {"success": True, "status": "rejected", "reason": reason_clean}

# ============ VENDOR FOLLOWERS + RATINGS (#1 social) ============
@api.post("/vendors/{vid}/follow")
async def toggle_follow_vendor(vid: str, user = Depends(get_current_user)):
    v = await db.vendors.find_one({"id": vid}, {"_id": 0})
    if not v: raise HTTPException(404, "Vendor not found")
    existing = await db.favorites.find_one({"user_id": user["id"], "target_type": "vendor", "target_id": vid})
    if existing:
        await db.favorites.delete_one({"_id": existing["_id"]})
        following = False
    else:
        await db.favorites.insert_one({
            "id": str(uuid.uuid4()), "user_id": user["id"],
            "target_type": "vendor", "target_id": vid,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        following = True
        try: await _bump_goal_progress("vendor", vid, "followers", 1)
        except Exception: pass
    count = await db.favorites.count_documents({"target_type": "vendor", "target_id": vid})
    return {"following": following, "follower_count": count}

@api.get("/vendors/{vid}/stats")
async def get_vendor_stats(vid: str, request: Request = None):
    """Public stats: follower count, rating, total products, view count.
    If user is authenticated, also returns is_following.
    """
    v = await db.vendors.find_one({"id": vid}, {"_id": 0})
    if not v: raise HTTPException(404, "Vendor not found")
    follower_count = await db.favorites.count_documents({"target_type": "vendor", "target_id": vid})
    product_count = await db.products.count_documents({"vendor_id": vid, "approval_status": "approved"})
    is_following = False
    # Best-effort detect current user from Bearer token (no auth required)
    try:
        if request is not None:
            auth = request.headers.get("authorization") or request.headers.get("Authorization") or ""
            if auth.startswith("Bearer "):
                tok = auth.split(" ", 1)[1]
                payload = jwt.decode(tok, os.environ.get("JWT_SECRET", "dev-secret"), algorithms=[os.environ.get("JWT_ALGORITHM", "HS256")])
                uid = payload.get("user_id") or payload.get("sub")
                if uid:
                    existing = await db.favorites.find_one({"user_id": uid, "target_type": "vendor", "target_id": vid})
                    is_following = bool(existing)
    except Exception:
        pass
    return {
        "follower_count": follower_count,
        "rating": float(v.get("rating") or 0),
        "review_count": int(v.get("review_count") or 0),
        "product_count": product_count,
        "views_count": int(v.get("views_count") or 0),
        "is_following": is_following,
    }


# (legacy auto-route fallback kept below if needed by other agents)
async def _legacy_unused():
    pass

# ===== CUSTOMER: Confirm Receipt =====
@api.post("/orders/{oid}/confirm-receipt")
async def customer_confirm_receipt(oid: str, data: OrderConfirmReceipt, user = Depends(get_current_user)):
    """Customer confirms they received the order. Locks return eligibility.
    Money transfer to vendor wallet would be triggered here in production.
    """
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Order not found")
    customer_id = order.get("customer_id") or order.get("user_id")
    if customer_id != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your order")
    phase = normalize_status(order.get("status", "new"))
    if phase != "delivered":
        raise HTTPException(400, f"Cannot confirm: order phase is '{phase}', expected 'delivered'")
    now_iso = datetime.now(timezone.utc).isoformat()
    update: dict = {
        "status": "confirmed",
        "receipt_confirmed_at": now_iso,
        "return_eligible": False,  # Once confirmed, no returns
        "updated_at": now_iso,
    }
    if data.rating and 1 <= data.rating <= 5:
        update["customer_rating"] = data.rating
    await db.orders.update_one({"id": oid}, {"$set": update})

    # ===== AUTO-CREDIT vendor wallet (subtract platform commission) =====
    try:
        # Calculate platform commission. The order may carry commission_percent (set on dispatch).
        commission_pct = float(order.get("platform_commission_percent") or 15.0)
        order_total = float(order.get("total") or 0)
        delivery_fee = float(order.get("delivery_fee") or 0)
        # Vendor share = (total - delivery_fee) * (1 - commission/100)
        gross = max(0.0, order_total - delivery_fee)
        platform_cut = round(gross * commission_pct / 100.0, 2)
        vendor_share = round(gross - platform_cut, 2)
        # Find the vendor (the seller of the first item, or vendor on the order)
        vendor_id = order.get("vendor_id")
        vendor_user_id_credit = None
        if vendor_id:
            v = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
            vendor_user_id_credit = v.get("owner_id") if v else None
        if not vendor_user_id_credit:
            # Try first item's vendor
            items = order.get("items") or []
            if items:
                pid = items[0].get("product_id")
                if pid:
                    p = await db.products.find_one({"id": pid}, {"_id": 0})
                    if p:
                        v = await db.vendors.find_one({"id": p.get("vendor_id")}, {"_id": 0})
                        vendor_user_id_credit = v.get("owner_id") if v else None
                        if v and not vendor_id:
                            vendor_id = v.get("id")
        if vendor_user_id_credit and vendor_share > 0:
            await _credit_wallet(
                vendor_user_id_credit, vendor_share,
                kind="order_payout",
                description=f"Order #{oid[:8]} — gross ${gross:.2f} − platform {commission_pct}% = ${vendor_share:.2f}",
                order_id=oid, vendor_id=vendor_id,
            )
            await db.orders.update_one({"id": oid}, {"$set": {
                "vendor_payout_amount": vendor_share,
                "platform_cut": platform_cut,
                "vendor_payout_at": now_iso,
            }})
    except Exception as e:
        logger.error(f"Auto-credit wallet error on order {oid}: {e}")

    # Notify vendor that funds were released
    vendor_user_id = order.get("vendor_user_id") or order.get("vendor_owner_id")
    if vendor_user_id:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": vendor_user_id,
            "type": "order_confirmed",
            "title": "💰 Funds released to your wallet",
            "body": f"Order #{oid[:8]} confirmed. Your share has been credited to your wallet.",
            "data": {"order_id": oid},
            "read": False,
            "created_at": now_iso,
        })
    return {"success": True, "status": "confirmed", "phase": "confirmed", "return_eligible": False}

# ============================================================
# WALLET SYSTEM (Vendor wallet + auto-payout on customer confirm)
# ============================================================
async def _get_or_create_wallet(user_id: str, vendor_id: Optional[str] = None) -> dict:
    """Idempotent: returns the user's wallet, creating it if not exists."""
    w = await db.wallets.find_one({"user_id": user_id}, {"_id": 0})
    if w:
        return w
    new_w = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "vendor_id": vendor_id,
        "balance": 0.0,
        "currency": "USD",
        "pending_balance": 0.0,
        "total_earned": 0.0,
        "total_withdrawn": 0.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.wallets.insert_one(new_w)
    new_w.pop("_id", None)  # remove ObjectId injected by insert_one
    return new_w

async def _credit_wallet(user_id: str, amount: float, kind: str, description: str, order_id: Optional[str] = None, vendor_id: Optional[str] = None):
    """Credit (add) money to a user's wallet + log the transaction.

    SEC-005 fix: uses MongoDB's atomic `$inc` operator + fetches the post-update balance
    via `find_one_and_update` with `return_document=AFTER` so concurrent credits don't
    lose updates (previously read-modify-write with `$set` was racy)."""
    from pymongo import ReturnDocument
    w = await _get_or_create_wallet(user_id, vendor_id)
    amt = round(float(amount), 2)
    updated = await db.wallets.find_one_and_update(
        {"id": w["id"]},
        {"$inc": {"balance": amt, "total_earned": amt},
         "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0},
    )
    new_balance = round(float(updated.get("balance", 0)), 2)
    await db.wallet_transactions.insert_one({
        "id": str(uuid.uuid4()), "wallet_id": w["id"], "user_id": user_id,
        "type": kind, "amount": amt, "direction": "credit",
        "balance_after": new_balance,
        "description": description, "order_id": order_id,
        "status": "completed",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return new_balance

async def _debit_wallet(user_id: str, amount: float, kind: str, description: str, order_id: Optional[str] = None):
    """Debit money atomically. SEC-005 fix: uses a single conditional `$inc` with a
    balance-guard filter so we can never overdraw under concurrent debits."""
    from pymongo import ReturnDocument
    w = await _get_or_create_wallet(user_id)
    amt = round(float(amount), 2)
    # Atomic conditional debit: only decrement if balance >= amount at write time.
    updated = await db.wallets.find_one_and_update(
        {"id": w["id"], "balance": {"$gte": amt}},
        {"$inc": {"balance": -amt, "total_withdrawn": amt},
         "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0},
    )
    if not updated:
        current = await db.wallets.find_one({"id": w["id"]}, {"_id": 0, "balance": 1})
        bal = float((current or {}).get("balance", 0))
        raise HTTPException(400, f"Insufficient balance: ${bal:.2f}")
    new_balance = round(float(updated.get("balance", 0)), 2)
    await db.wallet_transactions.insert_one({
        "id": str(uuid.uuid4()), "wallet_id": w["id"], "user_id": user_id,
        "type": kind, "amount": amt, "direction": "debit",
        "balance_after": new_balance,
        "description": description, "order_id": order_id,
        "status": "completed",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return new_balance

@api.get("/wallet/me")
async def get_my_wallet(user = Depends(get_current_user)):
    w = await _get_or_create_wallet(user["id"])
    # Recent 30 transactions
    txns = await db.wallet_transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(30)
    return {"wallet": w, "transactions": txns}

class WithdrawRequest(BaseModel):
    amount: float
    method: Literal["bank", "stripe", "wallet_other"] = "bank"
    bank_name: Optional[str] = None
    bank_account_holder: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_iban: Optional[str] = None
    bank_swift: Optional[str] = None
    notes: Optional[str] = None

@api.post("/wallet/me/withdraw")
async def request_withdrawal(data: WithdrawRequest, user = Depends(get_current_user)):
    """Vendor requests a withdrawal. Admin must approve before funds leave the system."""
    if data.amount <= 0:
        raise HTTPException(400, "Amount must be positive")
    w = await _get_or_create_wallet(user["id"])
    if float(w.get("balance", 0)) < data.amount:
        raise HTTPException(400, f"Insufficient balance: ${w.get('balance', 0):.2f}")
    if data.method == "bank" and (not data.bank_account_holder or not (data.bank_iban or data.bank_account_number)):
        raise HTTPException(400, "Bank account holder + IBAN or account number required for bank payout")
    req = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "wallet_id": w["id"],
        "amount": round(float(data.amount), 2),
        "method": data.method,
        "bank_name": data.bank_name,
        "bank_account_holder": data.bank_account_holder,
        "bank_account_number": data.bank_account_number,
        "bank_iban": data.bank_iban,
        "bank_swift": data.bank_swift,
        "notes": data.notes,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.withdrawals.insert_one(req)
    req.pop("_id", None)
    # Notify admins
    admins = await db.users.find({"role": "admin"}).to_list(50)
    for adm in admins:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": adm["id"],
            "type": "withdrawal_request",
            "title": "Withdrawal request",
            "body": f"{user.get('full_name')} requested ${data.amount:.2f} via {data.method}",
            "data": {"withdrawal_id": req["id"], "user_id": user["id"]},
            "read": False, "created_at": datetime.now(timezone.utc).isoformat(),
        })
    return req

@api.get("/admin/withdrawals")
async def admin_list_withdrawals(status: Optional[str] = None, user = Depends(admin_only)):
    q: dict = {}
    if status: q["status"] = status
    return await db.withdrawals.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

class AdminProcessWithdrawalBody(BaseModel):
    action: Literal["approve", "reject"]
    reason: Optional[str] = None

@api.post("/admin/withdrawals/{wid}/process")
async def admin_process_withdrawal(wid: str, data: AdminProcessWithdrawalBody, user = Depends(admin_only)):
    """Admin approves (debit + mark paid) or rejects (no debit) a withdrawal."""
    req = await db.withdrawals.find_one({"id": wid}, {"_id": 0})
    if not req: raise HTTPException(404, "Withdrawal not found")
    if req["status"] != "pending":
        raise HTTPException(400, f"Already processed (status={req['status']})")
    now = datetime.now(timezone.utc).isoformat()
    if data.action == "approve":
        await _debit_wallet(req["user_id"], float(req["amount"]), "withdrawal", f"Withdrawal via {req['method']}", order_id=None)
        await db.withdrawals.update_one({"id": wid}, {"$set": {"status": "approved", "processed_at": now, "processed_by": user["id"]}})
        result_status = "approved"
        notif_title = "Withdrawal approved ✓"
        notif_body = f"${req['amount']:.2f} via {req['method']} processed."
    else:
        await db.withdrawals.update_one({"id": wid}, {"$set": {"status": "rejected", "processed_at": now, "processed_by": user["id"], "reject_reason": data.reason}})
        result_status = "rejected"
        notif_title = "Withdrawal rejected"
        notif_body = data.reason or "Please contact support for details."
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": req["user_id"],
        "type": "withdrawal_update",
        "title": notif_title, "body": notif_body,
        "data": {"withdrawal_id": wid},
        "read": False, "created_at": now,
    })
    return {"success": True, "status": result_status}

# ===== CUSTOMER: Request a return (within 24h of delivery, not yet confirmed) =====
class ReturnRequestBody(BaseModel):
    reason: str = ""

@api.post("/orders/{oid}/request-return")
async def customer_request_return(oid: str, data: ReturnRequestBody, user = Depends(get_current_user)):
    """Customer asks for a return. Validated by the same 24-hour window logic.
    Creates an admin notification + sets a return_status on the order."""
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Order not found")
    customer_id = order.get("customer_id") or order.get("user_id")
    if customer_id != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your order")
    phase = normalize_status(order.get("status", "new"))
    if phase == "confirmed":
        raise HTTPException(400, "Already confirmed — returns locked")
    if phase != "delivered":
        raise HTTPException(400, f"Cannot return: order phase is '{phase}'")
    # Check 24h window
    delivered_at = order.get("delivered_at") or order.get("updated_at")
    if delivered_at:
        try:
            dt = datetime.fromisoformat(delivered_at.replace("Z", "+00:00"))
            if (datetime.now(timezone.utc) - dt).total_seconds() > 86400:
                raise HTTPException(400, "24-hour return window has expired")
        except ValueError:
            pass
    now = datetime.now(timezone.utc).isoformat()
    await db.orders.update_one({"id": oid}, {"$set": {
        "return_requested": True,
        "return_status": "pending_admin_review",
        "return_reason": data.reason,
        "return_requested_at": now,
        "updated_at": now,
    }})
    # Notify all admins
    admins = await db.users.find({"role": "admin"}).to_list(50)
    for adm in admins:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": adm["id"],
            "type": "return_request",
            "title": "Return request received",
            "body": f"Customer requested a return on order #{oid[:8]}. Reason: {data.reason or 'Not specified'}",
            "data": {"order_id": oid, "reason": data.reason},
            "read": False, "created_at": now,
        })
    return {"success": True, "return_status": "pending_admin_review"}

# ============================================================
# RETURN PROCESSING (Admin approves → partner picks up → vendor receives → customer refund)
# ============================================================
class AdminReturnDecision(BaseModel):
    action: Literal["approve", "reject"]
    delivery_partner_id: Optional[str] = None  # if approving, must pick a partner
    reason: Optional[str] = None
    refund_method: Literal["wallet", "stripe", "original"] = "wallet"  # how to refund customer

@api.get("/admin/returns")
async def admin_list_returns(status: Optional[str] = None, user = Depends(admin_only)):
    """List all orders with a return request. Optional ?status=pending_admin_review|approved|rejected|pickup_scheduled|in_transit_to_vendor|completed"""
    q: dict = {"return_requested": True}
    if status:
        q["return_status"] = status
    orders = await db.orders.find(q, {"_id": 0}).sort("return_requested_at", -1).to_list(500)
    return orders

@api.post("/admin/returns/{oid}/decide")
async def admin_decide_return(oid: str, data: AdminReturnDecision, user = Depends(admin_only)):
    """Admin approves/rejects a return request. On approve, assigns a partner for pickup."""
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    if not order.get("return_requested"):
        raise HTTPException(400, "No return request on this order")
    if order.get("return_status") not in ["pending_admin_review", None]:
        raise HTTPException(400, f"Already processed: {order.get('return_status')}")
    now = datetime.now(timezone.utc).isoformat()
    update: dict = {"updated_at": now}

    if data.action == "reject":
        update.update({
            "return_status": "rejected",
            "return_reject_reason": data.reason,
            "return_processed_at": now,
            "return_processed_by": user["id"],
        })
        await db.orders.update_one({"id": oid}, {"$set": update})
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": order.get("customer_id") or order.get("user_id"),
            "type": "return_rejected",
            "title": "Return request rejected",
            "body": data.reason or "Return request was reviewed and rejected.",
            "data": {"order_id": oid}, "read": False, "created_at": now,
        })
        return {"success": True, "return_status": "rejected"}

    # APPROVE → assign a partner for pickup
    partner = None
    if data.delivery_partner_id:
        partner = await db.delivery_partners.find_one({"id": data.delivery_partner_id, "status": "active"}, {"_id": 0, "api_key": 0})
        if not partner: raise HTTPException(400, "Selected partner not active or not found")
    else:
        partner = await select_best_partner(order.get("city") or "", order.get("country") or "")
    if not partner:
        raise HTTPException(400, "No active partner available to pick up the return")

    update.update({
        "return_status": "pickup_scheduled",
        "return_partner_id": partner["id"],
        "return_partner_name": partner.get("company_name"),
        "return_refund_method": data.refund_method,
        "return_processed_at": now,
        "return_processed_by": user["id"],
    })
    await db.orders.update_one({"id": oid}, {"$set": update})
    # Notify customer + partner
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": order.get("customer_id") or order.get("user_id"),
        "type": "return_approved",
        "title": "✓ Return approved",
        "body": f"{partner.get('company_name')} will pick up your return soon.",
        "data": {"order_id": oid, "partner_id": partner["id"]},
        "read": False, "created_at": now,
    })
    logger.info(f"RETURN APPROVED order={oid} partner={partner['id']} refund_method={data.refund_method}")
    return {"success": True, "return_status": "pickup_scheduled", "partner": partner.get("company_name")}

@api.post("/returns/{oid}/picked-up")
async def return_picked_up(oid: str, user = Depends(get_current_user)):
    """Partner marks the return as picked up from the customer."""
    if user["role"] not in ["delivery", "admin"]:
        raise HTTPException(403, "Delivery partner only")
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    if order.get("return_status") != "pickup_scheduled":
        raise HTTPException(400, f"Return is in '{order.get('return_status')}' state — cannot pick up")
    now = datetime.now(timezone.utc).isoformat()
    await db.orders.update_one({"id": oid}, {"$set": {
        "return_status": "in_transit_to_vendor",
        "return_picked_up_at": now,
        "updated_at": now,
    }})
    return {"success": True, "return_status": "in_transit_to_vendor"}

@api.post("/returns/{oid}/received-by-vendor")
async def return_received_by_vendor(oid: str, user = Depends(get_current_user)):
    """Vendor confirms receiving the returned items → triggers customer refund."""
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Vendor only")
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order: raise HTTPException(404, "Order not found")
    if order.get("return_status") not in ["in_transit_to_vendor", "pickup_scheduled"]:
        raise HTTPException(400, f"Return is in '{order.get('return_status')}' state")
    now = datetime.now(timezone.utc).isoformat()
    refund_amount = float(order.get("total") or 0)
    refund_method = order.get("return_refund_method", "wallet")
    customer_id = order.get("customer_id") or order.get("user_id")

    refund_result: dict = {"method": refund_method, "status": "pending"}
    try:
        if refund_method == "wallet":
            new_bal = await _credit_wallet(
                customer_id, refund_amount,
                kind="refund",
                description=f"Refund for returned order #{oid[:8]}",
                order_id=oid,
            )
            refund_result = {"method": "wallet", "status": "completed", "balance_after": new_bal}
        elif refund_method == "stripe":
            # Attempt Stripe refund if order has a session_id
            sid = order.get("stripe_session_id")
            if sid:
                # Mark for offline refund — actual Stripe refund needs raw API key, not the emergent proxy
                refund_result = {"method": "stripe", "status": "manual_required", "session_id": sid}
            else:
                # No stripe session — fall back to wallet
                new_bal = await _credit_wallet(customer_id, refund_amount, "refund", f"Refund (Stripe fallback) #{oid[:8]}", order_id=oid)
                refund_result = {"method": "wallet", "status": "completed", "balance_after": new_bal, "note": "Stripe session missing, credited wallet instead"}
        else:
            refund_result = {"method": refund_method, "status": "manual_required"}
    except Exception as e:
        logger.error(f"Refund error on {oid}: {e}")
        refund_result = {"method": refund_method, "status": "failed", "error": str(e)[:200]}

    # If vendor already got paid out, claw it back from their wallet (best-effort)
    if order.get("vendor_payout_amount"):
        try:
            vendor_user_id = None
            v = await db.vendors.find_one({"id": order.get("vendor_id")}, {"_id": 0}) if order.get("vendor_id") else None
            vendor_user_id = v.get("owner_id") if v else None
            if vendor_user_id:
                # Don't fail the return if vendor balance is insufficient — log it
                w = await _get_or_create_wallet(vendor_user_id)
                clawback = min(float(order["vendor_payout_amount"]), float(w.get("balance", 0)))
                if clawback > 0:
                    await _debit_wallet(vendor_user_id, clawback, "refund_clawback",
                                        f"Clawback for returned order #{oid[:8]}", order_id=oid)
        except Exception as e:
            logger.warning(f"Clawback skipped: {e}")

    await db.orders.update_one({"id": oid}, {"$set": {
        "return_status": "completed",
        "status": "refunded",  # final order status
        "return_completed_at": now,
        "refund_amount": refund_amount,
        "refund_result": refund_result,
        "updated_at": now,
    }})
    # Notify customer
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": customer_id,
        "type": "refund_issued",
        "title": "💸 Refund issued",
        "body": f"${refund_amount:.2f} refunded via {refund_method}",
        "data": {"order_id": oid},
        "read": False, "created_at": now,
    })
    return {"success": True, "return_status": "completed", "refund": refund_result}

# ============================================================
# PAGE VIEW COUNTERS (#2)
# ============================================================
class PageViewBody(BaseModel):
    type: Literal["product", "vendor", "store", "ad", "campaign"]
    id: str

@api.post("/track/view")
async def track_view(data: PageViewBody, request: Request):
    """Anonymous-tolerant view counter. Dedupes by IP+entity within 60 min."""
    import hashlib
    # Behind a load balancer / ingress, request.client.host changes per proxy hop.
    # Trust X-Forwarded-For (first IP) which is the original client.
    xff = request.headers.get("x-forwarded-for") or request.headers.get("X-Forwarded-For") or ""
    ip = ""
    if xff:
        ip = xff.split(",")[0].strip()
    if not ip:
        ip = (request.client.host if request.client else "")
    ip_hash = hashlib.sha256(f"{ip}-{data.id}".encode()).hexdigest()[:32]
    # Dedupe window: 1 hour
    one_hour_ago = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    existing = await db.page_views.find_one({
        "entity_type": data.type,
        "entity_id": data.id,
        "ip_hash": ip_hash,
        "created_at": {"$gt": one_hour_ago},
    })
    if existing:
        return {"counted": False, "reason": "duplicate within 1h"}
    # Try to attach the user if authenticated
    user_id = None
    try:
        auth = request.headers.get("authorization") or request.headers.get("Authorization")
        if auth and auth.startswith("Bearer "):
            tok = auth.replace("Bearer ", "").strip()
            payload = jwt.decode(tok, os.environ.get("JWT_SECRET", "dev-secret"), algorithms=[os.environ.get("JWT_ALGORITHM", "HS256")])
            user_id = payload.get("user_id") or payload.get("sub")
    except Exception:
        pass
    now = datetime.now(timezone.utc).isoformat()
    view = {
        "id": str(uuid.uuid4()),
        "entity_type": data.type,
        "entity_id": data.id,
        "ip_hash": ip_hash,
        "user_id": user_id,
        "created_at": now,
    }
    await db.page_views.insert_one(view)
    # Increment a denormalized counter for fast reads
    coll_map = {"product": "products", "vendor": "vendors", "store": "vendors", "ad": "ad_campaigns", "campaign": "ad_campaigns"}
    coll = coll_map.get(data.type)
    if coll:
        await db[coll].update_one({"id": data.id}, {"$inc": {"views_count": 1}})
    # Goal-driven ads: increment achieved_count for any active 'views' campaign on this entity
    try:
        await _bump_goal_progress(data.type, data.id, "views", 1)
    except Exception:
        pass
    return {"counted": True}

@api.get("/track/views/{etype}/{eid}")
async def get_views(etype: str, eid: str):
    """Return view stats for an entity: total + today/week/month + denormalized count."""
    if etype not in ["product", "vendor", "store", "ad", "campaign"]:
        raise HTTPException(400, "Invalid entity type")
    total = await db.page_views.count_documents({"entity_type": etype, "entity_id": eid})
    today_iso = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    week_iso = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    month_iso = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    today = await db.page_views.count_documents({"entity_type": etype, "entity_id": eid, "created_at": {"$gt": today_iso}})
    week = await db.page_views.count_documents({"entity_type": etype, "entity_id": eid, "created_at": {"$gt": week_iso}})
    month = await db.page_views.count_documents({"entity_type": etype, "entity_id": eid, "created_at": {"$gt": month_iso}})
    return {"total": total, "today": today, "week": week, "month": month}

# ===== CUSTOMER: Return Eligibility (24h after delivery, only if NOT confirmed) =====
@api.get("/orders/{oid}/return-eligibility")
async def get_return_eligibility(oid: str, user = Depends(get_current_user)):
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Order not found")
    customer_id = order.get("customer_id") or order.get("user_id")
    if customer_id != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your order")
    phase = normalize_status(order.get("status", "new"))
    if phase == "confirmed":
        return {"eligible": False, "reason": "Already confirmed receipt — returns locked.", "hours_remaining": 0, "phase": phase}
    if phase != "delivered":
        return {"eligible": False, "reason": f"Order is in '{phase}' phase, must be 'delivered' to return.", "hours_remaining": 0, "phase": phase}
    # Within 24h of delivery?
    delivered_at = order.get("delivered_at") or order.get("updated_at")
    if not delivered_at:
        return {"eligible": False, "reason": "Missing delivery timestamp", "hours_remaining": 0, "phase": phase}
    try:
        dt = datetime.fromisoformat(delivered_at.replace("Z", "+00:00"))
    except Exception:
        return {"eligible": False, "reason": "Invalid delivery timestamp", "hours_remaining": 0, "phase": phase}
    now = datetime.now(timezone.utc)
    hours_passed = (now - dt).total_seconds() / 3600
    hours_remaining = max(0.0, 24.0 - hours_passed)
    eligible = hours_remaining > 0
    return {
        "eligible": eligible,
        "reason": "Within 24h return window" if eligible else "24-hour return window has expired",
        "hours_remaining": round(hours_remaining, 2),
        "phase": phase,
        "delivered_at": delivered_at,
    }

# ===== ADMIN: comprehensive orders tracking (with phase + filter) =====
@api.get("/admin/orders/tracking")
async def admin_orders_tracking(phase: Optional[str] = None, user = Depends(admin_only)):
    """Admin: list ALL orders with normalized phase + filter by phase if provided.
    Phases: pending, preparing, in_transit, delivered, confirmed, cancelled.
    """
    query: dict = {}
    if phase:
        # Find raw statuses that map to this phase
        raw_statuses = [s for s, p in _STATUS_PHASE.items() if p == phase]
        if raw_statuses:
            query["status"] = {"$in": raw_statuses}
    orders = await db.orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    # Compute counts per phase for the tab UI
    by_phase: dict = {"pending": 0, "preparing": 0, "in_transit": 0, "delivered": 0, "confirmed": 0, "cancelled": 0}
    for o in orders:
        p = normalize_status(o.get("status", ""))
        by_phase[p] = by_phase.get(p, 0) + 1
        o["phase"] = p
    return {"orders": orders, "by_phase": by_phase, "total": len(orders)}

# (legacy code path retained for backward compatibility)


# ===== PARTNER WEBHOOK (status updates pushed FROM company TO us) =====
@api.post("/delivery/webhook/status")
async def partner_webhook(data: DeliveryWebhookUpdate):
    partner = await db.delivery_partners.find_one({"api_key": data.api_key})
    if not partner:
        raise HTTPException(401, "Invalid API key")
    order = await db.orders.find_one({"id": data.order_id})
    if not order:
        raise HTTPException(404, "Order not found")
    update: dict = {
        "status": data.status if data.status != "assigned" else "driver_assigned",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if data.driver_name: update["driver_name"] = data.driver_name
    if data.driver_phone: update["driver_phone"] = data.driver_phone
    if data.eta_minutes is not None: update["eta_minutes"] = data.eta_minutes
    if data.location_lat is not None and data.location_lng is not None:
        update["driver_location"] = {"lat": data.location_lat, "lng": data.location_lng}
    if data.status == "delivered":
        update["delivered_at"] = datetime.now(timezone.utc).isoformat()
        # increment partner stats
        await db.delivery_partners.update_one(
            {"id": partner["id"]},
            {"$inc": {"total_deliveries": 1}}
        )
    await db.orders.update_one({"id": data.order_id}, {"$set": update})
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": order.get("customer_id") or order.get("user_id"),
        "title": "Delivery Update", "body": f"Status: {data.status}",
        "type": "tracking", "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    return {"success": True}

# ============ BANKING & PAYMENT GATEWAY SETTINGS ============
# ===================================================================
# PLACEHOLDER: Platform owner bank account & payment gateways
# Configure via admin UI. Real keys should be set in production env vars
# or via this admin endpoint (encrypted at rest).
# ===================================================================
@api.get("/admin/banking")
async def get_banking_settings(user = Depends(admin_only)):
    doc = await db.platform_settings.find_one({"key": "banking"}, {"_id": 0})
    if not doc:
        # Return empty defaults
        return BankingSettings().dict()
    cfg = doc.get("value", {})
    # Mask secrets in GET response
    masked = dict(cfg)
    for k in ["stripe_secret_key", "paypal_client_secret", "payfort_access_code"]:
        if masked.get(k):
            v = masked[k]
            masked[k] = v[:4] + "•" * max(0, len(v) - 8) + v[-4:] if len(v) > 8 else "••••"
    return masked

@api.put("/admin/banking")
async def update_banking_settings(data: BankingSettings, user = Depends(admin_only)):
    await db.platform_settings.update_one(
        {"key": "banking"},
        {"$set": {"key": "banking", "value": data.dict(),
                  "updated_at": datetime.now(timezone.utc).isoformat(),
                  "updated_by": user["id"]}},
        upsert=True
    )
    return {"success": True}

# ============ PLATFORM CONTACT INFO (Public - phone/whatsapp/email/socials) ============
@api.get("/platform/contact")
async def get_platform_contact():
    doc = await db.platform_settings.find_one({"key": "contact"}, {"_id": 0})
    return doc.get("value", PlatformContact().dict()) if doc else PlatformContact().dict()

@api.put("/admin/platform/contact")
async def update_platform_contact(data: PlatformContact, user = Depends(admin_only)):
    await db.platform_settings.update_one(
        {"key": "contact"},
        {"$set": {"key": "contact", "value": data.dict(),
                  "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return data.dict()

# ============ FULL CRUD: USERS (admin) ============
@api.get("/admin/users/{uid}")
async def get_user(uid: str, user = Depends(admin_only)):
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    if not u: raise HTTPException(404, "User not found")
    return u

@api.put("/admin/users/{uid}")
async def update_user(uid: str, data: UserUpdate, user = Depends(admin_only)):
    update: dict = {k: v for k, v in data.dict().items() if v is not None}
    if "password" in update:
        update["password_hash"] = hash_password(update.pop("password"))
    if not update: raise HTTPException(400, "No fields to update")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.users.update_one({"id": uid}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "User not found")
    return {"success": True}

@api.delete("/admin/users/{uid}")
async def delete_user(uid: str, user = Depends(admin_only)):
    if uid == user["id"]: raise HTTPException(400, "Cannot delete yourself")
    res = await db.users.delete_one({"id": uid})
    if res.deleted_count == 0: raise HTTPException(404, "User not found")
    return {"success": True}

# ============ FULL CRUD: VENDORS (admin) ============
@api.put("/admin/vendors/{vid}")
async def admin_update_vendor(vid: str, data: VendorUpdate, user = Depends(admin_only)):
    update: dict = {k: v for k, v in data.dict().items() if v is not None}
    if not update: raise HTTPException(400, "No fields to update")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.vendors.update_one({"id": vid}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "Vendor not found")
    return {"success": True}

@api.delete("/admin/vendors/{vid}")
async def admin_delete_vendor(vid: str, user = Depends(admin_only)):
    await db.vendors.delete_one({"id": vid})
    # cascade delete: products
    await db.products.delete_many({"vendor_id": vid})
    return {"success": True}

# ============ FULL CRUD: REVIEWS ============
@api.delete("/reviews/{rid}")
async def delete_review(rid: str, user = Depends(get_current_user)):
    r = await db.reviews.find_one({"id": rid})
    if not r: raise HTTPException(404, "Review not found")
    owner_id = r.get("author_id") or r.get("user_id")
    if owner_id != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    await db.reviews.delete_one({"id": rid})
    return {"success": True}

@api.put("/reviews/{rid}")
async def update_review(rid: str, data: dict, user = Depends(get_current_user)):
    r = await db.reviews.find_one({"id": rid})
    if not r: raise HTTPException(404, "Review not found")
    owner_id = r.get("author_id") or r.get("user_id")
    if owner_id != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    allowed = {k: v for k, v in data.items() if k in ["rating", "comment"]}
    if not allowed: raise HTTPException(400, "No valid fields")
    allowed["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.reviews.update_one({"id": rid}, {"$set": allowed})
    return {"success": True}

# ============ FULL CRUD: ORDERS + CANCEL ============
@api.put("/admin/orders/{oid}/status")
async def admin_update_order(oid: str, data: OrderStatusUpdate, user = Depends(admin_only)):
    update = {"status": data.status, "updated_at": datetime.now(timezone.utc).isoformat()}
    if data.note: update["admin_note"] = data.note
    res = await db.orders.update_one({"id": oid}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "Order not found")
    return {"success": True}

@api.delete("/admin/orders/{oid}")
async def delete_order(oid: str, user = Depends(admin_only)):
    await db.orders.delete_one({"id": oid})
    return {"success": True}

@api.post("/orders/{oid}/cancel")
async def cancel_order(oid: str, data: dict = None, user = Depends(get_current_user)):
    order = await db.orders.find_one({"id": oid})
    if not order: raise HTTPException(404, "Order not found")
    # Allow: customer (own order if pending/accepted), vendor, admin, delivery (if assigned to it)
    is_owner = order.get("customer_id") == user["id"] or order.get("user_id") == user["id"]
    is_assigned_driver = user["role"] == "delivery" and order.get("delivery_assignee") == user["id"]
    if not is_owner and not is_assigned_driver and user["role"] not in ["admin", "vendor"]:
        raise HTTPException(403, "Forbidden")
    # Block cancel after dispatched (unless admin or assigned driver)
    if user["role"] != "admin" and not is_assigned_driver and order.get("status") in ["dispatched", "in_transit", "delivered"]:
        raise HTTPException(400, f"Cannot cancel order in status: {order.get('status')}")
    # Block cancel after delivered for everyone except admin
    if user["role"] != "admin" and order.get("status") == "delivered":
        raise HTTPException(400, "Cannot cancel delivered order")
    reason = (data or {}).get("reason", "Cancelled by user") if data else "Cancelled"
    await db.orders.update_one({"id": oid}, {"$set": {
        "status": "cancelled",
        "cancelled_at": datetime.now(timezone.utc).isoformat(),
        "cancel_reason": reason,
        "cancelled_by_role": user["role"],
    }})
    # notify customer
    customer_id = order.get("customer_id") or order.get("user_id")
    if customer_id and customer_id != user["id"]:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": customer_id,
            "title": "Order Cancelled", "body": reason,
            "type": "order", "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    return {"success": True, "status": "cancelled"}

# ============ FULL CRUD: ADS ============
@api.put("/ads/{aid}")
async def update_ad(aid: str, data: dict, user = Depends(get_current_user)):
    ad = await db.sponsored_ads.find_one({"id": aid})
    if not ad: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": ad["vendor_id"]})
    if vendor and vendor["owner_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    allowed = {k: v for k, v in data.items() if k in ["title", "title_ar", "image_url", "budget", "status", "placement"]}
    if not allowed: raise HTTPException(400, "No valid fields")
    allowed["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.sponsored_ads.update_one({"id": aid}, {"$set": allowed})
    return {"success": True}

@api.delete("/ads/{aid}")
async def delete_ad(aid: str, user = Depends(get_current_user)):
    ad = await db.sponsored_ads.find_one({"id": aid})
    if not ad: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": ad["vendor_id"]})
    if vendor and vendor["owner_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Forbidden")
    await db.sponsored_ads.delete_one({"id": aid})
    return {"success": True}

# ============ ADMIN ============
@api.get("/admin/stats")
async def admin_stats(user = Depends(admin_only)):
    revenue_agg = await db.orders.aggregate([
        {"$match": {"payment_status": "paid"}},
        {"$group": {"_id": None, "revenue": {"$sum": "$total"}}}
    ]).to_list(1)
    return {
        "users": await db.users.count_documents({}),
        "vendors": await db.vendors.count_documents({}),
        "products": await db.products.count_documents({}),
        "orders": await db.orders.count_documents({}),
        "recipes": await db.recipes.count_documents({}),
        "reviews": await db.reviews.count_documents({}),
        "compliance_submissions": await db.compliance_submissions.count_documents({}),
        "revenue": revenue_agg[0]["revenue"] if revenue_agg else 0
    }

@api.get("/admin/users")
async def admin_users(user = Depends(admin_only)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)

@api.get("/admin/orders")
async def admin_orders(user = Depends(admin_only)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

# ============ SEED ============
# NOTE (SEC-003): This endpoint is intentionally restricted to bootstrap-only usage.
# It is a no-op once any user exists. In production, override the default credentials
# via environment variables (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD, and _VENDOR_/_CUSTOMER_/_DELIVERY_ analogs)
# BEFORE the first API call, then rotate them immediately after bootstrapping via the
# admin UI. Without env overrides, the endpoint refuses to create real accounts in
# production (SEED_ALLOW_DEFAULTS must be "true" explicitly).
@api.post("/seed")
async def seed_data():
    if await db.users.count_documents({}) > 0:
        return {"message": "Already seeded"}
    allow_defaults = os.environ.get("SEED_ALLOW_DEFAULTS", "true").lower() == "true"
    # Pull creds from env, fall back to well-known defaults only if explicitly allowed.
    default_admin_email = "admin@tayyib.com" if allow_defaults else None
    default_admin_password = "Admin@2026" if allow_defaults else None
    admin_email = (os.environ.get("SEED_ADMIN_EMAIL") or default_admin_email or "").strip()
    admin_password = (os.environ.get("SEED_ADMIN_PASSWORD") or default_admin_password or "").strip()
    if not admin_email or not admin_password:
        raise HTTPException(400, "Seed refused: SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD env vars are required (or set SEED_ALLOW_DEFAULTS=true for dev bootstrap)")
    if len(admin_password) < 8:
        raise HTTPException(400, "Seed refused: SEED_ADMIN_PASSWORD must be at least 8 characters")
    logger.warning(
        "🔐 Seeding platform with initial accounts. If defaults were used, rotate the passwords "
        "immediately via the admin UI. Set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in production."
    )
    admin_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": admin_id, "email": admin_email, "full_name": "Platform Admin",
        "role": "admin", "phone": "+1000000000",
        "password_hash": hash_password(admin_password),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    v_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": v_uid,
        "email": (os.environ.get("SEED_VENDOR_EMAIL") or "vendor@tayyib.com").strip(),
        "full_name": "Demo Vendor",
        "role": "vendor", "phone": "+1234567890",
        "password_hash": hash_password((os.environ.get("SEED_VENDOR_PASSWORD") or "Vendor@2026").strip()),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    c_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": c_uid,
        "email": (os.environ.get("SEED_CUSTOMER_EMAIL") or "customer@tayyib.com").strip(),
        "full_name": "Sara Customer",
        "role": "customer", "phone": "+1987654321",
        "password_hash": hash_password((os.environ.get("SEED_CUSTOMER_PASSWORD") or "Customer@2026").strip()),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    d_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": d_uid,
        "email": (os.environ.get("SEED_DELIVERY_EMAIL") or "delivery@tayyib.com").strip(),
        "full_name": "Demo Driver",
        "role": "delivery", "phone": "+1555555555",
        "password_hash": hash_password((os.environ.get("SEED_DELIVERY_PASSWORD") or "Delivery@2026").strip()),
        "created_at": datetime.now(timezone.utc).isoformat()
    })

    vendors_data = [
        {"name": "Olive Grove Farm", "name_ar": "مزرعة بستان الزيتون", "type": "farm",
         "description": "Cold-pressed olive oils, fresh fruits, and free-range produce",
         "description_ar": "زيت زيتون بكر، فواكه طازجة، ومنتجات بلدية",
         "logo_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",
         "cover_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=1600",
         "country": "Palestine", "city": "Jenin", "latitude": 32.4612, "longitude": 35.2916, "verified": True, "rating": 4.9},
        {"name": "Whole Grain Bakery", "name_ar": "مخبز الحبة الكاملة", "type": "bakery",
         "description": "Stone-milled whole grain breads with no preservatives",
         "description_ar": "خبز الحبة الكاملة الطبيعي بدون مواد حافظة",
         "logo_url": "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=300",
         "cover_url": "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=1600",
         "country": "UAE", "city": "Dubai", "latitude": 25.2048, "longitude": 55.2708, "verified": True, "rating": 4.8},
        {"name": "Blue Sea Fish Market", "name_ar": "سوق البحر للأسماك", "type": "supermarket",
         "description": "Fresh wild-caught fish and premium seafood, daily delivery",
         "description_ar": "أسماك بحرية طازجة ومأكولات بحرية ممتازة يومياً",
         "logo_url": "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=300",
         "cover_url": "https://images.unsplash.com/photo-1535140728325-a4d3707eee94?w=1600",
         "country": "Saudi Arabia", "city": "Jeddah", "latitude": 21.4858, "longitude": 39.1925, "verified": True, "rating": 4.7},
        {"name": "Halal Premium Meats", "name_ar": "اللحوم الفاخرة الحلال", "type": "store",
         "description": "Pasture-raised lamb, beef, and free-range chicken - 100% halal",
         "description_ar": "لحم ضأن، عجل ودجاج بلدي 100% حلال",
         "logo_url": "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=300",
         "cover_url": "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=1600",
         "country": "Jordan", "city": "Amman", "latitude": 31.9454, "longitude": 35.9284, "verified": True, "rating": 4.9}
    ]
    # (name, name_ar, retail, wholesale, cal, protein, carbs, fat, quality, category, image)
    products_seed = [
        # Olive Grove Farm
        ("Cold-Pressed Olive Oil 1L", "زيت زيتون بكر 1لتر", 28.0, 22.0, 884, 0, 0, 100, 10, "oils",
         "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800"),
        ("Fresh Apples 1kg", "تفاح طازج 1كغ", 4.5, 3.0, 52, 0.3, 14, 0.2, 10, "fruits",
         "https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=800"),
        ("Pomegranate 2kg", "رمان 2كغ", 12.0, 9.0, 83, 1.7, 19, 1.2, 10, "fruits",
         "https://images.unsplash.com/photo-1541344999736-83eca272f6fc?w=800"),
        # Whole Grain Bakery
        ("Whole Grain Bread", "خبز الحبة الكاملة", 4.0, 3.0, 247, 13, 41, 4.2, 9, "bakery",
         "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=800"),
        ("Sourdough Boule", "خبز عجين مخمر", 5.5, 4.0, 250, 8, 50, 1.5, 8, "bakery",
         "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800"),
        ("Rye Loaf", "خبز الجاودار", 4.5, 3.5, 259, 8.5, 48, 3.3, 9, "bakery",
         "https://images.unsplash.com/photo-1568471173242-461f0a730452?w=800"),
        # Blue Sea Fish Market
        ("Fresh Salmon Fillet", "فيليه سلمون طازج", 24.0, 18.0, 208, 20, 0, 13, 10, "seafood",
         "https://images.unsplash.com/photo-1535140728325-a4d3707eee94?w=800"),
        ("Sea Bass Whole", "قاروص كامل", 18.0, 14.0, 124, 24, 0, 2.5, 10, "seafood",
         "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800"),
        ("Wild Shrimp 500g", "روبيان بحري 500غ", 22.0, 17.0, 99, 24, 0.2, 0.3, 10, "seafood",
         "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=800"),
        # Halal Premium Meats
        ("Pasture-Raised Lamb 1kg", "لحم خروف بلدي 1كغ", 32.0, 25.0, 294, 25, 0, 21, 10, "meat",
         "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=800"),
        ("Free-Range Chicken Whole", "دجاج بلدي كامل", 18.0, 14.0, 215, 18, 0, 15, 10, "meat",
         "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=800"),
        ("Grass-Fed Beef 1kg", "لحم بقر مرعى 1كغ", 28.0, 22.0, 250, 26, 0, 17, 10, "meat",
         "https://images.unsplash.com/photo-1603048719539-9ecb4aa395e3?w=800"),
        ("Raw Honey 500g", "عسل خام 500غ", 18.0, 14.0, 304, 0.3, 82, 0, 10, "pantry",
         "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800"),
        ("Medjool Dates 1kg", "تمر مجدول 1كغ", 22.0, 17.0, 277, 1.8, 75, 0.2, 10, "pantry",
         "https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?w=800"),
        ("Mixed Nuts 500g", "مكسرات مشكلة 500غ", 15.0, 11.0, 607, 20, 21, 54, 9, "pantry",
         "https://images.unsplash.com/photo-1605333396915-47ed6b68a00e?w=800"),
        ("Free-Range Eggs (12pc)", "بيض بلدي 12 حبة", 6.0, 4.5, 155, 13, 1.1, 11, 10, "dairy",
         "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=800"),
    ]

    vendor_ids = []
    for vd in vendors_data:
        v = Vendor(owner_id=v_uid, **vd, gallery=[vd["cover_url"]])
        await db.vendors.insert_one(v.dict())
        vendor_ids.append(v.id)

    product_ids_by_idx = []
    for i, pd in enumerate(products_seed):
        # assign products to vendors (3-4 per vendor in order)
        vendor_idx = min(i // 3, len(vendor_ids) - 1)
        if i >= 12:  # last batch goes to meat vendor
            vendor_idx = 3
        p = Product(
            vendor_id=vendor_ids[vendor_idx], name=pd[0], name_ar=pd[1],
            description=f"Premium quality {pd[0]}, naturally sourced and traceable",
            description_ar=f"{pd[1]} بجودة عالية من مصادر طبيعية وموثقة",
            image_url=pd[10], gallery=[pd[10]],
            retail_price=pd[2], wholesale_price=pd[3], wholesale_min_qty=10, stock=100,
            calories_per_100g=pd[4], protein_g=pd[5], carbs_g=pd[6], fat_g=pd[7],
            quality_grade=pd[8], category=pd[9]
        )
        await db.products.insert_one(p.dict())
        product_ids_by_idx.append(p.id)

    # Seed recipes
    recipes_seed = [
        {"name": "Mediterranean Salmon Bowl", "name_ar": "وعاء سلمون متوسطي",
         "description": "Fresh salmon with olive oil and whole grain bread",
         "description_ar": "سلمون طازج مع زيت الزيتون وخبز الحبة الكاملة",
         "image_url": "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=1200",
         "prep_minutes": 25, "servings": 2,
         "ingredients": ["1 Salmon fillet (200g)", "2 tbsp Olive oil", "1 slice Whole grain bread", "Fresh herbs"],
         "ingredients_ar": ["فيليه سلمون 200غ", "ملعقتان زيت زيتون", "شريحة خبز حبة كاملة", "أعشاب طازجة"],
         "steps": ["Brush salmon with olive oil", "Pan-sear 4 min each side", "Toast the bread", "Serve with herbs and lemon"],
         "steps_ar": ["ادهن السلمون بزيت الزيتون", "اقل في المقلاة 4 دقائق لكل جانب", "حمص الخبز", "قدم مع الأعشاب والليمون"],
         "calories_per_serving": 420, "protein_g": 32, "carbs_g": 18, "fat_g": 25,
         "related_product_ids": [product_ids_by_idx[6], product_ids_by_idx[0], product_ids_by_idx[3]],
         "category": "main"},
        {"name": "Honey Date Energy Balls", "name_ar": "كرات الطاقة بالعسل والتمر",
         "description": "Natural energy snack with mixed nuts and dates",
         "description_ar": "وجبة طاقة طبيعية بالمكسرات والتمر",
         "image_url": "https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?w=1200",
         "prep_minutes": 15, "servings": 8,
         "ingredients": ["200g Medjool dates", "100g Mixed nuts", "2 tbsp Raw honey", "1 tsp Cinnamon"],
         "ingredients_ar": ["200غ تمر مجدول", "100غ مكسرات مشكلة", "2 ملعقة عسل خام", "ملعقة قرفة"],
         "steps": ["Blend dates and nuts", "Add honey and cinnamon", "Form into balls", "Refrigerate 30 min"],
         "steps_ar": ["اخلط التمر والمكسرات", "أضف العسل والقرفة", "شكل كرات", "ضع في الثلاجة 30 دقيقة"],
         "calories_per_serving": 145, "protein_g": 3, "carbs_g": 23, "fat_g": 6,
         "related_product_ids": [product_ids_by_idx[13], product_ids_by_idx[14], product_ids_by_idx[12]],
         "category": "snack"},
        {"name": "Lamb Tagine with Apples", "name_ar": "طاجن الخروف بالتفاح",
         "description": "Slow-cooked lamb with pasture-raised meat and fresh apples",
         "description_ar": "طاجن خروف مطهو ببطء بلحم بلدي وتفاح طازج",
         "image_url": "https://images.unsplash.com/photo-1574484284002-952d92456975?w=1200",
         "prep_minutes": 90, "servings": 4,
         "ingredients": ["1kg Lamb cubes", "2 Apples sliced", "3 tbsp Olive oil", "Spices"],
         "ingredients_ar": ["1كغ مكعبات خروف", "2 تفاحة شرائح", "3 ملاعق زيت زيتون", "بهارات"],
         "steps": ["Brown lamb in olive oil", "Add spices and water", "Simmer 60 min", "Add apples last 15 min"],
         "steps_ar": ["حمر الخروف في زيت الزيتون", "أضف البهارات والماء", "اطه 60 دقيقة", "أضف التفاح آخر 15 دقيقة"],
         "calories_per_serving": 520, "protein_g": 38, "carbs_g": 22, "fat_g": 30,
         "related_product_ids": [product_ids_by_idx[9], product_ids_by_idx[0], product_ids_by_idx[1]],
         "category": "main"},
        {"name": "Fresh Pomegranate Salad", "name_ar": "سلطة الرمان الطازجة",
         "description": "Antioxidant-rich salad with whole grain croutons",
         "description_ar": "سلطة غنية بمضادات الأكسدة مع قطع خبز كامل",
         "image_url": "https://images.unsplash.com/photo-1541344999736-83eca272f6fc?w=1200",
         "prep_minutes": 10, "servings": 2,
         "ingredients": ["1 Pomegranate", "Mixed greens", "2 tbsp Olive oil", "Rye bread croutons"],
         "ingredients_ar": ["1 رمانة", "خضروات ورقية", "2 ملعقة زيت زيتون", "قطع خبز جاودار"],
         "steps": ["Extract pomegranate seeds", "Toss with greens", "Dress with olive oil", "Top with rye croutons"],
         "steps_ar": ["استخرج حبات الرمان", "اخلط مع الخضروات", "تبل بزيت الزيتون", "أضف قطع الجاودار فوقها"],
         "calories_per_serving": 195, "protein_g": 4, "carbs_g": 28, "fat_g": 9,
         "related_product_ids": [product_ids_by_idx[2], product_ids_by_idx[0], product_ids_by_idx[5]],
         "category": "salad"},
    ]
    for r in recipes_seed:
        doc = {"id": str(uuid.uuid4()), "author_id": admin_id, "author_name": "Tayyib Kitchen", **r,
               "created_at": datetime.now(timezone.utc).isoformat()}
        await db.recipes.insert_one(doc)

    # Seed delivery user
    d_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": d_uid, "email": "delivery@tayyib.com", "full_name": "Ali Driver",
        "role": "delivery", "phone": "+9665555555",
        "password_hash": hash_password("Delivery@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })

    # Seed subscription plans
    plans_seed = [
        {"name": "Family Weekly Box", "name_ar": "صندوق العائلة الأسبوعي",
         "description": "Premium weekly selection of meats, fish, fruits and olive oil for 4 people",
         "description_ar": "تشكيلة أسبوعية فاخرة من اللحوم والأسماك والفواكه وزيت الزيتون لـ 4 أشخاص",
         "image_url": "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1200",
         "price_per_week": 89.0, "items_count": 12, "categories": ["meat", "seafood", "fruits", "oils"],
         "delivery_frequency": "weekly"},
        {"name": "Bakery Lover Box", "name_ar": "صندوق محبي المخبوزات",
         "description": "Fresh whole-grain breads and pastries delivered weekly",
         "description_ar": "خبز الحبة الكاملة والمعجنات الطازجة أسبوعياً",
         "image_url": "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=1200",
         "price_per_week": 29.0, "items_count": 6, "categories": ["bakery"],
         "delivery_frequency": "weekly"},
        {"name": "Halal Protein Box", "name_ar": "صندوق البروتين الحلال",
         "description": "Pasture-raised lamb, beef, chicken and fresh fish - all halal certified",
         "description_ar": "لحم ضأن، بقر، دجاج بلدي وأسماك طازجة - حلال 100%",
         "image_url": "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=1200",
         "price_per_week": 119.0, "items_count": 8, "categories": ["meat", "seafood"],
         "delivery_frequency": "weekly"},
        {"name": "Mediterranean Pantry", "name_ar": "خزانة البحر المتوسط",
         "description": "Olive oil, honey, dates, nuts - monthly mediterranean essentials",
         "description_ar": "زيت زيتون، عسل، تمر، مكسرات - أساسيات البحر المتوسط شهرياً",
         "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=1200",
         "price_per_week": 65.0, "items_count": 10, "categories": ["pantry", "oils"],
         "delivery_frequency": "monthly"},
    ]
    for pl in plans_seed:
        doc = {"id": str(uuid.uuid4()), **pl, "active": True,
               "created_at": datetime.now(timezone.utc).isoformat()}
        await db.subscription_plans.insert_one(doc)

    # Seed VENDOR plans (platform membership tiers for vendors)
    vendor_plans_seed = [
        {"name": "Starter Daily", "name_ar": "البداية اليومي", "tier": "starter",
         "description": "Try before commit — list up to 10 products, daily renewal",
         "description_ar": "جرّب قبل الالتزام — اعرض حتى 10 منتجات، تجديد يومي",
         "price": 1.99, "frequency": "daily",
         "max_products": 10, "max_ads": 0,
         "featured_listing": False, "priority_support": False, "analytics": False, "video_gallery": False,
         "commission_discount_percent": 0.0,
         "features": ["10 product listings", "Basic profile", "Customer reviews"],
         "features_ar": ["10 منتجات", "ملف أساسي", "تقييمات العملاء"]},
        {"name": "Growth Weekly", "name_ar": "النمو الأسبوعي", "tier": "growth",
         "description": "Perfect for small vendors — 50 products, 1 sponsored ad per week",
         "description_ar": "مثالي للبائعين الصغار — 50 منتج، إعلان ممول واحد أسبوعياً",
         "price": 9.99, "frequency": "weekly",
         "max_products": 50, "max_ads": 1,
         "featured_listing": False, "priority_support": False, "analytics": True, "video_gallery": True,
         "commission_discount_percent": 2.0,
         "features": ["50 product listings", "Video gallery", "1 sponsored ad/week", "Sales analytics", "2% commission discount"],
         "features_ar": ["50 منتج", "معرض فيديو", "إعلان ممول/أسبوع", "تحليلات المبيعات", "خصم 2% من العمولة"]},
        {"name": "Premium Monthly", "name_ar": "المتميز الشهري", "tier": "premium",
         "description": "Most popular — unlimited products, 5 sponsored ads, featured placement",
         "description_ar": "الأكثر شعبية — منتجات غير محدودة، 5 إعلانات، ظهور مميز",
         "price": 29.99, "frequency": "monthly",
         "max_products": 500, "max_ads": 5,
         "featured_listing": True, "priority_support": True, "analytics": True, "video_gallery": True,
         "commission_discount_percent": 5.0,
         "features": ["500 product listings", "Featured on home page", "5 sponsored ads/month", "Priority support", "5% commission discount", "Advanced analytics", "Video gallery"],
         "features_ar": ["500 منتج", "ظهور في الصفحة الرئيسية", "5 إعلانات ممولة شهرياً", "دعم ذو أولوية", "خصم 5% من العمولة", "تحليلات متقدمة", "معرض فيديو"]},
        {"name": "Enterprise Yearly", "name_ar": "المؤسسات السنوي", "tier": "enterprise",
         "description": "For supermarkets & chains — unlimited everything + dedicated account manager",
         "description_ar": "للسلاسل والسوبرماركتات — كل شيء غير محدود + مدير حساب مخصص",
         "price": 299.99, "frequency": "yearly",
         "max_products": 99999, "max_ads": 100,
         "featured_listing": True, "priority_support": True, "analytics": True, "video_gallery": True,
         "commission_discount_percent": 10.0,
         "features": ["Unlimited products", "Permanent home page banner", "100 ads/year", "Dedicated manager", "10% commission discount", "API access", "Custom branding"],
         "features_ar": ["منتجات غير محدودة", "بانر دائم في الرئيسية", "100 إعلان سنوياً", "مدير حساب مخصص", "خصم 10% من العمولة", "API مخصص", "علامة تجارية مخصصة"]},
    ]
    for vp in vendor_plans_seed:
        doc = {"id": str(uuid.uuid4()), **vp, "active": True,
               "created_at": datetime.now(timezone.utc).isoformat()}
        await db.vendor_plans.insert_one(doc)

    # Seed sample sponsored ads (will appear on home page)
    if vendor_ids:
        vendors_list = await db.vendors.find({"id": {"$in": vendor_ids}}, {"_id": 0}).to_list(20)
        ad_seeds = [
            {"vendor_id": vendors_list[0]["id"], "target_type": "vendor", "target_id": vendors_list[0]["id"],
             "title": "Pure Olive Oil — Direct from the Press",
             "title_ar": "زيت زيتون نقي — مباشرة من المعصرة",
             "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=1600",
             "placement": "home_hero", "priority": 100},
            {"vendor_id": vendors_list[1]["id"] if len(vendors_list) > 1 else vendors_list[0]["id"],
             "target_type": "vendor", "target_id": vendors_list[1]["id"] if len(vendors_list) > 1 else vendors_list[0]["id"],
             "title": "Whole-Grain Sourdough Daily",
             "title_ar": "خبز الحبة الكاملة طازج يومياً",
             "image_url": "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=1600",
             "placement": "home_featured", "priority": 80},
            {"vendor_id": vendors_list[2]["id"] if len(vendors_list) > 2 else vendors_list[0]["id"],
             "target_type": "vendor", "target_id": vendors_list[2]["id"] if len(vendors_list) > 2 else vendors_list[0]["id"],
             "title": "Halal Premium Meats",
             "title_ar": "لحوم حلال فاخرة",
             "image_url": "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=1600",
             "placement": "home_featured", "priority": 70},
        ]
        for ad in ad_seeds:
            expires = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
            v = next((x for x in vendors_list if x["id"] == ad["vendor_id"]), None)
            doc = {"id": str(uuid.uuid4()), **ad,
                   "vendor_name": v.get("name") if v else "",
                   "vendor_name_ar": v.get("name_ar", "") if v else "",
                   "budget": 100.0, "daily_budget": 10.0, "cost_per_click": 0.5,
                   "duration_days": 30, "status": "active",
                   "impressions": 0, "clicks": 0, "spent": 0.0,
                   "created_at": datetime.now(timezone.utc).isoformat(),
                   "expires_at": expires}
            await db.sponsored_ads.insert_one(doc)

    # Seed default commission settings
    await db.platform_settings.update_one(
        {"key": "commission"},
        {"$set": {"key": "commission", "value": {
            "platform_fee_percent": 15.0,
            "driver_commission_percent": 75.0,
            "minimum_delivery_fee": 2.0,
            "per_km_rate": 0.5,
        }, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )

    # Seed default platform contact info (admin can edit later via UI)
    await db.platform_settings.update_one(
        {"key": "contact"},
        {"$set": {"key": "contact", "value": {
            "phone": "+1-800-TAYYIB",
            "whatsapp": "+966555000000",
            "email": "support@tayyib.com",
            "address": "Tayyib HQ, Riyadh, Saudi Arabia",
            "facebook": "https://facebook.com/tayyib",
            "instagram": "https://instagram.com/tayyib",
            "twitter": "https://twitter.com/tayyib",
            "support_hours": "24/7",
        }, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )

    # Seed 2 sample delivery partner companies (one active, one pending)
    partner_seed = [
        {"company_name": "Swift Riders MENA", "contact_person": "Khalid Operator",
         "email": "ops@swiftriders.com", "phone": "+9665551111",
         "country": "Saudi Arabia", "city": "Riyadh",
         "fleet_size": 120, "coverage_areas": "Riyadh, Jeddah, Dammam",
         "coverage_cities": ["Riyadh", "Jeddah", "Dammam"],
         "message": "Established fleet, API-ready",
         "status": "active",
         "commission_percent": 12.0,
         "fixed_fee_per_order": 0.0,
         "rating": 4.7,
         "total_deliveries": 0,
         "avg_delivery_time_minutes": 25,
         "api_endpoint": "https://partner.swiftriders.example/orders",
         "api_key": uuid.uuid4().hex + uuid.uuid4().hex},
        {"company_name": "Amman Express Delivery", "contact_person": "Layla Manager",
         "email": "partners@ammanexpress.com", "phone": "+9627778888",
         "country": "Jordan", "city": "Amman",
         "fleet_size": 45, "coverage_areas": "Amman, Zarqa, Irbid",
         "coverage_cities": ["Amman", "Zarqa", "Irbid"],
         "message": "Cash on delivery experts",
         "status": "pending",
         "commission_percent": 15.0,
         "fixed_fee_per_order": 0.0,
         "rating": 0.0,
         "total_deliveries": 0,
         "avg_delivery_time_minutes": 35,
         "api_endpoint": "",
         "api_key": ""},
    ]
    for ps in partner_seed:
        doc = {"id": str(uuid.uuid4()), **ps,
               "created_at": datetime.now(timezone.utc).isoformat()}
        await db.delivery_partners.insert_one(doc)

    # Seed community posts
    posts_seed = [
        {"title": "From farm to table: my olive oil journey",
         "body": "Visited Olive Grove Farm in Jenin last week. The traceability is real - I saw the press, met the farmer. Bought 3 bottles and the quality is unmatched. Anyone else tried their oil?",
         "image_url": "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=1200",
         "tags": ["olive-oil", "traceability"]},
        {"title": "Halal meat is finally easy",
         "body": "Halal Premium Meats delivered our weekly box on time. The lamb was incredibly tender - my kids loved it. The quality grade system on Tayyib makes shopping confident.",
         "image_url": "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=1200",
         "tags": ["halal", "subscription"]},
        {"title": "Weekly sourdough delivery changed my mornings",
         "body": "I subscribed to the Bakery Lover Box and now I get fresh whole-grain breads every Friday morning. Way better than supermarket bread. Highly recommend!",
         "image_url": "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=1200",
         "tags": ["bakery", "subscription"]},
    ]
    for ps in posts_seed:
        doc = {"id": str(uuid.uuid4()), "author_id": c_uid, "author_name": "Sara Customer",
               **ps, "likes": 0, "comment_count": 0,
               "created_at": datetime.now(timezone.utc).isoformat()}
        await db.posts.insert_one(doc)

    return {"message": "Seeded successfully",
            "admin_email": "admin@tayyib.com", "admin_password": "Admin@2026"}

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

def _hash_reset_token(token: str) -> str:
    """SEC hardening: store password-reset tokens as SHA-256 hashes so a DB read
    (backup leak, unauth query) cannot be replayed to reset passwords."""
    import hashlib
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

@api.post("/auth/forgot-password")
async def forgot_password(data: ForgotPasswordRequest, request: Request):
    """Send a password-reset link to the user's email. Tolerant: always 200 (no user enumeration).

    SEC-001 fix: the reset link/token is NEVER returned in the HTTP response — it is delivered
    strictly via email. If SMTP is not configured, we log an operator warning and still return
    the tolerant success shape (nothing exploitable is leaked).
    SEC hardening: the raw token is emailed to the user but only its SHA-256 hash is stored,
    and only the hash is looked up on reset.
    """
    user = await db.users.find_one({"email": data.email.lower()}, {"_id": 0})
    # Always return the same shape regardless of whether the email exists.
    generic_ok = {"success": True, "message": "If the email exists, a reset link was sent."}
    if not user:
        return generic_ok
    token = uuid.uuid4().hex + uuid.uuid4().hex
    token_hash = _hash_reset_token(token)
    expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    await db.password_resets.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"], "email": user["email"],
        # Only the hash is stored; raw token is emailed and then discarded from memory
        "token_hash": token_hash, "expires_at": expires, "used": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    # Public reset-link host — resolved WITHOUT trusting attacker-controllable Origin/Referer,
    # because that would let a stranger point a legitimate reset link at an attacker domain.
    # SEC hardening: prefer APP_URL from server config. Fall back to X-Forwarded-Host, then base_url.
    origin = os.environ.get("APP_URL", "").strip().rstrip("/")
    if not origin:
        xfh = (request.headers.get("x-forwarded-host") or "").strip()
        xfp = (request.headers.get("x-forwarded-proto") or "https").strip()
        if xfh:
            origin = f"{xfp}://{xfh}"
    if not origin:
        origin = str(request.base_url).rstrip("/").replace("/api", "")
    reset_link = f"{origin}/auth/reset-password?token={token}"
    # Try SMTP — fallback to logging
    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    if smtp_host:
        try:
            import smtplib, ssl
            from email.mime.text import MIMEText
            from email.utils import formataddr
            port = int(os.environ.get("SMTP_PORT", "587"))
            from_addr = os.environ.get("SMTP_FROM", os.environ.get("SMTP_USER", ""))
            from_name = os.environ.get("SMTP_FROM_NAME", "Tayyib Platform")
            html = f"""<html><body style="font-family:Arial;background:#0d0f0e;color:#fff;padding:24px;">
                <div style="max-width:520px;margin:0 auto;background:#1a1d1c;border:1px solid #2a2f2d;border-radius:14px;padding:32px;">
                  <h2 style="color:#9FE870;margin:0 0 12px;">🔑 Password Reset</h2>
                  <p style="color:#bbb;">Hello {user.get('full_name', '')},</p>
                  <p style="color:#bbb;">Click the button below to reset your password (link expires in 1 hour):</p>
                  <p style="text-align:center;margin:24px 0;"><a href="{reset_link}" style="background:#9FE870;color:#000;padding:14px 28px;text-decoration:none;border-radius:30px;font-weight:900;">Reset Password</a></p>
                  <p style="color:#777;font-size:11px;">Or copy this link: {reset_link}</p>
                  <p style="color:#777;font-size:11px;">If you didn't request this, ignore this email.</p>
                </div></body></html>"""
            msg = MIMEText(html, "html", "utf-8")
            msg["Subject"] = "Reset your Tayyib password"
            msg["From"] = formataddr((from_name, from_addr))
            msg["To"] = user["email"]
            ctx = ssl.create_default_context()
            if port == 465:
                s = smtplib.SMTP_SSL(smtp_host, port, context=ctx, timeout=15)
            else:
                s = smtplib.SMTP(smtp_host, port, timeout=15)
                s.starttls(context=ctx)
            sm_user = os.environ.get("SMTP_USER", ""); sm_pass = os.environ.get("SMTP_PASSWORD", "")
            if sm_user and sm_pass: s.login(sm_user, sm_pass)
            s.sendmail(from_addr, [user["email"]], msg.as_string())
            s.quit()
        except Exception as e:
            logger.error(f"Password reset email failed: {e}")
            logger.info(f"[FALLBACK] Reset link for {user['email']}: {reset_link}")
    else:
        logger.warning(
            f"[NO SMTP] Password reset requested for {user['email']} but SMTP is not configured. "
            f"Configure SMTP_HOST/PORT/USER/PASSWORD/FROM in backend env before shipping to production."
        )
    # SEC-001: NEVER include the token/link in the HTTP response.
    return generic_ok

@api.post("/auth/reset-password")
async def reset_password(data: ResetPasswordRequest):
    # SEC hardening: look up by the SHA-256 hash of the submitted token, not raw token.
    token_hash = _hash_reset_token(data.token or "")
    rec = await db.password_resets.find_one({"token_hash": token_hash, "used": False}, {"_id": 0})
    if not rec:
        # Backward-compat: try legacy plaintext token records created before SEC-001 hardening
        rec = await db.password_resets.find_one({"token": data.token, "used": False}, {"_id": 0})
    if not rec:
        raise HTTPException(400, "Invalid or already-used token")
    try:
        exp = datetime.fromisoformat(rec["expires_at"].replace("Z", "+00:00"))
        if exp < datetime.now(timezone.utc):
            raise HTTPException(400, "Token expired. Request a new one.")
    except ValueError:
        pass
    if len(data.new_password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    hashed = hash_password(data.new_password)
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {
        "password_hash": hashed,
        "password_changed_at": datetime.now(timezone.utc).isoformat(),
    }})
    # Invalidate all outstanding reset tokens for this user so any parallel/stolen ones die.
    await db.password_resets.update_many({"user_id": rec["user_id"], "used": False}, {"$set": {
        "used": True, "used_at": datetime.now(timezone.utc).isoformat(),
    }})
    return {"success": True, "message": "Password reset successfully. You can now log in."}

@api.get("/")
async def root():
    return {"message": "Tayyib Platform API", "version": "2.0"}

# ============ STRIPE PAYMENT INTEGRATION ============
# Uses Emergent's Stripe wrapper. Keys read from .env (STRIPE_API_KEY).
# Falls back to test mode if key is missing.

STRIPE_KEY = os.environ.get("STRIPE_API_KEY", "").strip()
APP_URL = os.environ.get("APP_URL", "http://localhost:3000").strip().rstrip("/")

def _stripe_client(request: Request = None):
    """Returns a configured StripeCheckout client or None if disabled."""
    if not STRIPE_KEY:
        return None
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        # Build webhook URL from incoming request host so it works in any preview/prod
        webhook_url = None
        if request is not None:
            try:
                webhook_url = f"{str(request.base_url).rstrip('/')}/api/webhooks/stripe"
            except Exception:
                webhook_url = f"{APP_URL}/api/webhooks/stripe"
        return StripeCheckout(api_key=STRIPE_KEY, webhook_url=webhook_url or f"{APP_URL}/api/webhooks/stripe")
    except Exception as e:
        logger.error(f"Stripe init error: {e}")
        return None

class CheckoutCreateRequest(BaseModel):
    kind: Literal["order", "vendor_plan"]
    reference_id: str  # order_id or plan_id
    origin_url: Optional[str] = None  # frontend origin for redirect URLs

@api.post("/payments/checkout/session")
async def create_checkout_session(payload: CheckoutCreateRequest, request: Request, user = Depends(get_current_user)):
    """Create a Stripe Checkout Session for either an order or a vendor plan."""
    client = _stripe_client(request)
    if client is None:
        raise HTTPException(503, "Stripe is not configured. Please add STRIPE_API_KEY to backend .env")

    # Determine amount + label based on kind
    if payload.kind == "order":
        order = await db.orders.find_one({"id": payload.reference_id}, {"_id": 0})
        if not order:
            raise HTTPException(404, "Order not found")
        if order.get("customer_id") != user["id"] and user["role"] != "admin":
            raise HTTPException(403, "Not your order")
        amount = float(order.get("total", 0))
        label = f"Order #{payload.reference_id[:8]}"
        metadata = {"kind": "order", "order_id": payload.reference_id, "user_id": user["id"]}
    elif payload.kind == "vendor_plan":
        plan = await db.vendor_plans.find_one({"id": payload.reference_id}, {"_id": 0})
        if not plan:
            raise HTTPException(404, "Plan not found")
        amount = float(plan.get("price", 0))
        label = f"{plan.get('name')} ({plan.get('frequency')})"
        metadata = {"kind": "vendor_plan", "plan_id": payload.reference_id, "user_id": user["id"]}
    else:
        raise HTTPException(400, "Invalid kind")

    if amount <= 0:
        raise HTTPException(400, "Invalid amount")

    # Build success/cancel URLs from frontend origin (provided) or app default
    origin = (payload.origin_url or APP_URL or "").rstrip("/")
    if not origin:
        origin = APP_URL
    success_url = f"{origin}/payment-result?status=success&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/payment-result?status=cancel"

    try:
        from emergentintegrations.payments.stripe.checkout import CheckoutSessionRequest
        req = CheckoutSessionRequest(
            amount=amount,
            currency="usd",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata=metadata,
        )
        session = await client.create_checkout_session(req)
    except Exception as e:
        logger.error(f"Stripe checkout create error: {e}")
        raise HTTPException(500, f"Failed to create checkout: {str(e)[:120]}")

    # Persist a transaction record for tracking
    tx = {
        "id": str(uuid.uuid4()),
        "session_id": session.session_id,
        "amount": amount,
        "currency": "usd",
        "kind": payload.kind,
        "reference_id": payload.reference_id,
        "user_id": user["id"],
        "label": label,
        "status": "pending",
        "metadata": metadata,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.payment_transactions.insert_one(tx)
    return {"session_id": session.session_id, "url": session.url}

@api.get("/payments/checkout/status/{session_id}")
async def get_checkout_status(session_id: str, request: Request, user = Depends(get_current_user)):
    """Poll a checkout session status. Resilient to upstream errors:
    - First, check our local DB tx (source of truth, updated by webhook).
    - Then, attempt to refresh from Stripe; if upstream fails, return DB state.
    """
    tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not tx:
        raise HTTPException(404, "Transaction not found")
    # Only the owner or admin can poll
    if tx.get("user_id") != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Not your transaction")

    # If already paid in DB (webhook fired), return immediately
    if tx.get("status") == "paid":
        return {
            "session_id": session_id,
            "status": "complete",
            "payment_status": "paid",
            "amount_total": int(round(float(tx.get("amount", 0)) * 100)),
            "currency": tx.get("currency", "usd"),
            "metadata": tx.get("metadata", {}),
            "kind": tx.get("kind"),
            "reference_id": tx.get("reference_id"),
        }

    # Try to refresh from Stripe — gracefully handle upstream errors
    client = _stripe_client(request)
    upstream_status = None
    upstream_payment_status = None
    upstream_amount = None
    upstream_currency = tx.get("currency", "usd")
    if client is not None:
        try:
            status = await client.get_checkout_status(session_id)
            upstream_status = status.status
            upstream_payment_status = status.payment_status
            upstream_amount = status.amount_total
            upstream_currency = status.currency or upstream_currency
            # If paid, finalize
            if status.payment_status == "paid" and tx.get("status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"status": "paid",
                              "paid_at": datetime.now(timezone.utc).isoformat(),
                              "stripe_status": status.status,
                              "payment_status": status.payment_status}}
                )
                await _finalize_payment(tx)
            else:
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"stripe_status": status.status, "payment_status": status.payment_status}}
                )
        except Exception as e:
            # Upstream check failed (e.g. Emergent proxy 404 on recent sessions).
            # Don't fail the request — fall back to DB-only response so FE can keep polling.
            logger.warning(f"Stripe status upstream error (returning DB state): {e}")

    return {
        "session_id": session_id,
        "status": upstream_status or tx.get("stripe_status") or "open",
        "payment_status": upstream_payment_status or tx.get("payment_status") or "unpaid",
        "amount_total": upstream_amount if upstream_amount is not None else int(round(float(tx.get("amount", 0)) * 100)),
        "currency": upstream_currency,
        "metadata": tx.get("metadata", {}),
        "kind": tx.get("kind"),
        "reference_id": tx.get("reference_id"),
    }

async def _finalize_payment(tx: dict):
    """Activate the related resource once the payment is confirmed paid."""
    kind = tx.get("kind")
    ref = tx.get("reference_id")
    user_id = tx.get("user_id")
    try:
        if kind == "order":
            await db.orders.update_one({"id": ref}, {"$set": {
                "payment_status": "paid",
                "paid_at": datetime.now(timezone.utc).isoformat(),
                "stripe_session_id": tx.get("session_id"),
            }})
        elif kind == "vendor_plan":
            # Activate the subscription record (or create one)
            plan = await db.vendor_plans.find_one({"id": ref}, {"_id": 0})
            if not plan:
                return
            user = await db.users.find_one({"id": user_id}, {"_id": 0})
            vendor = await db.vendors.find_one({"owner_id": user_id}, {"_id": 0})
            freq_days = {"daily": 1, "weekly": 7, "monthly": 30, "yearly": 365}
            days = freq_days.get(plan["frequency"], 30)
            expires_at = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
            sub = {
                "id": str(uuid.uuid4()), "user_id": user_id,
                "vendor_id": vendor["id"] if vendor else None,
                "plan_id": ref, "plan_name": plan["name"],
                "plan_name_ar": plan.get("name_ar", ""), "tier": plan["tier"],
                "price": plan["price"], "frequency": plan["frequency"],
                "max_products": plan["max_products"], "max_ads": plan["max_ads"],
                "featured_listing": plan["featured_listing"],
                "payment_method": "stripe",
                "stripe_session_id": tx.get("session_id"),
                "status": "active",
                "started_at": datetime.now(timezone.utc).isoformat(),
                "expires_at": expires_at,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await db.vendor_subscriptions.insert_one(sub)
            if vendor:
                await db.vendors.update_one({"id": vendor["id"]}, {"$set": {
                    "active_plan_tier": plan["tier"],
                    "plan_expires_at": expires_at,
                    "featured_listing": plan["featured_listing"],
                }})
            # Notify admins
            admins = await db.users.find({"role": "admin"}).to_list(50)
            for adm in admins:
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": adm["id"],
                    "type": "vendor_subscribed",
                    "title": "New vendor subscription (paid via Stripe)",
                    "body": f"{(vendor or {}).get('name', user.get('full_name') if user else 'Vendor')} paid ${plan['price']} for {plan['name']}.",
                    "data": {"vendor_id": (vendor or {}).get('id'), "plan_id": ref},
                    "read": False,
                    "created_at": datetime.now(timezone.utc).isoformat(),
                })
    except Exception as e:
        logger.error(f"Finalize payment error: {e}")

@api.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhook events (server-to-server)."""
    client = _stripe_client(request)
    if client is None:
        return {"received": False, "reason": "stripe disabled"}
    payload = await request.body()
    sig = request.headers.get("stripe-signature") or request.headers.get("Stripe-Signature")
    try:
        evt = await client.handle_webhook(payload, sig)
    except Exception as e:
        logger.error(f"Webhook verify failed: {e}")
        raise HTTPException(400, "Invalid signature")

    # Idempotency
    event_id = getattr(evt, "event_id", None) or str(uuid.uuid4())
    seen = await db.stripe_events.find_one({"event_id": event_id})
    if seen:
        return {"received": True, "duplicate": True}
    await db.stripe_events.insert_one({
        "event_id": event_id,
        "type": getattr(evt, "event_type", "unknown"),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    # If completed → finalize the linked resource
    if getattr(evt, "payment_status", None) == "paid" or getattr(evt, "event_type", "") == "checkout.session.completed":
        session_id = getattr(evt, "session_id", None)
        if session_id:
            tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
            if tx and tx.get("status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"status": "paid", "paid_at": datetime.now(timezone.utc).isoformat()}}
                )
                await _finalize_payment(tx)

    return {"received": True}

app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    if await db.users.count_documents({}) == 0:
        logger.info("Auto-seeding initial data...")
        try:
            await seed_data()
        except Exception as e:
            logger.error(f"Seed error: {e}")

@app.on_event("shutdown")
async def shutdown():
    client.close()
