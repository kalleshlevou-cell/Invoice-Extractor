'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface ProviderOverride {
  provider: 'server' | 'gemini' | 'openai';
  apiKey: string;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentOverride: ProviderOverride;
  onSave: (next: ProviderOverride) => void;
  serverProvider: string;
}

export default function SettingsModal({
  isOpen,
  onClose,
  currentOverride,
  onSave,
  serverProvider,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [provider, setProvider] = useState<'server' | 'gemini' | 'openai'>(
    currentOverride.provider
  );
  const [apiKey, setApiKey] = useState(currentOverride.apiKey);
  const [showKey, setShowKey] = useState(false);

  const titleId = useId();
  const keyInputId = useId();
  const keyHelpId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      provider,
      apiKey: provider === 'server' ? '' : apiKey.trim(),
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="council-dialog m-auto w-[min(520px,94vw)] rounded-xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              AI Provider Settings
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Server default currently configured:{' '}
              <strong className="uppercase">{serverProvider}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
          >
            Close
          </button>
        </div>

        <fieldset className="space-y-2.5">
          <legend className="text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
            Extraction Provider
          </legend>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200">
            <input
              id="prov-server"
              name="provider"
              type="radio"
              value="server"
              checked={provider === 'server'}
              onChange={() => setProvider('server')}
              className="mt-1"
            />
            <label htmlFor="prov-server" className="text-sm text-slate-900 cursor-pointer">
              <span className="font-medium block">Use server environment key</span>
              <span className="text-xs text-slate-600">
                Uses GEMINI_API_KEY or OPENAI_API_KEY configured in .env.local / hosting.
              </span>
            </label>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200">
            <input
              id="prov-gemini"
              name="provider"
              type="radio"
              value="gemini"
              checked={provider === 'gemini'}
              onChange={() => setProvider('gemini')}
              className="mt-1"
            />
            <label htmlFor="prov-gemini" className="text-sm text-slate-900 cursor-pointer">
              <span className="font-medium block">
                Use my Gemini API key (Free tier available)
              </span>
              <span className="text-xs text-slate-600">
                Get a free key at aistudio.google.com/apikey — supports PDFs &amp; scans via gemini-2.5-flash.
              </span>
            </label>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200">
            <input
              id="prov-openai"
              name="provider"
              type="radio"
              value="openai"
              checked={provider === 'openai'}
              onChange={() => setProvider('openai')}
              className="mt-1"
            />
            <label htmlFor="prov-openai" className="text-sm text-slate-900 cursor-pointer">
              <span className="font-medium block">Use my OpenAI API key (GPT-4o)</span>
              <span className="text-xs text-slate-600">
                Requires an OpenAI key with active billing/credits.
              </span>
            </label>
          </div>
        </fieldset>

        {provider !== 'server' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={keyInputId}
                className="text-xs font-semibold text-slate-800"
              >
                {provider === 'gemini' ? 'Gemini API Key' : 'OpenAI API Key'}
              </label>
              <button
                type="button"
                aria-pressed={showKey}
                onClick={() => setShowKey((s) => !s)}
                className="text-xs font-medium text-blue-700 underline"
              >
                {showKey ? 'Hide key' : 'Show key'}
              </button>
            </div>
            <input
              id={keyInputId}
              type={showKey ? 'text' : 'password'}
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              aria-describedby={keyHelpId}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={
                provider === 'gemini' ? 'AIza...' : 'sk-proj-...'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
            />
            <p id={keyHelpId} className="text-xs text-slate-600">
              Kept in browser sessionStorage only for this tab; sent per-request to /api/extract and never stored on the server.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            Save Provider Setting
          </button>
        </div>
      </form>
    </dialog>
  );
}
