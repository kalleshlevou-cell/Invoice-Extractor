export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ApprovalDecision = 'safe_to_approve' | 'needs_review' | 'do_not_approve';

export interface LineItem {
  description: string;
  quantity: number | null;
  unitPrice: number | null;
  amount: number;
  confidence: ConfidenceLevel;
}

export interface InvoiceData {
  vendorName: string;
  vendorAddress: string;
  vendorVatNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  purchaseOrderNumber: string;
  lineItems: LineItem[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  paymentTerms: string;
  currency: string;
}

export interface FieldConfidence {
  field: string;
  confidence: ConfidenceLevel;
  reason: string;
}

export interface ValidationIssue {
  field: string;
  issue: string;
  severity: 'error' | 'warning';
}

export interface ExtractionResult {
  data: InvoiceData;
  fieldConfidences: FieldConfidence[];
  validationIssues: ValidationIssue[];
  overallConfidence: ConfidenceLevel;
  approvalDecision: ApprovalDecision;
  isInvoice: boolean;
  documentNotes: string;
  pageCount: number;
  processingMs: number;
  rawAiResponse?: string;
}

export interface LedgerEntry {
  id: string;
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  total: number;
  currency: string;
  fileHash?: string;
  recordedAt: string;
  decision: 'approved' | 'flagged';
  notes?: string;
}

export interface DuplicateMatch {
  matchType: 'exact_file' | 'vendor_and_invoice' | 'invoice_and_total';
  severity: 'error' | 'warning';
  message: string;
  existingEntry: LedgerEntry;
}
