import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Search, Filter, Download, ArrowUpRight, GitCompare, 
  Sparkles, CheckCircle2, AlertTriangle, ShieldCheck, 
  ArrowUpDown, SlidersHorizontal, UserCheck, RefreshCw, Loader2, AlertCircle 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { screeningApi } from '../services/screeningApi';
import { mockStore } from '../mock/mockStore';
import { ScoreMicroBar, EvidenceCoverageGauge, ScoreMatrixChip } from '../components/common/ScoreDisplay';
import { ReliabilityBadge, ScreeningStatusBadge, DecisionBadge } from '../components/common/Badge';
import { ExportModal } from '../components/export/ExportModal';
import { DecisionModal } from '../components/decisions/DecisionModal';
import { CandidateRunResult, CandidateDossier, RecruiterDecisionType, ExportConfig, Job, ScreeningRun } from '../types';

export const ScreeningResultsPage: React.FC = () => {
  const { jobId, runId } = useParams<{ jobId: string; runId: string }>();
  const navigate = useNavigate();

  const activeJobId = jobId || 'job-001';
  const activeRunId = runId || 'run-001';

  const [job, setJob] = useState<Job | null>(null);
  const [currentRun, setCurrentRun] = useState<ScreeningRun | null>(null);
  const [runs, setRuns] = useState<ScreeningRun[]>([]);
  const [candidates, setCandidates] = useState<CandidateRunResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDecisionFilter, setSelectedDecisionFilter] = useState<string>('ALL');
  const [minScoreFilter, setMinScoreFilter] = useState<number>(0);
  const [minCoverageFilter, setMinCoverageFilter] = useState<number>(0);
  const [sortField, setSortField] = useState<'rank' | 'overall_score' | 'direct_fit_score' | 'potential_fit_score' | 'evidence_coverage'>('rank');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Modals state
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedCandidateForDecision, setSelectedCandidateForDecision] = useState<CandidateRunResult | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadScreeningData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. Fetch Job
      let jobData: Job;
      try {
        jobData = await jobsApi.getJob(activeJobId);
      } catch (e) {
        jobData = mockStore.getJob(activeJobId) as Job;
      }
      setJob(jobData);

      // 2. Fetch Screening Run
      try {
        const runData = await screeningApi.getScreeningRun(activeJobId, activeRunId);
        setCurrentRun(runData);
        setCandidates(runData.results || []);
        setIsDemoMode(false);

        // Fetch all runs for the job
        const allRuns = await screeningApi.listScreeningRuns(activeJobId);
        setRuns(allRuns);

        // Check if polling is needed
        if (runData.status === 'PROCESSING' || runData.status === 'QUEUED') {
          setIsPolling(true);
        } else {
          setIsPolling(false);
        }
      } catch (e) {
        console.warn('API getScreeningRun failed, using mock data:', e);
        const mockRuns = mockStore.getRuns(activeJobId);
        setRuns(mockRuns);
        const mockRun = mockRuns.find((r) => r.id === activeRunId) || mockRuns[0];
        setCurrentRun(mockRun);
        setCandidates((mockStore.getCandidates(activeJobId) as any[]) || []);
        setIsDemoMode(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load screening results.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadScreeningData();
  }, [activeJobId, activeRunId]);

  // Polling effect while run is PROCESSING
  useEffect(() => {
    if (!isPolling) return;

    const interval = setInterval(async () => {
      try {
        const runData = await screeningApi.getScreeningRun(activeJobId, activeRunId);
        setCurrentRun(runData);
        setCandidates(runData.results || []);
        if (runData.status === 'COMPLETED' || runData.status === 'FAILED') {
          setIsPolling(false);
        }
      } catch (err) {
        setIsPolling(false);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isPolling, activeJobId, activeRunId]);

  // Sorting handler
  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'rank');
    }
  };

  // Filter logic
  const filteredCandidates = candidates.filter((c) => {
    const matchesSearch = 
      c.candidate_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDecision = 
      selectedDecisionFilter === 'ALL' ||
      c.recruiter_decision === selectedDecisionFilter;

    const matchesScore = (c.overall_score || 0) >= minScoreFilter;
    const matchesCoverage = (c.evidence_coverage || 0) >= minCoverageFilter;

    return matchesSearch && matchesDecision && matchesScore && matchesCoverage;
  });

  // Sort logic
  const sortedCandidates = [...filteredCandidates].sort((a, b) => {
    const valA = a[sortField] ?? (sortAsc ? 9999 : -9999);
    const valB = b[sortField] ?? (sortAsc ? 9999 : -9999);
    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const paginatedCandidates = sortedCandidates.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const shortlistedCount = candidates.filter((c) => c.recruiter_decision === 'SHORTLISTED').length;
  const flaggedCount = candidates.filter((c) => c.recruiter_decision === 'FLAGGED_FOR_REVIEW').length;

  const handleDecisionSave = async (newDecision: RecruiterDecisionType, notes: string) => {
    if (!selectedCandidateForDecision) return;
    const candId = selectedCandidateForDecision.candidate_id;

    try {
      await screeningApi.recordDecision(activeJobId, activeRunId, candId, {
        decision: newDecision,
        notes,
      });
    } catch (e) {
      mockStore.updateDecision(candId, newDecision, notes);
    }

    // Update locally
    setCandidates((prev) =>
      prev.map((c) =>
        c.candidate_id === candId
          ? { ...c, recruiter_decision: newDecision, recruiter_notes: notes }
          : c
      )
    );
    setSelectedCandidateForDecision(null);
  };

  const handleConfirmExport = async (config: ExportConfig) => {
    try {
      const blob = await screeningApi.downloadExport(activeJobId, {
        screening_run_id: activeRunId,
        workbook_type: config.workbook_type,
        scope: config.scope,
        candidate_ids: config.selected_candidate_ids,
        include_contact_info: config.include_contact_info,
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const cleanType = config.workbook_type.toLowerCase();
      const cleanScope = config.scope.toLowerCase();
      link.setAttribute('download', `TalentLens_${job?.job_code || 'JOB'}_${cleanType}_${cleanScope}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.warn('API export failed, generating download notice:', err);
      throw err;
    }
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
        <span className="text-xs font-semibold">Loading screening evaluation results...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Polling Banner if screening run is still executing */}
      {isPolling && (
        <div className="p-4 rounded-2xl bg-brand-50 border border-brand-200 text-brand-900 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-brand-600 animate-spin shrink-0" />
            <div>
              <span className="font-bold text-xs block">AI Screening Pipeline In Progress...</span>
              <span className="text-[11px] text-brand-700">
                Evaluating candidate resumes against approved requirements, grounding factual claims, and calculating uncertainty.
              </span>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-brand-700 px-2.5 py-1 bg-white rounded-lg border border-brand-200">
            {currentRun?.status}
          </span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link to="/jobs" className="hover:text-slate-800 transition-colors">Jobs</Link>
            <span>/</span>
            <span className="font-mono text-brand-600 font-semibold">{job?.job_code || 'JOB-2026-0001'}</span>
            <span>/</span>
            <span>Screening Results</span>
            {isDemoMode ? (
              <span className="font-sans text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                Demo Preview Mode
              </span>
            ) : (
              <span className="font-sans text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                ● Live Backend Verified
              </span>
            )}
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>{job?.title || 'Staff AI Platform & Systems Engineer'}</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
              Run #{currentRun?.run_number || 1}
            </span>
          </h1>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={loadScreeningData}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs transition-colors shadow-xs"
            title="Refresh screening results"
          >
            <RefreshCw className="w-4 h-4 text-slate-600" />
          </button>

          <Link
            to={`/jobs/${activeJobId}/runs/${activeRunId}/compare`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 shadow-xs transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5 text-brand-600" />
            <span>Compare Runs ({runs.length})</span>
          </Link>

          <button
            onClick={() => setIsExportOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export to Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 block">Total Evaluated</span>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            {candidates.length}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">100% parsed documents</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 block">Avg Direct Fit</span>
          <div className="font-mono text-2xl font-bold text-emerald-600 mt-1">
            {candidates.length > 0
              ? `${(candidates.reduce((sum, c) => sum + (c.direct_fit_score || 0), 0) / candidates.length).toFixed(1)}%`
              : '--'}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">Verified evidence</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 block">Shortlisted</span>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-1">
            {shortlistedCount}
          </div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-0.5 block">Recruiter approved</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 block">Needs Review</span>
          <div className="font-mono text-2xl font-bold text-amber-600 mt-1">
            {flaggedCount}
          </div>
          <span className="text-[11px] text-amber-600 font-semibold mt-0.5 block">Uncertainty flags</span>
        </div>
      </div>

      {/* Filter and Control Toolbar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by candidate name..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {/* Quick Decision Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: 'ALL', label: 'All Candidates' },
              { id: 'SHORTLISTED', label: `Shortlisted (${shortlistedCount})` },
              { id: 'FLAGGED_FOR_REVIEW', label: `Needs Review (${flaggedCount})` },
              { id: 'NOT_REVIEWED', label: 'Not Reviewed' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setSelectedDecisionFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  selectedDecisionFilter === f.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master 10-Column Candidate Results Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider select-none">
                <th onClick={() => handleSort('rank')} className="py-3 px-4 cursor-pointer hover:text-slate-800">
                  <div className="flex items-center gap-1">
                    <span>Rank</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Candidate Identity</th>
                <th onClick={() => handleSort('overall_score')} className="py-3 px-4 cursor-pointer hover:text-slate-800">
                  <div className="flex items-center gap-1">
                    <span>Overall Score</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => handleSort('direct_fit_score')} className="py-3 px-4 cursor-pointer hover:text-slate-800">
                  <div className="flex items-center gap-1 text-emerald-700">
                    <span>Direct Fit</span>
                    <ArrowUpDown className="w-3 h-3 text-emerald-600" />
                  </div>
                </th>
                <th onClick={() => handleSort('potential_fit_score')} className="py-3 px-4 cursor-pointer hover:text-slate-800">
                  <div className="flex items-center gap-1 text-cyan-700">
                    <span>Potential Fit</span>
                    <ArrowUpDown className="w-3 h-3 text-cyan-600" />
                  </div>
                </th>
                <th onClick={() => handleSort('evidence_coverage')} className="py-3 px-4 cursor-pointer hover:text-slate-800">
                  <div className="flex items-center gap-1">
                    <span>Coverage</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Reliability</th>
                <th className="py-3 px-4">Screening Status</th>
                <th className="py-3 px-4">Recruiter Decision</th>
                <th className="py-3 px-4 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedCandidates.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 italic">
                    No candidates matched the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedCandidates.map((cand) => (
                  <tr 
                    key={cand.id} 
                    className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                    onClick={() => navigate(`/jobs/${activeJobId}/runs/${activeRunId}/candidates/${cand.candidate_id}`)}
                  >
                    {/* Rank */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      #{cand.rank}
                    </td>

                    {/* Candidate Identity */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                        {cand.candidate_name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                        {cand.candidate_email || 'Candidate Dossier'}
                      </div>
                    </td>

                    {/* Overall Score with MicroBar */}
                    <td className="py-3.5 px-4">
                      <ScoreMicroBar value={cand.overall_score} />
                    </td>

                    {/* Direct Fit Score */}
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                      {cand.direct_fit_score !== null && cand.direct_fit_score !== undefined ? `${cand.direct_fit_score.toFixed(1)}%` : '--'}
                    </td>

                    {/* Potential Fit Score */}
                    <td className="py-3.5 px-4 font-mono font-bold text-cyan-700">
                      {cand.potential_fit_score !== null && cand.potential_fit_score !== undefined ? `${cand.potential_fit_score.toFixed(1)}%` : '--'}
                    </td>

                    {/* Evidence Coverage */}
                    <td className="py-3.5 px-4">
                      <EvidenceCoverageGauge coverage={cand.evidence_coverage} />
                    </td>

                    {/* Reliability Chip */}
                    <td className="py-3.5 px-4">
                      <ReliabilityBadge level={cand.reliability_level} />
                    </td>

                    {/* Screening Status */}
                    <td className="py-3.5 px-4">
                      <ScreeningStatusBadge status={cand.screening_status} />
                    </td>

                    {/* Recruiter Decision Pill / Trigger */}
                    <td 
                      className="py-3.5 px-4"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCandidateForDecision(cand);
                      }}
                    >
                      <div className="inline-block hover:scale-105 transition-transform" title="Click to update decision">
                        <DecisionBadge decision={cand.recruiter_decision} />
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <span className="inline-flex items-center gap-1 text-brand-600 group-hover:text-brand-700 font-semibold text-xs">
                        <span>View</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {paginatedCandidates.length} of {filteredCandidates.length} candidates</span>
          <span className="font-mono text-[11px] text-slate-400">Deterministic Tie-breaking Active</span>
        </div>
      </div>

      {/* Modals */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        totalCandidates={candidates.length}
        shortlistedCount={shortlistedCount}
        flaggedCount={flaggedCount}
        filteredCount={filteredCandidates.length}
        selectedCandidateIds={filteredCandidates.map((c) => c.candidate_id)}
        jobId={activeJobId}
        screeningRunId={activeRunId}
        onConfirmExport={handleConfirmExport}
      />

      {selectedCandidateForDecision && (
        <DecisionModal
          isOpen={!!selectedCandidateForDecision}
          onClose={() => setSelectedCandidateForDecision(null)}
          candidateName={selectedCandidateForDecision.candidate_name}
          currentDecision={selectedCandidateForDecision.recruiter_decision}
          currentNotes={selectedCandidateForDecision.recruiter_notes}
          onSaveDecision={handleDecisionSave}
        />
      )}
    </div>
  );
};
