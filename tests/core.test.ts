import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInvoiceCsv,
  calculateOverallConfidence,
  determineApprovalDecision,
  validateInvoiceData,
} from '../app/lib/validation.ts';
import {
  findDuplicateMatches,
  normalizeInvoiceNumber,
  normalizeVendorName,
  parseLedgerCsvOrJson,
} from '../app/lib/ledger.ts';
import type { FieldConfidence, InvoiceData, LedgerEntry } from '../app/types.ts';

const REF_DATE = new Date(2026, 11, 4); // 04/12/2026

function makeValidInvoice(): InvoiceData {
  return {
    vendorName: 'Acme Office Supplies Ltd',
    vendorAddress: '123 Business Park, Manchester, M1 1AA',
    vendorVatNumber: 'GB 123 4567 89',
    invoiceNumber: 'INV-2026-00123',
    invoiceDate: '20/11/2026',
    dueDate: '20/12/2026',
    purchaseOrderNumber: 'PO-5678',
    lineItems: [
      {
        description: 'Executive Office Chairs',
        quantity: 5,
        unitPrice: 120,
        amount: 600,
        confidence: 'high',
      },
      {
        description: 'LED Desk Lamps',
        quantity: 10,
        unitPrice: 25.5,
        amount: 255,
        confidence: 'high',
      },
    ],
    subtotal: 855,
    vatRate: 20,
    vatAmount: 171,
    total: 1026,
    paymentTerms: 'Net 30 days',
    currency: 'GBP',
  };
}

function makeHighConfidences(): FieldConfidence[] {
  return [
    'vendorName',
    'vendorAddress',
    'vendorVatNumber',
    'invoiceNumber',
    'invoiceDate',
    'dueDate',
    'purchaseOrderNumber',
    'paymentTerms',
    'subtotal',
    'vatRate',
    'vatAmount',
    'total',
    'currency',
    'lineItems',
  ].map((field) => ({
    field,
    confidence: 'high' as const,
    reason: 'Clearly printed',
  }));
}

test('clean valid invoice passes all checks and is safe_to_approve', () => {
  const data = makeValidInvoice();
  const confs = makeHighConfidences();
  const issues = validateInvoiceData(data, confs, new Set(), REF_DATE);
  assert.equal(issues.length, 0);
  const overall = calculateOverallConfidence(confs, issues);
  assert.equal(overall, 'high');
  assert.equal(
    determineApprovalDecision(overall, issues, [], true),
    'safe_to_approve'
  );
});

test('catches arithmetic mismatch (subtotal + VAT != total)', () => {
  const data = makeValidInvoice();
  data.total = 1050;
  const issues = validateInvoiceData(data, makeHighConfidences(), new Set(), REF_DATE);
  assert.ok(issues.some((i) => i.field === 'total' && i.severity === 'error'));
  const overall = calculateOverallConfidence(makeHighConfidences(), issues);
  assert.equal(overall, 'low');
  assert.equal(
    determineApprovalDecision(overall, issues, [], true),
    'do_not_approve'
  );
});

test('catches VAT rate mismatch (20% of 500 = 100, printed 120)', () => {
  const data = makeValidInvoice();
  data.lineItems = [
    { description: 'Consultancy', quantity: 1, unitPrice: 500, amount: 500, confidence: 'high' },
  ];
  data.subtotal = 500;
  data.vatRate = 20;
  data.vatAmount = 120;
  data.total = 620;
  const issues = validateInvoiceData(data, makeHighConfidences(), new Set(), REF_DATE);
  assert.ok(issues.some((i) => i.field === 'vatAmount' && i.severity === 'warning'));
});

test('flags missing PO number and non-GBP currency as warnings', () => {
  const data = makeValidInvoice();
  data.purchaseOrderNumber = '';
  data.currency = 'EUR';
  const issues = validateInvoiceData(data, makeHighConfidences(), new Set(), REF_DATE);
  assert.ok(issues.some((i) => i.field === 'purchaseOrderNumber' && i.severity === 'warning'));
  assert.ok(issues.some((i) => i.field === 'currency' && i.severity === 'warning'));
  const overall = calculateOverallConfidence(makeHighConfidences(), issues);
  assert.equal(determineApprovalDecision(overall, issues, [], true), 'needs_review');
});

test('low confidence on critical field forces human review until clerk verifies', () => {
  const data = makeValidInvoice();
  const confs = makeHighConfidences().map((c) =>
    c.field === 'total'
      ? { ...c, confidence: 'low' as const, reason: 'Handwritten total unclear' }
      : c
  );
  const issuesBefore = validateInvoiceData(data, confs, new Set(), REF_DATE);
  const overallBefore = calculateOverallConfidence(confs, issuesBefore);
  assert.equal(overallBefore, 'low');
  assert.equal(
    determineApprovalDecision(overallBefore, issuesBefore, [], true),
    'do_not_approve'
  );

  // Clerk verifies total
  const verified = new Set(['total']);
  const issuesAfter = validateInvoiceData(data, confs, verified, REF_DATE);
  const overallAfter = calculateOverallConfidence(confs, issuesAfter, verified);
  assert.equal(overallAfter, 'high');
  assert.equal(
    determineApprovalDecision(overallAfter, issuesAfter, [], true),
    'safe_to_approve'
  );
});

test('duplicate detection catches vendor formatting variants and exact file hashes', () => {
  const ledger: LedgerEntry[] = [
    {
      id: '1',
      vendorName: 'Acme Office Supplies Limited',
      invoiceNumber: 'INV 2026 00123',
      invoiceDate: '20/11/2026',
      total: 1026,
      currency: 'GBP',
      fileHash: 'abc123',
      recordedAt: '2026-11-21T10:00:00.000Z',
      decision: 'approved',
    },
  ];

  assert.equal(normalizeVendorName('Acme Office Supplies Ltd.'), 'acme office supplies');
  assert.equal(normalizeInvoiceNumber('INV-2026-00123'), '202600123');

  const data = makeValidInvoice();
  const byVendorAndInv = findDuplicateMatches(data, 'different-hash', ledger);
  assert.equal(byVendorAndInv.length, 1);
  assert.equal(byVendorAndInv[0].matchType, 'vendor_and_invoice');
  assert.equal(byVendorAndInv[0].severity, 'error');

  const byFileHash = findDuplicateMatches(
    { vendorName: 'Other', invoiceNumber: 'OTHER-1', total: 10 },
    'abc123',
    ledger
  );
  assert.equal(byFileHash.length, 1);
  assert.equal(byFileHash[0].matchType, 'exact_file');
});

test('CSV export properly escapes quotes and formats currency codes', () => {
  const data = makeValidInvoice();
  data.currency = 'EUR';
  data.lineItems[0].description = 'Chair "Deluxe" 24"';
  const csv = buildInvoiceCsv(data);
  assert.ok(csv.includes('"Currency","EUR"'));
  assert.ok(csv.includes('"Chair ""Deluxe"" 24"""'));
});

test('parseLedgerCsvOrJson parses CSV payment history', () => {
  const csv = [
    'Vendor Name,Invoice Number,Invoice Date,Total,Currency',
    '"Acme Office Supplies Ltd","INV-2024-001","10/01/2024","£550.00","GBP"',
  ].join('\n');
  const parsed = parseLedgerCsvOrJson(csv);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].vendorName, 'Acme Office Supplies Ltd');
  assert.equal(parsed[0].total, 550);
});
