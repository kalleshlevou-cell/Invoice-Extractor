import type {
  ApprovalDecision,
  ConfidenceLevel,
  DuplicateMatch,
  FieldConfidence,
  InvoiceData,
  ValidationIssue,
} from '../types.ts';

const CRITICAL_FIELDS = new Set([
  'vendorName',
  'invoiceNumber',
  'invoiceDate',
  'total',
]);

const STANDARD_UK_VAT_RATES = new Set([0, 5, 20]);
const STANDARD_IN_GST_RATES = new Set([0, 5, 12, 18, 28]);

export function getCurrencySymbol(currency?: string): string {
  const code = (currency || 'GBP').trim().toUpperCase();
  if (code === 'GBP' || code === '£' || code === 'GBP £') return '£';
  if (code === 'EUR' || code === '€') return '€';
  if (code === 'USD' || code === '$') return '$';
  if (code === 'INR' || code === '₹' || code === 'RS' || code === 'RS.') return '₹';
  if (code === 'JPY' || code === '¥') return '¥';
  if (code === 'AUD' || code === 'A$') return 'A$';
  if (code === 'CAD' || code === 'C$') return 'C$';
  return `${code} `;
}

export function formatCurrency(amount: number, currency?: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const symbol = getCurrencySymbol(currency);
  return `${symbol}${safe.toFixed(2)}`;
}

export function normalizeCurrencyCode(currency?: string): string {
  const raw = (currency || 'INR').trim().toUpperCase();
  if (raw === '£' || raw === 'GBP £') return 'GBP';
  if (raw === '€') return 'EUR';
  if (raw === '$') return 'USD';
  if (raw === '₹' || raw === 'RS' || raw === 'RS.' || raw === 'INR') return 'INR';
  if (raw === '¥') return 'JPY';
  return raw || 'INR';
}

export function isValidUKDate(dateStr: string): boolean {
  const regex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const match = dateStr.trim().match(regex);
  if (!match) return false;

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  if (year < 1990 || year > 2100) return false;

  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function parseUKDate(dateStr: string): Date {
  const parts = dateStr.trim().split('/');
  return new Date(
    parseInt(parts[2], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[0], 10)
  );
}

export function validateInvoiceData(
  data: InvoiceData,
  fieldConfidences: FieldConfidence[],
  verifiedFields: ReadonlySet<string> = new Set(),
  referenceDate: Date = new Date()
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const sym = getCurrencySymbol(data.currency);

  // Required fields
  if (!data.vendorName || data.vendorName.trim() === '') {
    issues.push({
      field: 'vendorName',
      issue: 'Vendor name is required',
      severity: 'error',
    });
  }

  if (!data.invoiceNumber || data.invoiceNumber.trim() === '') {
    issues.push({
      field: 'invoiceNumber',
      issue: 'Invoice number is required',
      severity: 'error',
    });
  }

  // Invoice date checks
  if (!data.invoiceDate || data.invoiceDate.trim() === '') {
    issues.push({
      field: 'invoiceDate',
      issue: 'Invoice date is required',
      severity: 'error',
    });
  } else if (!isValidUKDate(data.invoiceDate)) {
    issues.push({
      field: 'invoiceDate',
      issue: 'Invalid invoice date format (expected DD/MM/YYYY)',
      severity: 'error',
    });
  } else {
    const invDate = parseUKDate(data.invoiceDate);
    const tomorrow = new Date(referenceDate);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (invDate > tomorrow) {
      issues.push({
        field: 'invoiceDate',
        issue: 'Invoice date is in the future — verify against source document',
        severity: 'warning',
      });
    }
    const staleCutoff = new Date(referenceDate);
    staleCutoff.setDate(staleCutoff.getDate() - 365);
    if (invDate < staleCutoff) {
      issues.push({
        field: 'invoiceDate',
        issue: 'Invoice date is over 12 months old — check whether it was already settled',
        severity: 'warning',
      });
    }
  }

  // Due date checks
  if (data.dueDate && data.dueDate.trim() !== '') {
    if (!isValidUKDate(data.dueDate)) {
      issues.push({
        field: 'dueDate',
        issue: 'Invalid due date format (expected DD/MM/YYYY)',
        severity: 'warning',
      });
    } else if (data.invoiceDate && isValidUKDate(data.invoiceDate)) {
      const invDate = parseUKDate(data.invoiceDate);
      const dDate = parseUKDate(data.dueDate);
      if (dDate < invDate) {
        issues.push({
          field: 'dueDate',
          issue: 'Due date is before invoice date',
          severity: 'warning',
        });
      }
    }
  }

  // PO Number check (important council control)
  if (!data.purchaseOrderNumber || data.purchaseOrderNumber.trim() === '') {
    issues.push({
      field: 'purchaseOrderNumber',
      issue: 'No Purchase Order (PO) number found — verify departmental budget approval',
      severity: 'warning',
    });
  }

  // Amount checks
  if (!Number.isFinite(data.total) || data.total <= 0) {
    issues.push({
      field: 'total',
      issue: 'Total amount must be greater than zero',
      severity: 'error',
    });
  }

  if (!Number.isFinite(data.subtotal) || data.subtotal < 0) {
    issues.push({
      field: 'subtotal',
      issue: 'Subtotal cannot be negative',
      severity: 'error',
    });
  }

  if (!Number.isFinite(data.vatAmount) || data.vatAmount < 0) {
    issues.push({
      field: 'vatAmount',
      issue: 'VAT amount cannot be negative',
      severity: 'error',
    });
  }

  // Subtotal + VAT = Total (1p tolerance for rounding)
  if (
    Number.isFinite(data.subtotal) &&
    Number.isFinite(data.vatAmount) &&
    Number.isFinite(data.total)
  ) {
    const calculatedTotal = data.subtotal + data.vatAmount;
    const difference = Math.abs(calculatedTotal - data.total);
    if (difference > 0.015) {
      issues.push({
        field: 'total',
        issue: `Total (${sym}${data.total.toFixed(2)}) does not match subtotal + VAT (${sym}${calculatedTotal.toFixed(2)})`,
        severity: 'error',
      });
    }
  }

  // VAT rate vs VAT amount
  if (data.subtotal > 0 && data.vatRate > 0) {
    const expectedVat = data.subtotal * (data.vatRate / 100);
    const vatDifference = Math.abs(expectedVat - data.vatAmount);
    if (vatDifference > 0.02) {
      issues.push({
        field: 'vatAmount',
        issue: `VAT amount (${sym}${data.vatAmount.toFixed(2)}) does not match ${data.vatRate}% of subtotal (expected ${sym}${expectedVat.toFixed(2)})`,
        severity: 'warning',
      });
    }
  }

  // Tax rate check — only warn for GBP invoices with non-standard UK VAT
  const currencyCode = normalizeCurrencyCode(data.currency);
  if (currencyCode === 'GBP' && Number.isFinite(data.vatRate) && data.vatRate > 0 && !STANDARD_UK_VAT_RATES.has(data.vatRate)) {
    issues.push({
      field: 'vatRate',
      issue: `Unusual UK VAT rate (${data.vatRate}%) — standard UK rates are 20%, 5%, or 0%`,
      severity: 'warning',
    });
  } else if (currencyCode === 'INR' && Number.isFinite(data.vatRate) && data.vatRate > 0 && !STANDARD_IN_GST_RATES.has(data.vatRate)) {
    issues.push({
      field: 'vatRate',
      issue: `Unusual GST rate (${data.vatRate}%) — standard Indian GST rates are 28%, 18%, 12%, 5%, or 0%`,
      severity: 'warning',
    });
  }

  // Line items checks
  if (data.lineItems.length === 0 && data.subtotal > 0) {
    issues.push({
      field: 'lineItems',
      issue: 'No line items extracted despite non-zero subtotal',
      severity: 'warning',
    });
  }

  if (data.lineItems.length > 0) {
    const lineItemsTotal = data.lineItems.reduce(
      (sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0),
      0
    );
    const lineItemsDifference = Math.abs(lineItemsTotal - data.subtotal);
    if (lineItemsDifference > 0.02) {
      issues.push({
        field: 'lineItems',
        issue: `Line items total (${sym}${lineItemsTotal.toFixed(2)}) does not match subtotal (${sym}${data.subtotal.toFixed(2)})`,
        severity: 'warning',
      });
    }

    data.lineItems.forEach((item, idx) => {
      if (
        item.quantity !== null &&
        item.unitPrice !== null &&
        Number.isFinite(item.quantity) &&
        Number.isFinite(item.unitPrice)
      ) {
        const expectedAmount = item.quantity * item.unitPrice;
        if (Math.abs(expectedAmount - item.amount) > 0.02) {
          issues.push({
            field: 'lineItems',
            issue: `Line item ${idx + 1} ("${item.description || 'Unnamed'}"): ${item.quantity} × ${sym}${item.unitPrice.toFixed(2)} = ${sym}${expectedAmount.toFixed(2)}, but extracted amount is ${sym}${item.amount.toFixed(2)}`,
            severity: 'warning',
          });
        }
      }
    });
  }

  // Currency check - just informational for multi-currency awareness
  const normalizedCurrency = normalizeCurrencyCode(data.currency);
  if (!normalizedCurrency || normalizedCurrency === 'UNKNOWN') {
    issues.push({
      field: 'currency',
      issue: `Currency code unclear — verify currency symbol on invoice`,
      severity: 'warning',
    });
  }

  // Confidence-driven review checks (respecting clerk manual verification)
  for (const fc of fieldConfidences) {
    if (verifiedFields.has(fc.field)) continue;
    if (fc.confidence === 'low' && CRITICAL_FIELDS.has(fc.field)) {
      issues.push({
        field: fc.field,
        issue: `Low AI confidence on critical field (${fc.reason || 'unclear on document'}) — human check required`,
        severity: 'warning',
      });
    }
  }

  return issues;
}

export function calculateOverallConfidence(
  fieldConfidences: FieldConfidence[],
  validationIssues: ValidationIssue[],
  verifiedFields: ReadonlySet<string> = new Set()
): ConfidenceLevel {
  const hasErrors = validationIssues.some((issue) => issue.severity === 'error');
  if (hasErrors) {
    return 'low';
  }

  const effective = fieldConfidences.map((fc) =>
    verifiedFields.has(fc.field)
      ? { ...fc, confidence: 'high' as ConfidenceLevel }
      : fc
  );

  if (effective.length === 0) return 'low';

  // Any critical field still low confidence -> overall low
  const criticalLow = effective.some(
    (fc) => CRITICAL_FIELDS.has(fc.field) && fc.confidence === 'low'
  );
  if (criticalLow) {
    return 'low';
  }

  const lowCount = effective.filter((f) => f.confidence === 'low').length;
  const highCount = effective.filter((f) => f.confidence === 'high').length;

  if (lowCount / effective.length > 0.25) {
    return 'low';
  }

  // Any critical field medium confidence -> at most medium
  const criticalNotHigh = effective.some(
    (fc) => CRITICAL_FIELDS.has(fc.field) && fc.confidence !== 'high'
  );
  if (criticalNotHigh) {
    return 'medium';
  }

  const hasWarnings = validationIssues.some(
    (issue) => issue.severity === 'warning'
  );
  if (highCount / effective.length >= 0.7 && !hasWarnings) {
    return 'high';
  }

  return 'medium';
}

export function determineApprovalDecision(
  overallConfidence: ConfidenceLevel,
  validationIssues: ValidationIssue[],
  duplicateMatches: DuplicateMatch[],
  isInvoice: boolean
): ApprovalDecision {
  if (!isInvoice) return 'do_not_approve';
  if (duplicateMatches.some((d) => d.severity === 'error')) {
    return 'do_not_approve';
  }
  if (validationIssues.some((v) => v.severity === 'error')) {
    return 'do_not_approve';
  }
  if (overallConfidence === 'low') {
    return 'do_not_approve';
  }
  if (
    overallConfidence === 'high' &&
    validationIssues.length === 0 &&
    duplicateMatches.length === 0
  ) {
    return 'safe_to_approve';
  }
  return 'needs_review';
}

export function getConfidenceBadgeColor(confidence: ConfidenceLevel): string {
  switch (confidence) {
    case 'high':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'medium':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'low':
      return 'bg-red-100 text-red-900 border-red-300';
  }
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildInvoiceCsv(data: InvoiceData): string {
  const currencyCode = normalizeCurrencyCode(data.currency);
  const rows: (string | number)[][] = [
    ['Field', 'Value'],
    ['Vendor Name', data.vendorName],
    ['Vendor Address', data.vendorAddress],
    ['Vendor VAT Number', data.vendorVatNumber],
    ['Invoice Number', data.invoiceNumber],
    ['Invoice Date', data.invoiceDate],
    ['Due Date', data.dueDate],
    ['PO Number', data.purchaseOrderNumber],
    ['Payment Terms', data.paymentTerms],
    ['Currency', currencyCode],
    ['Subtotal', data.subtotal.toFixed(2)],
    ['VAT Rate (%)', data.vatRate.toString()],
    ['VAT Amount', data.vatAmount.toFixed(2)],
    ['Total', data.total.toFixed(2)],
    [],
    ['Line Items'],
    ['Description', 'Quantity', 'Unit Price', 'Amount'],
    ...data.lineItems.map((item) => [
      item.description,
      item.quantity !== null ? item.quantity.toString() : '',
      item.unitPrice !== null ? item.unitPrice.toFixed(2) : '',
      item.amount.toFixed(2),
    ]),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
