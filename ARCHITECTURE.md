# Architecture Documentation

## System Overview

The Council Invoice Extractor is a Next.js application that uses OpenAI's GPT-4o Vision API to extract structured data from invoice images and PDFs.

## High-Level Architecture

```
┌──────────────┐
│   Browser    │
│   (Clerk)    │
└──────┬───────┘
       │ Upload Invoice (image/PDF)
       ▼
┌──────────────────────────────────────────┐
│          Next.js Frontend                │
│                                          │
│  ┌────────────┐      ┌────────────────┐ │
│  │ FileUpload │──────│ InvoiceDisplay │ │
│  │ Component  │      │   Component    │ │
│  └────────────┘      └────────────────┘ │
└──────────┬───────────────────────────────┘
           │ POST /api/extract
           ▼
┌──────────────────────────────────────────┐
│       Next.js API Route                  │
│       (Server-Side)                      │
│                                          │
│  1. Receive file                         │
│  2. Convert to base64                    │
│  3. Call OpenAI API                      │
│  4. Parse JSON response                  │
│  5. Validate data                        │
│  6. Calculate confidence                 │
│  7. Return result                        │
└──────────┬───────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────┐
│         OpenAI GPT-4o Vision             │
│                                          │
│  - Receives image + extraction prompt    │
│  - Returns structured JSON               │
│  - Self-assesses confidence per field    │
└──────────────────────────────────────────┘
```

## Component Architecture

### Frontend (Client-Side)

#### 1. `app/page.tsx` - Main Page
**Responsibilities:**
- Manage application state (loading, error, results)
- Handle file upload workflow
- Coordinate between upload and display components

**State:**
```typescript
{
  extractionResult: ExtractionResult | null
  loading: boolean
  error: string | null
  uploadedImage: string | null
}
```

#### 2. `app/components/FileUpload.tsx`
**Responsibilities:**
- Drag-and-drop file upload
- File type and size validation
- User guidance and instructions

**Validation:**
- Accept: images (JPEG, PNG, GIF, WebP), PDF
- Max size: 10MB
- Provide clear error messages

#### 3. `app/components/InvoiceDisplay.tsx`
**Responsibilities:**
- Display extracted data with confidence indicators
- Show validation issues prominently
- Enable export to JSON/CSV
- Side-by-side comparison with original

**Sub-components:**
- `ConfidenceBadge` - Visual confidence indicator
- `FieldRow` - Individual field display with color-coding

### Backend (Server-Side)

#### 1. `app/api/extract/route.ts` - Extraction API
**Responsibilities:**
- Process uploaded files
- Interface with OpenAI API
- Parse and validate responses
- Calculate overall confidence

**Flow:**
```
1. Receive multipart/form-data with file
2. Extract file from FormData
3. Convert to base64 for OpenAI
4. Construct prompt with extraction rules
5. Call OpenAI Chat Completions API
6. Parse JSON response (handle markdown)
7. Run validation checks
8. Calculate overall confidence
9. Return ExtractionResult
```

**Error Handling:**
- Missing file → 400 Bad Request
- OpenAI API error → 500 with details
- JSON parse error → 500 with raw response
- General errors → 500 with error message

#### 2. `app/api/health/route.ts` - Health Check
**Responsibilities:**
- Provide health status for monitoring
- Check environment configuration
- Return service metadata

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "service": "Council Invoice Extractor",
  "version": "1.0.0",
  "environment": "production",
  "checks": {
    "openaiApiKeyConfigured": true
  }
}
```

### Business Logic

#### 1. `app/lib/validation.ts`
**Responsibilities:**
- Validate extracted invoice data
- Check mathematical accuracy
- Validate date formats and logic
- Calculate overall confidence

**Key Functions:**

**`validateInvoiceData(data, fieldConfidences)`**
- Returns array of `ValidationIssue[]`
- Checks:
  - Required fields present
  - Date format (DD/MM/YYYY)
  - Date logic (due date after invoice date)
  - Mathematics (subtotal + VAT = total, ±1p)
  - VAT rate matches VAT amount
  - Line items sum to subtotal
  - Currency is GBP

**`calculateOverallConfidence(fieldConfidences, validationIssues)`**
- Returns `ConfidenceLevel` (high/medium/low)
- Logic:
  - Errors present → low
  - >30% low confidence fields → low
  - >60% high confidence + no warnings → high
  - Otherwise → medium

**`isValidDate(dateStr)`**
- Validates DD/MM/YYYY format
- Checks month (1-12), day (1-31), year (1900-2100)
- Validates calendar logic (no 31/02/2024)

**`parseUKDate(dateStr)`**
- Converts DD/MM/YYYY to JavaScript Date

**`getConfidenceColor(confidence)`**
- Returns Tailwind classes for styling

**`getConfidenceBadgeColor(confidence)`**
- Returns badge-specific Tailwind classes

### Data Models

#### `app/types.ts`

```typescript
// Confidence levels
type ConfidenceLevel = 'high' | 'medium' | 'low'

// Individual line item
interface LineItem {
  description: string
  quantity: number | null
  unitPrice: number | null
  amount: number
  confidence: ConfidenceLevel
}

// Complete invoice data
interface InvoiceData {
  vendorName: string
  vendorAddress: string
  invoiceNumber: string
  invoiceDate: string         // DD/MM/YYYY
  dueDate: string             // DD/MM/YYYY
  purchaseOrderNumber: string
  lineItems: LineItem[]
  subtotal: number
  vatRate: number
  vatAmount: number
  total: number
  paymentTerms: string
  currency: string
}

// Field-level confidence assessment
interface FieldConfidence {
  field: string               // e.g., "vendorName"
  confidence: ConfidenceLevel
  reason: string              // Explanation
}

// Validation issue
interface ValidationIssue {
  field: string
  issue: string               // Human-readable description
  severity: 'error' | 'warning'
}

// Complete extraction result
interface ExtractionResult {
  data: InvoiceData
  fieldConfidences: FieldConfidence[]
  validationIssues: ValidationIssue[]
  overallConfidence: ConfidenceLevel
  rawAiResponse?: string      // For debugging
}
```

## AI Integration

### OpenAI GPT-4o Vision API

**Model:** `gpt-4o`

**Input:**
- System prompt defining extraction rules
- Image as base64 data URL
- User prompt requesting extraction

**Parameters:**
- `max_tokens`: 4096 (allow for large invoices)
- `temperature`: 0.1 (low for consistency)

**Output:**
Structured JSON matching the schema defined in the prompt.

### Prompt Engineering

The system prompt instructs the AI to:
1. Extract all invoice fields
2. Use UK date format (DD/MM/YYYY)
3. Return numbers as actual numbers, not strings
4. Self-assess confidence per field (high/medium/low)
5. Be conservative with confidence
6. Return pure JSON (no markdown)

**Key Instruction:**
```
For each field, assess your confidence level:
- high: 90%+ certain, clearly visible and unambiguous
- medium: 60-90% certain, slightly unclear or requires inference
- low: <60% certain, missing, damaged, or highly ambiguous
```

This meta-reasoning allows the AI to flag uncertain extractions.

## Data Flow

### Upload to Display Flow

```
User uploads file
      ↓
FileUpload validates (type, size)
      ↓
page.tsx converts to data URL for preview
      ↓
page.tsx sends FormData to /api/extract
      ↓
API converts file to base64
      ↓
API calls OpenAI with image + prompt
      ↓
OpenAI returns JSON with data + confidences
      ↓
API parses JSON response
      ↓
validation.ts checks data accuracy
      ↓
validation.ts calculates overall confidence
      ↓
API returns ExtractionResult to client
      ↓
InvoiceDisplay renders results with color-coding
      ↓
User reviews, exports, or resets
```

### Confidence Calculation Flow

```
AI returns field-level confidences
      ↓
Validation checks run:
  - Required fields
  - Date formats
  - Mathematical accuracy
  - Business logic
      ↓
Issues categorized (error/warning)
      ↓
calculateOverallConfidence runs:
  1. Any errors? → low
  2. >30% low fields? → low
  3. >60% high fields + no warnings? → high
  4. Otherwise → medium
      ↓
Overall confidence returned with issues list
      ↓
UI displays appropriate banner color
```

## Security Considerations

### Input Validation
- **File type checking:** Client-side and server-side
- **File size limits:** 10MB max to prevent DoS
- **MIME type validation:** Only allow images and PDFs

### API Security
- **Rate limiting:** Recommended for production (Vercel built-in)
- **API key protection:** Stored in environment variables only
- **No data persistence:** Invoices processed but not stored

### Data Privacy
- **No logging of invoice data:** Only errors logged
- **No external data sharing:** Only sent to OpenAI
- **HTTPS only:** Enforced by Vercel deployment

## Performance

### Expected Performance Metrics
- **Upload processing:** <1s (file validation + base64 conversion)
- **OpenAI API call:** 5-15s (depends on image size)
- **Validation:** <100ms (synchronous JavaScript)
- **Total time:** 8-30s per invoice

### Optimization Strategies
1. **Lazy loading:** OpenAI client created on-demand
2. **Minimal dependencies:** Only essential packages
3. **Efficient parsing:** Direct JSON parse, regex for cleanup
4. **Client-side validation:** Catch errors before API call

### Scaling Considerations
- **Serverless functions:** Auto-scale with load (Vercel)
- **Cold start:** ~2s first request, then warm
- **Concurrent users:** Limited by OpenAI rate limits
- **Cost scaling:** Linear with invoice volume

## Error Handling

### Client-Side Errors
- File type invalid → Alert user
- File too large → Alert user
- Network error → Display error banner
- API error → Display error with details

### Server-Side Errors
- Missing API key → 500 with configuration error
- OpenAI timeout → 500 with timeout message
- JSON parse failure → 500 with raw response for debugging
- Validation errors → Included in response, not failure

### Recovery Strategies
- **Retry logic:** User can re-upload
- **Clear error messages:** Tell user what went wrong
- **Fallback:** Raw AI response available for debugging

## Deployment Architecture

### Vercel Deployment

```
┌─────────────────────────────────────┐
│          Vercel Edge Network        │
│          (Global CDN)               │
└───────────────┬─────────────────────┘
                │
      ┌─────────┴─────────┐
      │                   │
┌─────▼──────┐    ┌──────▼──────┐
│  Frontend  │    │   API Route │
│  (Static)  │    │  (Serverless│
│            │    │   Function) │
└────────────┘    └──────┬──────┘
                         │
                    ┌────▼─────┐
                    │  OpenAI  │
                    │   API    │
                    └──────────┘
```

**Benefits:**
- **Auto-scaling:** Handles traffic spikes
- **Global CDN:** Fast load times worldwide
- **Zero DevOps:** No server management
- **Free tier:** Sufficient for <500 invoices/month

## Monitoring & Observability

### Health Checks
- `/api/health` endpoint for uptime monitoring
- Returns service status and configuration

### Logs
- Vercel provides automatic logging
- Errors logged with stack traces
- API responses logged (without sensitive data)

### Metrics to Track (Future)
- Average extraction time
- Accuracy rate by invoice type
- API cost per invoice
- User satisfaction scores

## Future Enhancements

### Short-term
1. **Database integration** (Supabase/PostgreSQL)
   - Store invoice history
   - Enable duplicate detection
   - Track corrections

2. **Authentication** (NextAuth.js)
   - User accounts
   - Role-based access
   - Audit trails

3. **Batch processing**
   - Upload multiple invoices
   - Process in parallel
   - Bulk export

### Medium-term
4. **Approval workflow**
   - Multi-stage review
   - Manager approval for high-value
   - Status tracking

5. **Learning loop**
   - Track corrections
   - Identify common errors
   - Fine-tune prompts

6. **Payment system integration**
   - Direct export to council's system
   - API integration
   - Automated posting

### Long-term
7. **Local LLM option**
   - On-premises deployment
   - Data sovereignty
   - Llama 3.2 Vision integration

8. **Custom model**
   - Fine-tune on council invoices
   - Supplier-specific models
   - Improved accuracy

9. **Analytics dashboard**
   - Processing metrics
   - Cost tracking
   - Accuracy trends

## Development Guidelines

### Adding New Features
1. Update types in `app/types.ts`
2. Implement business logic in `app/lib/`
3. Create React components in `app/components/`
4. Add API routes in `app/api/`
5. Update documentation
6. Test thoroughly
7. Update VERIFICATION_LOG.md with test results

### Code Quality Standards
- **TypeScript:** Strict mode, no `any`
- **React:** Functional components, hooks
- **Styling:** Tailwind CSS only
- **Error handling:** Explicit try-catch
- **Documentation:** JSDoc comments for functions
- **Testing:** Manual + future automated

## Troubleshooting Guide

### Common Issues

**"Missing credentials" error**
- Cause: `OPENAI_API_KEY` not set
- Fix: Add to `.env.local` or Vercel environment variables

**Build fails**
- Cause: TypeScript errors or missing dependencies
- Fix: Run `npx tsc --noEmit` to find errors

**Extraction times out**
- Cause: Large image or OpenAI API slow
- Fix: Reduce image size, check OpenAI status

**Inaccurate extraction**
- Cause: Poor image quality, unusual format
- Fix: Use higher quality scan, adjust prompt

**Export button doesn't work**
- Cause: Browser blocking downloads
- Fix: Check browser permissions for downloads

---

## Conclusion

The Council Invoice Extractor uses a modern, serverless architecture to provide fast, accurate invoice data extraction with confidence indicators. The system is designed for reliability, scalability, and ease of maintenance, while maintaining data security and user trust through transparent confidence scoring and validation.

For questions or contributions, see [CONTRIBUTING.md](./CONTRIBUTING.md).
