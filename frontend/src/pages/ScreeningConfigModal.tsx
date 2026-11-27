import React, { useState } from 'react';
import { Play, Sliders, ShieldCheck, Sparkles, AlertCircle, Info } from 'lucide-react';
import { Modal } from '../components/common/Modal';

interface ScreeningConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateCount: number;
  roleTitle: string;
  onLaunch: (alpha: number, beta: number, model: string) => void;
}

export const ScreeningConfigModal: React.FC<ScreeningConfigModalProps> = ({
  isOpen,
  onClose,
  candidateCount,
  roleTitle,
  onLaunch,
}) => {
  const [directFitWeight, setDirectFitWeight] = useState(80); // alpha
  const [model, setModel] = useState('gemini-2.5-flash');
  const [confirmedEthics, setConfirmedEthics] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);

  const potentialFitWeight = 100 - directFitWeight; // beta

  const handleStart = () => {
    setIsLaunching(true);
    setTimeout(() => {
      onLaunch(directFitWeight / 100, potentialFitWeight / 100, model);
      setIsLaunching(false);
      onClose();
    }, 600);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Configure Screening Run"
      subtitle={`Pre-flight snapshot setup for ${roleTitle} (${candidateCount} Candidates)`}
      maxWidth="md"
    >
      <div className="space-y-5">
        {/* Frozen Requirements Snapshot Badge */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-slate-700 block">Frozen Requirements Snapshot</span>
            <span className="text-[11px] text-slate-500 font-mono">Snapshot v1.0 • 4 Approved Criteria (100% Normalized)</span>
          </div>
          <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold text-[10px] border border-emerald-200">
            LOCKED
          </span>
        </div>

        {/* Direct Fit vs Potential Fit Scoring Weight Ratio */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-brand-600" />
              <span>Scoring Weight Ratio (α / β)</span>
            </label>
            <span className="font-mono text-xs font-bold text-brand-700">
              {directFitWeight}% Direct / {potentialFitWeight}% Potential
            </span>
          </div>

          <input
            type="range"
            min="60"
            max="100"
            step="5"
            value={directFitWeight}
            onChange={(e) => setDirectFitWeight(parseInt(e.target.value))}
            className="w-full accent-brand-600 cursor-pointer"
          />

          <div className="flex justify-between text-[10px] text-slate-400 font-mono">
            <span>60% Direct / 40% Pot.</span>
            <span className="text-brand-600 font-bold">80% / 20% (Recommended)</span>
            <span>100% Direct Only</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
            Overall score formula: $O(c) = \alpha D(c) + \beta P(c)$. Potential fit evaluates transferable adjacent competencies and is capped to avoid overstating unproven skills.
          </p>
        </div>

        {/* AI Model Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1.5">
            Primary LLM Model Provider
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-medium focus:bg-white"
          >
            <option value="gemini-2.5-flash">Google Gemini 2.5 Flash (Default — Fast & Strict Schema Mode)</option>
            <option value="gemini-1.5-pro">Google Gemini 1.5 Pro (Deep Entailment Reasoning)</option>
            <option value="gpt-4o">OpenAI GPT-4o (Compatible Adapter)</option>
          </select>
        </div>

        {/* Ethical Governance Acknowledgement */}
        <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-2.5">
          <input
            type="checkbox"
            id="ethics"
            checked={confirmedEthics}
            onChange={(e) => setConfirmedEthics(e.target.checked)}
            className="mt-0.5 rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
          />
          <label htmlFor="ethics" className="text-[11px] text-indigo-950/90 leading-relaxed cursor-pointer font-medium">
            I acknowledge that TalentLens outputs represent decision support estimates. Final shortlisting and interview decisions remain the sovereign responsibility of human recruiters.
          </label>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!confirmedEthics || isLaunching}
            onClick={handleStart}
            className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{isLaunching ? 'Initializing Run Snapshot...' : `Execute Screening Run (${candidateCount} Resumes)`}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
