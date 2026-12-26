import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileText,
  Globe,
  Palette,
  Send,
} from 'lucide-react';
import type { LanguageMode, StudioItem } from '../types';

interface StudioPanelProps {
  items: StudioItem[];
  language: LanguageMode;
  onAddItem: (item: StudioItem) => void;
  onSendDraftToWhatsApp: (text: string) => void;
}

const DRAFT_FORMATS = ['Email', 'WhatsApp Message', 'LinkedIn Post', 'Formal Letter', 'Leave Request'];
const DRAFT_TONES = ['Warm & Professional', 'Formal', 'Confident', 'Short & Sweet', 'Friendly Hinglish'];
const ART_STYLES = ['Editorial Minimalist', 'Warm Botanical', 'Geometric Poster', 'Nocturne Landscape'];

export function StudioPanel({
  items,
  language,
  onAddItem,
  onSendDraftToWhatsApp,
}: StudioPanelProps) {
  const [mode, setMode] = useState<'website' | 'artwork' | 'draft'>('website');
  const [prompt, setPrompt] = useState('');
  const [format, setFormat] = useState('Email');
  const [tone, setTone] = useState('Warm & Professional');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [style, setStyle] = useState('Editorial Minimalist');
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id || null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeItem = items.find((i) => i.id === activeId) || items[0] || null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: trimmed,
          format,
          tone,
          language,
          aspectRatio,
          style,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed.');
      const newItem: StudioItem = {
        id: `studio_${Date.now()}`,
        mode,
        title: data.title || trimmed.slice(0, 40),
        prompt: trimmed,
        output: data.output || '',
        meta: data.meta,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onAddItem(newItem);
      setActiveId(newItem.id);
      setViewMode('preview');
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (item: StudioItem) => {
    await navigator.clipboard.writeText(item.output);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownload = (item: StudioItem) => {
    const ext = item.mode === 'website' ? 'html' : item.mode === 'artwork' ? 'svg' : 'txt';
    const mime =
      item.mode === 'website'
        ? 'text/html'
        : item.mode === 'artwork'
          ? 'image/svg+xml'
          : 'text/plain';
    const blob = new Blob([item.output], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tara-${item.mode}-${Date.now()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = (item: StudioItem) => {
    const svgBlob = new Blob([item.output], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 1280;
      canvas.height = img.height || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `tara-artwork-${Date.now()}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const svgDataUri = (svg: string) =>
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  return (
    <div className="tara-scroll h-full overflow-y-auto bg-white p-6 md:p-8 dark:bg-[#1A171A]">
      <div className="mx-auto max-w-5xl">
        <div className="border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
            Creation tools · Build websites, vector artwork & professional messages
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EE]">
            Creation Studio
          </h1>
        </div>

        {/* Mode selector */}
        <div className="mt-6 inline-flex items-center gap-1 rounded-xl bg-[#1C1917]/6 p-1 dark:bg-white/8">
          {(
            [
              { id: 'website', label: 'Websites & Code', icon: Globe },
              { id: 'artwork', label: 'Artwork & Posters', icon: Palette },
              { id: 'draft', label: 'Message Drafter', icon: FileText },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-white text-[#1C1917] shadow-xs dark:bg-[#2E292E] dark:text-[#F5F2EE]'
                    : 'text-[#6B625B] hover:text-[#1C1917] dark:text-[#B2A7A2] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Composer form */}
        <form
          onSubmit={handleGenerate}
          className="mt-4 rounded-2xl border border-[#1C1917]/10 bg-[#FAF8F5] p-4 dark:border-white/10 dark:bg-[#221E22]"
        >
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'website'
                ? 'Describe the website or interactive coding project (e.g., minimalist Pomodoro timer with calming sound waves)…'
                : mode === 'artwork'
                  ? 'Describe the visual poster or illustration (e.g., serene sunset over Kolkata Howrah Bridge in warm editorial tones)…'
                  : 'Describe the message to draft (e.g., polite email to manager asking for two days leave next week)…'
            }
            className="w-full resize-none bg-transparent text-sm text-[#1C1917] placeholder:text-[#8A7F77] focus:outline-none dark:text-[#F5F2EE] dark:placeholder:text-[#8C827D]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#1C1917]/8 pt-3 dark:border-white/8">
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'artwork' && (
                <>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-[#F5F2EE]"
                  >
                    {ART_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-[#F5F2EE]"
                  >
                    <option value="16:9">16:9 Landscape</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="3:4">3:4 Portrait</option>
                  </select>
                </>
              )}

              {mode === 'draft' && (
                <>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-[#F5F2EE]"
                  >
                    {DRAFT_FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="rounded-lg border border-[#1C1917]/12 bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-[#F5F2EE]"
                  >
                    {DRAFT_TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </>
              )}
              {mode === 'website' && (
                <span className="text-xs text-[#6B625B] dark:text-[#A39A96]">
                  Live HTML5 preview · Downloadable single file
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="rounded-xl bg-[#BE4C63] px-5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {loading ? 'Creating…' : mode === 'website' ? 'Build Project' : mode === 'artwork' ? 'Generate Artwork' : 'Draft Message'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-red-300/70 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-950/35 dark:text-red-200">
            {error}
          </div>
        )}

        {/* Active Output Viewer + History */}
        {activeItem && (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-[#1C1917]/10 bg-white overflow-hidden dark:border-white/10 dark:bg-[#1F1B1F]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917]/8 px-4 py-3 dark:border-white/8">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                    {activeItem.title}
                  </p>
                  <p className="text-[11px] text-[#6B625B] dark:text-[#A39A96]">
                    {activeItem.meta || activeItem.mode} · {activeItem.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {activeItem.mode === 'website' && (
                    <div className="mr-1 flex items-center rounded-lg bg-[#1C1917]/6 p-0.5 dark:bg-white/8">
                      <button
                        type="button"
                        onClick={() => setViewMode('preview')}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                          viewMode === 'preview' ? 'bg-white text-[#1C1917] shadow-xs dark:bg-[#2F2A2F] dark:text-white' : 'text-[#6B625B]'
                        }`}
                      >
                        <Eye className="h-3 w-3" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('code')}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                          viewMode === 'code' ? 'bg-white text-[#1C1917] shadow-xs dark:bg-[#2F2A2F] dark:text-white' : 'text-[#6B625B]'
                        }`}
                      >
                        <Code2 className="h-3 w-3" /> Code
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopy(activeItem)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/12 px-2.5 py-1.5 text-xs font-medium hover:border-[#BE4C63] dark:border-white/12"
                  >
                    {copiedId === activeItem.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId === activeItem.id ? 'Copied' : 'Copy'}</span>
                  </button>

                  {activeItem.mode === 'draft' && (
                    <button
                      type="button"
                      onClick={() => onSendDraftToWhatsApp(activeItem.output)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1C1917] px-2.5 py-1.5 text-xs font-medium text-white dark:bg-[#BE4C63]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send via WhatsApp</span>
                    </button>
                  )}

                  {activeItem.mode === 'artwork' && (
                    <button
                      type="button"
                      onClick={() => handleDownloadPng(activeItem)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/12 px-2.5 py-1.5 text-xs font-medium hover:border-[#BE4C63] dark:border-white/12"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PNG</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownload(activeItem)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/12 px-2.5 py-1.5 text-xs font-medium hover:border-[#BE4C63] dark:border-white/12"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{activeItem.mode === 'website' ? 'HTML' : activeItem.mode === 'artwork' ? 'SVG' : 'TXT'}</span>
                  </button>
                </div>
              </div>

              {activeItem.mode === 'website' && viewMode === 'preview' && (
                <iframe
                  title={activeItem.title}
                  sandbox="allow-scripts"
                  srcDoc={activeItem.output}
                  className="h-[460px] w-full bg-white"
                />
              )}

              {activeItem.mode === 'artwork' && (
                <div className="flex items-center justify-center bg-[#F6F3EF] p-6 dark:bg-[#141214]">
                  <img
                    src={svgDataUri(activeItem.output)}
                    alt={activeItem.title}
                    className="max-h-[460px] w-auto rounded-lg shadow-sm"
                  />
                </div>
              )}

              {(activeItem.mode === 'draft' || (activeItem.mode === 'website' && viewMode === 'code')) && (
                <pre className="tara-scroll max-h-[420px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#26211E] whitespace-pre-wrap dark:text-[#EDE8E4]">
                  {activeItem.output}
                </pre>
              )}
            </div>

            {/* History strip */}
            {items.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setActiveId(it.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      activeItem.id === it.id
                        ? 'border-[#BE4C63] bg-[#BE4C63]/10 text-[#BE4C63]'
                        : 'border-[#1C1917]/10 text-[#5C534D] hover:border-[#1C1917]/25 dark:border-white/10 dark:text-[#C5BBB6]'
                    }`}
                  >
                    {it.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
