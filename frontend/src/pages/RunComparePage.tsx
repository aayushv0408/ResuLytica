import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, GitCompare, ArrowUp, ArrowDown, Minus, Sparkles, Sliders, RefreshCw, Loader2 } from 'lucide-react';
import { screeningApi } from '../services/screeningApi';
import { mockStore } from '../mock/mockStore';
import { ScreeningRun } from '../types';

export const RunComparePage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const activeJobId = jobId || 'job-001';

  const [runs, setRuns] = useState<ScreeningRun[]>([]);
  const [runAId, setRunAId] = useState<string>('');
  const [runBId, setRunBId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    const fetchRuns = async () => {
      setIsLoading(true);
      try {
        const liveRuns = await screeningApi.listScreeningRuns(activeJobId);
        if (liveRuns && liveRuns.length >= 2) {
          setRuns(liveRuns);
          setRunAId(liveRuns[0].id);
          setRunBId(liveRuns[1].id);
          setIsDemoMode(false);
        } else {
          const mockRuns = mockStore.getRuns(activeJobId);
          setRuns(mockRuns);
          setRunAId(mockRuns[0]?.id || 'run-001');
          setRunBId(mockRuns[1]?.id || 'run-002');
          setIsDemoMode(true);
        }
      } catch (e) {
        const mockRuns = mockStore.getRuns(activeJobId);
        setRuns(mockRuns);
        setRunAId(mockRuns[0]?.id || 'run-001');
        setRunBId(mockRuns[1]?.id || 'run-002');
        setIsDemoMode(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRuns();
  }, [activeJobId]);

  const runA = runs.find((r) => r.id === runAId) || runs[0];
  const runB = runs.find((r) => r.id === runBId) || runs[1] || runs[0];

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
        <span className="text-xs font-semibold">Loading screening snapshots for comparison...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link to="/jobs" className="hover:text-slate-800 transition-colors">Jobs</Link>
            <span>/</span>
            <span className="font-mono text-brand-600 font-semibold">{runA?.job_code || 'JOB-2026-0001'}</span>
            <span>/</span>
            <span>Run History & Comparison</span>
            {isDemoMode && (
              <span className="font-sans text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded font-bold">
                Demo
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-brand-600" />
            <span>Screening Snapshot Comparator</span>
          </h1>
        </div>

        <Link
          to={`/jobs/${activeJobId}/runs/${runA?.id || 'run-001'}/results`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Results Table</span>
        </Link>
      </div>

      {/* Snapshot Configuration Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Baseline Snapshot (Run A)
          </span>
          <select
            value={runAId}
            onChange={(e) => setRunAId(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                Run #{r.run_number} ({new Date(r.started_at).toLocaleTimeString()}) — α:{((r.scoring_config?.alpha ?? 0.8) * 100).toFixed(0)}% / β:{((r.scoring_config?.beta ?? 0.2) * 100).toFixed(0)}%
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500 font-mono">
            Model: {runA?.model_name || 'Gemini 2.5 Flash'} • Total Candidates: {runA?.total_candidates || runA?.results?.length || 0}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 block">
            Comparison Snapshot (Run B)
          </span>
          <select
            value={runBId}
            onChange={(e) => setRunBId(e.target.value)}
            className="w-full px-3 py-2 bg-brand-50/50 border border-brand-200 rounded-xl text-xs font-semibold text-brand-900"
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                Run #{r.run_number} ({new Date(r.started_at).toLocaleTimeString()}) — α:{((r.scoring_config?.alpha ?? 0.8) * 100).toFixed(0)}% / β:{((r.scoring_config?.beta ?? 0.2) * 100).toFixed(0)}%
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500 font-mono">
            Model: {runB?.model_name || 'Gemini 2.5 Flash'} • Total Candidates: {runB?.total_candidates || runB?.results?.length || 0}
          </div>
        </div>
      </div>

      {/* Delta Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Candidate Ranking Shift Analysis</span>
          <span className="text-[11px] text-slate-500">
            Comparing Run #{runA?.run_number || 1} vs Run #{runB?.run_number || 2}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4 text-center">Run A Rank</th>
                <th className="py-3 px-4 text-center">Run B Rank</th>
                <th className="py-3 px-4 text-center">Rank Shift</th>
                <th className="py-3 px-4 text-center">Run A Score</th>
                <th className="py-3 px-4 text-center">Run B Score</th>
                <th className="py-3 px-4">Primary Shift Factor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runA?.results?.slice(0, 8).map((resA) => {
                const resB = runB?.results?.find((r) => r.candidate_name === resA.candidate_name) || resA;
                const rankA = resA.rank || 0;
                const rankB = resB.rank || rankA;
                const shift = rankA - rankB; // positive means climbed!

                return (
                  <tr key={resA.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {resA.candidate_name}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-700">
                      #{rankA}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-brand-700">
                      #{rankB}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {shift > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded text-[11px]">
                          <ArrowUp className="w-3 h-3" />
                          <span>+{shift}</span>
                        </span>
                      ) : shift < 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded text-[11px]">
                          <ArrowDown className="w-3 h-3" />
                          <span>{shift}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-slate-400 text-[11px]">
                          <Minus className="w-3 h-3" />
                          <span>0</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                      {resA.overall_score !== null && resA.overall_score !== undefined ? resA.overall_score.toFixed(1) : '--'}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-brand-700">
                      {resB.overall_score !== null && resB.overall_score !== undefined ? resB.overall_score.toFixed(1) : '--'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-[11px]">
                      {shift > 0
                        ? 'Higher potential fit weighting rewarded adjacent transfer competencies.'
                        : shift < 0
                        ? 'Direct fit was diluted by higher potential weight ratio.'
                        : 'Balanced direct/potential parity.'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
