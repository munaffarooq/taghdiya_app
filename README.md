# 🌿 Tayyib (الطيّب) — Comprehensive Food & Nutrition Platform

> **Bilingual (AR/EN with RTL) marketplace** connecting customers with farms, bakeries, supermarkets, and stores. Features AI-powered nutrition analysis (text + photo), vendor subscriptions, sponsored ads, smart delivery routing, and regulatory compliance gateway.

---

## 📑 Quick Links

- 📁 [Project Structure](./PROJECT_STRUCTURE.md) — Where every file lives
- 🚀 [Deployment Guide](./DEPLOYMENT_GUIDE.md) — GitHub, Web hosting, Android APK, iOS IPA
- 🔑 [Test Credentials](./memory/test_credentials.md) — Login info for all roles
- 📋 [Product Requirements](./memory/PRD.md) — Full feature list
- 🧪 [Test Results](./test_result.md) — Backend & frontend test history

---

## 🏗️ Tech Stack

| Layer | Tech |
|---|---|
| **Frontend** | Expo Router (React Native) + TypeScript |
| **Mobile** | iOS + Android via Expo Go / EAS Build |
| **Web** | Same Expo app exports to web |
| **Backend** | FastAPI + Python 3.11 |
| **Database** | MongoDB (Motor async driver) |
| **Auth** | JWT + bcrypt |
| **AI** | OpenAI GPT-4o (vision) via Emergent LLM Key |
| **Payments** | Stripe (configurable via admin UI) |

---

## ⚡ Quick Start (Local Dev)

```bash
# Backend
cd /app/backend
pip install -r requirements.txt
sudo supervisorctl restart backend

# Frontend (Expo)
cd /app/frontend
yarn install
sudo supervisorctl restart expo
# App available at http://localhost:3000 + Expo Go QR code
```

---

## 🎯 Key Features

### 👤 Customer
- Browse 4 marketplaces: Farms / Bakeries / Supermarkets / Stores
- 🤖 **AI Nutrition Analyzer** — snap a food photo OR describe it → instant calories, macros, quality grade, health notes
- Recipes with linked ingredients
- Cart with online (Stripe) + Cash on Delivery
- Order tracking, favorites, notifications, global search
- Community stories with likes/comments
- Store locator (geo + city search)

### 🏪 Vendor
- 4 subscription tiers: Starter Daily $1.99 → Enterprise Yearly $299.99
- Sponsored ads system (4 placements)
- Product gallery + video showcase
- Order accept/reject workflow
- 📊 Analytics: daily sales chart, top sellers, follower count, ad CTR

### 🚚 Delivery (Partner Companies)
- Auto-routing engine: best partner per order (city, rating, commission, speed)
- Webhook-based real-time status updates
- Customer never leaves our app
- 12-15% configurable commission per order

### 🛡️ Admin
- Full dashboard: users / orders / vendors / compliance
- Commission settings (platform fee + driver share)
- Vendor plans management
- Sponsored ads oversight
- Delivery partner activation
- 🏦 **Banking & Payment Gateways** — IBAN/SWIFT + Stripe/PayPal/Mada/PayFort/HyperPay (secrets masked)

### 📋 Regulatory Compliance
- Dedicated form for government bodies worldwide
- 24-hour response promise
- Prominent home page banner

---

## 🎨 Branding
- **Name**: Tayyib / الطيّب (means "wholesome" / "pure")
- **Tagline**: Wholesome. Pure. Traceable.
- **Theme**: Premium dark — deep green-black `#0E1410`, lime `#9FE870`, amber `#E8B86C`
- **Logo**: "ط" mark in lime square

---

## 🔐 Default Credentials (Dev/Test Only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@tayyib.com | Admin@2026 |
| Vendor | vendor@tayyib.com | Vendor@2026 |
| Customer | customer@tayyib.com | Customer@2026 |
| Delivery | delivery@tayyib.com | Delivery@2026 |

> 🔒 Change all passwords before going to production.

---

## 📦 Project Tree (High Level)

```
/app/
├── backend/             # FastAPI + MongoDB
│   ├── server.py        # All endpoints (~1770 lines)
│   ├── requirements.txt
│   └── .env             # MONGO_URL, JWT_SECRET, EMERGENT_LLM_KEY
├── frontend/            # Expo Router app
│   ├── app/             # File-based routes
│   ├── components/      # Shared components
│   ├── src/             # Auth, i18n, theme, cart contexts
│   ├── package.json
│   └── .env             # EXPO_PUBLIC_BACKEND_URL
├── memory/              # PRD + test credentials
├── README.md            # ← you are here
├── PROJECT_STRUCTURE.md # File-by-file map
└── DEPLOYMENT_GUIDE.md  # GitHub + EAS + Web hosting
```

See **PROJECT_STRUCTURE.md** for the full file map with descriptions.

---

## 📜 License

Proprietary — © 2026 Tayyib. All rights reserved.
