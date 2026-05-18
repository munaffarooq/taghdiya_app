# Tayyib (الطيّب) — Comprehensive Food & Nutrition Platform

## Overview
Bilingual (AR+EN with RTL) food traceability platform connecting customers with bakeries, farms, supermarkets, and stores. Features AI nutrition analysis (text + image), vendor monetization (subscriptions + ads), professional delivery partnership model with auto-routing, recipes, community, and regulatory compliance gateway.

## Tech Stack
- **Backend**: FastAPI + MongoDB (Motor) + JWT auth
- **Frontend**: Expo Router (React Native) + TypeScript
- **AI**: Claude/OpenAI GPT-4o (vision) via Emergent LLM Key

## Roles
- `customer` — browse, buy, write reviews, follow community, subscribe to food boxes
- `vendor` — manage store, products, gallery/video, subscribe to vendor plans, run sponsored ads, view sales analytics
- `delivery` — claim/deliver orders, view earnings (legacy - kept for solo riders)
- `admin` — full platform control + commission settings, plan management, ad oversight, partner companies, banking

## Key Features

### Customer-facing
- Marketplace with 4 vendor types (farm/bakery/supermarket/store)
- **AI Calorie & Nutrition Analyzer** — accepts text descriptions AND food photos (vision)
- Recipes with related products + ingredients
- Subscription food boxes (weekly/monthly)
- Community stories with likes/comments
- Store locator (geo + city/country search)
- Cart with online (Stripe) + Cash on Delivery
- Wholesale + retail pricing
- Reviews & ratings, Favorites, Order tracking, Notifications, Global search
- City + country fields on checkout (used for delivery auto-routing)

### Vendor-facing
- Vendor Plans (4 tiers): Starter daily $1.99 / Growth weekly $9.99 / Premium monthly $29.99 / Enterprise yearly $299.99
- Sponsored Ads system (4 placements: home_hero, home_featured, category_top, search_top)
- Gallery + video showcase
- Order management with **accept/reject** workflow
- **Sales Analytics**: total/daily sales chart, top 5 products, ad impressions/clicks, follower count, review count

### Delivery Partnership Model (Professional Companies)
We partner with delivery COMPANIES (not employ drivers ourselves):
1. Companies apply via `/delivery-partnership` form
2. Admin reviews and activates them via admin dashboard
3. On activation, a unique 64-char API key is generated for the company
4. **Auto-routing engine** selects best partner per order based on:
   - Coverage city/country match
   - Highest rating
   - Lowest commission %
   - Shortest average delivery time
5. When vendor accepts order → system AUTO-DISPATCHES to best partner
6. Partner's nearest driver picks up
7. Partner pushes status updates via webhook `/api/delivery/webhook/status` (using API key)
8. Customer tracks entirely inside our app — never leaves

**Commission Model**: Platform takes a configurable % (default 12-15%) from delivery fee per order, OR a fixed fee per order. Set per-partner.

### Admin-facing
- Stats overview (users, vendors, products, orders, revenue, compliance submissions)
- Users / Orders / Compliance management
- Commission settings (platform fee, driver share, min fee, per-km rate)
- Vendor plans management
- Ads oversight
- **Delivery Partners management** (activate/suspend, set commission, view total deliveries)
- **Banking & Payment Gateway settings** (placeholder fields for owner's bank IBAN, SWIFT, Stripe keys, PayPal, regional MENA gateways like Mada/PayFort/HyperPay) — secret keys masked on GET

### Regulatory Compliance Gateway
- Dedicated page + PROMINENT home banner for government/regulatory bodies worldwide
- 24-hour response promise
- Tracked in admin panel

## Branding
- Name: Tayyib / الطيّب
- Tagline: Wholesome. Pure. Traceable.
- Colors: Premium dark theme (deep green-black bg #0E1410, lime primary #9FE870, amber accent #E8B86C)
- Logo: "ط" mark in lime square

## Payment Gateway Placeholders (Backend)
Configure via Admin → Banking tab:
- Stripe (publishable + secret + webhook)
- PayPal (client ID + secret)
- Mada (Saudi local)
- PayFort (Amazon Payment Services)
- HyperPay
- Bank account (IBAN, SWIFT, account number, routing) — where platform commissions/subscriptions/ads revenue deposits

## Important API Endpoints (new in this batch)
- POST /api/ai/analyze-nutrition (text + image_base64 + quantity)
- GET /api/vendor/analytics (vendor only)
- POST /api/delivery/partner-apply (no auth — companies apply)
- GET /api/delivery/partners (admin)
- PUT /api/delivery/partners/{id} (admin: activate, set commission, etc.)
- GET /api/delivery/partners/{id}/api-key (admin reveals key once)
- GET /api/delivery/auto-route?city=&country= (preview routing)
- POST /api/orders/{id}/vendor-action {action: accept|reject} (triggers auto-dispatch)
- POST /api/delivery/webhook/status (partners push driver/order updates using API key)
- GET/PUT /api/admin/banking (admin only; secrets masked on GET)

## Auth
- JWT-based with role guards
- bcrypt password hashing
- Seeded credentials in /app/memory/test_credentials.md
