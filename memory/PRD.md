# Tayyib / الطيّب — Global Nutrition Marketplace

## Brand
- English: **Tayyib** — wholesome, pure, traceable food
- Arabic: **الطيّب**
- Tagline: "Wholesome. Pure. Traceable." / "طعام طيّب. نقي. موثّق."

## Tech Stack (modular, separated files, human-readable)
- **Frontend:** Expo React Native + TypeScript (works on iOS + Android + Web)
- **Backend:** FastAPI + Motor (MongoDB async)
- **Database:** MongoDB
- **Auth:** JWT + bcrypt
- **Payments:** Stripe Checkout (test mode)
- **AI:** Emergent LLM (GPT-4o-mini) via emergentintegrations

## File Structure (modular)
```
/app/frontend/
├── src/
│   ├── theme.ts            ← colors & spacing
│   ├── i18n.tsx            ← AR/EN translations
│   ├── auth.tsx            ← JWT auth context
│   └── cart.tsx            ← cart state
├── components/
│   ├── Reviews.tsx         ← reusable rating + reviews
│   └── Gallery.tsx         ← image gallery + video link
└── app/
    ├── _layout.tsx
    ├── index.tsx           ← home with hero + categories
    ├── marketplace.tsx
    ├── compliance.tsx      ← Regulatory Compliance form (PDF signature feature)
    ├── ai-coach.tsx
    ├── cart.tsx
    ├── profile.tsx
    ├── admin.tsx           ← admin dashboard
    ├── vendor-dashboard.tsx ← NEW: vendor self-onboarding + product CRUD
    ├── auth/
    │   ├── login.tsx
    │   └── register.tsx
    ├── vendor/[id].tsx     ← vendor mini-store (with Reviews + Gallery)
    ├── product/[id].tsx    ← product detail (with Reviews + Gallery)
    └── recipes/
        ├── index.tsx       ← NEW: recipes list
        └── [id].tsx        ← NEW: recipe detail with related products
```

## Features Implemented

### ✅ Phase 1 (initial MVP)
- Bilingual AR/EN with RTL
- JWT auth (4 roles: customer/vendor/admin/delivery)
- 4 vendor types: Farms & Oils / Bakeries / Fish & Sea / Meat & Halal
- Products with calories, macros, **quality grade (1-10)**, retail+wholesale pricing
- Shopping cart with **online (Stripe) OR cash-on-delivery**
- Regulatory Compliance form (signature global feature)
- AI Nutrition Coach (GPT-4o-mini)
- Admin dashboard with stats

### ✅ Phase 2 (current session)
- 🌟 **Rebranded to Tayyib / الطيّب** with new logo
- 🥩 **Premium imagery**: meat, fish, fruits, olive oil, whole grain bread (NO generic vegetable photos)
- ⭐ **Reviews & Ratings system** — for products AND vendors, with rating aggregation
- 📖 **Recipes section** — full recipes with ingredients, prep steps, nutrition per serving, related products, "Add all to cart"
- 🏪 **Vendor self-onboarding** — vendors create their own store + add/delete products via UI
- 🎬 **Image gallery + video link** for vendor and product pages

## Backend Endpoints (FastAPI, all `/api` prefix)
- Auth: register/login/me
- Vendors: list/get/create/update/my-vendors
- Products: list/get/create/update/delete
- Orders: create (with Stripe), list-mine
- **Reviews: create/list** (NEW)
- **Recipes: list/get/create** (NEW)
- Compliance: submit/list
- AI: analyze-nutrition
- Admin: stats/users/orders
- Seed: auto-runs on first startup

## Demo Data Seeded
- 3 users (admin, vendor, customer)
- 4 vendors: Olive Grove Farm, Whole Grain Bakery, Blue Sea Fish Market, Halal Premium Meats
- 16 products: olive oil, fruits, breads, salmon, sea bass, shrimp, lamb, chicken, beef, honey, dates, nuts, eggs
- 4 recipes: Salmon Bowl, Energy Balls, Lamb Tagine, Pomegranate Salad

## Credentials
See `/app/memory/test_credentials.md`

## Remaining PDF Features (future sessions)
- ❌ Interactive map for stores
- ❌ Subscriptions (weekly boxes)
- ❌ Delivery companies dashboard
- ❌ Community / Stories section
- ❌ Push notifications
