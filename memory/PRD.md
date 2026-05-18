# الطيّب / Tayyib — Complete Global Nutrition Platform

## Tech Stack
- Frontend: Expo React Native + TypeScript (iOS + Android + Web)
- Backend: FastAPI + Motor + MongoDB
- Auth: JWT + bcrypt
- Payments: Stripe Checkout
- AI: Emergent LLM (GPT-4o-mini)

## ✅ ALL PDF Features Implemented (4 sessions)

### Core Marketplace
- Bilingual AR/EN with RTL switching
- JWT auth with 4 roles (customer, vendor, admin, delivery)
- 4 vendor types: Farms & Oils / Bakeries / Fish & Sea / Halal Meats
- Products with calories, macros, **quality grade 1-10**
- Retail + Wholesale pricing with min quantity
- Cart + checkout (online Stripe OR cash-on-delivery)

### Engagement
- ⭐ Reviews & Ratings (products + vendors, aggregated)
- 📖 Recipes (ingredients/steps in AR+EN, nutrition, related products, "Add all to cart")
- 👥 Community/Stories (posts, likes, comments)
- ❤️ Favorites/Wishlist (products + vendors + recipes)
- 🔍 Global Search (across products + vendors + recipes)

### Commerce
- 📦 Subscriptions (4 weekly food box plans)
- 🎬 Image gallery + video links (vendor + product pages)
- 🏪 Vendor self-onboarding (create store + CRUD products)
- 📍 Store Locator (search by city/country + Google Maps integration)

### Operations
- 🚚 Delivery dashboard (claim orders + update status)
- 📦 Order tracking timeline (customer view with driver info)
- 🔔 In-app notifications (auto-fired on delivery status changes)
- 🛡️ Regulatory Compliance Gateway (signature global feature)
- 🤖 AI Nutrition Coach (GPT-4o-mini)
- 📊 Admin dashboard with stats

## File Structure (modular)
```
/app/frontend/
├── src/                   theme, i18n, auth, cart
├── components/            Reviews, Gallery (reusable)
└── app/                   all screens (Expo Router)
    ├── index.tsx, marketplace.tsx, compliance.tsx, ai-coach.tsx
    ├── cart.tsx, profile.tsx, admin.tsx
    ├── search.tsx, favorites.tsx, notifications.tsx
    ├── subscriptions.tsx, community.tsx
    ├── vendor-dashboard.tsx, delivery-dashboard.tsx, store-locator.tsx
    ├── auth/login.tsx, register.tsx
    ├── vendor/[id].tsx, product/[id].tsx
    ├── recipes/index.tsx, [id].tsx
    └── track/[id].tsx
```

## Backend Endpoints (all `/api`)
- Auth, Vendors, Products, Orders (with Stripe), Reviews, Recipes
- Compliance, AI nutrition, Admin
- **NEW:** Notifications, Favorites, Search, Order Tracking
- Subscriptions, Posts (community), Delivery dashboard

## Demo Data
- 4 users (admin/vendor/customer/delivery)
- 4 vendors with coordinates
- 16 products, 4 recipes
- 4 subscription plans, 3 community posts

## Demo Credentials
See `/app/memory/test_credentials.md`

## Status: 100% PDF Features Complete ✅
