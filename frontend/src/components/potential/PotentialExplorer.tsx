import React from 'react';
import { Sparkles, ArrowRight, HelpCircle, AlertCircle, MessageSquare } from 'lucide-react';
import { PotentialFitItem } from '../../types';

export const PotentialExplorer: React.FC<{ items: PotentialFitItem[] }> = ({ items }) => {
  return (
    <div className="space-y-6">
      {/* Explicit Guardrail Caveat Banner */}
      <div className="p-4 rounded-2xl bg-cyan-50/70 border border-cyan-200/80 flex items-start gap-3.5 text-xs text-cyan-900">
        <AlertCircle className="w-5 h-5 text-cyan-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold tracking-tight uppercase text-[11px] block text-cyan-800">
            Responsible AI Notice: Potential Fit is NOT Proven Tenure
          </span>
          <p className="mt-1 leading-relaxed text-cyan-800/90">
            Potential fit evaluates documented transferable competencies, academic projects, or adjacent technologies. 
            It is capped in overall scoring ($\beta = 20\%$) and is presented to guide recruiter interviews rather than replace proven production tenure.
          </p>
        </div>
      </div>

      {/* Transferability Cards */}
      {items.length === 0 ? (
        <div className="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 text-xs italic">
          No secondary transferable competencies identified for unmet requirements.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div 
              key={item.id}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4"
            >
              {/* Header with Transfer Index Meter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    Target Requirement
                  </span>
                  <div className="text-xs font-bold text-slate-900 mt-1">
                    {item.requirement_text}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <div className="text-right">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">Transfer Index</div>
                    <div className="font-mono font-bold text-cyan-700 text-sm">
                      {item.transfer_index}% Transferable
                    </div>
                  </div>
                  <div className="w-12 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div 
                      className="h-full bg-cyan-500 rounded-full"
                      style={{ width: `${item.transfer_index}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Observed Adjacent Evidence */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Documented Adjacent Evidence:
                  </span>
                  <p className="text-slate-600 leading-relaxed italic">
                    "{item.adjacent_evidence}"
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Transfer Logic & Unproven Gap:
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    {item.relationship_rationale}
                  </p>
                  <p className="text-amber-700 font-medium text-[11px] mt-2">
                    ⚠️ Gap: {item.unproven_gap}
                  </p>
                </div>
              </div>

              {/* Interview Probe Generator */}
              {item.suggested_interview_probes && item.suggested_interview_probes.length > 0 && (
                <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-brand-800 mb-2">
                    <MessageSquare className="w-3.5 h-3.5 text-brand-600" />
                    <span>Suggested Recruiter Technical Probes (To Validate Potential in Interview):</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-brand-950/90 pl-5 list-disc">
                    {item.suggested_interview_probes.map((probe, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {probe}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
