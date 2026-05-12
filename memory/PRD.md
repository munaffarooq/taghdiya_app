# Taghdiya — Global Nutrition Platform

## Vision
A modern, bilingual (Arabic/English) marketplace for natural and minimally-processed foods, connecting customers globally with **farms, bakeries, supermarkets, and specialty stores**. Differentiates from competitors with: AI nutrition coach, calorie tracking, retail+wholesale pricing, dual payment (online + cash-on-delivery), and a unique **Regulatory Compliance Gateway**.

## MVP Features Implemented

### Frontend (Expo — iOS + Android + Web)
- Bilingual AR/EN with RTL layout switching (`/app/frontend/src/i18n.tsx`)
- Modern organic theme (lime + earth tones, NOT generic purple) (`/app/frontend/src/theme.ts`)
- Home with hero, categories grid (Farms, Bakeries, Supermarkets, Stores), and **Regulatory Compliance CTA**
- Marketplace with type-filtered vendor cards (`/marketplace`)
- Vendor mini-store pages with cover, products (`/vendor/[id]`)
- Product detail with calories/macros, **quality grade (1-10)**, retail/wholesale toggle, qty (`/product/[id]`)
- Shopping cart with **online (Stripe) or cash-on-delivery** option (`/cart`)
- **AI Nutrition Coach** for any food (`/ai-coach`)
- **Regulatory Compliance form** — signature feature for global authorities (`/compliance`)
- Auth (login/register, role selector) (`/auth/*`)
- Profile + My Orders (`/profile`)
- Admin Dashboard with tabs: Overview/Users/Orders/Compliance (`/admin`)

### Backend (FastAPI + MongoDB) `/app/backend/server.py`
- JWT auth with 4 roles (customer/vendor/admin/delivery)
- Vendors CRUD by type (farm/bakery/supermarket/store)
- Products with calories, protein, carbs, fat, quality_grade, retail+wholesale pricing
- Orders with online (Stripe Checkout) or cash-on-delivery
- Regulatory compliance submissions (public POST, admin GET)
- AI nutrition analysis via Emergent LLM key + GPT-4o-mini (returns calories, macros, quality grade, processing level)
- Admin stats and dashboards
- Auto-seeded demo data: 3 users, 4 vendors, 12 products

## Integrations
- **JWT Auth** — bcrypt + PyJWT
- **Stripe** — test key `sk_test_emergent` (creates Checkout Sessions on online orders)
- **AI** — Emergent LLM key via emergentintegrations (GPT-4o-mini for nutrition analysis)

## Unique Differentiators vs competitors
1. **Regulatory Compliance Gateway** — dedicated channel where any government authority worldwide can request approvals
2. **Wholesale + Retail toggle** on every product
3. **AI Nutrition Coach** giving calories + quality grade + processing level for any food
4. **Bilingual AR/EN** with proper RTL
5. **Video + Image** support for vendor stores and products
6. **Visual quality grade** (1-10) badge on every product

## Demo Credentials
See `/app/memory/test_credentials.md`
