# Verification Log — InvoiceGuard AI

**Verification Date:** 2026-12-21  
**Primary Database Verified:** MySQL 8.0.46 (`django.db.backends.mysql`, `invoiceguard_db` / `test_invoiceguard_db` via `invoiceguard_user@127.0.0.1:3306`)

---

## 1. MySQL 8.0.46 Backend Verification & Automated Test Suite

- **Compatibility Note**: Django 6.1.4 requires MySQL 8.4+; updated `backend/requirements.txt` to `Django>=5.2,<6.0` and installed **Django 5.2.20 (LTS)** for full MySQL 8.0 support.
- **Active Engine Confirmed**: `django.db.backends.mysql` (`invoiceguard_db`)
- **System Check**: `python manage.py check --database default` → `0 issues`
- **Migrations**: `python manage.py migrate` → All migrations applied cleanly to `invoiceguard_db`.
- **Automated Test Suite (`.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2`)**:
  - **9 / 9 PASSED** (`0` failed, `0` errors) in `29.084s` against `test_invoiceguard_db` (`invoiceguard_db` preserved untouched):
    1. `test_authentication_and_document_security` — **PASS**
    2. `test_date_validation_and_staged_pipeline` — **PASS**
    3. `test_file_upload_validation` — **PASS**
    4. `test_jpg_upload_vendors_exceptions_dashboard_and_analytics` — **PASS**
    5. `test_scenario_1_normal_invoice` — **PASS**
    6. `test_scenario_2_missing_information_invoice` — **PASS**
    7. `test_scenario_3_blurry_scanned_invoice` — **PASS**
    8. `test_scenario_4_duplicate_detection_normalized_vendor_and_not_number_alone` — **PASS**
    9. `test_scenario_5_incorrect_total_even_with_high_confidence` — **PASS**

---

## 2. Live Browser E2E & Responsive Verification (Playwright + Headless Chrome)

Executed end-to-end against live MySQL-backed Django (`http://127.0.0.1:8000`) and Vite React (`http://127.0.0.1:5173`):

### Functional Workflow Results
| # | Workflow Verified | Result | Observed Details |
| --- | --- | --- | --- |
| 1 | Login & Authentication | **PASS** | Redirected to `/login`, authenticated `admin_ap`, redirected to `/` |
| 2 | Dashboard KPI Cards & Charts | **PASS** | KPI cards rendered; 2 Recharts SVG charts rendered (`recharts_svgs=2`) |
| 3 | Invoice Upload & Validation | **PASS** | Uploaded generated PDF (`CBC-2026-771`), processed through real stages & extracted |
| 4 | Invoice Review Split-Screen Layout | **PASS** | Validation Findings + editable form + left document pane rendered |
| 5 | PDF/Image Preview | **PASS** | Authenticated page 1 PNG rendered (`naturalWidth=1275`) |
| 6 | Manual Editing & Review Actions | **PASS** | Zoom to `120%`, edited notes, `Save Changes` toast, `Mark as Reviewed` -> `Approved for Entry` |
| 7 | Invoice List, Search & Filters | **PASS** | `/invoices` search matched `CBC-2026-771`; `/pending-review` loaded |
| 8 | Exceptions & Duplicate Detection | **PASS** | `/exceptions` & `Potential Duplicate` filter loaded cleanly |
| 9 | Vendors & Analytics | **PASS** | `/vendors`, `/vendors/<id>` (`Vendor Invoice History`), `/analytics` (`analytics_charts=6`) |
| 10 | Mobile Navigation & Responsive Sidebar | **PASS** | Hamburger drawer opened/closed `<1024px`; desktop sidebar collapse/expand worked `>=1024px` |

### Responsive Overflow Check (`document.documentElement.scrollWidth <= window.innerWidth`)
Tested across **Dashboard, All Invoices, Invoice Review, Upload, Exceptions, Vendors, and Analytics**:
- **320px** (`320x568`): **PASS** (`0` overflow)
- **375px** (`375x812`): **PASS** (`0` overflow)
- **430px** (`430x932`): **PASS** (`0` overflow)
- **768px** (`768x1024`): **PASS** (`0` overflow)
- **1366px** (`1366x768`): **PASS** (`0` overflow)
- **1920px** (`1920x1080`): **PASS** (`0` overflow)

### Console, Page & Network Diagnostics
- **Console Errors**: `0` (added `frontend/public/favicon.svg` to resolve initial `/favicon.ico` 404)
- **Uncaught Page Errors**: `0`
- **Failed API Requests (`>= 400`)**: `0`

---

## 3. Final Frontend Lint & Build

- **`npm run lint` (`oxlint`)**: **PASS** (`0` errors, `15` warnings across 24 files)
- **`npm run build` (`vite build`)**: **PASS** (`2.40s`, `3361` modules)

---

## 4. GitHub Submission Checklist

- [x] `.gitignore` excludes `.env`, `backend/.env`, `frontend/.env`, `*.env.local`, `backend/media/`, `backend/db.sqlite3`, `backend/.venv/`, `frontend/node_modules/`, and `frontend/dist/`
- [x] No secrets, API keys, or MySQL passwords committed in tracked files
- [x] `.env.example` documents all required environment variables cleanly
- [x] `README.md`, `docs/QUESTIONS.md`, `docs/ASSUMPTIONS.md`, and `docs/VERIFICATION_LOG.md` complete
- [x] Note: Workspace is not yet initialized as a Git repository (`git init` + `git status` check recommended before pushing)


---

## 5. Manual Browser Verification — Five Challenge Scenarios

> **Automated vs. Manual Separation:** The results below are **manual browser scenario tests** executed in the UI against the live MySQL 8.0.46 backend (`invoiceguard_db`). They are separate from the automated backend test suite in Section 1 (`9/9` passed on `InvoiceGuardAPITestSuite`, Django system check: no issues, migrations applied successfully).

| # | Challenge Scenario | Outcome | Observed Behavior & Limitations |
| --- | --- | --- | --- |
| 1 | **Normal invoice** | **Passed** | Corrected extraction successfully identified vendor name, invoice number, invoice date, due date, and PO number. Financial values and grand total were correct, and confidence values were more cautious after the extraction improvements. |
| 2 | **Duplicate invoice** | **Passed** | Uploading the same invoice again detected an exact `SHA-256` match, displayed the previous matching record, and flagged the invoice for human review. |
| 3 | **Incorrect total** | **Passed** | Calculated total: `£579.00`; printed invoice total: `£650.00`; variance: `£71.00`. The system raised a financial mismatch (`Incorrect Total`) exception. |
| 4 | **Missing information** | **Partial** *(Not fully passed)* | Missing due date was detected and Vendor Tax ID remained blank as expected. **Extraction limitation:** Vendor address was present in the document but was not extracted. |
| 5 | **Blurry scanned invoice** | **Passed** *(for blur detection & review escalation)* | OCR confidence was approximately `32%` and clarity score was `7/100` (below the configured sharpness threshold of `35`). The system raised findings and marked the invoice as needing review. **Limitation:** Unreadable fields could not be extracted due to scan degradation and are not treated as definitely absent. |

### Recorded Limitations
- **Missing-Information PDF:** `vendor_address` present in the document was not captured by the local parser.
- **Severely Blurred Scan (`7/100` clarity):** Poor image quality prevented extraction of unreadable fields, which require manual human verification against the original scan rather than being assumed absent.


---

## 6. Enterprise Platform Upgrade Verification (2026-12-22)

### Automated Backend Suite Against MySQL 8.0.46 (`invoiceguard_db` / `test_invoiceguard_db`)
- **Command:** `.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2`
- **Result:** **13 / 13 PASSED** (`0` failed, `0` errors) in `60.2s` (all 9 core tests + 3 extraction regression tests + `test_risk_matching_approvals_sod_audit_rbac_and_exports` covering 0–100 risk scoring, 3-way PO/GRN/Invoice matching, separation-of-duties `403` enforcement, immutable `/api/v1/audit/` `405` protection, RBAC `/api/v1/auth/users/`, and CSV/PDF report exports).

### Frontend Lint & Code-Split Production Build
- **`npm run lint` (`oxlint`)**: **PASS** (`0` errors, `21` non-blocking warnings across 30 files).
- **`npm run build` (`vite build`)**: **PASS** (`3.14s`, `3368` modules, route-level `React.lazy` chunks; main `index.js` reduced from `1,092 KB` to `511.43 KB`).

### Playwright Enterprise & 12-Viewport Responsive Matrix (`http://localhost:5173`)
- **Routes Verified (`11/11` PASS):** `/`, `/upload`, `/invoices`, `/exceptions`, `/risk`, `/procurement`, `/approvals`, `/vendors`, `/analytics`, `/audit`, `/settings`, plus Light/Dark theme toggle.
- **Responsive Viewports (`12/12` PASS, `0` horizontal overflow across all tested routes):** `320px`, `360px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1366px`, `1440px`, `1920px`, `2560px`.
- **Console / Page / API Errors:** `0` console errors, `0` uncaught page errors, `0` failed API requests (`>= 400`).


---

## 7. Premium Light-Theme Redesign & Multi-Method Auth Verification (2026-12-22)

### Automated Backend Tests on MySQL 8.0.46 (`invoiceguard_db` / `test_invoiceguard_db`)
- **Command:** `.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2`
- **Result:** **16 / 16 PASSED** (`0` failed, `0` errors) — including `MultiMethodAuthTestSuite` (`test_phone_otp_send_verify_expiry_and_attempt_limits`, `test_email_otp_and_password_reset`, `test_signup_prevents_admin_escalation_and_google_oidc_verification`).
- **Note on External Providers:** Live SMS (Twilio/Webhook), live SMTP Email, and live Google OAuth 2.0 browser sign-in require real provider credentials in `backend/.env` (`TWILIO_*` / `SMS_WEBHOOK_URL`, `EMAIL_HOST_*`, `GOOGLE_OAUTH_CLIENT_ID`). Automated tests verify HMAC-SHA256 OTP hashing, 5-minute expiry, attempt limits, console dev dispatch, and Google ID token verification via mocked OIDC claims.

### Frontend Lint & Build
- **`npm run lint` (`oxlint`)**: **PASS** (`0` errors, `21` non-blocking warnings across 34 files).
- **`npm run build` (`vite build`)**: **PASS** (`2.61s`, `3372` modules).

### Playwright Light-Theme Only & Multi-Method Auth QA (`http://localhost:5173`)
- **Auth UI:** Split-screen Light Theme (`"Smarter Invoice Processing. Better Financial Control."`), Phone OTP (`+91` & international codes, 6-box `OTPInput` verified), Email OTP flow, Continue with Google button, Staff Password + Forgot Password, and `/signup` registration page all verified.
- **Light Theme Only:** Verified `!document.documentElement.classList.contains('dark')` across all 11 workspace routes.
- **Responsive Matrix (`0` horizontal overflow):** `320px`, `375px`, `430px`, `768px`, `1024px`, `1366px`, `1920px`, `2560px` all **PASS**.
- **Console / Page / API Errors:** `0` console errors, `0` uncaught page errors, `0` failed API requests.


---

## 8. Real SMS/Email/Google Provider Hardening & Clean User Error Verification (2026-12-22)

- **Backend Test Suite (`.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2` on MySQL 8.0.46):** **17 / 17 PASSED** (`0` failed, `0` errors), including `test_msg91_provider_cooldown_and_authenticated_linking` (MSG91 API dispatch + 503 failure handling, 30s resend cooldown 429, authenticated `/api/auth/link-phone/` & `/api/auth/link-email/`) and Google token audience mismatch (`401`).
- **Django System Check:** `System check identified no issues (0 silenced).`
- **Frontend Lint & Build:** `npm run lint` (`0` errors, `21` warnings) and `npm run build` (`3.21s`, `3372` modules) passed.
- **Provider Readiness:** MSG91, Twilio, Webhook SMS, HTML Email OTP (`smtp`), and Google OAuth 2.0 OIDC are fully wired via `backend/.env.example` and `frontend/.env.example`. Live external delivery requires real credentials in `backend/.env` and `frontend/.env`.



---

## 9. OTP & Google Removal + Traditional Password Auth Light-Theme Verification (2026-12-22)

- **Scope:** Removed all Phone OTP, Email OTP, and Google OAuth UI, routes, views, tests, and environment configuration; implemented clean Light-Theme `/login`, `/signup`, `/forgot-password`, and `/reset-password` flows using Django + SimpleJWT email/username + password authentication.
- **Django System Check:** `.\.venv\Scripts\python.exe manage.py check` — `System check identified no issues (0 silenced).`
- **Backend Test Suite (`.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2` on MySQL 8.0.46 `test_invoiceguard_db`):** **18 / 18 PASSED** (`0` failed, `0` errors), including `AuthenticationSecurityTestSuite`:
  - `test_username_and_email_login_and_invalid_credentials`
  - `test_signup_prevents_admin_escalation_and_duplicate_email`
  - `test_jwt_refresh_logout_and_role_permissions`
  - `test_forgot_password_enumeration_safe_and_reset_confirm`
  - `test_removed_otp_and_google_endpoints_return_404`
- **Frontend Lint & Build:** `npm run lint` (`0` errors, `21` warnings across 35 files) and `npm run build` (`vite build`, `4.36s`, `3373` modules) passed.
- **Playwright Browser Verification (`http://localhost:5173`):**
  - Public routes (`/login`, `/signup`, `/forgot-password`) verified at `1920px`, `1366px`, `768px`, `430px`, `375px`, and `320px`: `0` horizontal overflow, `rgb(247, 249, 252)` (`#F7F9FC`) light background, no OTP or Google UI text.
  - Password sign-in (`admin_ap`) redirected cleanly to `/`.
  - Authenticated routes (`/`, `/invoices`, `/settings`) verified at `1366px`, `768px`, and `320px`: `0` horizontal overflow, `0` console errors, `0` page errors, `0` API failures (`>= 400`).
