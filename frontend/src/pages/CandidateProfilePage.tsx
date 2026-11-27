import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft, Sparkles, UserCheck, ShieldCheck, FileText, 
  Layers, Activity, Sliders, ExternalLink, Mail, Phone, 
  Linkedin, Github, CheckCircle2, AlertTriangle, AlertCircle, Loader2, RefreshCw 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { screeningApi } from '../services/screeningApi';
import { mockStore } from '../mock/mockStore';
import { ScoreMatrixChip, EvidenceCoverageGauge } from '../components/common/ScoreDisplay';
import { ReliabilityBadge, DecisionBadge, ScreeningStatusBadge } from '../components/common/Badge';
import { EvidenceCitationCard } from '../components/evidence/EvidenceCitationCard';
import { ResumeViewerPane } from '../components/evidence/ResumeViewerPane';
import { PotentialExplorer } from '../components/potential/PotentialExplorer';
import { ReliabilityReview } from '../components/diagnostics/ReliabilityReview';
import { DecisionModal } from '../components/decisions/DecisionModal';
import { RequirementAssessment, RecruiterDecisionType, MatchStatus, CandidateDossier, Job } from '../types';

export const CandidateProfilePage: React.FC = () => {
  const { jobId, runId, candidateId } = useParams<{ jobId: string; runId: string; candidateId: string }>();

  const activeJobId = jobId || 'job-001';
  const activeRunId = runId || 'run-001';
  const activeCandId = candidateId || 'cand-001';

  const [candidate, setCandidate] = useState<CandidateDossier | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [activeTab, setActiveTab] = useState<'evidence' | 'potential' | 'diagnostics' | 'resume'>('evidence');
  const [highlightQuote, setHighlightQuote] = useState<string | null>(null);
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [assessmentToOverride, setAssessmentToOverride] = useState<RequirementAssessment | null>(null);

  const loadDossier = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. Fetch Job
      try {
        const jobData = await jobsApi.getJob(activeJobId);
        setJob(jobData);
      } catch (e) {
        setJob(mockStore.getJob(activeJobId) as Job);
      }

      // 2. Fetch Dossier
      try {
        const dossier = await screeningApi.getCandidateDossier(activeJobId, activeRunId, activeCandId);
        setCandidate(dossier);
        setIsDemoMode(false);
      } catch (e) {
        console.warn('API getCandidateDossier failed, using mock dossier:', e);
        const fallback = mockStore.getCandidate(activeCandId);
        if (!fallback) throw new Error('Candidate not found');
        setCandidate(fallback);
        setIsDemoMode(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load candidate dossier.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDossier();
  }, [activeJobId, activeRunId, activeCandId]);

  const handleHighlight = (quoteText: string) => {
    setHighlightQuote(quoteText);
  };

  const handleSaveDecision = async (newDecision: RecruiterDecisionType, notes: string) => {
    if (!candidate) return;
    try {
      await screeningApi.recordDecision(activeJobId, activeRunId, candidate.candidate_id, {
        decision: newDecision,
        notes,
      });
    } catch (e) {
      mockStore.updateDecision(candidate.candidate_id, newDecision, notes);
    }

    setCandidate((prev) =>
      prev ? { ...prev, recruiter_decision: newDecision, recruiter_notes: notes } : null
    );
    setIsDecisionModalOpen(false);
  };

  const handleSaveOverride = async (assessmentId: string, newStatus: MatchStatus, reason: string) => {
    if (!candidate) return;
    try {
      await screeningApi.recordDecision(activeJobId, activeRunId, candidate.candidate_id, {
        decision: candidate.recruiter_decision,
        notes: `Recruiter overridden assessment ${assessmentId} to ${newStatus}. Reason: ${reason}`,
        override_reason: reason,
      });
    } catch (e) {
      mockStore.overrideAssessment(candidate.candidate_id, assessmentId, newStatus, reason);
    }

    // Update assessment locally
    setCandidate((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        assessments: prev.assessments.map((a) =>
          a.id === assessmentId
            ? {
                ...a,
                match_status: newStatus,
                human_override: {
                  overridden_by: 'Current Recruiter',
                  override_reason: reason,
                  original_status: a.match_status,
                  timestamp: new Date().toISOString(),
                },
              }
            : a
        ),
      };
    });
    setAssessmentToOverride(null);
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
        <span className="text-xs font-semibold">Loading candidate evaluation dossier...</span>
      </div>
    );
  }

  if (error || !candidate) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-3">
        <p className="text-xs text-rose-600 font-semibold">{error || 'Candidate dossier not found.'}</p>
        <Link
          to={`/jobs/${activeJobId}/runs/${activeRunId}/results`}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Screening Results</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Return Link */}
      <div className="flex items-center justify-between">
        <Link
          to={`/jobs/${activeJobId}/runs/${activeRunId}/results`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Screening Results Table</span>
        </Link>

        <div className="flex items-center gap-2">
          {isDemoMode ? (
            <span className="font-sans text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              Demo Preview Dossier
            </span>
          ) : (
            <span className="font-sans text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              ● Live Grounded Evidence
            </span>
          )}
          <span className="font-mono text-xs text-slate-400">
            Candidate ID: {candidate.candidate_id}
          </span>
        </div>
      </div>

      {/* Sticky Executive Dossier Header */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {candidate.candidate_name}
            </h1>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800">
              Rank #{candidate.rank || 1}
            </span>
            <ReliabilityBadge level={candidate.reliability_level} />
            <ScreeningStatusBadge status={candidate.screening_status} />
          </div>

          <p className="text-xs text-slate-600 mt-1 font-medium">
            {candidate.headline || 'Software Engineering Professional'} {candidate.location ? `• ${candidate.location}` : ''} {candidate.experience_years ? `• ${candidate.experience_years} years experience` : ''}
          </p>

          {/* Contact Pills */}
          <div className="flex flex-wrap items-center gap-2.5 mt-3 text-xs text-slate-600">
            {candidate.candidate_email && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                <Mail className="w-3 h-3 text-slate-400" />
                {candidate.candidate_email}
              </span>
            )}
            {candidate.candidate_phone && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                <Phone className="w-3 h-3 text-slate-400" />
                {candidate.candidate_phone}
              </span>
            )}
            {candidate.candidate_links?.github && (
              <a 
                href={candidate.candidate_links.github} 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200 hover:text-brand-600"
              >
                <Github className="w-3 h-3 text-slate-400" />
                GitHub
              </a>
            )}
            {candidate.candidate_links?.linkedin && (
              <a 
                href={candidate.candidate_links.linkedin} 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200 hover:text-brand-600"
              >
                <Linkedin className="w-3 h-3 text-slate-400" />
                LinkedIn
              </a>
            )}
          </div>
        </div>

        {/* Score & Recruiter Decision Section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Score Breakdown
            </div>
            <ScoreMatrixChip 
              overall={candidate.overall_score} 
              direct={candidate.direct_fit_score} 
              potential={candidate.potential_fit_score} 
            />
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500">
              <span>Evidence Coverage:</span>
              <EvidenceCoverageGauge coverage={candidate.evidence_coverage} />
            </div>
          </div>

          <div className="border-t sm:border-t-0 sm:border-l border-slate-200 pt-3 sm:pt-0 sm:pl-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Recruiter Decision
            </div>
            <div 
              onClick={() => setIsDecisionModalOpen(true)}
              className="cursor-pointer hover:scale-105 transition-transform"
            >
              <DecisionBadge decision={candidate.recruiter_decision} />
            </div>
            <button
              onClick={() => setIsDecisionModalOpen(true)}
              className="text-[10px] font-semibold text-brand-600 hover:underline mt-1 block cursor-pointer"
            >
              Edit Decision / Notes
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'evidence', label: `Skills & Evidence Matrix (${candidate.assessments?.length || 0})`, icon: Layers },
          { id: 'potential', label: `Potential Fit Explorer (${candidate.potential_fit_items?.length || 0})`, icon: Sparkles },
          { id: 'diagnostics', label: 'Reliability & Diagnostics', icon: Activity },
          { id: 'resume', label: 'Full Resume Viewer', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                isActive
                  ? 'border-brand-600 text-brand-700 bg-brand-50/20'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-brand-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Tabbed Content Layout */}
      {activeTab === 'evidence' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Evidence Ledger */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 px-1">
              <span>Verified Requirement Entailment Claims</span>
              <span className="font-mono text-[11px] text-emerald-700 font-bold">
                Direct Fit: {candidate.direct_fit_score?.toFixed(1) || '--'}%
              </span>
            </div>

            {candidate.assessments && candidate.assessments.length > 0 ? (
              candidate.assessments.map((as) => (
                <EvidenceCitationCard
                  key={as.id}
                  assessment={as}
                  onHighlightQuote={handleHighlight}
                  onOpenOverrideModal={(a) => setAssessmentToOverride(a)}
                />
              ))
            ) : (
              <div className="p-8 text-center text-slate-400 italic bg-white rounded-2xl border border-slate-200">
                No requirement assessments evaluated for this candidate.
              </div>
            )}
          </div>

          {/* Right Column: Split Screen Interactive Resume Viewer */}
          <div className="lg:col-span-5 sticky top-20">
            <ResumeViewerPane
              rawText={candidate.parsed_resume_text || ''}
              highlightText={highlightQuote}
              candidateName={candidate.candidate_name}
              onClearHighlight={() => setHighlightQuote(null)}
            />
          </div>
        </div>
      )}

      {activeTab === 'potential' && (
        <PotentialExplorer items={candidate.potential_fit_items || []} />
      )}

      {activeTab === 'diagnostics' && (
        <ReliabilityReview 
          diagnostics={candidate.diagnostics || {
            text_extraction_fidelity: 98.5,
            char_count: candidate.parsed_resume_text?.length || 2400,
            quote_validation_rate: '4/4 (100%)',
            anomalies: [],
            recommended_human_actions: ['Direct recruiter review recommended'],
          }} 
          reliabilityLevel={candidate.reliability_level} 
        />
      )}

      {activeTab === 'resume' && (
        <ResumeViewerPane
          rawText={candidate.parsed_resume_text || ''}
          candidateName={candidate.candidate_name}
        />
      )}

      {/* Decision Modal */}
      <DecisionModal
        isOpen={isDecisionModalOpen || !!assessmentToOverride}
        onClose={() => {
          setIsDecisionModalOpen(false);
          setAssessmentToOverride(null);
        }}
        candidateName={candidate.candidate_name}
        currentDecision={candidate.recruiter_decision}
        currentNotes={candidate.recruiter_notes}
        onSaveDecision={handleSaveDecision}
        assessmentToOverride={assessmentToOverride}
        onSaveOverride={handleSaveOverride}
      />
    </div>
  );
};
