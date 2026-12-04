'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { LedgerEntry } from '../types';
import { formatCurrency } from '../lib/validation';
import { parseLedgerCsvOrJson } from '../lib/ledger';

interface LedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: LedgerEntry[];
  onDeleteEntry: (id: string) => void;
  onImportEntries: (entries: LedgerEntry[]) => void;
  onResetSeed: () => void;
}

export default function LedgerModal({
  isOpen,
  onClose,
  entries,
  onDeleteEntry,
  onImportEntries,
  onResetSeed,
}: LedgerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const titleId = useId();
  const searchId = useId();
  const importId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const filteredEntries = entries.filter((entry) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.vendorName.toLowerCase().includes(q) ||
      entry.invoiceNumber.toLowerCase().includes(q) ||
      entry.invoiceDate.toLowerCase().includes(q)
    );
  });

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    try {
      const parsed = parseLedgerCsvOrJson(importText);
      if (parsed.length === 0) {
        setImportError(
          'No valid records found. Paste JSON array or CSV with Vendor, Invoice Number, Date, Total columns.'
        );
        return;
      }
      onImportEntries(parsed);
      setImportText('');
      setShowImport(false);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Failed to parse ledger import'
      );
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="council-dialog m-auto w-[min(920px,94vw)] max-h-[88vh] rounded-xl border border-slate-200 bg-white p-0 shadow-2xl text-slate-900"
    >
      <div className="flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              Processed &amp; Paid Invoice Ledger ({entries.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Used to detect duplicate supplier invoices before approval. Stored locally in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
          >
            Close
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <search className="flex-1 min-w-[220px]">
              <label htmlFor={searchId} className="visually-hidden">
                Filter ledger by supplier or invoice number
              </label>
              <input
                id={searchId}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search supplier, invoice number, or date..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </search>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowImport((prev) => !prev)}
                aria-expanded={showImport}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                {showImport ? 'Hide Import' : 'Import Payment History'}
              </button>
              <button
                type="button"
                onClick={onResetSeed}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Reset Demo Ledger
              </button>
            </div>
          </div>

          {showImport && (
            <form
              onSubmit={handleImportSubmit}
              className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
            >
              <label
                htmlFor={importId}
                className="block text-xs font-semibold text-slate-800"
              >
                Paste CSV (Vendor, Invoice Number, Date, Total, Currency) or JSON array
              </label>
              <textarea
                id={importId}
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'Vendor Name,Invoice Number,Invoice Date,Total,Currency\nAcme Office Supplies Ltd,INV-2024-00123,15/01/2024,1026.00,GBP'}
                className="w-full rounded-md border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-900"
              />
              {importError && (
                <p role="alert" className="text-xs text-red-700 font-medium">
                  {importError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                >
                  Add Records to Ledger
                </button>
              </div>
            </form>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={titleId}
            className="table-wrapper border border-slate-200 rounded-lg"
          >
            <table className="line-items-table text-sm">
              <caption className="visually-hidden">
                Recorded council invoices checked for duplicate payments
              </caption>
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600">
                    Vendor
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600">
                    Invoice #
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600">
                    Date
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600">
                    Total
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right text-xs font-semibold text-slate-600">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-sm text-slate-500"
                    >
                      No matching ledger entries.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td data-label="Vendor" className="px-3 py-2.5 font-medium text-slate-900">
                        {entry.vendorName || '—'}
                      </td>
                      <td data-label="Invoice #" className="px-3 py-2.5 font-mono text-xs text-slate-800">
                        {entry.invoiceNumber || '—'}
                      </td>
                      <td data-label="Date" className="px-3 py-2.5 text-slate-700">
                        {entry.invoiceDate || '—'}
                      </td>
                      <td data-label="Total" className="px-3 py-2.5 text-right font-medium text-slate-900">
                        {formatCurrency(entry.total, entry.currency)}
                      </td>
                      <td data-label="Status" className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            entry.decision === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {entry.decision === 'approved' ? 'Approved' : 'Flagged'}
                        </span>
                      </td>
                      <td data-label="Action" className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Remove ${entry.invoiceNumber} from ledger`}
                          className="text-xs font-medium text-red-700 hover:text-red-900 underline"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </dialog>
  );
}
