#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: "Comprehensive nutrition and food platform (Tayyib/الطيّب). User requested: (1) Subscriptions for VENDORS (daily/weekly/monthly) to use the platform, not customer food boxes. (2) Sponsored ads system - vendors pay to appear on first pages. (3) AI calorie analyzer and unique features must be PROMINENTLY visible. (4) Each vendor type (bakery/farm/supermarket/delivery) should feel like a mini-app with their own admin dashboard, but data stays centralized. (5) Delivery commission mechanism with clear percentage split. (6) Home page must NOT be just text titles going down - it must have rich icon-based cards with images representing each section professionally."

backend:
  - task: "Vendor Subscription Plans (daily/weekly/monthly/yearly tiers)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Added 4 endpoints: GET /api/vendor-plans, POST /api/vendor-plans (admin), POST /api/vendor-plans/subscribe, GET /api/vendor-plans/my, POST /api/vendor-plans/{id}/cancel. Seeded 4 tiers: Starter Daily $1.99, Growth Weekly $9.99, Premium Monthly $29.99 (most popular), Enterprise Yearly $299.99. Each has max_products, max_ads, featured_listing, commission_discount."
      - working: true
        agent: "testing"
        comment: "All vendor plan endpoints PASS. GET /vendor-plans returns 4 plans with correct tiers (starter/growth/premium/enterprise), correct prices ($1.99/$9.99/$29.99/$299.99) and matching frequencies (daily/weekly/monthly/yearly). All required fields present (id, name, name_ar, tier, price, frequency, max_products, max_ads, featured_listing, features, features_ar). POST /vendor-plans/subscribe successfully creates a subscription with expires_at computed correctly (~30 days for monthly plan). GET /vendor-plans/my returns vendor's subscriptions. POST /vendor-plans/{sid}/cancel marks subscription cancelled."

  - task: "Sponsored Ads System (vendors can pay for placement)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Added endpoints: GET /api/ads/featured?placement=, POST /api/ads, GET /api/ads/my, POST /api/ads/{id}/click, POST /api/ads/{id}/pause. Placements: home_hero, home_featured, category_top, search_top. Seeded 3 sample ads. Requires active vendor plan with max_ads > 0 to create."
      - working: true
        agent: "testing"
        comment: "All Sponsored Ads endpoints PASS. GET /ads/featured?placement=home_featured returns 2 active ads sorted by priority desc; placement=home_hero returns 1 ad. POST /ads correctly returns 402 for a vendor without a premium plan (verified by registering a brand new vendor without any subscription). POST /ads succeeds for vendor with premium plan (max_ads=5) and returns ad with active status. POST /ads/{id}/click increments clicks (+1) and spent (+0.5). POST /ads/{id}/pause as the owner successfully sets status=paused. GET /ads/my returns vendor's ads correctly."

  - task: "Delivery Commission & Earnings"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Added endpoints: GET /api/delivery/settings, PUT /api/delivery/settings (admin), GET /api/delivery/earnings (driver only). Default platform_fee=15%, driver_commission=75%, min_fee=$2, per_km=$0.5. Earnings endpoint returns total_earnings, week_earnings, deliveries count."
      - working: true
        agent: "testing"
        comment: "All commission/earnings endpoints PASS. GET /delivery/settings returns all 4 fields (platform_fee_percent, driver_commission_percent, minimum_delivery_fee, per_km_rate). PUT /delivery/settings as admin successfully updates and is persisted (verified by reading back). Non-admin PUT correctly returns 403. GET /delivery/earnings as delivery user returns total_deliveries, total_earnings, week_deliveries, week_earnings, commission_percent. Settings restored to defaults after test."

  - task: "i18n.tsx Crash Fix"
    implemented: true
    working: true
    file: "/app/frontend/src/i18n.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: "Fixed duplicate 'search' key in both en and ar dictionaries that caused HTTP 500 on web bundle. App now boots successfully."

frontend:
  - task: "Home Page Redesign (rich icon-based cards)"
    implemented: true
    working: true
    file: "/app/frontend/app/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Complete rewrite. Now includes: branded topbar with search/notif icons, hero with image, AI Coach feature card (big & prominent), 4-icon quick actions row, Sponsored Ads carousel, Categories grid with icons, Featured Vendors carousel, Explore-All grid, Vendor Plans CTA banner."
      - working: true
        agent: "testing"
        comment: "PASS. All home elements verified: Tayyib brand topbar with search-icon-btn/notif-icon-btn/lang-toggle-btn, hero with 'Pure food. Traced from source.' title, AI Calorie & Nutrition Analyzer card with 'AI POWERED' badge and 'Try Free Now' button, 4 quick action buttons (Search/Favorites/Cart/Notifications), Sponsored carousel with ads visible, all 4 categories (cat-farm/cat-bakery/cat-fish/cat-meat) present in DOM (fish/meat below fold), featured vendor carousel, vendor-plans-cta banner. Arabic language toggle works (Arabic chars detected). Navigation: ai-hero-card → /ai-coach OK, vendor-plans-cta → /vendor-plans OK."

  - task: "Vendor Plans Screen"
    implemented: true
    working: true
    file: "/app/frontend/app/vendor-plans.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. All 4 tier subscribe buttons (subscribe-starter/growth/premium/enterprise) render. Prices $1.99/$9.99/$29.99/$299.99 all visible. 'POPULAR' badge on Premium present. Clicking subscribe without login redirects to /auth/login correctly."

  - task: "Vendor Ads Management Screen"
    implemented: true
    working: true
    file: "/app/frontend/app/vendor/ads.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. Vendor login + navigation to /vendor/ads via vendor-dashboard → vendor-ads-link works. new-ad-btn (create button) visible. Vendor dashboard shows both vendor-plans-link and vendor-ads-link tool cards."

  - task: "Delivery Earnings Screen"
    implemented: true
    working: true
    file: "/app/frontend/app/delivery/earnings.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. Delivery user login → home shows delivery-cta → delivery-dashboard → earnings-btn navigates to /delivery/earnings. Earnings page shows $0.00 (no deliveries yet) and structure renders correctly."

  - task: "Admin Dashboard Tabs (Commission/Plans/Ads)"
    implemented: true
    working: true
    file: "/app/frontend/app/admin.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. All 7 admin tabs present: overview, users, orders, compliance, commission, plans, ads. Commission tab shows all 4 inputs (comm-platform/comm-driver/comm-min/comm-km) plus save-commission button. Plans tab lists 4 plans (Starter/Growth/Premium/Enterprise). Ads tab shows ads with impressions/clicks content."

  - task: "Regression - Marketplace/AI Coach/Recipes/Community/Cart/Compliance"
    implemented: true
    working: true
    file: "/app/frontend/app/"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. All 6 routes (/marketplace, /ai-coach, /recipes, /community, /cart, /compliance) load without error text/red screens."

  - task: "AI Nutrition Analysis (text + image)"
    implemented: true
    working: false
    file: "/app/backend/server.py"
    stuck_count: 2
    priority: "high"
    needs_retesting: false
    status_history:
      - working: false
        agent: "testing"
        comment: "PARTIAL. POST /api/ai/analyze-nutrition with food_description='Grilled chicken with rice'+quantity_grams=200 returns 200 with all required keys (food_name, calories, protein_g, carbs_g, fat_g, quality_grade, processing_level, health_notes) — PASS. Empty payload correctly returns 400 — PASS. IMAGE input with the 1x1 transparent PNG returns 500: 'litellm.BadRequestError: OpenAIException - Budget has been exceeded! Current cost: 0.001475, Max budget: 0.001'. This appears to be an EMERGENT_LLM_KEY budget cap on the gpt-4o (vision) model. Image-path code is correct (uses ImageContent + gpt-4o), but execution fails at provider. Main agent needs to (a) raise the Emergent LLM budget OR (b) configure a different OpenAI key/model, OR (c) make text fallback when vision budget exceeded."
      - working: false
        agent: "testing"
        comment: "RETEST after fallback fix — still FAIL. Image-only request (1x1 PNG, no food_description) now reaches gpt-4o successfully (no budget error this time per LiteLLM logs), but the vision model returned a non-JSON refusal/explanation for the meaningless 1x1 image, and the existing regex `re.search(r'\\{.*\\}', text)` failed to find JSON, causing json.loads to raise 'Expecting value: line 1 column 1 (char 0)' → HTTP 500. The new fallback only triggers in the `except` block (i.e., when the vision API call itself raises), but here the API call succeeded with non-JSON content, so fallback never runs. Fix options: (1) also fall back to gpt-4o-mini text path when JSON parsing fails / regex returns no match; (2) strengthen system prompt to force JSON even for unidentifiable images; (3) when image is unrecognizable + no food_description, return a 422 with a friendly message instead of 500."

  - task: "Delivery Partnership Model (apply/list/activate/api-key/auto-route)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "ALL PASS. POST /api/delivery/partner-apply (no auth) accepted the application and stored it with status=pending. GET /api/delivery/partners (admin) returned 3 partners including Swift Riders MENA (active) + Amman Express Delivery (pending) + the new application. PUT /api/delivery/partners/{id} with {status:active, commission_percent:10} activated Amman Express, generated 64-char api_key, persisted commission. GET /api/delivery/partners/{id}/api-key returned the key. GET /api/delivery/auto-route?city=Riyadh returned Swift Riders MENA (active, rating 4.7, commission 12%, eta 25min). GET /api/delivery/auto-route?city=Tokyo returned {found:false} correctly."

  - task: "Order Workflow vendor-action (accept/reject + auto-dispatch)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: false
        agent: "testing"
        comment: "FAIL — 500 Internal Server Error on BOTH accept and reject paths. Root cause: server.py lines 1216, 1246 reference order['user_id'] inside the notification insert, but the order document is created with key 'customer_id' (server.py line 493). This raises KeyError: 'user_id'. Order status update partially executes before the crash. FIX: change order['user_id'] to order['customer_id'] in vendor_action_on_order (lines 1216 and 1246) AND in partner_webhook (line 1280). Also note: order creation does not persist 'city'/'country', so auto-dispatch routing will never match a partner even if the bug is fixed — order endpoint should accept/store city+country (or extract from delivery_address) to enable auto-dispatch."
      - working: true
        agent: "testing"
        comment: "RETEST PASS. After main fixed order.get('customer_id') or order.get('user_id') in lines ~1216/1246, and OrderCreate now accepts+persists city/country: Test A ACCEPT path → HTTP 200, status=dispatched, delivery_partner_id present, delivery_partner_name='Swift Riders MENA' (city=Riyadh matched routing), customer notification 'Dispatched to Swift Riders MENA — ETA 25 min' created. Test B REJECT path → HTTP 200, status=rejected, customer notification 'Out of stock' created. Order persists city='Riyadh' and country='Saudi Arabia' correctly."

  - task: "Partner Webhook (status updates from delivery companies)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: false
        agent: "testing"
        comment: "PARTIAL. Invalid api_key correctly returns 401 — PASS. Valid api_key + status=picked_up returns 500: KeyError on order['user_id'] at server.py line 1280 (same root cause as vendor-action; orders store 'customer_id' not 'user_id'). The order status update + driver fields persist BEFORE the crash, and for status='delivered' the partner.total_deliveries IS incremented (verified: before=0, after=1), but the endpoint then 500s on notification insert. FIX: same as vendor-action — change order['user_id'] to order['customer_id'] on line 1280."
      - working: true
        agent: "testing"
        comment: "RETEST PASS. After fix to order.get('customer_id') or order.get('user_id') in partner_webhook: picked_up → HTTP 200, order.status='picked_up', driver_name='Ahmed', notification 'Status: picked_up' created. delivered → HTTP 200, order.status='delivered', partner.total_deliveries incremented (1 → 2). Authentication path still works correctly (invalid key → 401)."

  - task: "Vendor Analytics dashboard data"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "PASS. GET /api/vendor/analytics returned has_store=True with vendor object and all required fields: total_sales, total_orders, total_products, favorites_vendor, favorites_products, review_count, rating, ad_impressions, ad_clicks, top_products array, daily_sales_7d array of exactly 7 entries."

  - task: "Banking Settings (admin only with secret masking)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "ALL PASS. GET /api/admin/banking (admin) returns BankingSettings. PUT with {bank_name, iban, stripe_secret_key} persists. GET after PUT returns bank_name='Test Bank' and iban='SA0380...' in plain text but stripe_secret_key returned masked as 'sk_t••••••••••••••••xxxx' (correct format: first 4 + bullets + last 4). PUT as non-admin (customer) correctly returns 403."

  - task: "New CRUD Endpoints (users/vendors/reviews/orders/ads/partners/platform-contact)"
    implemented: true
    working: false
    file: "/app/backend/server.py"
    stuck_count: 1
    priority: "high"
    needs_retesting: false
    status_history:
      - working: false
        agent: "testing"
        comment: "29/33 PASS. CRITICAL BUG: PUT /api/reviews/{rid} and DELETE /api/reviews/{rid} return 403 for the review OWNER. Root cause: server.py lines 1458 and 1467 check `r.get('user_id') != user['id']`, but reviews are stored with key 'author_id' (server.py line 575), not 'user_id'. As a result, the owner-path is always blocked. Admin path works (verified separately: admin PUT → 200, admin DELETE → 200). FIX: change lines 1458 and 1467 to `r.get('author_id') != user['id']` (or check both keys with `or`). All other new endpoints PASS: (1) GET /platform/contact returns phone/whatsapp/email/address/facebook/instagram/twitter/support_hours; PUT /admin/platform/contact updates phone and persists; non-admin PUT → 403. (2) PUT /admin/users/{uid} updates full_name+role+phone+password (verified login w/ new password); DELETE /admin/users/{self} → 400; DELETE /admin/users/{uid} → 200, then GET → 404. (3) PUT /admin/vendors/{vid} updates name+verified; DELETE cascade-deletes products (product GET → 404 after vendor delete). (4) PUT /admin/orders/{oid}/status sets status=accepted with admin_note persisted; POST /orders/{oid}/cancel (customer) → status=cancelled with cancel_reason persisted; DELETE /admin/orders/{oid} removes order from /my/orders. (5) PUT /ads/{aid} (admin) updates title/budget/status; DELETE /ads/{aid} returns 200, repeat DELETE → 404. (6) DELETE /delivery/partners/{pid} (admin) removes the partner from /delivery/partners list."

metadata:
  created_by: "main_agent"
  version: "4.0"
  test_sequence: 3

test_plan:
  current_focus:
    - "New CRUD Endpoints (users/vendors/reviews/orders/ads/partners/platform-contact)"
    - "AI Nutrition Analysis (text + image)"
  stuck_tasks:
    - "AI Nutrition Analysis (text + image)"
  test_all: false
  test_priority: "stuck_first"

agent_communication:
  - agent: "main"
    message: "Added 3 major backend features + redesigned home page. Test priorities P1-P5."
  - agent: "testing"
    message: "Backend testing complete — 32/32 tests PASSED."
  - agent: "testing"
    message: "Frontend testing complete — ALL P1-P5 PASS. Home redesign verified (Tayyib branding, AI hero, sponsored carousel, categories, vendor plans CTA, language toggle with Arabic). Vendor Plans screen shows 4 tiers with correct prices ($1.99/$9.99/$29.99/$299.99) and POPULAR badge. Login flows work for all roles (vendor, delivery, admin). Vendor dashboard shows ads/plans links → /vendor/ads has new-ad-btn. Delivery dashboard → earnings-btn → /delivery/earnings shows $0.00 state. Admin dashboard has all 7 tabs (overview/users/orders/compliance/commission/plans/ads); Commission tab has all 4 inputs + save button; Plans tab lists 4 plans; Ads tab shows ads with impressions/clicks. Regression: marketplace/ai-coach/recipes/community/cart/compliance all load without errors. No critical bugs found."
  - agent: "testing"
    message: "NEW FEATURE TESTING — 27/32 PASS. CRITICAL BUG: vendor-action (POST /orders/{oid}/vendor-action) and partner webhook (POST /delivery/webhook/status) both return 500 due to KeyError 'user_id' in server.py lines 1216, 1246, 1280 — they reference order['user_id'] but orders are stored with key 'customer_id' (line 493). Status updates and total_deliveries increment partially succeed before the crash. Fix: replace order['user_id'] with order['customer_id'] in those three lines. SECONDARY: AI nutrition image-input path returns 500 due to OpenAI/Emergent LLM budget cap ('Budget has been exceeded! Current cost: 0.001475, Max budget: 0.001') — not a code bug, needs budget increase or fallback. AI text path, banking settings (with secret masking), vendor analytics, delivery partnership (apply/list/activate/api-key/auto-route Riyadh/Tokyo), and full regression (vendor-plans, ads/featured, delivery/settings, products, my/orders, auth/me) ALL PASS."
  - agent: "testing"
    message: "RETEST after fixes — 19/20 PASS. Test A (vendor accept + auto-dispatch) PASS: order persists city='Riyadh'/country='Saudi Arabia', vendor-action accept → 200, status=dispatched, delivery_partner_name='Swift Riders MENA', customer notification created. Test B (vendor reject) PASS: 200, status=rejected, notification 'Out of stock' created. Test C (partner webhook) PASS: api_key fetched (64 chars), picked_up → 200 + order.status='picked_up' + driver_name='Ahmed' + notification, delivered → 200 + status='delivered' + partner.total_deliveries incremented (1→2). Test D (AI vision fallback) STILL FAILS: 1x1 PNG image-only request → HTTP 500 'Expecting value: line 1 column 1 (char 0)'. Backend logs show gpt-4o vision call SUCCEEDED (no budget error this time), but the model returned a non-JSON refusal for the meaningless 1x1 image, and the existing regex extractor returned no match, then json.loads crashed. The new fallback in the except block never triggers because no exception was raised. FIX: catch json.JSONDecodeError (or check that regex found JSON) and run the gpt-4o-mini text fallback in that case as well, OR if no food_description was provided and image is unrecognizable, return a 422 with a friendly hint."
  - agent: "testing"
    message: "NEW CRUD ENDPOINTS TEST — 29/33 PASS (effectively 30/33; ads-prereq was a stale-data issue, not a code bug). ❌ CRITICAL BUG in PUT/DELETE /api/reviews/{rid}: owner-path is ALWAYS blocked because server.py lines 1458 and 1467 check `r.get('user_id') != user['id']`, but review documents store the owner under the key `author_id` (set at server.py line 575: `\"author_id\": user[\"id\"]`). All 3 owner-path tests returned 403. Admin path works correctly (verified: admin PUT and admin DELETE on a fresh customer-created review both returned 200). FIX: replace `r.get('user_id')` with `r.get('author_id')` (or use `r.get('author_id') or r.get('user_id')` for safety) in both /reviews/{rid} handlers. ✅ All other new endpoints PASS: GET /platform/contact (public, returns phone/whatsapp/email/+5 more); PUT /admin/platform/contact updates phone and persists; non-admin → 403. PUT /admin/users/{uid} updates full_name+role+phone+password (login w/ new password works); DELETE /admin/users/{self} → 400; DELETE /admin/users/{uid} → 200 then GET → 404. PUT /admin/vendors/{vid} updates name+verified; DELETE cascade-deletes products (product GET → 404). PUT /admin/orders/{oid}/status sets accepted+admin_note; POST /orders/{oid}/cancel customer-path → status=cancelled with cancel_reason+cancelled_by_role; DELETE /admin/orders/{oid} removes from /my/orders. PUT /ads/{aid} (admin) updates fields; DELETE /ads/{aid} → 200 then repeat → 404. DELETE /delivery/partners/{pid} (admin) removes from /delivery/partners list. NOTE: testing deleted all 3 seeded ads — main agent may want to re-seed if tests need ads."
