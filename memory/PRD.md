# Tayyib (الطيّب) — Comprehensive Food & Nutrition Platform

## Overview
Bilingual (AR+EN with RTL) food traceability platform connecting customers with bakeries, farms, supermarkets, and stores. Features AI nutrition analysis, vendor monetization (subscriptions + ads), delivery commission model, recipes, community, and regulatory compliance gateway.

## Tech Stack
- **Backend**: FastAPI + MongoDB (Motor) + JWT auth
- **Frontend**: Expo Router (React Native) + TypeScript
- **AI**: Claude via Emergent LLM Key (calorie/nutrition analyzer)

## Roles
- `customer` — browse, buy, write reviews, follow community, subscribe to food boxes
- `vendor` — manage store, products, gallery/video, subscribe to vendor plans, run sponsored ads
- `delivery` — claim/deliver orders, view earnings & commission
- `admin` — full platform control + commission settings, plan management, ad oversight

## Key Features

### Customer-facing
- Marketplace with 4 vendor types (farm/bakery/supermarket/store)
- AI Calorie & Nutrition Analyzer (prominent on home)
- Recipes with related products + ingredients
- Subscription food boxes (weekly/monthly)
- Community stories with likes/comments
- Store locator (geo + city/country search)
- Cart with online (Stripe) + Cash on Delivery
- Wholesale + retail pricing
- Reviews & ratings
- Favorites/wishlist
- Order tracking
- Global search
- Notifications

### Vendor-facing
- Vendor Plans (4 tiers): Starter daily $1.99 / Growth weekly $9.99 / Premium monthly $29.99 / Enterprise yearly $299.99
- Each tier has: max products, max ads, featured listing, commission discount, video gallery, analytics
- Sponsored Ads system (4 placements: home_hero, home_featured, category_top, search_top) with budget/CPC/click tracking
- Gallery + video showcase
- Order management

### Delivery-facing
- Available orders + my deliveries
- Earnings dashboard (total, weekly, deliveries count)
- Configurable commission split (default: 75% driver / 15% platform)

### Admin-facing
- Stats overview (users, vendors, products, orders, revenue, compliance submissions)
- Users / Orders / Compliance management
- Commission settings (platform fee, driver share, min fee, per-km rate)
- Vendor plans management
- Ads oversight

### Regulatory Compliance Gateway
- Dedicated page for government/regulatory bodies worldwide to submit approval requests
- 24-hour response promise
- Tracked in admin panel

## Branding
- Name: Tayyib / الطيّب
- Tagline: Wholesome. Pure. Traceable.
- Colors: Premium dark theme (deep green-black bg #0E1410, lime primary #9FE870, amber accent #E8B86C)
- Logo: "ط" mark in lime square

## Auth
- JWT-based with role guards
- bcrypt password hashing
- Seeded credentials in /app/memory/test_credentials.md
