import React, { useState } from 'react';
import { UserCheck, AlertTriangle, XCircle, Clock, Save, ShieldCheck } from 'lucide-react';
import { RecruiterDecisionType, MatchStatus, RequirementAssessment } from '../../types';
import { Modal } from '../common/Modal';

interface DecisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName: string;
  currentDecision: RecruiterDecisionType;
  currentNotes?: string;
  onSaveDecision: (decision: RecruiterDecisionType, notes: string) => void;
  assessmentToOverride?: RequirementAssessment | null;
  onSaveOverride?: (assessmentId: string, newStatus: MatchStatus, reason: string) => void;
}

export const DecisionModal: React.FC<DecisionModalProps> = ({
  isOpen,
  onClose,
  candidateName,
  currentDecision,
  currentNotes = '',
  onSaveDecision,
  assessmentToOverride,
  onSaveOverride,
}) => {
  const [decision, setDecision] = useState<RecruiterDecisionType>(currentDecision);
  const [notes, setNotes] = useState(currentNotes);

  // Override specific state
  const [overrideStatus, setOverrideStatus] = useState<MatchStatus>(
    assessmentToOverride?.match_status || 'SUPPORTED'
  );
  const [overrideReason, setOverrideReason] = useState(
    assessmentToOverride?.human_override?.override_reason || ''
  );
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const handleDecisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (assessmentToOverride && onSaveOverride) {
      if (!overrideReason.trim()) {
        setOverrideError('A detailed reason is legally required when overriding an AI assessment.');
        return;
      }
      onSaveOverride(assessmentToOverride.id, overrideStatus, overrideReason);
    } else {
      onSaveDecision(decision, notes);
    }
    onClose();
  };

  const isOverrideMode = !!assessmentToOverride;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isOverrideMode ? 'Override AI Requirement Assessment' : `Record Decision — ${candidateName}`}
      subtitle={
        isOverrideMode
          ? 'Human overrides leave original AI analysis intact in the audit trail.'
          : 'Decisions are stored separately from system processing statuses.'
      }
      maxWidth="md"
    >
      <form onSubmit={handleDecisionSubmit} className="space-y-4">
        {isOverrideMode ? (
          <>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-500 block uppercase">Criterion</span>
              <p className="font-semibold text-slate-900 mt-0.5">{assessmentToOverride.requirement_text}</p>
              <div className="mt-2 text-[11px] text-slate-600">
                Current AI Classification: <span className="font-bold">{assessmentToOverride.match_status}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                New Recruiter Match Status *
              </label>
              <select
                value={overrideStatus}
                onChange={(e) => setOverrideStatus(e.target.value as MatchStatus)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium focus:ring-1 focus:ring-brand-500"
              >
                <option value="SUPPORTED">SUPPORTED (Verified Direct Experience)</option>
                <option value="PARTIALLY_SUPPORTED">PARTIALLY_SUPPORTED (Partial Evidence)</option>
                <option value="CONTRADICTED">CONTRADICTED (Direct Counter-Evidence)</option>
                <option value="INSUFFICIENT_INFORMATION">INSUFFICIENT_INFORMATION (Unverifiable)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Override Justification Note *
              </label>
              <textarea
                rows={3}
                required
                value={overrideReason}
                onChange={(e) => {
                  setOverrideReason(e.target.value);
                  setOverrideError(null);
                }}
                placeholder="Explain why the evidence warrants this classification override..."
                className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs placeholder-slate-400 focus:ring-1 focus:ring-brand-500"
              />
              {overrideError && <p className="text-rose-600 text-[11px] mt-1">{overrideError}</p>}
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Candidate Final Decision *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDecision('SHORTLISTED')}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                    decision === 'SHORTLISTED'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Shortlist</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecision('FLAGGED_FOR_REVIEW')}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                    decision === 'FLAGGED_FOR_REVIEW'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Flag for Review</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecision('NOT_SHORTLISTED')}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                    decision === 'NOT_SHORTLISTED'
                      ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Not Shortlisted</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecision('NOT_REVIEWED')}
                  className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-medium transition-all ${
                    decision === 'NOT_REVIEWED'
                      ? 'bg-slate-200 text-slate-800 border-slate-300'
                      : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Clear Decision</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Recruiter Notes & Follow-up Actions
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add private evaluation notes for hiring manager or phone screen interviewer..."
                className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs placeholder-slate-400 focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </>
        )}

        {/* Responsible AI compliance footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Logged to Audit Ledger</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isOverrideMode ? 'Save Override' : 'Save Recruiter Decision'}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
