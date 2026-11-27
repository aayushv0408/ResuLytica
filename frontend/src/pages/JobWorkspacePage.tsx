import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Sparkles, Save, CheckCircle2, AlertTriangle, ArrowLeft, 
  Sliders, FileText, UploadCloud, Layers, ShieldCheck, Play 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { RequirementItem } from '../types';

export const JobWorkspacePage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const queryClient = useQueryClient();

  const [jdText, setJdText] = useState('');
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [activeTab, setActiveTab] = useState<'requirements' | 'candidates'>('requirements');

  const { data: job, isLoading: jobLoading } = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => jobsApi.getJob(jobId!),
    enabled: !!jobId,
  });

  const { data: reqVersion } = useQuery({
    queryKey: ['requirements', jobId],
    queryFn: () => jobsApi.getRequirements(jobId!),
    enabled: !!jobId,
  });

  // Sync initial JD text & requirements when loaded
  React.useEffect(() => {
    if (job?.jd_raw_text && !jdText) {
      setJdText(job.jd_raw_text);
    }
  }, [job]);

  React.useEffect(() => {
    if (reqVersion?.requirements && reqVersion.requirements.length > 0 && requirements.length === 0) {
      setRequirements(reqVersion.requirements);
    }
  }, [reqVersion]);

  const updateJdMutation = useMutation({
    mutationFn: (text: string) => jobsApi.updateJobDescription(jobId!, text),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
    },
  });

  const approveRequirementsMutation = useMutation({
    mutationFn: (reqs: RequirementItem[]) => jobsApi.approveRequirements(jobId!, reqs),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requirements', jobId] });
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
    },
  });

  const handleWeightChange = (index: number, newWeight: number) => {
    const updated = [...requirements];
    updated[index].weight = Math.max(0, newWeight);
    setRequirements(updated);
  };

  const handleMandatoryToggle = (index: number) => {
    const updated = [...requirements];
    updated[index].mandatory = !updated[index].mandatory;
    setRequirements(updated);
  };

  const handleAddDefaultRequirements = () => {
    const defaults: RequirementItem[] = [
      {
        id: 'req-001',
        text: '3+ years building scalable software with Python or Go',
        category: 'REQUIRED',
        weight: 35.0,
        mandatory: true,
        acceptance_criteria: 'Production deployment experience in cloud environment.',
      },
      {
        id: 'req-002',
        text: 'Experience deploying microservices with Docker and Kubernetes',
        category: 'EXPERIENCE',
        weight: 25.0,
        mandatory: false,
        acceptance_criteria: 'Mentions container orchestration, Helm, or cluster management.',
      },
      {
        id: 'req-003',
        text: 'Hands-on experience with LLMs, Vector Databases, or RAG architecture',
        category: 'REQUIRED',
        weight: 25.0,
        mandatory: false,
        acceptance_criteria: 'Experience with LangChain, embeddings, pgvector, or prompt engineering.',
      },
      {
        id: 'req-004',
        text: 'B.S. or M.S. in Computer Science or equivalent practical experience',
        category: 'EDUCATION_CERT',
        weight: 15.0,
        mandatory: false,
        acceptance_criteria: 'Relevant STEM degree or demonstrably equivalent industry tenure.',
      },
    ];
    setRequirements(defaults);
  };

  const totalWeight = requirements.reduce((acc, r) => acc + (r.weight || 0), 0);

  const handleApprove = () => {
    if (requirements.length === 0) return;
    approveRequirementsMutation.mutate(requirements);
  };

  if (jobLoading || !job) {
    return <div className="p-8 text-center text-slate-500">Loading workspace...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Workspaces
        </Link>
        <span className="text-slate-600">/</span>
        <span className="font-mono text-brand-400 text-xs">{job.job_code}</span>
      </div>

      {/* Workspace Header */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 mb-8 backdrop-blur-md shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">{job.title}</h1>
            <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-brand-500/10 text-brand-400 border border-brand-500/20">
              {job.job_code}
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 uppercase tracking-wide">
              {job.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Department: <span className="text-slate-300 font-medium">{job.department || 'General'}</span> • Created on {new Date(job.created_at).toLocaleDateString()}
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('requirements')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'requirements'
                ? 'bg-brand-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Requirements Studio
          </button>
          <button
            onClick={() => setActiveTab('candidates')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'candidates'
                ? 'bg-brand-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Resumes ({job.candidate_count})
          </button>
        </div>
      </div>

      {/* Main Studio View */}
      {activeTab === 'requirements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Job Description Text */}
          <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <FileText className="w-4 h-4 text-brand-400" />
                <span>Job Description Source</span>
              </div>
              <button
                onClick={() => updateJdMutation.mutate(jdText)}
                disabled={updateJdMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {updateJdMutation.isPending ? 'Saving...' : 'Save JD'}
              </button>
            </div>

            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste complete Job Description here..."
              rows={16}
              className="w-full flex-1 p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-600 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-brand-500 leading-relaxed"
            />
            <p className="text-[11px] text-slate-400 mt-3">
              This text serves as the canonical source hash for versioned requirement snapshots.
            </p>
          </div>

          {/* Right Column: Requirements & Weighting Canvas */}
          <div className="lg:col-span-7 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-brand-400" />
                  Approved Requirements Snapshot
                </h3>
                <p className="text-[11px] text-slate-400">
                  Configure weights and mandatory criteria. System normalizes weights to 100%.
                </p>
              </div>

              {requirements.length === 0 && (
                <button
                  onClick={handleAddDefaultRequirements}
                  className="px-3 py-1.5 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 text-xs font-semibold border border-brand-500/30 transition-colors"
                >
                  Load Template Criteria
                </button>
              )}
            </div>

            {/* Normalization Meter */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 mb-6">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-400 font-medium">Weight Allocation</span>
                <span className={`font-mono font-bold ${
                  Math.abs(totalWeight - 100) < 0.1 ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {totalWeight.toFixed(1)}% (Auto-Normalizes to 100%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.min(totalWeight, 100)}%` }}
                />
              </div>
            </div>

            {/* Requirements List */}
            <div className="space-y-4 flex-1 overflow-y-auto max-h-[480px] pr-2">
              {requirements.length === 0 ? (
                <div className="p-8 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  No criteria defined yet. Click "Load Template Criteria" or paste a JD to generate requirements.
                </div>
              ) : (
                requirements.map((req, idx) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                            {req.id}
                          </span>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                            {req.category}
                          </span>
                          {req.mandatory && (
                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                              Mandatory
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={req.text}
                          onChange={(e) => {
                            const updated = [...requirements];
                            updated[idx].text = e.target.value;
                            setRequirements(updated);
                          }}
                          className="w-full bg-transparent border-none text-xs text-slate-100 font-medium focus:outline-none focus:ring-0 p-0"
                        />
                      </div>

                      {/* Weight Controller */}
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <label className="text-slate-400 text-[11px]">Weight:</label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          max="100"
                          value={req.weight}
                          onChange={(e) => handleWeightChange(idx, parseFloat(e.target.value) || 0)}
                          className="w-16 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-right text-brand-300 focus:outline-none focus:border-brand-500"
                        />
                        <span className="text-slate-500">%</span>
                      </div>
                    </div>

                    {/* Mandatory Checkbox */}
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/60">
                      <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={req.mandatory}
                          onChange={() => handleMandatoryToggle(idx)}
                          className="rounded bg-slate-900 border-slate-700 text-brand-600 focus:ring-brand-500"
                        />
                        <span>Enforce as mandatory job criterion</span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        {req.acceptance_criteria || 'Evidence must show direct experience'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Approval Call to Action */}
            <div className="pt-6 mt-4 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Approving locks an immutable versioned snapshot.</span>
              </div>
              <button
                onClick={handleApprove}
                disabled={requirements.length === 0 || approveRequirementsMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs shadow-lg shadow-brand-500/20 transition-all disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {approveRequirementsMutation.isPending ? 'Freezing Snapshot...' : 'Approve & Freeze Requirements'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Candidates & Screening Runner View */
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 shadow-xl text-center">
          <UploadCloud className="w-12 h-12 text-brand-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white mb-1">Batch Candidate Ingestion</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-6">
            Upload candidate resumes in PDF or DOCX format. PyMuPDF and python-docx extract layout text and character offsets for grounded evidence validation.
          </p>

          <div className="max-w-md mx-auto p-6 border-2 border-dashed border-slate-800 rounded-2xl bg-slate-950/40 hover:border-brand-500/50 transition-colors cursor-pointer mb-6">
            <span className="text-xs text-slate-400">
              Drag & Drop multi-file resumes here, or click to browse
            </span>
          </div>

          <div className="inline-flex items-center gap-3">
            <button
              disabled
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-800 text-slate-500 text-xs font-semibold cursor-not-allowed"
            >
              <Play className="w-4 h-4" />
              Start Screening Run (Phase 2 Ingestion Ready)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
