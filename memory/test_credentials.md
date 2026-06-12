# Test Credentials — Tayyib Platform

## Standard accounts
- **Admin**:    admin@tayyib.com / Admin@2026  → lands on /admin
- **Vendor**:   vendor@tayyib.com / Vendor@2026 → lands on /vendor-dashboard
- **Customer**: customer@tayyib.com / Customer@2026 → lands on /marketplace (Public Page)
- **Delivery**: delivery@tayyib.com / Delivery@2026 → lands on /delivery-dashboard

## Login redirect behavior
- After successful login, users are redirected by role:
  - admin → /admin
  - vendor → /vendor-dashboard
  - delivery → /delivery-dashboard
  - customer / others → /marketplace (Public Page)

## Vendor product gating
- Vendor MUST have an active subscription to add products (HTTP 402 otherwise)
- Vendor MUST be admin-approved (status='approved')
- Each product is submitted as 'pending' for admin approval
- Admin can globally pause ALL subscriptions from /admin → 💼 Vendor Subs tab

## Admin controls
- /admin → ⏳ Pending Vendors / Pending Products (approve/reject)
- /admin → 🎟️ Coupons (create + broadcast via in-app notification)
- /admin → 💼 Vendor Subs (per-sub pause/resume + platform-wide kill switch)

## Test coupon
- WELCOME20: 20% off, min $50, audience=customers
