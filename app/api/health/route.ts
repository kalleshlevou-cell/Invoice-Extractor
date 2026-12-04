import { NextResponse } from 'next/server';

export async function GET() {
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
  );
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const activeProvider = hasGemini
    ? 'gemini'
    : hasOpenAI
      ? 'openai'
      : 'unconfigured';

  return NextResponse.json(
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'Council Invoice Verification Tool',
      version: '1.1.0',
      environment: process.env.NODE_ENV || 'development',
      checks: {
        geminiApiKeyConfigured: hasGemini,
        openaiApiKeyConfigured: hasOpenAI,
        activeProvider,
      },
    },
    { status: 200 }
  );
}
