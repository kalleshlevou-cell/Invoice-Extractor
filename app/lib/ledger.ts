import type { DuplicateMatch, InvoiceData, LedgerEntry } from '../types.ts';

const LEDGER_STORAGE_KEY = 'council_invoice_ledger_v1';

export const DEFAULT_SEED_LEDGER: LedgerEntry[] = [
  {
    id: 'seed-1',
    vendorName: 'Acme Office Supplies Ltd',
    invoiceNumber: 'INV-2024-00099',
    invoiceDate: '04/01/2024',
    total: 420.0,
    currency: 'GBP',
    recordedAt: '2024-01-08T10:15:00.000Z',
    decision: 'approved',
    notes: 'Seeded historical payment record (January stationery order)',
  },
  {
    id: 'seed-2',
    vendorName: 'Northwest Electrical Services',
    invoiceNumber: 'NWE-2024-0850',
    invoiceDate: '10/01/2024',
    total: 318.0,
    currency: 'GBP',
    recordedAt: '2024-01-12T14:40:00.000Z',
    decision: 'approved',
    notes: 'Seeded historical payment record (Town Hall lighting repair)',
  },
  {
    id: 'seed-3',
    vendorName: 'City Waste Management',
    invoiceNumber: 'CWM/2024/110',
    invoiceDate: '19/01/2024',
    total: 1890.0,
    currency: 'GBP',
    recordedAt: '2024-01-23T09:05:00.000Z',
    decision: 'approved',
    notes: 'Seeded historical payment record (January depot skip hire)',
  },
];

export function normalizeInvoiceNumber(invoiceNumber: string): string {
  return (invoiceNumber || '')
    .trim()
    .replace(/^(invoice|inv|no|#|:|\s)+/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

export function normalizeVendorName(vendorName: string): string {
  return (vendorName || '')
    .toLowerCase()
    .replace(/\b(limited|ltd|plc|llp|inc|corp|corporation|co)\b\.?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findDuplicateMatches(
  data: Pick<InvoiceData, 'vendorName' | 'invoiceNumber' | 'total'>,
  fileHash: string | null | undefined,
  ledger: LedgerEntry[]
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  const normInv = normalizeInvoiceNumber(data.invoiceNumber);
  const normVendor = normalizeVendorName(data.vendorName);

  for (const entry of ledger) {
    if (fileHash && entry.fileHash && entry.fileHash === fileHash) {
      matches.push({
        matchType: 'exact_file',
        severity: 'error',
        message: `Exact file already recorded in ledger as ${entry.invoiceNumber || 'unknown'} (${entry.vendorName}) on ${new Date(entry.recordedAt).toLocaleDateString('en-GB')}.`,
        existingEntry: entry,
      });
      continue;
    }

    const entryInv = normalizeInvoiceNumber(entry.invoiceNumber);
    const entryVendor = normalizeVendorName(entry.vendorName);

    if (normInv && entryInv && normInv === entryInv) {
      if (normVendor && entryVendor && normVendor === entryVendor) {
        matches.push({
          matchType: 'vendor_and_invoice',
          severity: 'error',
          message: `Duplicate invoice detected: "${entry.invoiceNumber}" from "${entry.vendorName}" (£${entry.total.toFixed(2)}) was already ${entry.decision} on ${new Date(entry.recordedAt).toLocaleDateString('en-GB')}.`,
          existingEntry: entry,
        });
      } else if (Math.abs(entry.total - data.total) <= 0.01) {
        matches.push({
          matchType: 'invoice_and_total',
          severity: 'warning',
          message: `Possible duplicate: invoice number "${entry.invoiceNumber}" with matching total (${entry.total.toFixed(2)}) already exists under "${entry.vendorName}".`,
          existingEntry: entry,
        });
      }
    }
  }

  return matches;
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

let cachedRaw: string | null = null;
let cachedParsed: LedgerEntry[] = DEFAULT_SEED_LEDGER;
const EMPTY_SERVER_LEDGER: LedgerEntry[] = [];
const ledgerListeners = new Set<() => void>();

function emitLedgerChange(): void {
  ledgerListeners.forEach((listener) => listener());
}

export function subscribeLedger(listener: () => void): () => void {
  ledgerListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LEDGER_STORAGE_KEY) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    ledgerListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getLedgerSnapshot(): LedgerEntry[] {
  if (typeof window === 'undefined') return EMPTY_SERVER_LEDGER;
  try {
    const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) {
      const seedJson = JSON.stringify(DEFAULT_SEED_LEDGER);
      window.localStorage.setItem(LEDGER_STORAGE_KEY, seedJson);
      cachedRaw = seedJson;
      cachedParsed = DEFAULT_SEED_LEDGER;
      return cachedParsed;
    }
    if (raw === cachedRaw) return cachedParsed;
    const parsed = JSON.parse(raw);
    cachedRaw = raw;
    cachedParsed = Array.isArray(parsed) ? parsed : DEFAULT_SEED_LEDGER;
    return cachedParsed;
  } catch {
    return DEFAULT_SEED_LEDGER;
  }
}

export function getServerLedgerSnapshot(): LedgerEntry[] {
  return EMPTY_SERVER_LEDGER;
}

export function loadLedger(): LedgerEntry[] {
  return getLedgerSnapshot();
}

export function saveLedger(entries: LedgerEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    const json = JSON.stringify(entries);
    window.localStorage.setItem(LEDGER_STORAGE_KEY, json);
    cachedRaw = json;
    cachedParsed = entries;
    emitLedgerChange();
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

export function resetLedgerToSeed(): LedgerEntry[] {
  saveLedger(DEFAULT_SEED_LEDGER);
  return DEFAULT_SEED_LEDGER;
}

export function parseLedgerCsvOrJson(text: string): LedgerEntry[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items
      .filter((item) => item && (item.invoiceNumber || item.vendorName))
      .map((item, idx) => ({
        id: String(item.id || `import-${Date.now()}-${idx}`),
        vendorName: String(item.vendorName || ''),
        invoiceNumber: String(item.invoiceNumber || ''),
        invoiceDate: String(item.invoiceDate || ''),
        total: Number(item.total) || 0,
        currency: String(item.currency || 'GBP'),
        fileHash: item.fileHash ? String(item.fileHash) : undefined,
        recordedAt: String(item.recordedAt || new Date().toISOString()),
        decision: item.decision === 'flagged' ? 'flagged' : 'approved',
        notes: item.notes ? String(item.notes) : 'Imported ledger record',
      }));
  }

  // Simple CSV import: expects header row with vendorName,invoiceNumber,invoiceDate,total,currency
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const vendorIdx = headers.findIndex((h) => h.includes('vendor'));
  const invIdx = headers.findIndex((h) => h.includes('invoice') && h.includes('num'));
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const totalIdx = headers.findIndex((h) => h.includes('total') || h.includes('amount'));
  const currIdx = headers.findIndex((h) => h.includes('curr'));

  const entries: LedgerEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const vendorName = vendorIdx >= 0 ? cols[vendorIdx] || '' : cols[0] || '';
    const invoiceNumber = invIdx >= 0 ? cols[invIdx] || '' : cols[1] || '';
    if (!vendorName && !invoiceNumber) continue;
    entries.push({
      id: `csv-${Date.now()}-${i}`,
      vendorName,
      invoiceNumber,
      invoiceDate: dateIdx >= 0 ? cols[dateIdx] || '' : '',
      total: totalIdx >= 0 ? parseFloat((cols[totalIdx] || '0').replace(/[^0-9.-]/g, '')) || 0 : 0,
      currency: currIdx >= 0 ? cols[currIdx] || 'GBP' : 'GBP',
      recordedAt: new Date().toISOString(),
      decision: 'approved',
      notes: 'Imported from CSV',
    });
  }
  return entries;
}
