from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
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
VendorType = Literal["store", "bakery", "supermarket", "farm"]

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: Role = "customer"
    phone: Optional[str] = None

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
    food_description: str
    quantity_grams: Optional[float] = None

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
    payment_method: Literal["online", "wallet"] = "online"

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
@api.post("/auth/register")
async def register(data: UserCreate):
    if await db.users.find_one({"email": data.email}):
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    user_doc = {
        "id": uid, "email": data.email, "full_name": data.full_name,
        "role": data.role, "phone": data.phone,
        "password_hash": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    token = create_token(uid, data.role)
    return {"access_token": token, "token_type": "bearer", "user": {
        "id": uid, "email": data.email, "full_name": data.full_name,
        "role": data.role, "phone": data.phone, "created_at": user_doc["created_at"]
    }}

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

# ============ VENDORS ============
@api.get("/vendors")
async def list_vendors(type: Optional[str] = None, country: Optional[str] = None, q: Optional[str] = None):
    query = {}
    if type: query["type"] = type
    if country: query["country"] = country
    if q: query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"name_ar": {"$regex": q, "$options": "i"}}]
    return await db.vendors.find(query, {"_id": 0}).to_list(200)

@api.get("/vendors/{vendor_id}")
async def get_vendor(vendor_id: str):
    vendor = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    products = await db.products.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(500)
    return {"vendor": vendor, "products": products}

@api.post("/vendors")
async def create_vendor(data: VendorCreate, user = Depends(get_current_user)):
    if user["role"] not in ["vendor", "admin"]:
        raise HTTPException(403, "Only vendors can create stores")
    vendor = Vendor(owner_id=user["id"], **data.dict())
    await db.vendors.insert_one(vendor.dict())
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
async def list_products(vendor_id: Optional[str] = None, category: Optional[str] = None, q: Optional[str] = None, limit: int = 100):
    query = {}
    if vendor_id: query["vendor_id"] = vendor_id
    if category: query["category"] = category
    if q: query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"name_ar": {"$regex": q, "$options": "i"}}]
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
    p = Product(**data.dict())
    await db.products.insert_one(p.dict())
    return p.dict()

@api.put("/products/{pid}")
async def update_product(pid: str, data: ProductCreate, user = Depends(get_current_user)):
    p = await db.products.find_one({"id": pid})
    if not p: raise HTTPException(404, "Not found")
    vendor = await db.vendors.find_one({"id": p["vendor_id"]})
    if user["role"] != "admin" and vendor["owner_id"] != user["id"]:
        raise HTTPException(403, "Not yours")
    await db.products.update_one({"id": pid}, {"$set": data.dict()})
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

# ============ ORDERS ============
@api.post("/orders")
async def create_order(data: OrderCreate, user = Depends(get_current_user)):
    product_ids = [item.product_id for item in data.items]
    products = await db.products.find({"id": {"$in": product_ids}}, {"_id": 0}).to_list(len(product_ids))
    products_map = {p["id"]: p for p in products}
    total = 0.0
    items_full = []
    for item in data.items:
        p = products_map.get(item.product_id)
        if not p: raise HTTPException(404, f"Product {item.product_id} not found")
        price = p["wholesale_price"] if item.is_wholesale and p["wholesale_price"] > 0 else p["retail_price"]
        line_total = price * item.quantity
        total += line_total
        items_full.append({
            "product_id": p["id"], "name": p["name"], "name_ar": p.get("name_ar", ""),
            "image_url": p.get("image_url", ""), "quantity": item.quantity,
            "unit_price": price, "is_wholesale": item.is_wholesale, "line_total": line_total
        })
    order_id = str(uuid.uuid4())
    order = {
        "id": order_id, "customer_id": user["id"], "customer_name": user["full_name"],
        "items": items_full, "total": round(total, 2), "currency": "USD",
        "payment_method": data.payment_method, "payment_status": "pending",
        "delivery_address": data.delivery_address, "phone": data.phone, "notes": data.notes,
        "status": "new", "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.orders.insert_one(order)
    checkout_url = None
    if data.payment_method == "online":
        try:
            import stripe
            stripe.api_key = os.environ["STRIPE_API_KEY"]
            session = stripe.checkout.Session.create(
                payment_method_types=["card"],
                line_items=[{"price_data": {"currency": "usd",
                    "product_data": {"name": f"Order {order_id[:8]}"},
                    "unit_amount": int(total * 100)}, "quantity": 1}],
                mode="payment",
                success_url=f"{os.environ['APP_URL']}/order-success?order_id={order_id}",
                cancel_url=f"{os.environ['APP_URL']}/cart",
                metadata={"order_id": order_id}
            )
            checkout_url = session.url
            await db.orders.update_one({"id": order_id}, {"$set": {"stripe_session_id": session.id}})
        except Exception as e:
            logger.error(f"Stripe error: {e}")
    order.pop("_id", None)
    return {"order": order, "checkout_url": checkout_url}

@api.get("/my/orders")
async def my_orders(user = Depends(get_current_user)):
    return await db.orders.find({"customer_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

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

# ============ SPONSORED ADS ============
@api.get("/ads/featured")
async def featured_ads(placement: str = "home_featured"):
    now = datetime.now(timezone.utc).isoformat()
    ads = await db.sponsored_ads.find({
        "status": "active", "placement": placement,
        "expires_at": {"$gte": now}
    }, {"_id": 0}).sort("priority", -1).limit(10).to_list(10)
    return ads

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
    await db.orders.update_one({"id": oid}, {"$set": {"status": new_status, "delivery_note": data.note,
        "delivery_updated_at": datetime.now(timezone.utc).isoformat()}})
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
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"nutri-{user['id']}-{uuid.uuid4().hex[:8]}",
            system_message="You are a certified nutritionist. Analyze food and return STRICT JSON only, no prose. Keys: food_name, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, quality_grade (1-10), processing_level (minimal/processed/ultra-processed), health_notes, ingredients_concerns."
        ).with_model("openai", "gpt-4o-mini")
        qty = f" Quantity: {data.quantity_grams}g." if data.quantity_grams else ""
        msg = UserMessage(text=f"Analyze this food and return JSON only: {data.food_description}.{qty}")
        resp = await chat.send_message(msg)
        import json, re
        text = resp.strip()
        m = re.search(r'\{.*\}', text, re.DOTALL)
        if m: text = m.group(0)
        result = json.loads(text)
        await db.nutrition_logs.insert_one({"user_id": user["id"], "input": data.dict(), "result": result, "ts": datetime.now(timezone.utc).isoformat()})
        return result
    except Exception as e:
        logger.error(f"AI error: {e}")
        raise HTTPException(500, f"AI analysis failed: {str(e)}")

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
@api.post("/seed")
async def seed_data():
    if await db.users.count_documents({}) > 0:
        return {"message": "Already seeded"}
    admin_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": admin_id, "email": "admin@tayyib.com", "full_name": "Platform Admin",
        "role": "admin", "phone": "+1000000000",
        "password_hash": hash_password("Admin@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    v_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": v_uid, "email": "vendor@tayyib.com", "full_name": "Demo Vendor",
        "role": "vendor", "phone": "+1234567890",
        "password_hash": hash_password("Vendor@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    c_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": c_uid, "email": "customer@tayyib.com", "full_name": "Sara Customer",
        "role": "customer", "phone": "+1987654321",
        "password_hash": hash_password("Customer@2026"),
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

@api.get("/")
async def root():
    return {"message": "Tayyib Platform API", "version": "2.0"}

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
