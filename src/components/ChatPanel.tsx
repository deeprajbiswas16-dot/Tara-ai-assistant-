import {
  ExternalLink,
  Home,
  MousePointerClick,
  RotateCcw,
  Smartphone,
  Volume2,
} from 'lucide-react';
import type { ChatMessage, ToolActionEvent } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  isThinking: boolean;
  onReplayVoice: (msg: ChatMessage) => void;
  onResetChat: () => void;
  onNavigateAction?: (action: ToolActionEvent) => void;
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function ChatPanel({
  messages,
  isThinking,
  onReplayVoice,
  onResetChat,
  onNavigateAction,
}: ChatPanelProps) {
  return (
    <div className="flex h-full flex-col bg-[#F6F3EF] dark:bg-[#08070B]">
      {/* Clean Read-Only Voice History Header */}
      <div className="flex items-center justify-between border-b border-[#1C1917]/8 px-5 py-4 dark:border-white/8">
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight text-[#1C1917] dark:text-[#F5F2EE]">
            Voice History
          </h2>
          <p className="text-xs text-[#6B625B] dark:text-[#9A908C]">
            Past spoken replies · Tap Play to listen again
          </p>
        </div>
        <button
          type="button"
          onClick={onResetChat}
          title="Clear voice history"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C1917]/10 bg-white px-3 py-1.5 text-xs font-medium text-[#524943] transition-colors hover:border-[#BE4C63] hover:text-[#BE4C63] dark:border-white/10 dark:bg-[#121016] dark:text-[#CFC6C2]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Spoken History List (No typing/chat input) */}
      <div className="tara-scroll mx-auto w-full max-w-2xl flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-display text-lg text-[#1C1917] dark:text-[#F5F2EE]">
              No voice history yet
            </p>
            <p className="mt-1 text-xs text-[#6B625B] dark:text-[#9A908C]">
              Go to Home and say “Hello TARA” to start talking.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-2xl border p-4 ${
                msg.role === 'user'
                  ? 'border-[#1C1917]/8 bg-white dark:border-white/8 dark:bg-[#121016]'
                  : msg.isError
                    ? 'border-red-300/60 bg-red-50 dark:border-red-500/30 dark:bg-red-950/30'
                    : 'border-[#BE4C63]/20 bg-white dark:border-[#BE4C63]/22 dark:bg-[#141019]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#6B625B] dark:text-[#9A908C]">
                  <span
                    className={`font-semibold ${
                      msg.role === 'user'
                        ? 'text-[#1C1917] dark:text-[#F5F2EE]'
                        : 'text-[#BE4C63] dark:text-[#F49CAE]'
                    }`}
                  >
                    {msg.role === 'user' ? 'You' : 'TARA'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{msg.timestamp}</span>
                  {msg.role === 'tara' && msg.expression && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{msg.expression}</span>
                    </>
                  )}
                </div>

                {msg.role === 'tara' && !msg.isError && (
                  <button
                    type="button"
                    onClick={() => onReplayVoice(msg)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#BE4C63] transition-colors hover:bg-[#BE4C63]/10 dark:text-[#F49CAE]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Play</span>
                  </button>
                )}
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#26211E] dark:text-[#EDE8E4]">
                {msg.text}
              </p>

              {/* Inline tool action receipts */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-[#1C1917]/8 pt-2.5 dark:border-white/10">
                  {msg.actions.map((act) => {
                    const Icon =
                      act.type === 'maya_home'
                        ? Home
                        : act.type === 'screen'
                          ? MousePointerClick
                          : Smartphone;
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => onNavigateAction?.(act)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg bg-[#F6F3EF] px-2.5 py-1.5 text-left text-xs text-[#3C3530] transition-colors hover:bg-[#ECE6DE] dark:bg-white/6 dark:text-[#DFD6D1] dark:hover:bg-white/10"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[#BE4C63]" />
                          <span className="truncate font-medium">{act.label}</span>
                        </span>
                        {act.detail && (
                          <span className="shrink-0 text-[11px] text-[#7A7069] dark:text-[#A39A96]">
                            {act.detail.slice(0, 24)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grounded search citation links */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#1C1917]/8 pt-2 text-[11px] text-[#6B625B] dark:border-white/10 dark:text-[#B2A7A2]">
                  {msg.sources.map((src, idx) => (
                    <a
                      key={`${src.url}-${idx}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline decoration-[#BE4C63]/40 underline-offset-2 transition-colors hover:text-[#BE4C63]"
                    >
                      <span className="max-w-[160px] truncate">
                        {src.title || safeHostname(src.url)}
                      </span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {isThinking && (
          <div className="rounded-2xl border border-white/10 bg-[#141019] p-4 text-sm text-[#B8AEA9]">
            Thinking…
          </div>
        )}
      </div>
    </div>
  );
}
