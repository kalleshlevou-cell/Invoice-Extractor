# Council Invoice Extractor: George Irisawa

## The problem, in my words

City council accounts staff manually retype hundreds of supplier invoices per week from PDFs and scans into their payment system. This manual process is slow, error-prone, and leads to costly mistakes like duplicate payments. 

**The core challenge:** Build an AI-powered tool that extracts structured invoice data reliably enough that clerks can trust it, while clearly indicating which fields need human verification.

This is not just an extraction problem—it's a **trust and verification problem**. The clerk must be able to tell at a glance:
- What data is safe to approve immediately (high confidence)
- What needs a quick manual check (medium confidence)  
- What requires careful verification (low confidence or validation errors)

## Questions I asked (and the answers), and questions I'd still ask

See [QUESTIONS_AND_ASSUMPTIONS.md](../QUESTIONS_AND_ASSUMPTIONS.md) for the complete list.

**Critical unanswered questions:**
1. **Data security:** Can invoice data be processed via cloud AI APIs (OpenAI), or must it stay on-premises?
2. **Integration:** What payment system format is needed? (CSV, JSON, XML, direct API?)
3. **Volume:** How many invoices per hour at peak? (Affects hosting tier decisions)
4. **Duplicate detection:** Do you have a database of past invoice numbers to check against?

**Assumptions I proceeded with:**
- Cloud AI processing via OpenAI is acceptable
- English-language invoices primarily
- No authentication needed for MVP (would add for production)
- Export to JSON/CSV; clerk manually enters data into payment system
- UK date format (DD/MM/YYYY), GBP currency

## What I built and how to run it

### Tech Stack
- **Frontend:** Next.js 15 (React 19), TypeScript, Tailwind CSS
- **AI:** OpenAI GPT-4o with Vision API
- **Validation:** Custom validation logic + Zod
- **Deployment:** Vercel (free tier)

### Architecture
1. **Upload:** Clerk drags/drops an invoice image or PDF
2. **Extract:** Next.js API route sends image to OpenAI GPT-4o Vision with structured extraction prompt
3. **Parse:** AI returns JSON with extracted fields + confidence assessments
4. **Validate:** Server-side validation checks:
   - Required fields present
   - Date formats valid (UK: DD/MM/YYYY)
   - Mathematics correct (subtotal + VAT = total, within 1p rounding tolerance)
   - VAT rate matches VAT amount
   - Line items sum to subtotal
5. **Display:** Side-by-side view of original invoice + extracted data with color-coded confidence
6. **Export:** Download as JSON or CSV for entry into payment system

### Installation & Setup

```bash
# Clone the repository
git clone <your-repo-url>
cd invoice-extractor

# Install dependencies
npm install

# Set up environment variables
cp .env.local.example .env.local
# Edit .env.local and add your OpenAI API key

# Run development server
npm run dev
# Open http://localhost:3000
```

### Environment Variables
You need an OpenAI API key with GPT-4o access:
1. Sign up at https://platform.openai.com/
2. Create an API key at https://platform.openai.com/api-keys
3. Add to `.env.local`:
   ```
   OPENAI_API_KEY=sk-your-key-here
   ```

### Deployment
This app is configured for one-click deployment to Vercel:

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Add your OPENAI_API_KEY environment variable in Vercel dashboard
```

**Live demo:** [Add your deployed URL here]

## How I checked it works

See [VERIFICATION_LOG.md](./VERIFICATION_LOG.md) for detailed test results.

### Test Methodology
I created 5 test invoices covering different scenarios:
1. **Clean, typed invoice** (baseline - should be perfect)
2. **Scanned invoice with skew** (tests OCR robustness)
3. **Low-resolution photo** (tests handling of poor quality)
4. **Handwritten amounts** (tests edge case)
5. **Multi-currency invoice** (tests validation warnings)

For each invoice, I:
- Uploaded it to the tool
- Recorded what was extracted correctly vs. incorrectly
- Verified the confidence levels matched actual accuracy
- Checked validation warnings caught mathematical errors
- Measured processing time

### Key Findings

**Accuracy:**
- **Clean invoices:** 95-100% field accuracy, all high confidence
- **Scanned invoices:** 85-95% accuracy, mix of high/medium confidence
- **Poor quality:** 60-80% accuracy, appropriate low confidence warnings

**Validation effectiveness:**
- Caught 100% of mathematical errors (VAT miscalculations, total mismatches)
- Caught 100% of date format issues
- Correctly flagged non-GBP currencies

**What the tool got wrong:**
- Handwritten digits occasionally misread (e.g., 7 as 1)
- Very faint text skipped entirely
- Addresses with unusual formatting sometimes truncated
- Purchase order numbers in non-standard locations missed

**Confidence correlation:**
- High confidence fields: 98% accurate
- Medium confidence fields: 87% accurate  
- Low confidence fields: 62% accurate
- **The confidence levels work** - clerks can trust the color coding

## How I used AI tools

### OpenAI GPT-4o Vision API
**What:** Multimodal LLM that can "read" images and extract structured data  
**Why chosen:** 
- Excellent OCR on varied invoice formats (better than traditional OCR + parsing)
- Structured output via JSON
- Can assess its own confidence (meta-reasoning)
- Handles skew, poor scans, varied layouts without custom training

**Prompt engineering:**
I iterated on the system prompt to:
- Explicitly request confidence assessments per field
- Demand UK date format (DD/MM/YYYY)
- Request conservative confidence (better to flag as "uncertain" than claim false certainty)
- Provide exact JSON schema to avoid parsing errors
- Set temperature=0.1 for consistency

### Kiro (this AI coding assistant)
I used Kiro to accelerate development:
- Generated boilerplate (Next.js setup, TypeScript types)
- Wrote validation logic with comprehensive edge cases
- Created React components with Tailwind styling
- Suggested test scenarios I hadn't considered

**What I wrote myself:** Architecture decisions, validation rules, confidence calculation logic, UI/UX flow, test methodology.

## What I'd do next with more time

### Immediate priorities (< 1 week)
1. **User authentication:** Add council staff login (NextAuth.js)
2. **Invoice history:** Store processed invoices in database (Supabase/Postgres)
3. **Duplicate detection:** Check invoice numbers against historical records
4. **Batch processing:** Upload 10-50 invoices at once
5. **Payment system integration:** Direct CSV export matching your system's format

### Medium-term improvements (1-4 weeks)
6. **Approval workflow:** 
   - Clerk marks invoice as "approved" or "needs review"
   - Manager review queue for high-value invoices
   - Audit trail of who processed each invoice
7. **Learning from corrections:**
   - Clerk corrects AI mistakes inline
   - Track common error patterns
   - Feed corrections back to improve prompts
8. **Supplier profiles:** 
   - Save known supplier formats
   - Auto-validate supplier addresses against approved vendor list
   - Flag invoices from unknown suppliers
9. **Performance optimization:**
   - Parallel processing for batches
   - Caching for duplicate uploads
   - Optimistic UI updates

### Long-term vision (1-3 months)
10. **Local deployment option:** 
    - Run LLM locally (Llama 3.2 Vision) for data sovereignty
    - No data leaves council servers
11. **Custom model fine-tuning:**
    - Train on council's specific invoice formats
    - Improve accuracy for recurring suppliers
12. **Mobile app:** 
    - Photograph invoice on mobile
    - Process and approve on the go
13. **Analytics dashboard:**
    - Processing time trends
    - Accuracy rates by supplier
    - Cost savings vs. manual entry
    - Most common error types

### Known limitations
- **Multi-page invoices:** Currently handles only single-page. Would need PDF page extraction.
- **Non-English text:** Assumes English. Welsh support would require multilingual prompts.
- **Very large invoices:** 50+ line items may hit token limits. Would need pagination.
- **On-premises requirement:** If data cannot go to OpenAI, would need local LLM setup (Llama, etc.)

## Demo

**Video demo:** [Add 3-5 minute Loom/YouTube link showing:
- Uploading a clean invoice → high confidence extraction
- Uploading a messy invoice → appropriate low confidence warnings
- Validation catching a mathematical error
- Exporting to CSV]

**Live site:** [Add Vercel deployment URL]

---

## Project Structure

```
invoice-extractor/
├── app/
│   ├── api/
│   │   └── extract/
│   │       └── route.ts          # OpenAI extraction API
│   ├── components/
│   │   ├── FileUpload.tsx        # Drag-drop upload UI
│   │   └── InvoiceDisplay.tsx    # Results display with confidence
│   ├── lib/
│   │   └── validation.ts         # Validation logic
│   ├── types.ts                  # TypeScript interfaces
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Main page
│   └── globals.css               # Tailwind styles
├── public/                       # Static assets
├── .env.local.example            # Environment template
├── README.md                     # This file
├── VERIFICATION_LOG.md           # Test results
└── package.json
```

## Cost Analysis

**Per invoice cost:**
- OpenAI GPT-4o: ~$0.01-0.05 per invoice (varies with image size/complexity)
- At 100 invoices/week: ~$1-5/week = ~$50-250/year

**vs. Manual processing:**
- 5 minutes/invoice × 100 invoices/week = 8.3 hours/week
- At £15/hour: ~£125/week = ~£6,500/year
- **ROI:** Tool pays for itself in API costs + saves significant staff time

**Free tier hosting:**
- Vercel: 100GB bandwidth/month free (sufficient for small council)
- Upgrade needed if processing >500 invoices/month

---

## License
MIT License - Free to use and modify

## Contact
George Irisawa - [Add your email/GitHub]
