# Tayyib (الطيّب) — Comprehensive Food & Nutrition Platform

## Overview
Bilingual (AR+EN with RTL) food traceability platform connecting customers with bakeries, farms, supermarkets, restaurants, home-food makers and fruit sellers. Features AI nutrition analysis (text + image), vendor monetization (subscriptions + ads), professional delivery partnership model with auto-routing, recipes, community, regulatory compliance gateway, IP-based location detection, coupon system, and full vendor approval workflow.

## Tech Stack
- **Backend**: FastAPI + MongoDB (Motor) + JWT auth
- **Frontend**: Expo Router (React Native) + TypeScript
- **AI**: Claude/OpenAI GPT-4o (vision) via Emergent LLM Key
- **Payments**: Stripe (UI ready; needs publishable + secret keys for activation)
- **Location**: ip-api.com (free, no key)

## Roles
- `customer` — browse, buy, write reviews, follow community, subscribe to food boxes
- `vendor` — manage store, products, gallery/video, subscribe to vendor plans, run sponsored ads, view sales analytics
- `delivery` — claim/deliver orders, view earnings, **cancel assigned orders**
- `admin` — full platform control + commission settings, plan management, ad oversight, partner companies, banking, **vendor approval, product approval, coupon broadcast, subscription kill-switch**

## Vendor Business Types (7)
- `supermarket` — Supermarkets / سوبر ماركت
- `restaurant` — Restaurants / مطاعم
- `home_food` — Home-cooked food / أكل بيتي
- `farm` — Farms / مزارع
- `bakery` — Bakeries / مخابز
- `fruit` — Fruit sellers / بائع فاكهة
- `store` — General stores / متاجر عامة

---

## NEW REQUIREMENTS — Vendor Onboarding & Approval (LATEST BATCH)

### 1) Vendor Registration with Business Type + Documents
- 4-step wizard at `/auth/register`:
  - Step 1 — Role selection (Customer / Vendor)
  - Step 2 — Account info (name, email, phone, password, city, country)
  - Step 3 — **Store name (EN + AR) + business type** (7 types with icons)
  - Step 4 — **Upload business license + national ID** as images (base64 stored)
- On signup, an associated `vendor` record is auto-created with `approval_status="pending"`
- All admins receive an in-app notification
- Duplicate-email registration shows clear error: "An account with this email already exists" + offers to Log In
- Vendor cannot add products until **admin approves** the store

### 2) Vendor Subscription Gate (REQUIRED before adding products)
- Vendors **MUST** have an active subscription (monthly OR % commission tier) to add products
- Backend returns **HTTP 402** if missing/expired subscription
- Frontend shows Alert: "Active subscription required" with link to /vendor-plans
- Plan tiers (existing):
  - Starter Daily — $1.99/day
  - Growth Weekly — $9.99/week
  - Premium Monthly — $29.99/month
  - Enterprise Yearly — $299.99/year
- Each plan enforces `max_products` quota (backend rejects on over-quota)

### 3) Product Creation/Edit with Admin Approval
- Vendor creates product via simple 3-field form (name + price + description) on `/vendor-dashboard`
- Optional advanced fields (image, video, stock, nutrition macros, quality grade) under collapsible "Optional fields"
- Submitted products start `approval_status="pending"`
- Editing an approved product re-submits it for re-approval (back to pending)
- Admin reviews via **⏳ Pending Products** tab on `/admin` (per-product Approve/Reject)
- Vendor's own dashboard shows ALL their products including pending/rejected (with status badge per card)
- Each product card has: image, name, price, stock, status badge (Published/Pending/Rejected), Edit button, Delete button

### 4) Admin Subscription Management
- New tab **"💼 Vendor Subs"** in admin panel
- Lists all vendor subscriptions with: vendor name, plan, price, frequency, expires_at, owner email, status
- **Per-subscription controls**: Pause, Resume, Update (price/tier/expires_at)
- **🔴 Platform-wide Kill-Switch**: One button pauses ALL vendor subscriptions (e.g., maintenance window)
  - Persisted in `platform_settings` collection as `vendor_subscriptions_state.paused = true`
  - `vendor_has_active_sub()` returns False while killswitch is on, blocking ALL product creation
  - Reverse button: Resume ALL → restores any that were paused

### 5) Discount Coupons (Admin-managed)
- New tab **"🎟️ Coupons"** in admin panel
- Create coupons with: code, title (EN+AR), discount_type (percent | fixed), discount_value, min_order, max_discount cap, usage_limit, audience (all / customers / vendors)
- **Broadcast button** → sends in-app notification to every user in the audience
- Email broadcast is STUBBED (logs to console) — needs SMTP/SendGrid keys to actually send
- Customers can validate coupon at checkout via `POST /api/coupons/validate`
- Coupons enforce: min_order, usage_limit, valid_until, audience restriction

### 6) Public Page (= Marketplace)
- `/marketplace` renamed to "Public Page / الصفحة العامة" (one unified page)
- Toggle: Products view ⟷ Vendors view
- 8 category chips (All + 7 vendor types) with icons
- IP-based location auto-detection (badge shows detected city)
- **"Near Me" toggle** filters products and vendors to the detected city
- Sponsored ads boost vendor visibility (4 ad packages: $5/500 reach, $10/1k, $25/3k, $50/7k)

### 7) Vendor Public Page (`/vendor/[id]`)
- Shows vendor's products (approved only for public, all for admin/owner)
- Shows: business type, city/country, rating, gallery
- **Sensitive docs (business license, national ID) hidden** unless viewer is admin or the owner

### 8) Login Redirect Behavior
After successful login, user is redirected based on role:
- **admin** → `/admin`
- **delivery** → `/delivery-dashboard`
- **vendor AND customer** (and all others) → `/marketplace` (Public Page)

### 9) Checkout UI — Credit Card Form
- Cart shows two big cards: Cash on Delivery / Credit Card (with Visa+Mastercard icons)
- Selecting Credit Card reveals:
  - Animated card preview (dark gradient w/ chip + brand)
  - Card Number (4×4 auto-formatted)
  - Cardholder Name (auto-uppercase)
  - Expiry MM/YY (auto-formatted)
  - CVC (secure entry)
- Auto-detects brand: Visa / Mastercard / Amex / Discover
- Validation: invalid number, expired card, bad CVC
- Encrypted-payment notice: "Stripe — never stores full card numbers"

### 10) Delivery Partner Cancel Order
- Assigned delivery driver can cancel an order they were dispatched to
- Backend: `POST /api/orders/{oid}/cancel` allows role=delivery if `order.delivery_assignee == user.id`
- Frontend: red "Cancel Order" button on `/delivery-dashboard` (under "My deliveries" tab)
- Notification sent to customer + `cancelled_by_role="delivery"` recorded

---

## Existing Features

### Customer-facing
- Marketplace with 7 vendor types
- AI Calorie & Nutrition Analyzer (text + photo / vision)
- Recipes with related products
- Subscription food boxes (weekly/monthly)
- Community stories
- Store locator (geo + city/country search)
- Cart with Stripe + Cash on Delivery (with full card form)
- Wholesale + retail pricing
- 5-star reviews with text comments
- Favorites, Order tracking, Notifications, Global search

### Vendor-facing
- 4 vendor plans (subscription gate to products)
- Sponsored Ads with 4 price packages
- Gallery + video showcase
- Order management (accept/reject)
- Sales Analytics dashboard

### Delivery Partnership Model (Professional Companies)
1. Companies apply via `/delivery-partnership` form
2. Admin reviews and activates them
3. Unique 64-char API key generated per company
4. Auto-routing engine selects best partner per order (city, rating, commission, avg time)
5. On vendor accept → auto-dispatch to best partner
6. Partner pushes status updates via webhook (using API key)
7. Customer tracks inside the app

### Regulatory Compliance Gateway
- Dedicated page + home banner for global regulatory bodies
- 24-hour response promise
- Tracked in admin panel

---

## Branding
- Name: Tayyib / الطيّب
- Tagline: Wholesome. Pure. Traceable.
- Colors: Deep green-black bg #0E1410, lime primary #9FE870, amber accent #E8B86C
- Logo: "ط" mark in lime square

---

## Important API Endpoints

### Auth & Vendor Onboarding
- `POST /api/auth/register` — accepts `role`, `store_name`, `vendor_type`, `business_license_url`, `national_id_url`, `city`, `country` (auto-creates pending vendor for vendors)
- `POST /api/auth/login` — returns user object for client-side role-based redirect

### Vendor Approval
- `GET /api/admin/vendors/pending` (admin)
- `POST /api/admin/vendors/{vid}/approve` (admin)
- `POST /api/admin/vendors/{vid}/reject` (admin)

### Product Approval
- `GET /api/admin/products/pending` (admin)
- `POST /api/admin/products/{pid}/approve` (admin)
- `POST /api/admin/products/{pid}/reject` (admin)
- `GET /api/products?include_pending=true` — vendor uses this for own product list

### Subscription Management
- `GET /api/admin/vendor-subscriptions` (admin)
- `POST /api/admin/vendor-subscriptions/{sid}/pause` (admin)
- `POST /api/admin/vendor-subscriptions/{sid}/resume` (admin)
- `PUT /api/admin/vendor-subscriptions/{sid}` (admin — extend expiry, change tier, etc.)
- `GET /api/admin/platform/subscriptions-state` (admin)
- `POST /api/admin/platform/subscriptions-pause-all` (admin — kill-switch)
- `POST /api/admin/platform/subscriptions-resume-all` (admin)

### Coupons
- `GET /api/admin/coupons`
- `POST /api/admin/coupons`
- `PUT /api/admin/coupons/{cid}`
- `DELETE /api/admin/coupons/{cid}`
- `POST /api/admin/coupons/{cid}/broadcast`
- `POST /api/coupons/validate` (any logged-in user)

### Ads
- `GET /api/ads/packages` — public list of 4 ad price tiers
- `POST /api/ads` (vendor)
- `PUT /api/ads/{aid}` (vendor/admin)
- `DELETE /api/ads/{aid}` (admin)

### Location
- `GET /api/location/from-ip` (public, free, no key)

### AI
- `POST /api/ai/analyze-nutrition` (text + image_base64 + quantity)

### Delivery
- `POST /api/orders/{oid}/cancel` — now allows assigned delivery driver
- `POST /api/delivery/partner-apply`
- `GET /api/delivery/partners` (admin)
- `PUT /api/delivery/partners/{id}` (admin)
- `POST /api/delivery/webhook/status` (partners, API key)

### Banking & Payment Gateway settings
- `GET/PUT /api/admin/banking` (admin only; secrets masked on GET)
- Placeholder fields for: Stripe (pub+secret+webhook), PayPal (client+secret), Mada, PayFort, HyperPay, Bank IBAN/SWIFT

---

## Auth
- JWT-based with role guards
- bcrypt password hashing
- Seeded credentials in `/app/memory/test_credentials.md`

## Pending Integrations (need user-provided keys)
- **Stripe** — UI ready, needs Publishable + Secret + Webhook secret
- **Email (Coupons/Notifications)** — needs SMTP credentials or SendGrid/Mailgun API key
- **Frontend automated testing** — pending user approval to run
