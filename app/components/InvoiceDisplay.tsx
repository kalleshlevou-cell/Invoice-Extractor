'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ConfidenceLevel,
  DuplicateMatch,
  ExtractionResult,
  InvoiceData,
  LedgerEntry,
  LineItem,
  ValidationIssue,
} from '../types';
import {
  buildInvoiceCsv,
  calculateOverallConfidence,
  determineApprovalDecision,
  formatCurrency,
  getConfidenceBadgeColor,
  validateInvoiceData,
} from '../lib/validation';
import { findDuplicateMatches } from '../lib/ledger';

interface InvoiceDisplayProps {
  result: ExtractionResult;
  previewImages: string[];
  fileName: string;
  fileHash: string;
  totalPages: number;
  truncatedPages: boolean;
  ledger: LedgerEntry[];
  onRecordLedger: (
    data: InvoiceData,
    decision: 'approved' | 'flagged',
    notes?: string
  ) => void;
}

function ConfidenceBadge({
  level,
  verified,
}: {
  level: ConfidenceLevel;
  verified?: boolean;
}) {
  if (verified) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border bg-blue-100 text-blue-900 border-blue-300">
        <svg
          className="w-3 h-3 mr-1"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
        Verified
      </span>
    );
  }

  const colorClass = getConfidenceBadgeColor(level);
  const label = level.charAt(0).toUpperCase() + level.slice(1);

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${colorClass}`}
    >
      {level === 'high' && (
        <svg
          className="w-3 h-3 mr-1"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
      )}
      {level === 'medium' && (
        <svg
          className="w-3 h-3 mr-1"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
      )}
      {level === 'low' && (
        <svg
          className="w-3 h-3 mr-1"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clipRule="evenodd"
          />
        </svg>
      )}
      {label}
    </span>
  );
}

interface EditableFieldProps {
  fieldKey: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onConfirm: () => void;
  confidence: ConfidenceLevel;
  reason?: string;
  verified: boolean;
  issues: ValidationIssue[];
  type?: 'text' | 'number';
  step?: string;
  hint?: string;
}

function EditableField({
  fieldKey,
  label,
  value,
  onChange,
  onConfirm,
  confidence,
  reason,
  verified,
  issues,
  type = 'text',
  step,
  hint,
}: EditableFieldProps) {
  const inputId = useId();
  const helpId = useId();
  const fieldIssues = issues.filter((i) => i.field === fieldKey);
  const hasError = fieldIssues.some((i) => i.severity === 'error');
  const hasWarning = fieldIssues.some((i) => i.severity === 'warning');

  const rowBg = verified
    ? 'bg-blue-50/40'
    : hasError || confidence === 'low'
      ? 'bg-red-50/70'
      : hasWarning || confidence === 'medium'
        ? 'bg-amber-50/70'
        : 'bg-white';

  const showReason = !verified && confidence !== 'high' && reason;

  return (
    <div
      className={`py-3 px-4 border-b border-slate-100 last:border-b-0 ${rowBg}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-wide text-slate-600"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          <ConfidenceBadge level={confidence} verified={verified} />
          {!verified && confidence !== 'high' && (
            <button
              type="button"
              onClick={onConfirm}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 underline"
            >
              Confirm value
            </button>
          )}
        </div>
      </div>

      <input
        id={inputId}
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={hasError ? 'true' : 'false'}
        aria-describedby={
          fieldIssues.length > 0 || showReason || hint ? helpId : undefined
        }
        className={`w-full rounded-md border px-3 py-1.5 text-sm text-slate-900 bg-white ${
          hasError
            ? 'border-red-500'
            : hasWarning
              ? 'border-amber-500'
              : 'border-slate-300'
        }`}
      />

      {(fieldIssues.length > 0 || showReason || hint) && (
        <div id={helpId} className="mt-1.5 space-y-1 text-xs">
          {showReason && (
            <p className="text-slate-600">
              <span className="font-medium">AI note:</span> {reason}
            </p>
          )}
          {hint && !showReason && <p className="text-slate-500">{hint}</p>}
          {fieldIssues.map((issue, idx) => (
            <p
              key={idx}
              className={
                issue.severity === 'error'
                  ? 'text-red-800 font-medium'
                  : 'text-amber-900 font-medium'
              }
            >
              {issue.severity === 'error' ? '✗ ' : '⚠ '}
              {issue.issue}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function InvoiceDisplay({
  result,
  previewImages,
  fileName,
  fileHash,
  totalPages,
  truncatedPages,
  ledger,
  onRecordLedger,
}: InvoiceDisplayProps) {
  const [editableData, setEditableData] = useState<InvoiceData>(result.data);
  const [verifiedFields, setVerifiedFields] = useState<Set<string>>(
    () => new Set()
  );
  const [activePage, setActivePage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [recordedDecision, setRecordedDecision] = useState<
    'approved' | 'flagged' | null
  >(null);
  const [overrideNote, setOverrideNote] = useState('');
  const [showOverrideDialog, setShowOverrideDialog] = useState(false);

  const overrideDialogRef = useRef<HTMLDialogElement>(null);
  const lineItemsHeadingId = useId();
  const overrideDialogTitleId = useId();
  const overrideNoteId = useId();

  useEffect(() => {
    const dlg = overrideDialogRef.current;
    if (!dlg) return;
    if (showOverrideDialog && !dlg.open) {
      dlg.showModal();
    } else if (!showOverrideDialog && dlg.open) {
      dlg.close();
    }
  }, [showOverrideDialog]);

  const liveIssues = useMemo(
    () =>
      validateInvoiceData(editableData, result.fieldConfidences, verifiedFields),
    [editableData, result.fieldConfidences, verifiedFields]
  );

  const liveDuplicates: DuplicateMatch[] = useMemo(
    () => findDuplicateMatches(editableData, fileHash, ledger),
    [editableData, fileHash, ledger]
  );

  const liveConfidence = useMemo(
    () =>
      calculateOverallConfidence(
        result.fieldConfidences,
        liveIssues,
        verifiedFields
      ),
    [result.fieldConfidences, liveIssues, verifiedFields]
  );

  const liveDecision = useMemo(
    () =>
      determineApprovalDecision(
        liveConfidence,
        liveIssues,
        liveDuplicates,
        result.isInvoice
      ),
    [liveConfidence, liveIssues, liveDuplicates, result.isInvoice]
  );

  const getFieldMeta = (fieldName: string) => {
    const fc = result.fieldConfidences.find((f) => f.field === fieldName);
    return {
      confidence: fc?.confidence || ('medium' as ConfidenceLevel),
      reason: fc?.reason || '',
      verified: verifiedFields.has(fieldName),
    };
  };

  const updateTextField = (field: keyof InvoiceData, value: string) => {
    setEditableData((prev) => ({ ...prev, [field]: value }));
    setVerifiedFields((prev) => new Set(prev).add(field));
  };

  const updateNumberField = (
    field: 'subtotal' | 'vatRate' | 'vatAmount' | 'total',
    raw: string
  ) => {
    const num = raw === '' ? 0 : parseFloat(raw);
    setEditableData((prev) => ({
      ...prev,
      [field]: Number.isFinite(num) ? num : 0,
    }));
    setVerifiedFields((prev) => new Set(prev).add(field));
  };

  const markFieldVerified = (field: string) => {
    setVerifiedFields((prev) => new Set(prev).add(field));
    setStatusMessage(`Marked ${field} as verified.`);
  };

  const updateLineItem = (
    index: number,
    patch: Partial<LineItem>
  ) => {
    setEditableData((prev) => {
      const next = prev.lineItems.map((item, idx) =>
        idx === index ? { ...item, ...patch, confidence: 'high' as const } : item
      );
      return { ...prev, lineItems: next };
    });
    setVerifiedFields((prev) => new Set(prev).add('lineItems'));
  };

  const addLineItem = () => {
    setEditableData((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        {
          description: '',
          quantity: 1,
          unitPrice: 0,
          amount: 0,
          confidence: 'high',
        },
      ],
    }));
    setVerifiedFields((prev) => new Set(prev).add('lineItems'));
  };

  const removeLineItem = (index: number) => {
    setEditableData((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, idx) => idx !== index),
    }));
    setVerifiedFields((prev) => new Set(prev).add('lineItems'));
  };

  const handleExportJson = () => {
    const exportData = {
      exportedAt: new Date().toISOString(),
      sourceFile: fileName,
      fileSha256: fileHash,
      approvalDecision: liveDecision,
      overallConfidence: liveConfidence,
      verifiedFields: Array.from(verifiedFields),
      duplicateMatches: liveDuplicates,
      validationIssues: liveIssues,
      data: editableData,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${editableData.invoiceNumber || 'unknown'}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('Exported JSON file.');
  };

  const handleExportCsv = () => {
    const csv = buildInvoiceCsv(editableData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${editableData.invoiceNumber || 'unknown'}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('Exported CSV file.');
  };

  const handleApproveClick = () => {
    const needsOverride =
      liveDecision === 'do_not_approve' || liveDuplicates.length > 0;
    if (needsOverride) {
      setShowOverrideDialog(true);
      return;
    }
    onRecordLedger(editableData, 'approved');
    setRecordedDecision('approved');
    setStatusMessage(
      `Invoice ${editableData.invoiceNumber} approved and recorded in ledger.`
    );
  };

  const handleConfirmOverride = (e: React.FormEvent) => {
    e.preventDefault();
    onRecordLedger(
      editableData,
      'approved',
      overrideNote.trim() || 'Supervisor override approved'
    );
    setRecordedDecision('approved');
    setShowOverrideDialog(false);
    setOverrideNote('');
    setStatusMessage(
      `Invoice ${editableData.invoiceNumber} recorded in ledger with override note.`
    );
  };

  const handleFlagClick = () => {
    onRecordLedger(
      editableData,
      'flagged',
      'Flagged by clerk for manual/supervisor review'
    );
    setRecordedDecision('flagged');
    setStatusMessage(
      `Invoice ${editableData.invoiceNumber || 'draft'} flagged for supervisor review.`
    );
  };

  const errorCount = liveIssues.filter((i) => i.severity === 'error').length;
  const warningCount = liveIssues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite" className="visually-hidden">
        {statusMessage}
      </div>

      {!result.isInvoice && (
        <div
          role="alert"
          className="rounded-xl p-4 border border-red-300 bg-red-50 text-red-950"
        >
          <p className="font-semibold text-sm">
            ✗ Non-invoice or illegible document detected
          </p>
          <p className="text-sm mt-1">
            {result.documentNotes ||
              'The uploaded document does not appear to be a valid supplier invoice.'}
          </p>
        </div>
      )}

      {/* Traffic-Light Clerk Decision Banner */}
      <section
        aria-label="Approval readiness summary"
        className={`rounded-xl p-5 border shadow-sm ${
          liveDecision === 'safe_to_approve'
            ? 'bg-emerald-50 border-emerald-300'
            : liveDecision === 'needs_review'
              ? 'bg-amber-50 border-amber-300'
              : 'bg-red-50 border-red-300'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-base font-bold ${
                  liveDecision === 'safe_to_approve'
                    ? 'text-emerald-900'
                    : liveDecision === 'needs_review'
                      ? 'text-amber-900'
                      : 'text-red-900'
                }`}
              >
                {liveDecision === 'safe_to_approve' &&
                  '✓ Safe to Approve — High confidence & all checks passed'}
                {liveDecision === 'needs_review' &&
                  '⚠ Needs Human Look — Review amber fields or warnings'}
                {liveDecision === 'do_not_approve' &&
                  '✗ Do Not Approve — Resolve errors, duplicate alert, or low-confidence fields'}
              </h3>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-white/80 text-slate-700 border border-slate-200">
                {(result.processingMs / 1000).toFixed(1)}s • {result.pageCount}{' '}
                page{result.pageCount === 1 ? '' : 's'}
              </span>
            </div>
            <p
              className={`text-sm mt-1 ${
                liveDecision === 'safe_to_approve'
                  ? 'text-emerald-800'
                  : liveDecision === 'needs_review'
                    ? 'text-amber-900'
                    : 'text-red-900'
              }`}
            >
              {liveDuplicates.length > 0 &&
                `${liveDuplicates.length} duplicate match${liveDuplicates.length === 1 ? '' : 'es'} detected. `}
              {errorCount > 0 &&
                `${errorCount} validation error${errorCount === 1 ? '' : 's'}. `}
              {warningCount > 0 &&
                `${warningCount} warning${warningCount === 1 ? '' : 's'}. `}
              {liveDuplicates.length === 0 &&
                errorCount === 0 &&
                warningCount === 0 &&
                'Arithmetic, UK dates, and duplicate checks all passed.'}
            </p>
            {recordedDecision && (
              <p className="mt-2 text-xs font-semibold text-blue-900 bg-blue-100 inline-block px-2.5 py-1 rounded-md border border-blue-200">
                {recordedDecision === 'approved'
                  ? 'Recorded in Paid/Approved Ledger'
                  : 'Recorded as Flagged for Supervisor Review'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApproveClick}
              disabled={recordedDecision === 'approved'}
              className="min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {recordedDecision === 'approved'
                ? '✓ Approved in Ledger'
                : 'Approve & Record'}
            </button>
            <button
              type="button"
              onClick={handleFlagClick}
              disabled={recordedDecision !== null}
              className="min-h-[40px] px-3.5 py-2 text-sm font-medium text-amber-950 bg-amber-100 border border-amber-300 hover:bg-amber-200 disabled:opacity-50 rounded-lg transition-colors"
            >
              Flag for Review
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[40px] px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
            >
              Export JSON
            </button>
          </div>
        </div>
      </section>

      {/* Duplicate Payment Guard Banner */}
      <section
        aria-label="Duplicate invoice check"
        className={`rounded-xl p-4 border ${
          liveDuplicates.length > 0
            ? 'bg-red-50 border-red-300'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 text-sm font-bold ${
              liveDuplicates.length > 0 ? 'text-red-800' : 'text-emerald-800'
            }`}
          >
            {liveDuplicates.length > 0 ? '✗ DUPLICATE GUARD:' : '✓ DUPLICATE GUARD:'}
          </span>
          <div className="text-sm flex-1">
            {liveDuplicates.length === 0 ? (
              <p className="text-slate-700">
                No match found across {ledger.length} recorded invoice
                {ledger.length === 1 ? '' : 's'} (checked vendor + invoice number and file SHA-256).
              </p>
            ) : (
              <ul className="space-y-1.5 text-red-900 font-medium">
                {liveDuplicates.map((dup, idx) => (
                  <li key={idx}>{dup.message}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Validation Issues Summary */}
      {liveIssues.length > 0 && (
        <section
          aria-labelledby="validation-summary-heading"
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
            <h3
              id="validation-summary-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Validation Checks ({liveIssues.length} item
              {liveIssues.length === 1 ? '' : 's'} to check)
            </h3>
          </div>
          <ul className="divide-y divide-slate-100">
            {liveIssues.map((issue, index) => (
              <li
                key={index}
                className={`flex items-start gap-3 px-4 py-2.5 text-sm ${
                  issue.severity === 'error' ? 'bg-red-50' : 'bg-amber-50'
                }`}
              >
                <span
                  className={`flex-shrink-0 font-semibold ${
                    issue.severity === 'error'
                      ? 'text-red-800'
                      : 'text-amber-900'
                  }`}
                >
                  {issue.severity === 'error' ? '✗ Error' : '⚠ Warning'}
                </span>
                <span className="text-slate-800">
                  <span className="font-semibold">{issue.field}:</span>{' '}
                  {issue.issue}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Side-by-side Original Document vs Editable Extracted Data */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left: Original Document Viewer */}
        <section
          aria-labelledby="original-doc-heading"
          className="bg-white rounded-xl border border-slate-200 shadow-sm xl:sticky xl:top-4"
        >
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="original-doc-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Original Document ({fileName})
              </h3>
              {truncatedPages && (
                <p className="text-xs text-amber-800 mt-0.5">
                  Showing first {previewImages.length} of {totalPages} PDF pages
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {previewImages.length > 1 && (
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    disabled={activePage === 0}
                    onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                    className="px-2 py-1 border border-slate-300 rounded bg-white disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="text-slate-700 font-medium px-1">
                    Page {activePage + 1} / {previewImages.length}
                  </span>
                  <button
                    type="button"
                    disabled={activePage >= previewImages.length - 1}
                    onClick={() =>
                      setActivePage((p) =>
                        Math.min(previewImages.length - 1, p + 1)
                      )
                    }
                    className="px-2 py-1 border border-slate-300 rounded bg-white disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
              <button
                type="button"
                aria-pressed={zoomed}
                onClick={() => setZoomed((z) => !z)}
                className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded bg-white hover:bg-slate-50"
              >
                {zoomed ? 'Fit Width' : 'Zoom 150%'}
              </button>
            </div>
          </div>

          <div className="p-4 overflow-auto max-h-[720px] bg-slate-100">
            {previewImages[activePage] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewImages[activePage]}
                alt={`Uploaded invoice ${fileName}, page ${activePage + 1} of ${previewImages.length}`}
                className={`mx-auto rounded border border-slate-300 bg-white shadow-sm ${
                  zoomed ? 'w-[150%] max-w-none' : 'w-full h-auto object-contain'
                }`}
              />
            ) : (
              <p className="text-sm text-slate-600 py-8 text-center">
                Preview unavailable for this document.
              </p>
            )}
          </div>
        </section>

        {/* Right: Editable Extracted Fields */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Vendor Information
              </h3>
              <span className="text-xs text-slate-500">
                Edit any field to verify &amp; re-validate
              </span>
            </div>
            <EditableField
              fieldKey="vendorName"
              label="Vendor Name"
              value={editableData.vendorName}
              onChange={(v) => updateTextField('vendorName', v)}
              onConfirm={() => markFieldVerified('vendorName')}
              issues={liveIssues}
              {...getFieldMeta('vendorName')}
            />
            <EditableField
              fieldKey="vendorAddress"
              label="Vendor Address"
              value={editableData.vendorAddress}
              onChange={(v) => updateTextField('vendorAddress', v)}
              onConfirm={() => markFieldVerified('vendorAddress')}
              issues={liveIssues}
              {...getFieldMeta('vendorAddress')}
            />
            <EditableField
              fieldKey="vendorVatNumber"
              label="Vendor VAT Number"
              value={editableData.vendorVatNumber}
              onChange={(v) => updateTextField('vendorVatNumber', v)}
              onConfirm={() => markFieldVerified('vendorVatNumber')}
              issues={liveIssues}
              {...getFieldMeta('vendorVatNumber')}
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                Invoice Metadata
              </h3>
            </div>
            <EditableField
              fieldKey="invoiceNumber"
              label="Invoice Number"
              value={editableData.invoiceNumber}
              onChange={(v) => updateTextField('invoiceNumber', v)}
              onConfirm={() => markFieldVerified('invoiceNumber')}
              issues={liveIssues}
              {...getFieldMeta('invoiceNumber')}
            />
            <EditableField
              fieldKey="invoiceDate"
              label="Invoice Date (DD/MM/YYYY)"
              value={editableData.invoiceDate}
              onChange={(v) => updateTextField('invoiceDate', v)}
              onConfirm={() => markFieldVerified('invoiceDate')}
              issues={liveIssues}
              {...getFieldMeta('invoiceDate')}
            />
            <EditableField
              fieldKey="dueDate"
              label="Due Date (DD/MM/YYYY)"
              value={editableData.dueDate}
              onChange={(v) => updateTextField('dueDate', v)}
              onConfirm={() => markFieldVerified('dueDate')}
              issues={liveIssues}
              {...getFieldMeta('dueDate')}
            />
            <EditableField
              fieldKey="purchaseOrderNumber"
              label="Purchase Order (PO) Number"
              value={editableData.purchaseOrderNumber}
              onChange={(v) => updateTextField('purchaseOrderNumber', v)}
              onConfirm={() => markFieldVerified('purchaseOrderNumber')}
              issues={liveIssues}
              {...getFieldMeta('purchaseOrderNumber')}
            />
            <EditableField
              fieldKey="paymentTerms"
              label="Payment Terms"
              value={editableData.paymentTerms}
              onChange={(v) => updateTextField('paymentTerms', v)}
              onConfirm={() => markFieldVerified('paymentTerms')}
              issues={liveIssues}
              {...getFieldMeta('paymentTerms')}
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                Financial Summary
              </h3>
            </div>
            <EditableField
              fieldKey="currency"
              label="Currency (ISO Code)"
              value={editableData.currency}
              onChange={(v) => updateTextField('currency', v.toUpperCase())}
              onConfirm={() => markFieldVerified('currency')}
              issues={liveIssues}
              {...getFieldMeta('currency')}
            />
            <EditableField
              fieldKey="subtotal"
              label={`Subtotal (${editableData.currency || 'GBP'})`}
              type="number"
              step="0.01"
              value={String(editableData.subtotal)}
              onChange={(v) => updateNumberField('subtotal', v)}
              onConfirm={() => markFieldVerified('subtotal')}
              issues={liveIssues}
              {...getFieldMeta('subtotal')}
            />
            <EditableField
              fieldKey="vatRate"
              label="VAT Rate (%)"
              type="number"
              step="0.1"
              value={String(editableData.vatRate)}
              onChange={(v) => updateNumberField('vatRate', v)}
              onConfirm={() => markFieldVerified('vatRate')}
              issues={liveIssues}
              {...getFieldMeta('vatRate')}
            />
            <EditableField
              fieldKey="vatAmount"
              label={`VAT Amount (${editableData.currency || 'GBP'})`}
              type="number"
              step="0.01"
              value={String(editableData.vatAmount)}
              onChange={(v) => updateNumberField('vatAmount', v)}
              onConfirm={() => markFieldVerified('vatAmount')}
              issues={liveIssues}
              {...getFieldMeta('vatAmount')}
            />
            <EditableField
              fieldKey="total"
              label={`Total (${editableData.currency || 'GBP'})`}
              type="number"
              step="0.01"
              value={String(editableData.total)}
              onChange={(v) => updateNumberField('total', v)}
              onConfirm={() => markFieldVerified('total')}
              issues={liveIssues}
              {...getFieldMeta('total')}
            />
          </div>
        </div>
      </div>

      {/* Editable Line Items Table */}
      <section
        aria-labelledby={lineItemsHeadingId}
        className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3
              id={lineItemsHeadingId}
              className="text-sm font-semibold text-slate-900"
            >
              Line Items ({editableData.lineItems.length})
            </h3>
            <ConfidenceBadge
              level={getFieldMeta('lineItems').confidence}
              verified={getFieldMeta('lineItems').verified}
            />
          </div>
          <button
            type="button"
            onClick={addLineItem}
            className="px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
          >
            + Add Line Item
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={lineItemsHeadingId}
          className="table-wrapper"
        >
          <table className="line-items-table text-sm">
            <caption className="visually-hidden">
              Editable invoice line items and confidence ratings
            </caption>
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th
                  scope="col"
                  className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase"
                >
                  Description
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600 uppercase w-24"
                >
                  Qty
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600 uppercase w-28"
                >
                  Unit Price
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600 uppercase w-28"
                >
                  Amount
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-28"
                >
                  Confidence
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600 uppercase w-20"
                >
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {editableData.lineItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-sm text-slate-500"
                  >
                    No line items extracted. Add a row above if needed.
                  </td>
                </tr>
              ) : (
                editableData.lineItems.map((item, index) => (
                  <tr
                    key={index}
                    className={
                      item.confidence === 'low'
                        ? 'bg-red-50/70'
                        : item.confidence === 'medium'
                          ? 'bg-amber-50/70'
                          : 'bg-white'
                    }
                  >
                    <td data-label="Description" className="px-3 py-2">
                      <label
                        htmlFor={`line-desc-${index}`}
                        className="visually-hidden"
                      >
                        Line item {index + 1} description
                      </label>
                      <input
                        id={`line-desc-${index}`}
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updateLineItem(index, { description: e.target.value })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900"
                      />
                    </td>
                    <td data-label="Qty" className="px-3 py-2">
                      <label
                        htmlFor={`line-qty-${index}`}
                        className="visually-hidden"
                      >
                        Line item {index + 1} quantity
                      </label>
                      <input
                        id={`line-qty-${index}`}
                        type="number"
                        step="0.01"
                        value={item.quantity ?? ''}
                        onChange={(e) =>
                          updateLineItem(index, {
                            quantity:
                              e.target.value === ''
                                ? null
                                : parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-right text-slate-900"
                      />
                    </td>
                    <td data-label="Unit Price" className="px-3 py-2">
                      <label
                        htmlFor={`line-unit-${index}`}
                        className="visually-hidden"
                      >
                        Line item {index + 1} unit price
                      </label>
                      <input
                        id={`line-unit-${index}`}
                        type="number"
                        step="0.01"
                        value={item.unitPrice ?? ''}
                        onChange={(e) =>
                          updateLineItem(index, {
                            unitPrice:
                              e.target.value === ''
                                ? null
                                : parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-right text-slate-900"
                      />
                    </td>
                    <td data-label="Amount" className="px-3 py-2">
                      <label
                        htmlFor={`line-amt-${index}`}
                        className="visually-hidden"
                      >
                        Line item {index + 1} amount
                      </label>
                      <input
                        id={`line-amt-${index}`}
                        type="number"
                        step="0.01"
                        value={item.amount}
                        onChange={(e) =>
                          updateLineItem(index, {
                            amount: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-right font-medium text-slate-900"
                      />
                    </td>
                    <td data-label="Confidence" className="px-3 py-2 text-center">
                      <ConfidenceBadge level={item.confidence} />
                    </td>
                    <td data-label="Action" className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeLineItem(index)}
                        aria-label={`Remove line item ${index + 1}`}
                        className="text-xs font-medium text-red-700 hover:text-red-900 underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200">
                <td
                  colSpan={3}
                  className="px-3 py-3 text-right font-semibold text-slate-700"
                >
                  Invoice Total ({editableData.currency || 'GBP'})
                </td>
                <td className="px-3 py-3 text-right font-bold text-slate-900">
                  {formatCurrency(editableData.total, editableData.currency)}
                </td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Confidence Key */}
      <section
        aria-label="Confidence indicator legend"
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-4"
      >
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2.5">
          Confidence &amp; Verification Key
        </h4>
        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <ConfidenceBadge level="high" />
            <span>90%+ certain, cleanly printed</span>
          </div>
          <div className="flex items-center gap-2">
            <ConfidenceBadge level="medium" />
            <span>60–89% certain, quick glance advised</span>
          </div>
          <div className="flex items-center gap-2">
            <ConfidenceBadge level="low" />
            <span>&lt;60% certain or missing, must check manually</span>
          </div>
          <div className="flex items-center gap-2">
            <ConfidenceBadge level="high" verified />
            <span>Edited or confirmed by clerk</span>
          </div>
        </div>
      </section>

      {/* Raw AI Response */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <button
          type="button"
          aria-expanded={showRaw}
          onClick={() => setShowRaw((s) => !s)}
          className="w-full px-4 py-3 text-left text-sm font-medium text-slate-700 hover:text-slate-950 flex items-center justify-between"
        >
          <span>Raw AI Structured Output (Audit / Debug)</span>
          <span>{showRaw ? 'Hide' : 'Show'}</span>
        </button>
        {showRaw && (
          <div className="border-t border-slate-200 p-4">
            <pre className="text-xs text-slate-700 overflow-x-auto whitespace-pre-wrap font-mono">
              {result.rawAiResponse}
            </pre>
          </div>
        )}
      </div>

      {/* Native Modal Dialog for Override Approval */}
      <dialog
        ref={overrideDialogRef}
        aria-labelledby={overrideDialogTitleId}
        onClose={() => setShowOverrideDialog(false)}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="council-dialog m-auto w-[min(480px,92vw)] rounded-xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900"
      >
        <form onSubmit={handleConfirmOverride} className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h2
              id={overrideDialogTitleId}
              className="text-base font-bold text-red-900"
            >
              Confirm Approval Override
            </h2>
            <button
              type="button"
              onClick={() => setShowOverrideDialog(false)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-slate-700">
            This invoice currently has unresolved errors, low-confidence critical fields, or a duplicate ledger match. Recording approval will log an override audit note.
          </p>
          <div>
            <label
              htmlFor={overrideNoteId}
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Audit / Override Reason
            </label>
            <input
              id={overrideNoteId}
              type="text"
              required
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              placeholder="e.g. Verified credit note / confirmed with supplier"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowOverrideDialog(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Cancel &amp; Review
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800"
            >
              Record Override Approval
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
