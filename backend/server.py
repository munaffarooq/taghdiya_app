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

app = FastAPI(title="Taghdiya Platform API")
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

class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    phone: Optional[str] = None
    created_at: str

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
    address: str = ""
    country: str = ""
    city: str = ""
    rating: float = 0.0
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
    address: str = ""
    country: str = ""
    city: str = ""

class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    vendor_id: str
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    video_url: str = ""
    retail_price: float
    wholesale_price: float = 0.0
    wholesale_min_qty: int = 10
    currency: str = "USD"
    stock: int = 0
    calories_per_100g: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    quality_grade: int = 5  # 1-10
    category: str = ""
    ingredients: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ProductCreate(BaseModel):
    vendor_id: str
    name: str
    name_ar: str = ""
    description: str = ""
    description_ar: str = ""
    image_url: str = ""
    video_url: str = ""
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

async def require_role(roles: List[str], user = Depends(get_current_user)):
    if user["role"] not in roles:
        raise HTTPException(403, "Insufficient permissions")
    return user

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
    vendors = await db.vendors.find(query, {"_id": 0}).to_list(200)
    return vendors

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
        "payment_method": data.payment_method,
        "payment_status": "pending",
        "delivery_address": data.delivery_address, "phone": data.phone, "notes": data.notes,
        "status": "new",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.orders.insert_one(order)

    checkout_url = None
    if data.payment_method == "online":
        try:
            import stripe
            stripe.api_key = os.environ.get("STRIPE_API_KEY")
            session = stripe.checkout.Session.create(
                payment_method_types=["card"],
                line_items=[{
                    "price_data": {"currency": "usd",
                        "product_data": {"name": f"Order {order_id[:8]}"},
                        "unit_amount": int(total * 100)},
                    "quantity": 1
                }],
                mode="payment",
                success_url=f"{os.environ['APP_URL']}/order-success?order_id={order_id}",
                cancel_url=f"{os.environ['APP_URL']}/cart",
                metadata={"order_id": order_id}
            )
            checkout_url = session.url
            await db.orders.update_one({"id": order_id}, {"$set": {"stripe_session_id": session.id}})
        except Exception as e:
            logger.error(f"Stripe error: {e}")
            checkout_url = None

    order.pop("_id", None)
    return {"order": order, "checkout_url": checkout_url}

@api.get("/my/orders")
async def my_orders(user = Depends(get_current_user)):
    return await db.orders.find({"customer_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

# ============ COMPLIANCE ============
@api.post("/compliance/submit")
async def submit_compliance(data: ComplianceSubmission):
    doc = {"id": str(uuid.uuid4()), **data.dict(),
           "status": "new", "created_at": datetime.now(timezone.utc).isoformat()}
    await db.compliance_submissions.insert_one(doc)
    doc.pop("_id", None)
    return {"success": True, "id": doc["id"], "message": "Submission received. Our compliance team will respond within 24 hours."}

@api.get("/compliance/submissions")
async def list_compliance(user = Depends(admin_only)):
    return await db.compliance_submissions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

# ============ AI NUTRITION ANALYZER ============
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
    # Admin
    admin_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": admin_id, "email": "admin@taghdiya.com", "full_name": "Platform Admin",
        "role": "admin", "phone": "+1000000000",
        "password_hash": hash_password("Admin@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    # Vendor user
    v_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": v_uid, "email": "vendor@taghdiya.com", "full_name": "Demo Vendor",
        "role": "vendor", "phone": "+1234567890",
        "password_hash": hash_password("Vendor@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    # Customer
    c_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": c_uid, "email": "customer@taghdiya.com", "full_name": "Sara Customer",
        "role": "customer", "phone": "+1987654321",
        "password_hash": hash_password("Customer@2026"),
        "created_at": datetime.now(timezone.utc).isoformat()
    })

    vendors_data = [
        {"name": "Green Earth Farm", "name_ar": "مزرعة الأرض الخضراء", "type": "farm",
         "description": "Organic farm-fresh produce from family-owned land",
         "description_ar": "منتجات طازجة عضوية من مزرعة عائلية",
         "logo_url": "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=200",
         "cover_url": "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=1200",
         "country": "Egypt", "city": "Fayoum", "verified": True, "rating": 4.8},
        {"name": "Artisan Bakery", "name_ar": "مخبز الحرفيين", "type": "bakery",
         "description": "Sourdough and natural breads, no preservatives",
         "description_ar": "خبز طبيعي بالعجين المخمر بدون مواد حافظة",
         "logo_url": "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=200",
         "cover_url": "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200",
         "country": "UAE", "city": "Dubai", "verified": True, "rating": 4.9},
        {"name": "Pure Foods Market", "name_ar": "سوق الطعام النقي", "type": "supermarket",
         "description": "Curated supermarket with clean-label products only",
         "description_ar": "سوبر ماركت يقدم منتجات نظيفة فقط",
         "logo_url": "https://images.unsplash.com/photo-1542838132-92c53300491e?w=200",
         "cover_url": "https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200",
         "country": "Saudi Arabia", "city": "Riyadh", "verified": True, "rating": 4.7},
        {"name": "Nature Store", "name_ar": "متجر الطبيعة", "type": "store",
         "description": "Specialty store for honey, dates, nuts and oils",
         "description_ar": "متجر متخصص للعسل والتمر والمكسرات والزيوت",
         "logo_url": "https://images.unsplash.com/photo-1604742763104-86fdb7ed79bf?w=200",
         "cover_url": "https://images.unsplash.com/photo-1604742763104-86fdb7ed79bf?w=1200",
         "country": "Jordan", "city": "Amman", "verified": False, "rating": 4.6}
    ]

    products_seed = [
        ("Organic Tomatoes", "طماطم عضوية", 3.50, 2.00, 22, 1.1, 4.5, 0.3, 9, "vegetables",
         "https://images.unsplash.com/photo-1546470427-e26264be0b0d?w=600"),
        ("Free-Range Eggs (12pc)", "بيض بلدي 12 حبة", 6.00, 4.50, 155, 13, 1.1, 11, 10, "dairy",
         "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=600"),
        ("Raw Honey 500g", "عسل خام 500غ", 18.00, 14.00, 304, 0.3, 82, 0, 10, "pantry",
         "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600"),
        ("Sourdough Bread", "خبز عجين مخمر", 5.50, 4.00, 250, 8, 50, 1.5, 8, "bakery",
         "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600"),
        ("Whole Grain Loaf", "خبز قمح كامل", 4.00, 3.00, 247, 13, 41, 4.2, 9, "bakery",
         "https://images.unsplash.com/photo-1568471173242-461f0a730452?w=600"),
        ("Medjool Dates 1kg", "تمر مجدول 1كغ", 22.00, 17.00, 277, 1.8, 75, 0.2, 9, "pantry",
         "https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?w=600"),
        ("Mixed Nuts 500g", "مكسرات مشكلة 500غ", 15.00, 11.00, 607, 20, 21, 54, 8, "pantry",
         "https://images.unsplash.com/photo-1599599810769-bcde5a160d32?w=600"),
        ("Cold-Pressed Olive Oil 1L", "زيت زيتون بكر 1لتر", 28.00, 22.00, 884, 0, 0, 100, 10, "pantry",
         "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600"),
        ("Fresh Spinach 500g", "سبانخ طازجة 500غ", 2.50, 1.50, 23, 2.9, 3.6, 0.4, 10, "vegetables",
         "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=600"),
        ("Farm Yogurt 1kg", "زبادي بلدي 1كغ", 5.50, 4.00, 59, 10, 3.6, 0.4, 9, "dairy",
         "https://images.unsplash.com/photo-1571212515416-fef01fc43637?w=600")
    ]

    for i, vd in enumerate(vendors_data):
        v = Vendor(owner_id=v_uid, **vd)
        await db.vendors.insert_one(v.dict())
        # Assign 2-3 products per vendor
        start = (i * 3) % len(products_seed)
        for j in range(3):
            pd = products_seed[(start + j) % len(products_seed)]
            p = Product(
                vendor_id=v.id, name=pd[0], name_ar=pd[1],
                description=f"Premium quality {pd[0]} sourced naturally",
                description_ar=f"{pd[1]} بجودة عالية من مصادر طبيعية",
                image_url=pd[10], retail_price=pd[2], wholesale_price=pd[3],
                wholesale_min_qty=10, stock=100,
                calories_per_100g=pd[4], protein_g=pd[5], carbs_g=pd[6], fat_g=pd[7],
                quality_grade=pd[8], category=pd[9]
            )
            await db.products.insert_one(p.dict())

    return {"message": "Seeded successfully", "admin_email": "admin@taghdiya.com",
            "admin_password": "Admin@2026"}

@api.get("/")
async def root():
    return {"message": "Taghdiya Platform API", "version": "1.0"}

app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    if await db.users.count_documents({}) == 0:
        logger.info("Auto-seeding initial data...")
        from fastapi.testclient import TestClient
        # Trigger seed inline
        try:
            await seed_data()
        except Exception as e:
            logger.error(f"Seed error: {e}")

@app.on_event("shutdown")
async def shutdown():
    client.close()
