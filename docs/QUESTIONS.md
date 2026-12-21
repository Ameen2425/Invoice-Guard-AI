# Stakeholder & Discovery Questions for the City Council Accounts Department

Before deploying **InvoiceGuard AI** into municipal production operations, the following operational, policy, and technical questions should be confirmed with the City Council Finance, Accounts Payable, Procurement, and IT teams:

## 1. Accounting & Validation Policy
1. **Rounding & Variance Tolerance**: What maximum monetary rounding discrepancy (currently defaulting to `$0.05`) is acceptable between `Subtotal + Tax + Shipping - Discount` and the printed `Grand Total`, and should line-item rounding tolerances differ for utility or fuel invoices?
2. **Due Date Enforcement**: Are supplier invoices without an explicit printed `Due Date` permitted under Net-30 municipal terms (by computing `Invoice Date + 30 days` or vendor master terms), or should every missing due date halt review as an exception?
3. **Purchase Order (PO) Matching Scope**: Should InvoiceGuard AI enforce strict 2-way or 3-way matching against municipal PO records and Goods Receipt Notes (GRNs) via ERP integration before human approval?
4. **Tax Exemption & Municipal Tax Rules**: Is the city council tax-exempt on specific procurement categories, and should invoices charging sales tax to exempt municipal accounts be flagged automatically?
5. **Stale & Future-Dated Invoices**: How many days after issue (`max_invoice_age_days`, currently 365) is an invoice considered stale and subject to finance director escalation?

## 2. Duplicate Detection & Supplier Master Governance
6. **Recurring Fixed-Fee Invoices**: For recurring monthly contracts (e.g., utilities, telecom, waste collection) where suppliers occasionally reuse statement numbers or submit identical amounts, what secondary discriminator (billing period dates, meter ID, service address) should suppress false-positive duplicate flags?
7. **Vendor Master Authority**: Should AP clerks be allowed to auto-register new unverified suppliers during invoice ingestion, or must unknown vendors be routed to a Procurement Vendor Onboarding queue prior to approval?
8. **Multi-Entity / Department Allocation**: Do multiple city council departments share one AP ledger, and should invoices be tagged by cost center, fund code, or departmental budget approver?

## 3. Security, Retention & ERP Integration
9. **Approval Hierarchy & Segregation of Duties**: Should the same staff member who uploads an invoice be restricted from giving final payment-entry approval (`reviewed` status), or is dual-control enforcement required above a dollar threshold (e.g., `$5,000+`)?
10. **ERP / Payment System Handoff**: Which downstream municipal payment system (e.g., SAP, Oracle Financials, Tyler Munis, CSV/SFTP batch export) will consume `Approved for Payment Entry` invoices?
11. **Document Retention & PII Compliance**: How many years must original supplier PDFs/scans, extraction logs, and `ReviewHistory` audit trails be retained under public-records and municipal audit regulations?
12. **Cloud LLM Data Residency**: If optional cloud AI extraction (`Gemini` or `OpenAI`) is enabled beyond offline `PyMuPDF + RapidOCR`, do municipal security policies permit transmitting invoice documents containing vendor banking or tax IDs to external API endpoints?
