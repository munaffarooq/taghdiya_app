# Test Credentials — Tayyib Platform

## Standard accounts (seeded automatically)
- **Admin**:    admin@tayyib.com / Admin@2026
- **Vendor**:   vendor@tayyib.com / Vendor@2026
- **Customer**: customer@tayyib.com / Customer@2026
- **Delivery**: delivery@tayyib.com / Delivery@2026

## Newly created via vendor flow test
- newvendor1@test.com / Pass@2026 (Happy Bakery — APPROVED)

## Notes
- Vendors created via /auth/register start as **pending** and require admin approval.
- Admin can view pending vendors at `/admin → ⏳ Pending Vendors` tab.
- Products auto-pending; admin approves via `⏳ Pending Products` tab.
- Marketplace renamed to "Public Page / الصفحة العامة".
- "Near Me" filter uses IP detection (ip-api.com, no API key required).
- Credit card payment captures: number, holder, expiry MM/YY, CVC.
  Test card (Stripe demo): 4242 4242 4242 4242 / Any future MM/YY / Any 3-digit CVC.
