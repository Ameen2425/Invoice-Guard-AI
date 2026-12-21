# Engineering & Product Assumptions

Where direct City Council client clarifications were unavailable during initial buildout, **InvoiceGuard AI** implements the following conservative, auditable defaults:

1. **Human-in-the-Loop Control (No Automatic Payment Execution)**:
   - InvoiceGuard AI **never** authorizes, schedules, or executes disbursements. Approving an invoice marks its status as `Reviewed` and `review_status` as `Approved for Payment Entry` (`approved_for_entry`), ready for controlled handoff to the city's core payment system.

2. **Invoice Numbers Are Not Globally Unique**:
   - Different suppliers independently generate sequential numbers (e.g., `INV-1001`). Setting a global `UNIQUE` constraint on `invoice_number` in MySQL would cause false rejections across unrelated vendors.
   - Instead, `ig_invoices` indexes `(vendor_id, invoice_number)` and duplicate detection runs via business logic comparing normalized vendor identity (normalized legal name excluding suffixes like `Ltd.`, `Limited`, `LLC`, `Inc.`, `Corp.`, or normalized Tax ID) + normalized invoice number + grand total within configurable tolerance, supplemented by exact binary `SHA-256` file checksum matching.

3. **Default Zero-Key Real Document Processing**:
   - Because production LLM keys may not always be configured in local or air-gapped municipal environments, the default `EXTRACTION_MODE=auto` uses real offline `PyMuPDF` digital PDF parsing + `RapidOCR` (`onnxruntime`) image OCR + OpenCV foreground-text blur detection (`compute_sharpness_score`) + spatial layout parsing.
   - Optional `GeminiExtractionProvider` (`GEMINI_API_KEY`) and `OpenAIExtractionProvider` (`OPENAI_API_KEY`) can be activated solely via backend `.env` without modifying views or frontend code.
   - A `DemoExtractionProvider` (`EXTRACTION_MODE=demo`) and sample fixture generator exist strictly for evaluation/testing and explicitly tag records (`is_demo_data=True` and `extraction_mode='demo'`).

4. **Missing Data Integrity**:
   - Extractors never invent, interpolate, or synthesize missing values (`invoice_number`, `due_date`, `subtotal`, etc.). Unreadable or absent fields remain `null`/`""` and trigger explicit `missing_information` exceptions for human entry.

5. **Confidence Independence from Financial Validity**:
   - High OCR confidence (`>= 75%`) never bypasses financial, date, missing-field, or duplicate validation. A crisp, 99%-confident PDF whose `Subtotal + Tax != Grand Total` is still flagged as `incorrect_total`.

6. **Configurable Validation Thresholds**:
   - Default thresholds stored in `ig_validation_config` are: `rounding_tolerance = $0.05`, `duplicate_amount_tolerance = $0.05`, `low_confidence_threshold = 0.75`, `blur_threshold = 35.0`, `require_due_date = True`, `max_invoice_age_days = 365`, and `future_date_grace_days = 7`. All values are editable by authenticated staff in Settings.

7. **Upload & Document Access Security**:
   - Only `.pdf`, `.jpg`, `.jpeg`, and `.png` files up to `15 MB` passing server-side magic-byte inspection (`%PDF`, JPEG SOI, PNG signature) are accepted.
   - Uploaded documents are never exposed via unauthenticated static media URLs; original downloads and page previews are streamed exclusively through JWT-authenticated API endpoints.

8. **Default Currency**:
   - When an invoice omits an explicit currency code or symbol, `USD` is assumed as the municipal ledger currency until changed by a reviewer.
