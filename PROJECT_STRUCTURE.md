# 📁 Tayyib Project Structure — Complete File Map

> Every file in the project with a one-line description. Use this as your reference when navigating, editing, or porting code.

---

## 🌳 Root

```
/app/
├── README.md                      # Project intro + quick start
├── PROJECT_STRUCTURE.md           # This file
├── DEPLOYMENT_GUIDE.md            # How to deploy to GitHub / Web / Android / iOS
├── test_result.md                 # Test history + agent communication log
├── retest_fixes.py                # Re-test helper script
├── backend_test.py                # Backend integration tests (auto-generated)
├── backend/                       # FastAPI server
├── frontend/                      # Expo Router mobile + web app
├── memory/                        # Persistent docs (PRD, credentials)
└── tests/                         # Test scaffolding
```

---

## 🔧 Backend — `/app/backend/`

| File | Purpose |
|------|---------|
| `server.py` | **Main FastAPI app** — ALL endpoints (auth, vendors, products, orders, AI, plans, ads, delivery, banking, admin). ~1770 lines. |
| `requirements.txt` | Python deps (fastapi, motor, pyjwt, bcrypt, emergentintegrations, etc.) |
| `.env` | `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `EMERGENT_LLM_KEY` (DO NOT COMMIT) |

### Key endpoint groups inside `server.py`:
- **Auth**: `/api/auth/login`, `/register`, `/me`
- **Vendors**: `/api/vendors`, `/vendors/nearby/search`, `/my/vendors`
- **Products**: `/api/products`, `/products/{id}`
- **Orders**: `/api/orders`, `/my/orders`, `/orders/{id}/vendor-action`
- **AI**: `/api/ai/analyze-nutrition` (text + image)
- **Cart**: `/api/cart/*`
- **Reviews**: `/api/reviews`, `/reviews/{target_id}`
- **Recipes**: `/api/recipes`, `/recipes/{id}`
- **Subscriptions** (customer boxes): `/api/subscriptions/plans`, `/subscriptions/subscribe`
- **Vendor Plans** (vendor membership): `/api/vendor-plans`, `/vendor-plans/subscribe`, `/vendor-plans/my`
- **Sponsored Ads**: `/api/ads/featured`, `/ads`, `/ads/my`, `/ads/{id}/click`, `/ads/{id}/pause`
- **Delivery Settings**: `/api/delivery/settings`, `/delivery/earnings`
- **Delivery Partners** (companies): `/api/delivery/partner-apply`, `/delivery/partners`, `/delivery/auto-route`, `/delivery/webhook/status`
- **Compliance**: `/api/compliance`, `/compliance/submissions`
- **Community**: `/api/posts`, `/posts/{id}/like`, `/posts/{id}/comments`
- **Search**: `/api/search?q=`
- **Favorites**: `/api/favorites`
- **Notifications**: `/api/notifications`
- **Tracking**: `/api/orders/{id}/tracking`
- **Admin**: `/api/admin/stats`, `/admin/users`, `/admin/orders`, `/admin/banking`
- **Seed**: `/api/seed` (idempotent demo data)

---

## 📱 Frontend — `/app/frontend/`

### Config & Entry
| File | Purpose |
|------|---------|
| `package.json` | NPM deps + Expo SDK version |
| `app.json` | Expo config: name, slug, icons, permissions (camera, location, photos) |
| `tsconfig.json` | TypeScript config |
| `expo-env.d.ts` | Expo type definitions |
| `.env` | `EXPO_PUBLIC_BACKEND_URL`, `EXPO_PACKAGER_*` (DO NOT MODIFY) |

### Routes (Expo Router File-Based) — `/app/frontend/app/`

#### Public / Home
| Route | File | Description |
|---|---|---|
| `/` | `index.tsx` | **Home page** — hero, AI feature card, quick actions, sponsored ads, categories, featured vendors, feature grid, vendor/compliance banners |
| `/+html.tsx` | — | Web HTML wrapper |
| `/_layout.tsx` | — | Root layout with auth + i18n + cart providers |

#### Auth
| Route | File | Description |
|---|---|---|
| `/auth/login` | `auth/login.tsx` | JWT login form |
| `/auth/register` | `auth/register.tsx` | New user signup with role selector |

#### Customer
| Route | File | Description |
|---|---|---|
| `/marketplace` | `marketplace.tsx` | Browse vendors by type (farm/bakery/supermarket/store) |
| `/vendor/[id]` | `vendor/[id].tsx` | Vendor profile + gallery + products |
| `/product/[id]` | `product/[id].tsx` | Product detail + buy button |
| `/cart` | `cart.tsx` | Cart + checkout (online/COD, city, country) |
| `/track/[id]` | `track/[id].tsx` | Real-time order tracking |
| `/ai-coach` | `ai-coach.tsx` | **AI Nutrition Analyzer** — photo + text + image picker |
| `/recipes` | `recipes/index.tsx` | Recipe list |
| `/recipes/[id]` | `recipes/[id].tsx` | Recipe detail with ingredients |
| `/community` | `community.tsx` | Stories feed with likes/comments |
| `/store-locator` | `store-locator.tsx` | Map + nearest vendors |
| `/subscriptions` | `subscriptions.tsx` | Weekly food boxes (customer subs) |
| `/search` | `search.tsx` | Global search |
| `/favorites` | `favorites.tsx` | Wishlist |
| `/notifications` | `notifications.tsx` | In-app notifications |
| `/profile` | `profile.tsx` | User profile + logout |
| `/compliance` | `compliance.tsx` | Regulatory bodies contact form |

#### Vendor
| Route | File | Description |
|---|---|---|
| `/vendor-dashboard` | `vendor-dashboard.tsx` | Store CRUD + products + Plans/Ads/Analytics tool cards |
| `/vendor-plans` | `vendor-plans.tsx` | 4 vendor subscription tiers with subscribe button |
| `/vendor/ads` | `vendor/ads.tsx` | Create/manage sponsored ads with stats |
| `/vendor/analytics` | `vendor/analytics.tsx` | Sales chart, top products, follower count |

#### Delivery
| Route | File | Description |
|---|---|---|
| `/delivery-dashboard` | `delivery-dashboard.tsx` | Available orders + my deliveries |
| `/delivery/earnings` | `delivery/earnings.tsx` | Total + weekly earnings, commission rate |
| `/delivery-partnership` | `delivery-partnership.tsx` | **Form for delivery companies to apply** as partners |

#### Admin
| Route | File | Description |
|---|---|---|
| `/admin` | `admin.tsx` | 9 tabs: Overview/Users/Orders/Compliance/Commission/Plans/Ads/Partners/Banking |
| `/admin/banking` | `admin/banking.tsx` | Bank account + payment gateway keys (Stripe, PayPal, Mada, PayFort, HyperPay) — masked secrets |

### Shared Components — `/app/frontend/components/`
| File | Purpose |
|------|---------|
| `Gallery.tsx` | Image/video gallery for vendors and products |
| `Reviews.tsx` | Star rating + review list + write review form |

### Contexts & Utilities — `/app/frontend/src/`
| File | Purpose |
|------|---------|
| `auth.tsx` | JWT auth context (login, logout, api wrapper) |
| `cart.tsx` | Cart context (add, remove, total) |
| `i18n.tsx` | Bilingual translations (EN + AR) with RTL toggle |
| `theme.ts` | Colors, radius, spacing tokens |

---

## 💾 Memory & Tests

| File | Purpose |
|------|---------|
| `/app/memory/PRD.md` | Product Requirements Document |
| `/app/memory/test_credentials.md` | Default login credentials for all roles |
| `/app/test_result.md` | Test history (do NOT edit testing protocol section) |
| `/app/backend_test.py` | Auto-generated by deep_testing_backend_v2 |
| `/app/tests/__init__.py` | Test package init |

---

## 🗂️ MongoDB Collections (auto-created on first run via `/api/seed`)

| Collection | What It Holds |
|---|---|
| `users` | All users (customers, vendors, delivery, admins) |
| `vendors` | Store profiles (linked to vendor users) |
| `products` | Products with vendor_id, prices, calories, quality_grade |
| `orders` | Customer orders with items, city, country, status |
| `reviews` | Reviews on products/vendors/recipes |
| `recipes` | Recipes with ingredients and related product IDs |
| `subscription_plans` | Customer food box plans (weekly/monthly) |
| `subscriptions` | Active customer food box subscriptions |
| `vendor_plans` | Vendor membership tiers (starter/growth/premium/enterprise) |
| `vendor_subscriptions` | Vendor's active membership |
| `sponsored_ads` | Vendor-paid promotional placements |
| `delivery_partners` | Partner delivery companies + API keys |
| `posts` | Community stories |
| `comments` | Post comments |
| `notifications` | In-app notifications |
| `favorites` | User wishlist (products/vendors/recipes) |
| `compliance_requests` | Regulatory body submissions |
| `nutrition_logs` | AI analyzer history per user |
| `platform_settings` | Commission settings + banking config |

---

## 🌐 Routing & Service Architecture

```
User ↔ Browser/Expo Go
       │
       ↓ HTTPS
Kubernetes Ingress
       │
       ├─ /api/*   →  http://0.0.0.0:8001  (FastAPI)
       └─ /        →  http://0.0.0.0:3000  (Expo Web)
                          │
                          └─ EXPO_PUBLIC_BACKEND_URL → calls /api/*
```

---

## 📦 Total File Count

- **Backend**: 1 main file (`server.py`, ~1770 lines)
- **Frontend routes**: 33 screens
- **Frontend components**: 2 reusable
- **Frontend contexts**: 4 (auth, cart, i18n, theme)
- **Total source lines**: ~6,037 across TS/TSX + 1,770 Python

Ready to be zipped, pushed to GitHub, or built into APK/IPA. See **DEPLOYMENT_GUIDE.md** for next steps.
