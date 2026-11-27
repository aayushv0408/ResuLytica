import React from 'react';
import { ShieldCheck, AlertTriangle, FileCheck2, Activity, UserCheck } from 'lucide-react';
import { DiagnosticsReport, ReliabilityLevel } from '../../types';

export const ReliabilityReview: React.FC<{
  diagnostics: DiagnosticsReport;
  reliabilityLevel: ReliabilityLevel;
}> = ({ diagnostics, reliabilityLevel }) => {
  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Extraction Fidelity</span>
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900">
            {diagnostics.text_extraction_fidelity}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {diagnostics.char_count.toLocaleString()} characters parsed
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Quote Validation Rate</span>
            <ShieldCheck className="w-4 h-4 text-brand-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900">
            {diagnostics.quote_validation_rate}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Grounded against raw text
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Assessment Reliability</span>
            <Activity className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-mono text-xl font-bold text-slate-900 flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${
              reliabilityLevel === 'HIGH' ? 'bg-emerald-500' : reliabilityLevel === 'MEDIUM' ? 'bg-amber-500' : 'bg-rose-500 animate-pulse'
            }`} />
            {reliabilityLevel} RELIABILITY
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Controls review trigger flag
          </div>
        </div>
      </div>

      {/* Anomalies Detected */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Document & Tenure Anomaly Flags</span>
        </h3>

        {diagnostics.anomalies && diagnostics.anomalies.length > 0 ? (
          <div className="space-y-2">
            {diagnostics.anomalies.map((anomaly, idx) => (
              <div 
                key={idx}
                className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5"
              >
                <span className="font-bold">⚠️ Warning:</span>
                <span>{anomaly}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs text-emerald-800">
            ✓ No structural parsing anomalies, ungrounded citations, or date overlaps detected.
          </div>
        )}
      </div>

      {/* Recommended Recruiter Actions */}
      {diagnostics.recommended_human_actions && diagnostics.recommended_human_actions.length > 0 && (
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
          <h4 className="font-bold text-slate-800 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-brand-600" />
            <span>Recommended Human Recruiter Action:</span>
          </h4>
          <ul className="list-disc pl-5 space-y-1 text-slate-700">
            {diagnostics.recommended_human_actions.map((act, i) => (
              <li key={i}>{act}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
