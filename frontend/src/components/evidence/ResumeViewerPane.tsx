import React, { useEffect, useRef } from 'react';
import { FileText, Search, ZoomIn, ZoomOut, Check, X } from 'lucide-react';

interface ResumeViewerPaneProps {
  rawText: string;
  highlightText?: string | null;
  candidateName: string;
  onClearHighlight?: () => void;
}

export const ResumeViewerPane: React.FC<ResumeViewerPaneProps> = ({
  rawText,
  highlightText,
  candidateName,
  onClearHighlight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLElement>(null);

  // Auto-scroll to highlighted phrase when highlightText changes
  useEffect(() => {
    if (highlightText && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightText]);

  // Render text with highlight span injection
  const renderHighlightedText = () => {
    if (!highlightText || !highlightText.trim()) {
      return (
        <pre className="font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed select-text font-normal">
          {rawText}
        </pre>
      );
    }

    // Escape regex characters
    const escaped = highlightText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = rawText.split(regex);

    return (
      <pre className="font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed select-text font-normal">
        {parts.map((part, i) =>
          regex.test(part) ? (
            <mark
              key={i}
              ref={markRef}
              className="bg-emerald-200 text-emerald-950 font-bold px-1.5 py-0.5 rounded border border-emerald-400 shadow-sm transition-all animate-pulse"
              title="Grounding citation match"
            >
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </pre>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden flex flex-col h-[750px]">
      {/* Top Controls Toolbar */}
      <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-slate-700 font-semibold">
          <FileText className="w-4 h-4 text-brand-600" />
          <span>Parsed Resume Document — {candidateName}</span>
        </div>

        {highlightText && (
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800">
            <span>Active Citation Highlight</span>
            {onClearHighlight && (
              <button 
                onClick={onClearHighlight}
                className="hover:text-emerald-950 text-emerald-600 transition-colors"
                title="Clear highlight"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Document Text Body */}
      <div 
        ref={containerRef}
        className="p-6 overflow-y-auto flex-1 bg-white select-text"
      >
        {renderHighlightedText()}
      </div>

      {/* Footer Audit Guarantee */}
      <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <span>Verified Canonical Layout Text • UTF-8</span>
        <span>Deterministic Offset Auditor</span>
      </div>
    </div>
  );
};
