import React from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

// 1. Embedded Micro-Progress Bar for Data Tables
export const ScoreMicroBar: React.FC<{ value: number | null | undefined; max?: number }> = ({ 
  value, 
  max = 100 
}) => {
  if (value === null || value === undefined) {
    return <span className="font-mono text-slate-400 text-xs italic">--</span>;
  }

  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  // Semantic color gradient
  const getColor = (val: number) => {
    if (val >= 80) return 'bg-emerald-500 text-emerald-700';
    if (val >= 65) return 'bg-indigo-500 text-indigo-700';
    if (val >= 50) return 'bg-amber-500 text-amber-700';
    return 'bg-rose-500 text-rose-700';
  };

  return (
    <div className="flex items-center gap-2.5 min-w-[100px]">
      <span className="font-mono font-bold text-xs text-slate-800 w-9 text-right">
        {value.toFixed(1)}
      </span>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 relative">
        <div 
          className={`h-full rounded-full transition-all duration-300 ${getColor(value).split(' ')[0]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

// 2. Tri-Score Matrix Chip
export const ScoreMatrixChip: React.FC<{
  overall: number | null | undefined;
  direct: number | null | undefined;
  potential: number | null | undefined;
}> = ({ overall, direct, potential }) => {
  return (
    <div className="inline-flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono">
      <div className="flex items-center gap-1.5 text-brand-700 font-bold">
        <Sparkles className="w-3.5 h-3.5 text-brand-600" />
        <span>Overall: {overall !== null && overall !== undefined ? overall.toFixed(1) : '--'}</span>
      </div>
      <span className="text-slate-300">|</span>
      <div className="text-emerald-700 font-semibold">
        Direct: {direct !== null && direct !== undefined ? `${direct.toFixed(1)}%` : '--'}
      </div>
      <span className="text-slate-300">|</span>
      <div className="text-cyan-700 font-semibold">
        Potential: {potential !== null && potential !== undefined ? `${potential.toFixed(1)}%` : '--'}
      </div>
    </div>
  );
};

// 3. Evidence Coverage Gauge
export const EvidenceCoverageGauge: React.FC<{ coverage: number | null | undefined }> = ({ coverage }) => {
  if (coverage === null || coverage === undefined) {
    return <span className="text-xs font-mono text-slate-400">0%</span>;
  }

  const isLow = coverage < 80;

  return (
    <div className="inline-flex items-center gap-2">
      <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
        <span className={isLow ? 'text-amber-600' : 'text-slate-700'}>{coverage.toFixed(0)}%</span>
      </div>
      {isLow ? (
        <span 
          title="Limited evidence coverage: some requirements could not be assessed from resume text."
          className="p-0.5 rounded bg-amber-50 text-amber-600 border border-amber-200"
        >
          <AlertTriangle className="w-3 h-3" />
        </span>
      ) : (
        <span title="Full requirement coverage" className="text-emerald-600">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </span>
      )}
    </div>
  );
};

// 4. Live Weight Normalization Progress Meter
export const WeightNormalizationMeter: React.FC<{ totalWeight: number }> = ({ totalWeight }) => {
  const isPerfect = Math.abs(totalWeight - 100) < 0.1;
  const isOver = totalWeight > 100.1;

  return (
    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 mb-5">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <ShieldCheck className="w-4 h-4 text-brand-600" />
          <span>Requirement Weight Allocation</span>
        </div>
        <span className={`font-mono font-bold text-xs ${
          isPerfect ? 'text-emerald-600' : isOver ? 'text-rose-600' : 'text-amber-600'
        }`}>
          {totalWeight.toFixed(1)}% {isPerfect ? '✓ (Normalized 100%)' : '(Auto-Normalizes on Approval)'}
        </span>
      </div>

      <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isPerfect ? 'bg-emerald-500' : isOver ? 'bg-rose-500' : 'bg-gradient-to-r from-brand-500 to-indigo-600'
          }`}
          style={{ width: `${Math.min(totalWeight, 100)}%` }}
        />
      </div>
    </div>
  );
};
