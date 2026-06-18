# Test Credentials — Tayyib Platform

## Standard accounts
- **Admin**:    admin@tayyib.com / Admin@2026  → after login → /admin
- **Vendor**:   vendor@tayyib.com / Vendor@2026 → after login → /marketplace (Public Page)
- **Customer**: customer@tayyib.com / Customer@2026 → after login → /marketplace
- **Delivery**: delivery@tayyib.com / Delivery@2026 → after login → /delivery-dashboard

## Login redirect (UPDATED)
- admin → /admin
- delivery → /delivery-dashboard
- vendor AND customer (and all other roles) → /marketplace (Public Page)

## Vendor product management
- Vendor sees ALL their products (including pending/rejected) on /vendor-dashboard
- Each product card shows: image, name, price, stock, status badge (Published/Pending/Rejected), edit button, delete button
- Edit re-submits product for admin approval (status → pending)
- Adding products requires active subscription (HTTP 402 otherwise)

## Test data
- Coupon: WELCOME20 (20% off, min $50, audience=customers)
- Vendor: Olive Grove Farm (3 products: Olive Oil, Apples, Pomegranate)
