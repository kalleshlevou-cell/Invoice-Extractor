'use client';

import { useId, useRef, useState } from 'react';

export interface SampleOption {
  id: string;
  label: string;
  description: string;
  path: string;
  filename: string;
  mimeType: string;
}

export const SAMPLE_INVOICES: SampleOption[] = [
  {
    id: 'clean-pdf',
    label: 'Clean PDF Invoice',
    description: 'Acme Office Supplies (digital PDF, expected Safe to Approve)',
    path: '/samples/01-clean-acme.pdf',
    filename: '01-clean-acme.pdf',
    mimeType: 'application/pdf',
  },
  {
    id: 'messy-scan',
    label: 'Skewed & Glare Scan',
    description: 'Northwest Electrical (rotated 300 DPI scan simulation)',
    path: '/samples/02-scanned-skewed-nwe.png',
    filename: '02-scanned-skewed-nwe.png',
    mimeType: 'image/png',
  },
  {
    id: 'math-error',
    label: 'VAT Math Error PDF',
    description: 'Deliberate £120 vs £100 VAT mismatch + missing PO',
    path: '/samples/05-math-vat-error.pdf',
    filename: '05-math-vat-error.pdf',
    mimeType: 'application/pdf',
  },
];

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  disabled?: boolean;
}

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|gif|webp|pdf)$/i;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

export default function FileUpload({
  onFileSelect,
  disabled = false,
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  const handleFile = (file: File) => {
    setValidationError(null);

    const hasValidMime = file.type ? ALLOWED_TYPES.has(file.type.toLowerCase()) : false;
    const hasValidExt = ALLOWED_EXTENSIONS.test(file.name);

    if (!hasValidMime && !hasValidExt) {
      setValidationError(
        `Unsupported file "${file.name}". Please upload a PDF or image (JPEG, PNG, GIF, WebP).`
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setValidationError(
        `File "${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum supported size is 15 MB.`
      );
      return;
    }

    onFileSelect(file);
  };

  const handleSampleClick = async (sample: SampleOption) => {
    setValidationError(null);
    setLoadingSampleId(sample.id);
    try {
      const response = await fetch(sample.path);
      if (!response.ok) {
        throw new Error(`Could not load sample file (${response.status})`);
      }
      const blob = await response.blob();
      const file = new File([blob], sample.filename, { type: sample.mimeType });
      onFileSelect(file);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to load sample invoice'
      );
    } finally {
      setLoadingSampleId(null);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
          dragActive
            ? 'border-blue-600 bg-blue-50'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <label htmlFor={inputId} className="visually-hidden">
          Upload invoice PDF or image
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          className="visually-hidden"
          accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,.pdf"
          aria-describedby={validationError ? errorId : undefined}
          onChange={handleChange}
          disabled={disabled}
        />

        <div className="space-y-4">
          <div className="mx-auto w-14 h-14 text-slate-400" aria-hidden="true">
            <svg
              className="w-full h-full"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.75}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Upload supplier invoice
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Drag and drop a PDF or scanned image here, or choose a file from your computer
            </p>
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-semibold rounded-lg shadow-sm text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            Choose Invoice File
          </button>

          <p className="text-xs text-slate-500">
            Supports multi-page PDF (up to 5 pages), JPEG, PNG, WebP, GIF • Max 15 MB
          </p>
        </div>
      </div>

      {validationError && (
        <div
          id={errorId}
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900"
        >
          <p className="font-semibold">File could not be accepted</p>
          <p className="mt-1">{validationError}</p>
        </div>
      )}

      <section
        aria-labelledby="quick-samples-heading"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
      >
        <h3
          id="quick-samples-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Try with sample council invoices
        </h3>
        <p className="text-xs text-slate-600 mt-1">
          Test extraction, confidence flags, arithmetic checks, and duplicate detection immediately.
        </p>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SAMPLE_INVOICES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled || loadingSampleId !== null}
              onClick={() => handleSampleClick(sample)}
              className="text-left p-3 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-colors disabled:opacity-50"
            >
              <span className="block text-sm font-medium text-blue-800">
                {loadingSampleId === sample.id ? 'Loading…' : sample.label}
              </span>
              <span className="block text-xs text-slate-600 mt-1">
                {sample.description}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="how-it-works-heading"
        className="p-5 bg-slate-100 border border-slate-200 rounded-xl"
      >
        <h3
          id="how-it-works-heading"
          className="text-sm font-semibold text-slate-900"
        >
          What the verification checks cover
        </h3>
        <ul className="mt-2 text-sm text-slate-700 space-y-1.5 list-disc list-inside">
          <li>
            <strong>Field confidence:</strong> Flags blurry, shadowed, or handwritten fields so clerks know where to look
          </li>
          <li>
            <strong>Arithmetic &amp; tax checks:</strong> Verifies line items, subtotal + tax = total, and standard VAT/GST rates (UK: 20%/5%/0%, India: 28%/18%/12%/5%/0%)
          </li>
          <li>
            <strong>Duplicate payment guard:</strong> Checks supplier + invoice number and file hash against the recorded ledger
          </li>
          <li>
            <strong>Inline correction &amp; export:</strong> Edit flagged values directly, re-validate live, and export clean CSV or JSON
          </li>
        </ul>
      </section>
    </div>
  );
}
