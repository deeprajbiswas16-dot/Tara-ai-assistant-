import { useState } from 'react';
import { CloudSun, ExternalLink, Search, TrendingUp } from 'lucide-react';
import type { LanguageMode, LiveInfoResult } from '../types';

interface LivePulsePanelProps {
  language: LanguageMode;
  onSpeakSummary: (text: string) => void;
}

const WEATHER_PRESETS = ['Kolkata', 'Mumbai', 'Delhi', 'Bengaluru', 'London'];
const STOCK_PRESETS = ['NIFTY 50', 'SENSEX', 'RELIANCE.NS', 'TCS.NS', 'AAPL', 'NVDA'];
const SEARCH_PRESETS = ['Latest India tech news today', 'Upcoming cricket matches', 'AI news highlights'];

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function LivePulsePanel({ language, onSpeakSummary }: LivePulsePanelProps) {
  const [category, setCategory] = useState<'weather' | 'stocks' | 'search'>('weather');
  const [query, setQuery] = useState('Kolkata');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<LiveInfoResult[]>([]);

  const fetchLiveInfo = async (cat: 'weather' | 'stocks' | 'search', q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/live-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: cat, query: trimmed, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not fetch live information.');
      const entry: LiveInfoResult = {
        category: cat,
        query: trimmed,
        summary: data.summary,
        sources: data.sources || [],
        fetchedAt: data.fetchedAt || new Date().toISOString(),
      };
      setResults((prev) => [entry, ...prev].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach live search right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchLiveInfo(category, query);
  };

  const presets =
    category === 'weather'
      ? WEATHER_PRESETS
      : category === 'stocks'
        ? STOCK_PRESETS
        : SEARCH_PRESETS;

  return (
    <div className="tara-scroll h-full overflow-y-auto bg-white p-6 md:p-8 dark:bg-[#1A171A]">
      <div className="mx-auto max-w-4xl">
        <div className="border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
            Live web grounding · Weather, market quotes & current search
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EE]">
            Live Pulse
          </h1>
        </div>

        {/* Category segmented control */}
        <div className="mt-6 inline-flex items-center gap-1 rounded-xl bg-[#1C1917]/6 p-1 dark:bg-white/8">
          {(
            [
              { id: 'weather', label: 'Weather', icon: CloudSun },
              { id: 'stocks', label: 'Stocks', icon: TrendingUp },
              { id: 'search', label: 'Web Search', icon: Search },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setQuery(tab.id === 'weather' ? 'Kolkata' : tab.id === 'stocks' ? 'NIFTY 50' : '');
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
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

        {/* Search form */}
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              category === 'weather'
                ? 'Enter city name (e.g., Kolkata, Mumbai, Tokyo)…'
                : category === 'stocks'
                  ? 'Enter ticker or index (e.g., NIFTY 50, TCS, NVDA)…'
                  : 'Ask anything happening right now…'
            }
            className="min-w-0 flex-1 rounded-xl border border-[#1C1917]/12 bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#1C1917] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#242024] dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="rounded-xl bg-[#1C1917] px-5 py-2.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 dark:bg-[#BE4C63]"
          >
            {loading ? 'Fetching…' : 'Get Live Update'}
          </button>
        </form>

        {/* Presets */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setQuery(p);
                void fetchLiveInfo(category, p);
              }}
              className="rounded-lg border border-[#1C1917]/10 px-2.5 py-1 text-xs text-[#5C534D] transition-colors hover:border-[#BE4C63]/50 hover:text-[#BE4C63] dark:border-white/10 dark:text-[#C5BBB6]"
            >
              {p}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-300/70 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-950/35 dark:text-red-200">
            {error}
          </div>
        )}

        {/* Grounded results */}
        <div className="mt-7 space-y-4">
          {results.length === 0 && !loading ? (
            <div className="rounded-2xl border border-dashed border-[#1C1917]/14 p-10 text-center dark:border-white/12">
              <p className="font-display text-lg text-[#1C1917] dark:text-[#F5F2EE]">
                Real-time intelligence grounded in Search
              </p>
              <p className="mt-1.5 text-xs text-[#6B625B] dark:text-[#A39A96]">
                Select a preset above or enter any city, stock ticker, or question to pull live verified details.
              </p>
            </div>
          ) : (
            results.map((item, idx) => (
              <article
                key={`${item.fetchedAt}-${idx}`}
                className="rounded-2xl border border-[#1C1917]/10 bg-[#FAF8F5] p-5 dark:border-white/10 dark:bg-[#221E22]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917]/8 pb-2.5 dark:border-white/8">
                  <div>
                    <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
                      {item.category === 'weather'
                        ? 'Live Weather'
                        : item.category === 'stocks'
                          ? 'Market Quote'
                          : 'Web Search'}{' '}
                      · {new Date(item.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                      {item.query}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeakSummary(item.summary)}
                    className="rounded-lg border border-[#1C1917]/12 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#BE4C63] hover:text-[#BE4C63] dark:border-white/12 dark:bg-[#1A171A] dark:text-[#F5F2EE]"
                  >
                    Read aloud
                  </button>
                </div>

                <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#26211E] dark:text-[#EDE8E4]">
                  {item.summary}
                </div>

                {item.sources.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#1C1917]/8 pt-3 text-xs text-[#6B625B] dark:border-white/8 dark:text-[#B2A7A2]">
                    {item.sources.map((src, sIdx) => (
                      <a
                        key={`${src.url}-${sIdx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline decoration-[#BE4C63]/40 underline-offset-2 hover:text-[#BE4C63]"
                      >
                        <span className="max-w-[200px] truncate">{src.title || safeHostname(src.url)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
