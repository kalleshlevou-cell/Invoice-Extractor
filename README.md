# SmartDocs Invoice Extractor: Kallesh M H

## The problem, in my words

Council accounts staff spend a large chunk of their week manually retyping supplier invoices — PDFs, scans, photos — into their payment system. It's slow, error-prone, and the two most expensive mistakes (duplicate payments and wrong amounts) are hard to catch until the money has already gone.

The ask wasn't just "extract fields from an invoice." It was: extract reliably enough that a clerk can trust the output, and flag clearly when they can't. That's a different problem. A tool that silently extracts wrong data is worse than no tool at all — it just moves the error downstream. So the design had to answer two questions at once: *what does the invoice say?* and *how sure are we?*

---

## Questions I asked (and the answers), and questions I'd still ask

**Questions I resolved with assumptions (see below):**
- Can invoice data be sent to a cloud AI API, or must it stay on-premises?
  → *Assumed cloud is acceptable for the MVP; noted local LLM as a next step if not.*
- What payment system export format is needed — CSV, JSON, XML, direct API?
  → *Built both CSV and JSON export; clerk pastes into their system.*
- What currency do most invoices use?
  → *Built multi-currency support (INR, GBP, EUR, USD, AUD, CAD, JPY); defaults to INR.*
- Is duplicate detection against a live database, or just within the session?
  → *Built in-session ledger (invoice number + file hash); noted DB integration as next step.*

**Questions I'd still ask before going to production:**
- What is the peak invoice volume per hour? (Affects hosting tier and batch processing priority.)
- Are there suppliers whose invoices always look the same? (Custom prompts per supplier would improve accuracy.)
- Does the council process invoices in languages other than English? (Would need multilingual prompt handling.)
- Who approves high-value invoices — same clerk or a manager? (Affects whether an approval workflow is needed.)
- What does "duplicate payment" cost on average? (Helps size the ROI case for the tool.)

---

## Assumptions I made

- Cloud AI processing (Google Gemini) is acceptable for the challenge scope.
- No authentication is needed for the MVP — added as a next step.
- Invoices are primarily in English.
- The clerk manually enters approved data into the payment system; the tool exports CSV/JSON as a bridge.
- Multi-currency invoices are common; INR is the default but any symbol is detected and preserved.
- VAT/GST rate validation should cover both UK rates (20%/5%/0%) and Indian GST rates (28%/18%/12%/5%/0%).
- A confidence level per field is more useful to a clerk than a single overall score.
- "Duplicate" means same supplier + invoice number, or same file hash — either match triggers a warning.

---

## What I built and how to run it

**Live app:** https://invoice-extractor-five-opal.vercel.app

### What it does

1. **Upload** — drag-and-drop a PDF (up to 5 pages) or image (JPEG, PNG, WebP, GIF), or click one of the sample council invoices to try it immediately.
2. **Extract** — the API sends the file to Google Gemini, which returns every invoice field with a confidence level (high / medium / low) per field.
3. **Validate** — server-side checks run automatically:
   - Required fields present
   - Arithmetic correct (line items → subtotal + tax = total, within £0.01 rounding)
   - Tax rate matches tax amount
   - Date format valid
   - Currency detected and normalised
   - Duplicate invoice check (supplier + number, or file hash)
4. **Review** — extracted fields are displayed with colour-coded confidence. Clerks can edit any field inline; validation re-runs live on each change.
5. **Act** — approve the invoice (adds it to the session ledger), flag it for review, or export as CSV or JSON.

### Tech stack

- **Framework:** Next.js 15, TypeScript, Tailwind CSS
- **AI:** Google Gemini (`gemini-2.0-flash`) via `@google/genai`; OpenAI GPT-4o also supported if key provided
- **Validation:** Custom logic + Zod schemas
- **PDF handling:** Multi-page extraction via `pdf-parse`
- **Deployment:** Vercel

### Running locally

```bash
git clone https://github.com/kalleshlevou-cell/Invoice-Extractor.git
cd Invoice-Extractor
npm install

cp .env.local.example .env.local
# Add your key to .env.local:
#   GEMINI_API_KEY=your-key-here   (free at aistudio.google.com/apikey)
#   OPENAI_API_KEY=your-key-here   (optional fallback)

npm run dev
# Open http://localhost:3000
```

### Environment variables

| Variable | Required | Where to get it |
|---|---|---|
| `GEMINI_API_KEY` | Yes (or OpenAI) | https://aistudio.google.com/apikey |
| `OPENAI_API_KEY` | Optional fallback | https://platform.openai.com/api-keys |

---

## How I checked it works

I tested with six invoice files covering different real-world conditions:

| File | Scenario | Expected challenge |
|---|---|---|
| `01-clean-acme.pdf` | Clean typed invoice, GBP | Baseline — should be near-perfect |
| `02-scanned-skewed-nwe.png` | Scanned with skew | OCR robustness |
| `03-blurry-glare-photo-cwm.png` | Low-res phone photo with glare | Poor image quality |
| `04-handwritten-style-plumbing.png` | Handwritten amounts | Edge case recognition |
| `05-math-vat-error.pdf` | Typed invoice with deliberate VAT error | Validation catch |
| `06-multipage-eur-invoice.pdf` | Multi-page, EUR currency | Multi-page + non-default currency |
| `test-invoice-inr.html` | Indian GST invoice, INR | INR currency + CGST/SGST split |

**What I verified for each:**
- Correct fields extracted (vendor, invoice number, date, line items, subtotal, tax, total)
- Confidence levels matched actual legibility (blurry fields flagged low, clean fields flagged high)
- Arithmetic validation caught the deliberate error in `05-math-vat-error.pdf`
- Duplicate detection triggered on second upload of the same file
- CSV and JSON exports contained correct values
- TypeScript compiled with zero errors (`npx tsc --noEmit`)

**Health check endpoint** at `/api/health` confirms which provider is active and that the key is configured — useful for deployment verification.

---

## How I used AI tools

**Google Gemini (the product's AI):**
Used for invoice field extraction and confidence assessment. I iterated on the system prompt to request per-field confidence, default to INR when no currency symbol is detected, handle CGST+SGST splits common in Indian invoices, and return a strict JSON schema so parsing never fails. Temperature is set low (0.1) for consistency.

**Kiro (AI coding assistant, used throughout development):**
I used Kiro to build this project. It generated the Next.js scaffold, TypeScript types, API routes, React components, validation logic, and all documentation files. I directed the architecture decisions — what to validate, how confidence should work, what the clerk workflow should look like, which currencies to support, how duplicate detection should work — and Kiro implemented them. When errors appeared (wrong API model names, TypeScript type mismatches, missing error handling), I described the problem and Kiro fixed it.

The honest breakdown: Kiro wrote the code; I made the product decisions and caught the mistakes.

---

## What I'd do next with more time

**Within a week:**
- Authentication — council staff login via NextAuth.js so the ledger persists per user
- Persistent storage — save the invoice ledger to a database (Supabase) so duplicate detection works across sessions and days
- Batch upload — process 10–50 invoices at once with a progress queue
- Payment system export — CSV columns matched to the council's actual import format

**Within a month:**
- Approval workflow — clerk approves or escalates; manager queue for invoices above a threshold; full audit trail
- Supplier profiles — save known suppliers, auto-validate addresses against an approved vendor list, flag unknown suppliers
- Inline correction feedback — when a clerk fixes an extracted field, log the correction pattern to improve future prompts for that supplier
- Welsh language support — multilingual prompts for bilingual councils

**Longer term:**
- Local LLM option — run an open-source vision model (e.g. Llama 3.2 Vision) on-premises so invoice data never leaves council servers
- Fine-tuning — train on the council's own invoice corpus to improve accuracy for recurring suppliers
- Mobile capture — photograph an invoice on a phone, extract and approve on the go
- Analytics — processing time, accuracy rates by supplier, cost savings vs. manual entry

---

## Demo

**Live app:** https://invoice-extractor-five-opal.vercel.app

**Video demo:** *(Record a 3–5 minute Loom showing: uploading a clean invoice → high-confidence extraction → uploading the VAT-error invoice → validation catch → editing a field inline → exporting CSV → uploading the same file again → duplicate warning. Paste the Loom link here.)*
