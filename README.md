# InvoiceGuard AI — Full-Stack AI Invoice Processing & Verification Platform

**InvoiceGuard AI** is an enterprise accounts payable (AP) automation and verification platform built for municipal finance departments. It automates invoice ingestion (PDF, JPG, PNG), OCR/AI structured field extraction, multi-factor duplicate detection, mathematical validation, and human-in-the-loop review before invoices are approved for payment system entry.

---

## Problem Statement

Municipal accounts departments process hundreds of supplier invoices weekly across native PDFs and scanned images. Manual re-keying leads to:
- Data-entry typos and incorrect payment amounts.
- Missing required metadata (invoice numbers, due dates, tax IDs).
- Duplicate supplier payments.
- Slow, error-prone manual reconciliation.

**InvoiceGuard AI** automates extraction and exception detection while strictly preserving final human review and approval control (it never automatically authorizes payments).

---

## Key Features

- **Real Multi-Format Document Ingestion**: Drag-and-drop and multi-file upload supporting `.pdf`, `.jpg`, `.jpeg`, and `.png` with client + server extension, size (`15 MB`), and magic-byte validation.
- **Honest Processing Lifecycle**: Live backend pipeline tracking `Uploading` → `Reading Document` → `Extracting Information` → `Validating Information` → `Ready for Review` / `Needs Review` / `Possible Duplicate`.
- **Modular OCR & AI Extraction (`backend/extraction/`)**:
  - Offline zero-key engine combining **PyMuPDF** (digital PDF text + high-DPI page rendering), **RapidOCR** (`onnxruntime` per-line bounding boxes & confidence scores), **OpenCV** foreground-text Laplacian sharpness analysis (blurry scan detection), and a spatial structured parser.
  - Pluggable **Google Gemini** and **OpenAI** vision/structured providers activated cleanly via `.env` without modifying Django views.
  - Preserves field-level confidence scores and source evidence quotes/page references; never fabricates missing fields.
- **Business Validation Engine (`backend/validation/`)**:
  - **Duplicate Detection**: Normalized vendor identity (name normalization stripping legal suffixes + Tax ID/email matching) + normalized invoice number + invoice amount tolerance (plus `SHA-256` file checksum matching). Never relies on invoice number alone.
  - **Financial Math Validation**: Verifies `Subtotal + Tax + Shipping - Discount == Grand Total` within configurable tolerance, plus line-item sum and `Quantity × Unit Price` checks (independent of OCR confidence).
  - **Missing Information Detection**: Flags absent Vendor Name, Invoice Number, Invoice Date, Due Date (configurable), and Grand Total.
  - **Date Validation**: Flags `Due Date < Invoice Date`, future-dated anomalies, and overly stale invoices.
  - **Confidence & Scan Quality Checks**: Flags low-confidence fields and blurry scans for human verification.
- **Split-Screen Invoice Review Workspace**:
  - **Left Panel**: Authenticated page-by-page document viewer with zoom controls, page navigation, extraction quality metrics, and original file download.
  - **Right Panel**: Editable vendor, header, line-item, and financial forms with visual highlighting (High Confidence, Low Confidence, Missing, Manually Edited), source evidence tooltips, inline exception resolution, `Save Changes` (triggers automatic re-validation), `Mark as Reviewed`, and `Reject` (with mandatory reason).
- **Full AP Management Suite**: Searchable/sortable/filterable All Invoices & Pending Review queues, dedicated Exceptions & Duplicates workbench, Vendor directory & history profiles, live database-backed Recharts Analytics, and configurable Validation Rules & Staff Settings.
- **Security & Authentication**: Email/username + password authentication with SimpleJWT refresh rotation & token blacklisting, enumeration-safe forgot-password & reset-password email flow, role-based access (`AP Clerk`, `Reviewer`, `Admin`) preventing admin self-escalation on signup, protected routes, strict document download authorization, environment-driven secrets, and CORS configuration.

---

## Screenshots

### Dashboard
![InvoiceGuard AI Dashboard](docs/screenshots/01-dashboard.png)

### Upload Invoice
![Upload Invoice](docs/screenshots/02-upload-invoice.png)

### All Invoices
![All Invoices](docs/screenshots/04-all-invoices.png)

### Blurry Scan & Low-Confidence Findings
![Blurry Scan Validation Findings](docs/screenshots/07-blurry-scan.png)

### Analytics
![InvoiceGuard AI Analytics](docs/screenshots/08-analytics.png)

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router DOM 7, Axios, Framer Motion, Lucide React, Recharts |
| **Backend** | Python 3.14.3, Django 5.2 LTS, Django REST Framework, SimpleJWT, django-cors-headers |
| **Database** | MySQL 8.0 (`PyMySQL` + `cryptography`), Django ORM & migrations |
| **AI & OCR** | PyMuPDF (`pymupdf`), RapidOCR (`rapidocr-onnxruntime`), OpenCV, Pillow, optional `google-genai` & `openai` |

---

## Project Structure

```text
InvoiceGuard-AI/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/        # StatusBadge, ConfidenceBadge, ConfirmModal, EmptyState, Pagination, Skeleton
│   │   │   └── layout/        # Collapsible sidebar, mobile drawer, navbar, global search, notifications
│   │   ├── hooks/             # useAuth, useToast
│   │   ├── pages/             # Login, Dashboard, Upload, InvoicesList, InvoiceReview, Exceptions, Vendors, VendorDetail, Analytics, Settings
│   │   ├── services/          # Axios client with JWT refresh queue + API wrappers
│   │   ├── utils/             # Formatters, status mappings, error extractors
│   │   └── App.jsx
│   └── package.json
├── backend/
│   ├── config/                # Settings, URLs, WSGI/ASGI, pagination
│   ├── accounts/              # Custom User model, JWT auth, profile, password endpoints
│   ├── vendors/               # Vendor model, name/tax ID normalization, vendor APIs
│   ├── invoices/              # Invoice, LineItem, ReviewHistory, pipeline, secure document views, tests
│   ├── extraction/            # Preprocessor, RapidOCR wrapper, spatial parser, modular provider factory
│   ├── validation/            # ValidationConfig, InvoiceException, 5-rule validation engine
│   ├── analytics/             # Live DB Dashboard & Analytics endpoints
│   ├── requirements.txt
│   └── manage.py
├── docs/
│   ├── QUESTIONS.md
│   ├── ASSUMPTIONS.md
│   └── VERIFICATION_LOG.md
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation & Setup

### 1. MySQL Database Setup
Create the MySQL database and dedicated user in MySQL 8.0:

```sql
CREATE DATABASE invoiceguard_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'invoiceguard_user'@'localhost' IDENTIFIED BY 'your-strong-password';
GRANT ALL PRIVILEGES ON invoiceguard_db.* TO 'invoiceguard_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Environment Configuration
Copy `.env.example` to `backend/.env` and update your database credentials and secret key:

```env
DJANGO_SECRET_KEY=replace-with-secure-random-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

DB_ENGINE=mysql
DB_NAME=invoiceguard_db
DB_USER=invoiceguard_user
DB_PASSWORD=your-strong-password
DB_HOST=127.0.0.1
DB_PORT=3306

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
MAX_UPLOAD_SIZE_MB=15
EXTRACTION_MODE=auto
```

Optional AI keys in `backend/.env`:
- `GEMINI_API_KEY=...` (uses `GeminiExtractionProvider`)
- `OPENAI_API_KEY=...` (uses `OpenAIExtractionProvider`)

### 3. Backend Installation & Migrations
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 0.0.0.0:8000
```

### 4. Frontend Installation & Running
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Staff can sign in or register an AP Clerk account from the login screen.

---

## Core REST API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `POST /api/auth/login/` | Obtain JWT access/refresh tokens + user profile (email or username) |
| `POST /api/auth/register/` | Register AP Clerk user (public signup cannot assign admin role) |
| `POST /api/auth/refresh/` | Rotate JWT access token |
| `POST /api/auth/logout/` | Blacklist refresh token |
| `POST /api/auth/forgot-password/` | Send password reset email (enumeration-safe) |
| `POST /api/auth/reset-password/` | Confirm password reset with uid and token |
| `GET, PATCH /api/auth/me/` | Retrieve/update current user profile |
| `POST /api/auth/change-password/` | Update account password |
| `GET /api/analytics/dashboard/` | Real DB KPIs, monthly trends, status distribution, recent activity |
| `GET /api/analytics/overview/` | Full analytics charts & extraction performance metrics |
| `POST /api/invoices/upload/` | Upload & validate PDF/JPG/PNG (supports `defer_process=true` for staged progress) |
| `POST /api/invoices/<id>/extract/` | Run OCR/AI extraction stage |
| `POST /api/invoices/<id>/validate/` | Run 5-check validation engine |
| `GET /api/invoices/` | Search, paginate, sort, and filter invoices (`pending_only`, `status`, `date_from`, `date_to`, `amount_min`, `amount_max`) |
| `GET, PATCH, DELETE /api/invoices/<id>/` | Retrieve detail, save human edits + auto-revalidate, or delete |
| `POST /api/invoices/<id>/review/` | Human sign-off (`action: "approve"`) or rejection (`action: "reject"`, `reason`) |
| `GET /api/invoices/<id>/download/` | Authenticated original file download |
| `GET /api/invoices/<id>/pages/<page>/` | Authenticated PNG page render for split viewer |
| `POST, DELETE /api/invoices/demo-samples/` | Generate or clear clearly-labelled demo test documents |
| `GET /api/validation/exceptions/` | List & filter open/resolved exceptions across all 5 categories |
| `POST /api/validation/exceptions/<id>/resolve/` | Mark exception resolved with audit note |
| `GET, PATCH /api/validation/config/` | View/update validation tolerances and provider status |
| `GET, POST /api/vendors/` & `/api/vendors/<id>/` | Manage vendors and view vendor invoice histories |

---

## Testing Instructions

Run the automated backend test suite (covering all 5 invoice scenarios, auth security, upload validation, financial math, date rules, and duplicate logic):

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test invoices.tests --verbosity=2
```

Run frontend linting & production build checks:

```powershell
cd frontend
npm run lint
npm run build
```

---

## AI Usage & Known Limitations

- **Zero-Key Default**: By default (`EXTRACTION_MODE=auto`), without external LLM API keys, InvoiceGuard AI performs real local extraction using `PyMuPDF` + `RapidOCR` + OpenCV sharpness detection + spatial regex heuristics. Complex non-standard invoice layouts with heavily multi-line irregular tables may require manual line-item review or enabling an LLM vision provider (`GEMINI_API_KEY` or `OPENAI_API_KEY`).
- **Multipage Long Documents**: Extraction scans up to the first 10 pages per PDF (`max_pages=10`) by default for responsive interactive latency.
- **Deployment Preparation**: For production deployment behind Nginx/Gunicorn, set `DJANGO_DEBUG=False`, configure a strong `DJANGO_SECRET_KEY`, restrict `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, run `python manage.py collectstatic`, build `frontend/dist/` via `npm run build`, and serve behind HTTPS.
