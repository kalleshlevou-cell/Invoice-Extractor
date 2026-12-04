import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { z } from 'zod';
import type {
  ExtractionResult,
  FieldConfidence,
  InvoiceData,
} from '@/app/types';
import {
  calculateOverallConfidence,
  determineApprovalDecision,
  normalizeCurrencyCode,
  validateInvoiceData,
} from '@/app/lib/validation';

const ConfidenceEnum = z.enum(['high', 'medium', 'low']);

const LineItemSchema = z.object({
  description: z.string(),
  quantity: z.number().nullable(),
  unitPrice: z.number().nullable(),
  amount: z.number(),
  confidence: ConfidenceEnum,
});

const InvoiceDataSchema = z.object({
  vendorName: z.string(),
  vendorAddress: z.string(),
  vendorVatNumber: z.string(),
  invoiceNumber: z.string(),
  invoiceDate: z.string(),
  dueDate: z.string(),
  purchaseOrderNumber: z.string(),
  lineItems: z.array(LineItemSchema),
  subtotal: z.number(),
  vatRate: z.number(),
  vatAmount: z.number(),
  total: z.number(),
  paymentTerms: z.string(),
  currency: z.string(),
});

const FieldConfidenceSchema = z.object({
  field: z.enum([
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
  ]),
  confidence: ConfidenceEnum,
  reason: z.string(),
});

const ExtractionResponseSchema = z.object({
  isInvoice: z.boolean(),
  documentNotes: z.string(),
  data: InvoiceDataSchema,
  fieldConfidences: z.array(FieldConfidenceSchema),
});

const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    isInvoice: { type: Type.BOOLEAN },
    documentNotes: { type: Type.STRING },
    data: {
      type: Type.OBJECT,
      properties: {
        vendorName: { type: Type.STRING },
        vendorAddress: { type: Type.STRING },
        vendorVatNumber: { type: Type.STRING },
        invoiceNumber: { type: Type.STRING },
        invoiceDate: { type: Type.STRING },
        dueDate: { type: Type.STRING },
        purchaseOrderNumber: { type: Type.STRING },
        lineItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              quantity: { type: Type.NUMBER, nullable: true },
              unitPrice: { type: Type.NUMBER, nullable: true },
              amount: { type: Type.NUMBER },
              confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
            },
            required: ['description', 'quantity', 'unitPrice', 'amount', 'confidence'],
          },
        },
        subtotal: { type: Type.NUMBER },
        vatRate: { type: Type.NUMBER },
        vatAmount: { type: Type.NUMBER },
        total: { type: Type.NUMBER },
        paymentTerms: { type: Type.STRING },
        currency: { type: Type.STRING },
      },
      required: [
        'vendorName',
        'vendorAddress',
        'vendorVatNumber',
        'invoiceNumber',
        'invoiceDate',
        'dueDate',
        'purchaseOrderNumber',
        'lineItems',
        'subtotal',
        'vatRate',
        'vatAmount',
        'total',
        'paymentTerms',
        'currency',
      ],
    },
    fieldConfidences: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: {
            type: Type.STRING,
            enum: [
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
            ],
          },
          confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          reason: { type: Type.STRING },
        },
        required: ['field', 'confidence', 'reason'],
      },
    },
  },
  required: ['isInvoice', 'documentNotes', 'data', 'fieldConfidences'],
};

const SYSTEM_INSTRUCTIONS = `You are an expert invoice verification and extraction assistant for an accounts payable team.
Extract structured invoice fields from all provided pages of the document.

Rules:
1. If the document is NOT an invoice or credit note (e.g. a random photo, blank page, or unreadable blur), set isInvoice to false and explain why in documentNotes.
2. Do NOT invent or guess missing values. If a field is missing or obscured (e.g. by glare, damage, or cropping), return "" for strings or 0 for numbers, and mark that field's confidence as "low" with a clear reason.
3. Preserve exact printed/written numbers — NEVER silently "correct" mathematical mistakes on the invoice! Extract the exact numbers shown on the invoice so our deterministic validation engine can catch supplier arithmetic errors.
4. Format dates in DD/MM/YYYY format when clearly legible. If ambiguous, still output DD/MM/YYYY and explain in reason.
5. Set currency to the 3-letter ISO code ("INR", "GBP", "EUR", "USD", etc.). Detect the currency from symbols: ₹ or Rs = INR, £ = GBP, € = EUR, $ = USD. If no currency symbol is visible, default to "INR".
6. Confidence calibration (be strictly conservative):
   - "high": >=90% certain; cleanly printed, unambiguous, fully visible.
   - "medium": 60-89% certain; slight skew, shadow, faint print, minor ambiguity, or inferred formatting.
   - "low": <60% certain; handwritten digits, glare/smudge/blur, missing, truncated, or conflicting values.
7. Include a confidence entry in fieldConfidences for every standard field (vendorName, vendorAddress, vendorVatNumber, invoiceNumber, invoiceDate, dueDate, purchaseOrderNumber, paymentTerms, subtotal, vatRate, vatAmount, total, currency, lineItems).
8. For multi-page invoices, combine all line items across pages in order and take the final invoice totals.
9. For Indian invoices with CGST + SGST or IGST, sum all tax components into vatAmount and set vatRate to the total combined tax rate (e.g. 9% CGST + 9% SGST = 18% vatRate).`;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
const MAX_FILES = 5;

interface EncodedUpload {
  filename: string;
  mimeType: string;
  base64: string;
}

async function extractWithGemini(
  apiKey: string,
  uploads: EncodedUpload[]
): Promise<{ parsed: z.infer<typeof ExtractionResponseSchema>; rawText: string }> {
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    {
      text: `Extract all invoice fields and calibrated confidence assessments from ${
        uploads.length === 1
          ? 'this document'
          : `these ${uploads.length} invoice pages`
      }.`,
    },
    ...uploads.map((u) => ({
      inlineData: {
        mimeType: u.mimeType,
        data: u.base64,
      },
    })),
  ];

  const response = await ai.models.generateContent({
    model,
    contents: parts,
    config: {
      systemInstruction: SYSTEM_INSTRUCTIONS,
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseJsonSchema: GEMINI_RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text || '';
  if (!rawText) {
    throw new Error('Gemini API returned an empty response');
  }
  const parsedJson = JSON.parse(rawText);
  const parsed = ExtractionResponseSchema.parse(parsedJson);
  return { parsed, rawText };
}

async function extractWithOpenAI(
  apiKey: string,
  uploads: EncodedUpload[]
): Promise<{ parsed: z.infer<typeof ExtractionResponseSchema>; rawText: string }> {
  const openai = new OpenAI({ apiKey, maxRetries: 0 });
  const model = process.env.OPENAI_MODEL || 'gpt-4o';

  const contentParts: Array<
    | { type: 'input_text'; text: string }
    | { type: 'input_image'; image_url: string; detail: 'high' }
    | {
        type: 'input_file';
        file_data: string;
        filename: string;
        detail: 'high';
      }
  > = [
    {
      type: 'input_text',
      text: `Extract all invoice fields and calibrated confidence assessments from ${
        uploads.length === 1
          ? 'this document'
          : `these ${uploads.length} invoice pages`
      }.`,
    },
  ];

  for (const u of uploads) {
    if (u.mimeType === 'application/pdf') {
      contentParts.push({
        type: 'input_file',
        file_data: `data:application/pdf;base64,${u.base64}`,
        filename: u.filename,
        detail: 'high',
      });
    } else {
      contentParts.push({
        type: 'input_image',
        image_url: `data:${u.mimeType};base64,${u.base64}`,
        detail: 'high',
      });
    }
  }

  const response = await openai.responses.parse({
    model,
    instructions: SYSTEM_INSTRUCTIONS,
    input: [
      {
        role: 'user',
        content: contentParts,
      },
    ],
    text: {
      format: zodTextFormat(ExtractionResponseSchema, 'invoice_extraction'),
    },
    temperature: 0.1,
    max_output_tokens: 4096,
  });

  if (!response.output_parsed) {
    throw new Error('OpenAI did not return structured invoice data');
  }
  return {
    parsed: response.output_parsed,
    rawText: response.output_text || JSON.stringify(response.output_parsed),
  };
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();

  try {
    const formData = await request.formData();
    const multiFiles = formData
      .getAll('files')
      .filter((item): item is File => item instanceof File && item.size > 0);
    const singleFile = formData.get('file');
    const files =
      multiFiles.length > 0
        ? multiFiles
        : singleFile instanceof File && singleFile.size > 0
          ? [singleFile]
          : [];

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'No invoice file provided' },
        { status: 400 }
      );
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Too many pages uploaded (max ${MAX_FILES} pages per invoice)` },
        { status: 400 }
      );
    }

    let totalBytes = 0;
    const uploads: EncodedUpload[] = [];

    for (const file of files) {
      totalBytes += file.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        return NextResponse.json(
          { error: 'Combined upload size exceeds 15MB limit' },
          { status: 400 }
        );
      }

      const rawMime = (file.type || 'image/png').toLowerCase();
      const isPdf =
        rawMime === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');

      if (!isPdf && !ALLOWED_IMAGE_TYPES.has(rawMime)) {
        return NextResponse.json(
          { error: `Unsupported file type: ${file.type || file.name}` },
          { status: 400 }
        );
      }

      const mimeType = isPdf
        ? 'application/pdf'
        : rawMime === 'image/jpg'
          ? 'image/jpeg'
          : rawMime;

      const buffer = Buffer.from(await file.arrayBuffer());
      uploads.push({
        filename: file.name || 'invoice',
        mimeType,
        base64: buffer.toString('base64'),
      });
    }

    const headerProvider = (request.headers.get('x-ai-provider') || '').toLowerCase();
    const headerGeminiKey = request.headers.get('x-gemini-api-key')?.trim();
    const headerOpenAIKey = request.headers.get('x-openai-api-key')?.trim();
    const geminiKey =
      headerGeminiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY;
    const openaiKey = headerOpenAIKey || process.env.OPENAI_API_KEY;
    const preferredProvider =
      headerProvider || (process.env.AI_PROVIDER || '').toLowerCase();

    let extraction: {
      parsed: z.infer<typeof ExtractionResponseSchema>;
      rawText: string;
    };

    if (
      (preferredProvider === 'gemini' || (!preferredProvider && geminiKey)) &&
      geminiKey
    ) {
      extraction = await extractWithGemini(geminiKey, uploads);
    } else if (preferredProvider === 'openai' && openaiKey) {
      extraction = await extractWithOpenAI(openaiKey, uploads);
    } else if (openaiKey) {
      extraction = await extractWithOpenAI(openaiKey, uploads);
    } else if (geminiKey) {
      extraction = await extractWithGemini(geminiKey, uploads);
    } else {
      return NextResponse.json(
        {
          error: 'No AI provider API key configured',
          details:
            'Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local (or provide one via settings).',
        },
        { status: 500 }
      );
    }

    const pageCountHeader = Number(formData.get('pageCount'));
    const pageCount =
      Number.isFinite(pageCountHeader) && pageCountHeader > 0
        ? pageCountHeader
        : files.length;

    const normalizedData: InvoiceData = {
      ...extraction.parsed.data,
      currency: normalizeCurrencyCode(extraction.parsed.data.currency),
    };
    const fieldConfidences: FieldConfidence[] =
      extraction.parsed.fieldConfidences;

    const validationIssues = validateInvoiceData(
      normalizedData,
      fieldConfidences
    );
    const overallConfidence = calculateOverallConfidence(
      fieldConfidences,
      validationIssues
    );
    const approvalDecision = determineApprovalDecision(
      overallConfidence,
      validationIssues,
      [],
      extraction.parsed.isInvoice
    );

    const result: ExtractionResult = {
      data: normalizedData,
      fieldConfidences,
      validationIssues,
      overallConfidence,
      approvalDecision,
      isInvoice: extraction.parsed.isInvoice,
      documentNotes: extraction.parsed.documentNotes,
      pageCount,
      processingMs: Date.now() - startedAt,
      rawAiResponse: extraction.rawText,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error processing invoice:', error);
    const message =
      error instanceof Error ? error.message : 'Unknown extraction error';
    const isQuotaError =
      message.includes('429') ||
      message.toLowerCase().includes('quota') ||
      message.toLowerCase().includes('credit');

    return NextResponse.json(
      {
        error: isQuotaError
          ? 'AI provider quota exhausted'
          : 'Failed to process invoice',
        details: message,
      },
      { status: isQuotaError ? 429 : 500 }
    );
  }
}
