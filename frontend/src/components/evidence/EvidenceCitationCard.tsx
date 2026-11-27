import React from 'react';
import { 
  Quote, ExternalLink, CheckCircle2, AlertOctagon, 
  Sparkles, FileText, UserCog 
} from 'lucide-react';
import { RequirementAssessment } from '../../types';
import { MatchStatusBadge } from '../common/Badge';

interface EvidenceCitationCardProps {
  assessment: RequirementAssessment;
  onHighlightQuote: (quoteText: string, pageNumber?: number) => void;
  onOpenOverrideModal: (assessment: RequirementAssessment) => void;
}

export const EvidenceCitationCard: React.FC<EvidenceCitationCardProps> = ({
  assessment,
  onHighlightQuote,
  onOpenOverrideModal,
}) => {
  const hasEvidence = assessment.evidence && assessment.evidence.length > 0;
  const isOverridden = !!assessment.human_override;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-slate-300 transition-all space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
            {assessment.requirement_id}
          </span>
          {assessment.mandatory && (
            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
              Mandatory
            </span>
          )}
          <span className="font-mono text-xs font-semibold text-slate-500">
            Weight: {assessment.requirement_weight ? `${assessment.requirement_weight}%` : '10%'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isOverridden && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200" title={`Overridden by ${assessment.human_override?.overridden_by}`}>
              <UserCog className="w-3 h-3" />
              <span>Overridden by Recruiter</span>
            </span>
          )}
          <MatchStatusBadge status={assessment.match_status} />
        </div>
      </div>

      {/* Requirement Statement */}
      <div className="text-xs font-semibold text-slate-900 leading-snug">
        {assessment.requirement_text || 'Requirement specification'}
      </div>

      {/* AI Entailment Explanation */}
      <div className="text-xs text-slate-600 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 mb-1">
          <Sparkles className="w-3 h-3 text-brand-600" />
          <span>System Assessment Rationale</span>
        </div>
        <p className="leading-relaxed">{assessment.explanation}</p>
      </div>

      {/* Verbatim Source Evidence Box */}
      {hasEvidence ? (
        <div className="space-y-2">
          {assessment.evidence.map((ev) => {
            const isValidated = ev.validation_status === 'VALIDATED';
            return (
              <div 
                key={ev.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isValidated 
                    ? 'bg-emerald-50/40 border-emerald-200/80' 
                    : 'bg-rose-50/50 border-rose-200'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-medium mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 text-[10px] font-mono">
                      <FileText className="w-3 h-3 text-slate-400" />
                      Page {ev.page_number || 1} {ev.section_name && `• § ${ev.section_name}`}
                    </span>
                    {isValidated ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[10px]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verbatim Grounded</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700 font-bold text-[10px]">
                        <AlertOctagon className="w-3 h-3" />
                        <span>Ungrounded Quote Discarded</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => onHighlightQuote(ev.quote_text, ev.page_number)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-800 hover:underline transition-colors cursor-pointer"
                  >
                    <span>Highlight in Resume</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                <blockquote className="text-xs italic text-slate-800 border-l-2 border-emerald-500 pl-2.5 py-0.5">
                  "{ev.quote_text}"
                </blockquote>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[11px] italic">
          No verifiable evidence quote found in candidate text for this requirement. Classified as Insufficient Information (scored as unknown, not penalized as zero).
        </div>
      )}

      {/* Recruiter Override Trigger */}
      <div className="pt-2 flex items-center justify-between text-[11px]">
        {isOverridden && assessment.human_override && (
          <span className="text-slate-500 italic">
            Override note: "{assessment.human_override.override_reason}"
          </span>
        )}
        <button
          onClick={() => onOpenOverrideModal(assessment)}
          className="ml-auto inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-brand-600 hover:bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors"
        >
          <UserCog className="w-3 h-3" />
          <span>{isOverridden ? 'Edit Override' : 'Override Match Status'}</span>
        </button>
      </div>
    </div>
  );
};
