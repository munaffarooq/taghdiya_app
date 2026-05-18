# 🚀 Tayyib Deployment Guide

Complete step-by-step guide to take your Tayyib app from this Emergent workspace to production: **GitHub**, **Web**, **Android (APK/AAB)**, and **iOS (IPA)**.

---

## 📋 Table of Contents

1. [Save to GitHub](#1-save-to-github)
2. [Production Environment Variables](#2-production-environment-variables)
3. [Deploy Backend (FastAPI + MongoDB)](#3-deploy-backend)
4. [Deploy Web App (Expo Web)](#4-deploy-web-app)
5. [Build Android APK / AAB (EAS Build)](#5-build-android-with-eas)
6. [Build iOS IPA (EAS Build)](#6-build-ios-with-eas)
7. [Configure Payments (Stripe + others)](#7-configure-payments)
8. [Onboard Delivery Companies](#8-onboard-delivery-companies)
9. [Post-Launch Checklist](#9-post-launch-checklist)

---

## 1. Save to GitHub

### Inside Emergent (Easy way)
Click the **"Save to GitHub"** button in the Emergent toolbar. It will:
- Create or use an existing repo under your GitHub account
- Push all `/app` code
- Set up `.gitignore` to exclude `node_modules`, `__pycache__`, `.env`, etc.

### Manual (if you exported the code)
```bash
cd /app
git init
git add .
git commit -m "Initial Tayyib platform"
git branch -M main
git remote add origin https://github.com/<your-username>/tayyib.git
git push -u origin main
```

### Required `.gitignore` (already excluded)
```
node_modules/
__pycache__/
*.pyc
.env
.env.local
.expo/
dist/
build/
.DS_Store
```

> 🔒 **Never commit `.env` files** — they contain secrets (MongoDB URL, JWT secret, LLM keys, etc.)

---

## 2. Production Environment Variables

### Backend `.env` (in `/app/backend/`)
```bash
MONGO_URL=mongodb+srv://<user>:<password>@cluster.mongodb.net/tayyib_prod
DB_NAME=tayyib_prod
JWT_SECRET=<generate-a-64-char-random-string>
EMERGENT_LLM_KEY=<your-emergent-key>      # for AI nutrition analyzer
# Optional: replace Emergent key with real OpenAI key
# OPENAI_API_KEY=sk-...
```

### Frontend `.env` (in `/app/frontend/`)
```bash
EXPO_PUBLIC_BACKEND_URL=https://api.tayyib.com
```

> ⚠️ Frontend `.env` vars MUST start with `EXPO_PUBLIC_` to be bundled into the client.

### MongoDB Atlas (recommended)
1. Go to https://www.mongodb.com/cloud/atlas
2. Create free M0 cluster (or paid for production)
3. Network → Add IP `0.0.0.0/0` (or your backend's IP)
4. Database Access → Create user → Copy the connection string into `MONGO_URL`

---

## 3. Deploy Backend

### Option A — Emergent Hosting (Easiest)
Use the **Deploy** button in the Emergent UI. Pick "Backend" → it auto-configures.

### Option B — Render.com / Railway / Fly.io
```bash
# Procfile (Render/Railway)
web: uvicorn server:app --host 0.0.0.0 --port $PORT
```
- Create new "Web Service"
- Connect to your GitHub repo
- Root directory: `backend/`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`
- Add env vars from Step 2

### Option C — Docker
```dockerfile
# /app/backend/Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
```

Build and push:
```bash
docker build -t tayyib-backend .
docker run -p 8001:8001 --env-file .env tayyib-backend
```

### Verify
```bash
curl https://your-backend.com/api/vendors
# Should return JSON list

curl -X POST https://your-backend.com/api/seed
# Seeds demo data
```

---

## 4. Deploy Web App

The same Expo app supports web. Build a static site:

```bash
cd /app/frontend
yarn install
npx expo export --platform web
# Output goes to /app/frontend/dist/
```

### Deploy `dist/` to:

#### Vercel
```bash
npm i -g vercel
cd /app/frontend
vercel --prod
# When asked for build output dir: dist
```

#### Netlify
Drag-and-drop `/app/frontend/dist/` to https://app.netlify.com/drop

Or via CLI:
```bash
npm i -g netlify-cli
netlify deploy --prod --dir=dist
```

#### Cloudflare Pages
- Connect GitHub repo
- Framework preset: **None**
- Build command: `cd frontend && yarn install && npx expo export --platform web`
- Output dir: `frontend/dist`

### Custom Domain
In your DNS provider (Cloudflare, GoDaddy, etc.):
- `tayyib.com` → CNAME → Vercel/Netlify URL
- `api.tayyib.com` → CNAME → your backend hosting URL

---

## 5. Build Android with EAS

### Prerequisites
```bash
npm install -g eas-cli
eas login           # Login to your Expo account (create free at expo.dev)
cd /app/frontend
eas init            # Links project to EAS
```

### Configure `eas.json` (create if missing)
```json
{
  "cli": { "version": ">= 5.0.0" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "android": { "buildType": "app-bundle" }
    }
  },
  "submit": {
    "production": {}
  }
}
```

### Build APK (for direct install)
```bash
eas build --platform android --profile preview
# Wait ~15-20 minutes
# You'll get a download link to the .apk
```

### Build AAB (for Google Play Store)
```bash
eas build --platform android --profile production
# Get .aab file → upload to Play Console
```

### Submit to Google Play
```bash
eas submit -p android
# Requires Google Play Console developer account ($25 one-time)
```

### Permissions Already Configured in `app.json`
- `CAMERA` — for AI food photo analyzer
- `READ_MEDIA_IMAGES` — gallery upload for food photos & vendor gallery
- `ACCESS_FINE_LOCATION` — store locator
- `INTERNET` — API calls

---

## 6. Build iOS with EAS

### Prerequisites
- **Apple Developer account** ($99/year) at https://developer.apple.com
- macOS not required (EAS builds in the cloud)

### Build IPA
```bash
cd /app/frontend
eas build --platform ios --profile production
# EAS will guide you through:
# - Apple Team ID
# - Bundle identifier (e.g. com.tayyib.app)
# - Provisioning profile (EAS can generate)
# - Distribution certificate (EAS can generate)
```

### Submit to App Store
```bash
eas submit -p ios
# Or manually upload .ipa via Transporter app on Mac
```

### iOS Info.plist Strings (already in `app.json`)
Keep these short and benefit-focused:
- `NSCameraUsageDescription`: "Snap food photos for AI analysis"
- `NSPhotoLibraryUsageDescription`: "Upload food photos from your gallery"
- `NSLocationWhenInUseUsageDescription`: "Find nearby stores"

---

## 7. Configure Payments

No code change needed — use the **Admin Banking tab** in the live app:

1. Login as admin
2. Open Admin Dashboard → **Banking** tab → opens `/admin/banking`
3. Fill in:
   - **Platform Bank Account**: Bank name, IBAN, SWIFT, account holder name (where revenue lands)
   - **Stripe**: Publishable key + Secret key + Webhook secret (from https://dashboard.stripe.com/apikeys)
   - **PayPal**: Client ID + Client Secret (from https://developer.paypal.com)
   - **Mada/PayFort/HyperPay**: Apply via your local bank for regional MENA payments
4. Hit **Save Settings**

All keys stored in MongoDB `platform_settings` collection. Secrets masked when fetched.

### Configure Stripe Webhook
- Stripe Dashboard → Webhooks → Add endpoint: `https://api.tayyib.com/api/stripe/webhook`
- Subscribe to events: `checkout.session.completed`, `payment_intent.succeeded`

---

## 8. Onboard Delivery Companies

1. Direct companies to your live `/delivery-partnership` page
2. They submit the form → admin sees in **Admin → Partners** tab
3. Admin clicks **Activate** → API key auto-generated (64 chars)
4. Share the API key (one-time) with the company so they can:
   - Receive new order webhooks (you POST to their endpoint when vendor accepts)
   - Push status updates back to `POST /api/delivery/webhook/status` with their key
5. Set their commission percentage and coverage cities in the admin UI

Auto-routing engine will then automatically pick the best partner for each order.

---

## 9. Post-Launch Checklist

### Security
- [ ] Change all 4 seeded user passwords (admin/vendor/customer/delivery)
- [ ] Generate a new strong `JWT_SECRET` (64+ chars)
- [ ] Rotate `EMERGENT_LLM_KEY` if it was committed anywhere
- [ ] Enable MongoDB IP whitelist (don't keep `0.0.0.0/0`)
- [ ] Add HTTPS-only cookies + secure headers (helmet/CORS in production)

### Performance
- [ ] Add MongoDB indexes on `users.email`, `vendors.city`, `products.vendor_id`, `orders.customer_id`
- [ ] Enable MongoDB Atlas auto-scaling
- [ ] Cache `/api/vendors` and `/api/products` via CDN (Cloudflare)
- [ ] Compress images before base64 upload (already done in expo-image-picker with quality 0.6)

### SEO & Marketing
- [ ] Add `<meta>` tags in `/app/frontend/app/+html.tsx`
- [ ] Submit sitemap to Google Search Console
- [ ] Register social handles (`@tayyib`)
- [ ] Test arabic search keywords

### Legal
- [ ] Add Terms of Service page
- [ ] Add Privacy Policy page (required by App Store + Play Store)
- [ ] Add Cookie consent (if EU users)
- [ ] GDPR + Saudi PDPL data deletion endpoint

### Monitoring
- [ ] Hook up Sentry for error tracking (`@sentry/react-native`)
- [ ] Add backend uptime monitoring (UptimeRobot, BetterStack)
- [ ] Database backups (Atlas auto-backup enabled)

### Mobile App Store Compliance
- [ ] Update screenshots in `app.json` `splash` and `icon` to real branding
- [ ] Test app on real Android and iOS device before submission
- [ ] Write store description in EN + AR
- [ ] Provide test credentials in App Store / Play Store submission notes

---

## 🆘 Troubleshooting

### Expo Go shows old code
```bash
sudo supervisorctl restart expo
# Or in user-facing: shake phone → Reload
```

### Backend says "connection refused"
```bash
sudo supervisorctl status backend
sudo supervisorctl restart backend
# Check MongoDB is reachable:
mongo $MONGO_URL --eval "db.adminCommand('ping')"
```

### EAS Build fails on Android with "keystore not found"
Let EAS auto-generate by NOT providing one:
```bash
eas credentials --platform android
# Choose "Set up a new keystore"
```

### iOS IPA fails: "No matching provisioning profile"
```bash
eas credentials --platform ios
# Let EAS handle it: choose "Add new app" with bundle id com.tayyib.app
```

---

## 📞 Support Resources

- **Expo docs**: https://docs.expo.dev
- **EAS Build**: https://docs.expo.dev/build/introduction/
- **FastAPI**: https://fastapi.tiangolo.com
- **MongoDB Atlas**: https://www.mongodb.com/docs/atlas/
- **Stripe API**: https://stripe.com/docs/api

---

## 🎉 You're Ready!

With this guide you can take Tayyib from this workspace to live in production across **Web**, **Android**, and **iOS** within a single day. All the code is organized, all the pieces are in place — just follow the steps above in order.

**Happy shipping! 🚀**
