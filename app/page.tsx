'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ExtractionResult, InvoiceData, LedgerEntry } from './types';
import FileUpload from './components/FileUpload';
import InvoiceDisplay from './components/InvoiceDisplay';
import LedgerModal from './components/LedgerModal';
import SettingsModal, { type ProviderOverride } from './components/SettingsModal';
import { prepareDocumentForExtraction } from './lib/pdf';
import {
  computeFileSha256,
  getLedgerSnapshot,
  getServerLedgerSnapshot,
  resetLedgerToSeed,
  saveLedger,
  subscribeLedger,
} from './lib/ledger';

export default function Home() {
  const [extractionResult, setExtractionResult] =
    useState<ExtractionResult | null>(null);
  const [loadingStage, setLoadingStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [fileHash, setFileHash] = useState<string>('');
  const [totalPages, setTotalPages] = useState<number>(1);
  const [truncatedPages, setTruncatedPages] = useState<boolean>(false);

  const ledger = useSyncExternalStore(
    subscribeLedger,
    getLedgerSnapshot,
    getServerLedgerSnapshot
  );
  const [ledgerOpen, setLedgerOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [serverProvider, setServerProvider] = useState<string>('checking…');
  const [providerOverride, setProviderOverride] = useState<ProviderOverride>({
    provider: 'server',
    apiKey: '',
  });

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => {
        if (h?.checks?.activeProvider) {
          setServerProvider(h.checks.activeProvider);
        }
      })
      .catch(() => setServerProvider('unknown'));
  }, []);

  const handleFileUpload = async (file: File) => {
    setError(null);
    setExtractionResult(null);
    setFileName(file.name);

    try {
      setLoadingStage('Preparing document pages & checking file fingerprint…');
      const [prepared, sha256] = await Promise.all([
        prepareDocumentForExtraction(file),
        computeFileSha256(file),
      ]);

      setPreviewImages(prepared.previewDataUrls);
      setFileHash(sha256);
      setTotalPages(prepared.totalPages);
      setTruncatedPages(prepared.truncatedPages);

      setLoadingStage(
        `Extracting invoice fields with AI (${prepared.uploadFiles.length} page${prepared.uploadFiles.length === 1 ? '' : 's'})…`
      );

      const formData = new FormData();
      prepared.uploadFiles.forEach((pageFile) => {
        formData.append('files', pageFile);
      });
      formData.append('pageCount', String(prepared.totalPages));

      const headers: Record<string, string> = {};
      if (providerOverride.provider === 'gemini' && providerOverride.apiKey) {
        headers['x-ai-provider'] = 'gemini';
        headers['x-gemini-api-key'] = providerOverride.apiKey;
      } else if (
        providerOverride.provider === 'openai' &&
        providerOverride.apiKey
      ) {
        headers['x-ai-provider'] = 'openai';
        headers['x-openai-api-key'] = providerOverride.apiKey;
      }

      const response = await fetch('/api/extract', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        let errorMessage = 'Failed to extract invoice data';
        try {
          const errorData = await response.json();
          errorMessage = errorData.details
            ? `${errorData.error}: ${errorData.details}`
            : errorData.error || errorMessage;
        } catch {
          errorMessage = `Server error: ${response.status} ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const result: ExtractionResult = await response.json();
      setExtractionResult(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(message);
    } finally {
      setLoadingStage(null);
    }
  };

  const handleReset = () => {
    setExtractionResult(null);
    setPreviewImages([]);
    setFileName('');
    setFileHash('');
    setTotalPages(1);
    setTruncatedPages(false);
    setError(null);
  };

  const handleRecordLedger = (
    data: InvoiceData,
    decision: 'approved' | 'flagged',
    notes?: string
  ) => {
    const newEntry: LedgerEntry = {
      id: `inv-${Date.now()}`,
      vendorName: data.vendorName,
      invoiceNumber: data.invoiceNumber,
      invoiceDate: data.invoiceDate,
      total: data.total,
      currency: data.currency || 'GBP',
      fileHash: fileHash || undefined,
      recordedAt: new Date().toISOString(),
      decision,
      notes,
    };
    const next = [newEntry, ...ledger];
    saveLedger(next);
  };

  const handleDeleteLedgerEntry = (id: string) => {
    const next = ledger.filter((item) => item.id !== id);
    saveLedger(next);
  };

  const handleImportLedgerEntries = (imported: LedgerEntry[]) => {
    const next = [...imported, ...ledger];
    saveLedger(next);
  };

  const handleResetLedger = () => {
    resetLedgerToSeed();
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Council Invoice Verification Tool
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              AI-assisted extraction with confidence flags, arithmetic validation &amp; duplicate payment guard
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLedgerOpen(true)}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors"
            >
              Paid Ledger ({ledger.length})
            </button>
            {extractionResult && (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Process Another Invoice
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!extractionResult && !loadingStage && (
          <div className="max-w-2xl mx-auto">
            <FileUpload onFileSelect={handleFileUpload} />
            {error && (
              <div
                role="alert"
                className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl"
              >
                <p className="text-red-900 text-sm font-semibold">
                  Extraction Error
                </p>
                <p className="text-red-800 text-sm mt-1">{error}</p>
                {(error.toLowerCase().includes('quota') ||
                  error.toLowerCase().includes('429') ||
                  error.toLowerCase().includes('api key')) && (
                  <p className="mt-2 text-xs text-red-700">
                    Please contact your system administrator to resolve the API configuration.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {loadingStage && (
          <div
            role="status"
            aria-live="polite"
            className="max-w-lg mx-auto text-center py-14 px-6 bg-white border border-slate-200 rounded-xl shadow-sm"
          >
            <div
              className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-slate-200 border-t-blue-700"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {loadingStage}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              File: {fileName} • Usually completes in 5–15 seconds
            </p>
          </div>
        )}

        {extractionResult && (
          <div>
            <div className="mb-4 flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                Clerk Verification Workspace
              </h2>
              <p className="text-xs text-slate-600">
                Review any amber or red items alongside the source document before approving.
              </p>
            </div>
            <InvoiceDisplay
              key={`${fileHash}-${extractionResult.processingMs}`}
              result={extractionResult}
              previewImages={previewImages}
              fileName={fileName}
              fileHash={fileHash}
              totalPages={totalPages}
              truncatedPages={truncatedPages}
              ledger={ledger}
              onRecordLedger={handleRecordLedger}
            />
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <span>
            Council Accounts Payable Prototype • Powered by OpenAI GPT-4o Structured Outputs
          </span>
          <span>
            Invoices are processed statelessly; ledger history is saved locally in your browser.
          </span>
        </div>
      </footer>

      <LedgerModal
        isOpen={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        entries={ledger}
        onDeleteEntry={handleDeleteLedgerEntry}
        onImportEntries={handleImportLedgerEntries}
        onResetSeed={handleResetLedger}
      />

      <SettingsModal
        key={`${settingsOpen}-${providerOverride.provider}`}
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        currentOverride={providerOverride}
        onSave={setProviderOverride}
        serverProvider={serverProvider}
      />
    </div>
  );
}
