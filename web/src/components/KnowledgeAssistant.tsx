import React, { useEffect, useRef, useState } from 'react';
import { Send, Network, Sparkles, AlertCircle, Cpu } from 'lucide-react';
import type { ChatMessage, GraphData } from '../lib/types';
import { ToolCallCard } from './ToolCallCard';

interface KnowledgeAssistantProps {
  messages: ChatMessage[];
  isBusy: boolean;
  onSendQuestion: (question: string) => void;
  onFocusGraph: (graph: GraphData) => void;
}

const STARTER_PROMPTS = [
  {
    tag: 'EXPLICIT',
    question: 'Who plays Thor, and what does Thor wield?',
    accent: 'border-sky-400/35 text-sky-200 hover:border-sky-300',
  },
  {
    tag: 'INFERRED',
    question: 'Were Tony Stark and Thor teammates?',
    accent: 'border-amber-400/35 text-amber-200 hover:border-amber-300',
  },
  {
    tag: 'PATH-FINDING',
    question: 'How is Howard Stark connected to the Avengers?',
    accent: 'border-emerald-400/35 text-emerald-200 hover:border-emerald-300',
  },
  {
    tag: 'TEMPAD LEAK',
    question: 'Who directed Iron Man and The Avengers?',
    accent: 'border-red-400/40 text-red-200 hover:border-red-300',
  },
];

export const KnowledgeAssistant: React.FC<KnowledgeAssistantProps> = ({
  messages,
  isBusy,
  onSendQuestion,
  onFocusGraph,
}) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isBusy) return;
    setInput('');
    onSendQuestion(trimmed);
  };

  return (
    <section className="flex h-full flex-col border-r border-sky-400/20 bg-slate-950/75 backdrop-blur-md">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-sky-400/20 bg-sky-950/25 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center border border-sky-400/50 bg-sky-500/15 text-sky-300 hud-chamfer-sm">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-xs md:text-sm font-bold tracking-[0.18em] text-sky-100 uppercase">
              KNOWLEDGE ASSISTANT
            </h2>
            <p className="font-mono-tech text-[10px] tracking-[0.14em] text-sky-400/70 uppercase">
              S.H.I.E.L.D. TEXT2CYPHER // NEO4J GRAPHRAG
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-wider text-emerald-300/90">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              isBusy ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
            }`}
          />
          {isBusy ? 'QUERYING' : 'ONLINE'}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3 hud-scroll">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end py-1">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.2em] text-sky-400/75 uppercase">
                <Sparkles className="h-3 w-3" />
                <span>SUGGESTED INTELLIGENCE QUERIES</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSendQuestion(item.question)}
                    className={`group flex items-center justify-between gap-2 border bg-slate-900/70 px-3 py-2.5 text-left transition hover:bg-sky-950/50 cursor-pointer hud-chamfer-sm ${item.accent}`}
                  >
                    <span className="text-sm font-medium">{item.question}</span>
                    <span className="shrink-0 font-mono-tech text-[9px] tracking-[0.16em] opacity-75 group-hover:opacity-100">
                      [{item.tag}]
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] border border-amber-400/45 bg-amber-950/25 px-3.5 py-2.5 hud-chamfer-sm">
                    <div className="mb-1 flex items-center justify-end gap-2 font-mono-tech text-[10px] tracking-[0.15em] text-amber-300/80 uppercase">
                      <span>J.A.R.V.I.S.</span>
                      <span className="text-amber-500/60">{msg.timestamp}</span>
                    </div>
                    <p className="text-sm font-medium text-amber-50">{msg.content}</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="w-full border border-sky-400/25 bg-slate-900/75 px-3.5 py-3 hud-chamfer-sm">
                  <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.15em] text-sky-400/80 uppercase">
                    <span>S.H.I.E.L.D. ASSISTANT</span>
                    <span className="text-sky-500/60">{msg.timestamp}</span>
                  </div>

                  {/* Collapsible Neo4j Tool Calls */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="mb-2.5">
                      {msg.toolCalls.map((tool) => (
                        <ToolCallCard key={tool.id} tool={tool} />
                      ))}
                    </div>
                  )}

                  {/* Live streaming status indicator */}
                  {msg.isStreaming && msg.statusText && (
                    <div className="mb-2 flex items-center gap-2 font-mono-tech text-[11px] text-sky-300/85">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-sky-400 animate-ping" />
                      <span>{msg.statusText}</span>
                    </div>
                  )}

                  {/* Error banner */}
                  {msg.error && (
                    <div className="mb-2 flex items-start gap-2 border border-red-500/50 bg-red-950/40 p-2.5 text-xs text-red-200">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span className="font-mono-tech leading-relaxed">{msg.error}</span>
                    </div>
                  )}

                  {/* Natural language response */}
                  {msg.content && (
                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-sky-50">
                      {msg.content}
                    </p>
                  )}

                  {/* Quick button to focus this message's graph on the right pane */}
                  {msg.graph && msg.graph.nodes.length > 0 && (
                    <div className="mt-3 flex items-center justify-between border-t border-sky-400/15 pt-2.5">
                      <span className="font-mono-tech text-[10px] tracking-wider text-sky-400/75 uppercase">
                        {msg.graph.nodes.length} NODES · {msg.graph.edges.length} LINKS MAPPED
                      </span>
                      <button
                        type="button"
                        onClick={() => onFocusGraph(msg.graph!)}
                        className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono-tech text-[10px] tracking-[0.15em] text-sky-200 uppercase transition hover:border-sky-300 hover:bg-sky-500/25 cursor-pointer"
                      >
                        <Network className="h-3 w-3" />
                        FOCUS GRAPH
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-sky-400/20 bg-slate-950/90 p-3"
      >
        <div className="flex items-center gap-2 border border-sky-400/35 bg-slate-900/90 px-3 py-2 focus-within:border-amber-400/70 focus-within:shadow-[0_0_16px_rgba(245,158,11,0.18)] transition hud-chamfer-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isBusy}
            placeholder="Query S.H.I.E.L.D. Knowledge Graph (e.g., Who stole the Tesseract?)..."
            className="w-full bg-transparent text-sm text-sky-50 placeholder-sky-400/45 outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isBusy || !input.trim()}
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-amber-400/60 bg-amber-500/20 text-amber-300 transition hover:bg-amber-500/35 disabled:opacity-35 cursor-pointer"
            title="Transmit Query"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
};
