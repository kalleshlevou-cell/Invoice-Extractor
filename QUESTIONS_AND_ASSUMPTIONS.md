# Questions & Assumptions

## Questions I Would Ask the Council (Before Production Rollout)

### 1. Data Security, Governance & Sovereignty
- **Classification & PII:** Do supplier invoices contain personal data (e.g., sole-trader names, home addresses, bank account details) requiring a Data Protection Impact Assessment (DPIA) under UK GDPR?
- **Cloud vs. UK/EU Residency:** Can invoice pages be sent to commercial AI APIs (Google Gemini / OpenAI) with zero-data-retention terms, or must processing stay inside UK/EU-hosted infrastructure or an on-premises model?
- **Document Retention:** Should uploaded PDFs/scans be purged immediately after extraction, or archived alongside the clerk's approval audit log for HMRC (6+ years)?

### 2. Payment System & Duplicate Prevention
- **ERP / Finance System:** Which payment system do you use (e.g., SAP, Oracle, Unit4/Agresso, Civica, TechnologyOne), and does it accept CSV/XML imports or expose an API?
- **Root Cause of Last Month's Duplicate Payment:** Was the same PDF submitted twice (e.g., email + post), or did the supplier send a reminder with slightly altered formatting (`INV-001` vs `INV 001` or `Ltd` vs `Limited`)?
- **Ledger Sync:** Can we export a daily read-only feed of paid/posted `(vendor_id, invoice_number, total, invoice_date)` records so duplicate checks run against the real ledger rather than a local browser list?
- **Credit Notes & Part-Payments:** How should credit notes or staged milestone invoices referencing the same PO be distinguished from true duplicates?

### 3. Supplier & Invoice Characteristics
- **Languages:** Are all invoices in English, or do you receive Welsh (for Welsh councils) or foreign-language supplier invoices?
- **Document Quality & Volume:** What proportion are native digital PDFs vs. 200–300 DPI scans vs. smartphone photos, and what is your peak weekly/hourly volume?
- **Multi-Page & Batch Needs:** How often do invoices span 5+ pages (e.g., detailed utilities or highways maintenance schedules), and do clerks process one invoice at a time or drop batches of 20–50 PDFs?

### 4. Financial Controls & Business Rules
- **Mandatory Fields:** Must every invoice carry a Purchase Order (PO) number before payment, or are utilities/emergency repairs exempt under a threshold?
- **Approval Thresholds:** Above what GBP value (e.g., £500 / £5,000) is a second manager sign-off required?
- **Rounding & VAT:** Are 1p–2p rounding discrepancies acceptable, and do you have reverse-charge VAT (construction/CIS) or zero-rated suppliers?

---

## Assumptions I Made (To Build the MVP)

1. **Cloud Multimodal AI Is Acceptable for Prototype/MVP:**
   - Invoices are processed statelessly by the server API route using either **Google Gemini (`gemini-2.5-flash`)** or **OpenAI (`gpt-4o`)** with Structured Outputs (`JSON Schema`), without storing uploaded documents on the server.
   - *Trade-off:* Fast time-to-value and strong accuracy on skewed/messy scans without training a custom OCR model; for strict on-premises rules, the extraction adapter can be swapped for a self-hosted VLM.

2. **Browser-Local Ledger for Duplicate Guard in MVP:**
   - Since there is no live ERP database connection in this standalone tool, the Paid/Approved Ledger is persisted in browser `localStorage` (seeded with 3 historical records and supporting CSV/JSON import from the council's payment system).
   - *Trade-off:* Proves duplicate detection (`vendor + invoice number`, `invoice number + total`, and `SHA-256 file hash`) immediately without provisioning a database, while requiring a shared Postgres/ERP API for multi-clerk production teams.

3. **UK Accounts Payable Defaults:**
   - Dates are normalized to `DD/MM/YYYY`, default currency is `GBP` (non-GBP currencies trigger a human-review warning), and standard UK VAT rates (`0%`, `5%`, `20%`) are checked alongside `subtotal + VAT = total` (within £0.015 rounding tolerance).

4. **Multi-Page PDF Cap (5 Pages) & Client-Side Rasterization:**
   - PDFs are rendered page-by-page in the browser using `pdfjs-dist` (up to 5 pages per invoice at 2.0x scale) so clerks see every page side-by-side and no native PDF binary dependencies are needed on serverless free hosting.

5. **Single-Clerk, No-Auth MVP Scope:**
   - Authentication, role-based supervisor approval queues, and direct ERP API push are deferred; clerks verify flagged fields inline and export verified records as RFC-4180 CSV or JSON.
