import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Sliders, FileText, UploadCloud, Save, CheckCircle2, 
  Sparkles, Plus, Trash2, ArrowRight, ShieldCheck, ArrowLeft, RefreshCw, Loader2 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { mockStore } from '../mock/mockStore';
import { WeightNormalizationMeter } from '../components/common/ScoreDisplay';
import { DeleteWorkspaceModal } from './DeleteWorkspaceModal';
import { RequirementItem, Job } from '../types';

export const RequirementsStudioPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [jdText, setJdText] = useState('');
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const activeJobId = jobId || 'job-001';

  const handleDeleteWorkspace = async (jobIdToDelete: string) => {
    try {
      await jobsApi.deleteJob(jobIdToDelete);
    } catch (e) {
      if (isDemoMode) {
        mockStore.deleteJob(jobIdToDelete);
      } else {
        throw e;
      }
    }
    navigate('/jobs');
  };

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Fetch job workspace details
      let currentJob: Job;
      try {
        currentJob = await jobsApi.getJob(activeJobId);
        setIsDemoMode(false);
      } catch (e) {
        console.warn('API getJob failed, falling back to mockStore:', e);
        const fallback = mockStore.getJob(activeJobId);
        if (!fallback) throw new Error('Workspace not found');
        currentJob = fallback;
        setIsDemoMode(true);
      }
      setJob(currentJob);
      setJdText(currentJob.jd_raw_text || '');

      // Fetch requirements snapshot
      try {
        const reqVersion = await jobsApi.getRequirements(activeJobId);
        if (reqVersion && reqVersion.requirements && reqVersion.requirements.length > 0) {
          setRequirements(reqVersion.requirements);
        } else if (currentJob.jd_raw_text && currentJob.jd_raw_text.trim().length > 30) {
          // Auto-extract requirements from the custom JD if no approved version exists yet
          try {
            const extracted = await jobsApi.extractRequirements(activeJobId, currentJob.jd_raw_text);
            if (extracted && extracted.length > 0) {
              setRequirements(extracted);
            } else {
              setRequirements(mockStore.getRequirements(activeJobId));
            }
          } catch (extErr) {
            setRequirements(mockStore.getRequirements(activeJobId));
          }
        } else {
          setRequirements(mockStore.getRequirements(activeJobId));
        }
      } catch (e) {
        setRequirements(mockStore.getRequirements(activeJobId));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load job requirements.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeJobId]);

  const totalWeight = requirements.reduce((acc, r) => acc + (r.weight || 0), 0);

  const handleWeightChange = (index: number, newWeight: number) => {
    const updated = [...requirements];
    updated[index].weight = Math.max(0, newWeight);
    setRequirements(updated);
  };

  const handleTextChange = (index: number, newText: string) => {
    const updated = [...requirements];
    updated[index].text = newText;
    setRequirements(updated);
  };

  const handleMandatoryToggle = (index: number) => {
    const updated = [...requirements];
    updated[index].mandatory = !updated[index].mandatory;
    setRequirements(updated);
  };

  const handleCategoryChange = (index: number, newCategory: any) => {
    const updated = [...requirements];
    updated[index].category = newCategory;
    setRequirements(updated);
  };

  const handleDeleteRequirement = (index: number) => {
    if (requirements.length <= 1) return;
    const updated = requirements.filter((_, i) => i !== index);
    setRequirements(updated);
  };

  const handleAddCriterion = () => {
    const newReq: RequirementItem = {
      id: `req-${String(requirements.length + 1).padStart(3, '0')}`,
      text: 'New verifiable skill or domain experience requirement',
      category: 'REQUIRED',
      weight: 15.0,
      mandatory: false,
      acceptance_criteria: 'Evidence must show direct production tenure.',
    };
    setRequirements([...requirements, newReq]);
  };

  const handleExtractFromJD = async () => {
    if (!jdText.trim()) return;
    setIsExtracting(true);
    try {
      const extracted = await jobsApi.extractRequirements(activeJobId, jdText);
      if (extracted && extracted.length > 0) {
        setRequirements(extracted);
        setSuccessToast(`Extracted ${extracted.length} hiring criteria tailored to Job Description.`);
        setTimeout(() => setSuccessToast(null), 3500);
      }
    } catch (err: any) {
      console.warn('AI extraction failed:', err);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSaveJD = async () => {
    if (!job) return;
    setIsSaving(true);
    try {
      await jobsApi.updateJobDescription(job.id, jdText);
      setSuccessToast('Job Description source updated and saved to database.');
    } catch (e) {
      mockStore.updateJob(job.id, { jd_raw_text: jdText });
      setSuccessToast('Job Description saved to local workspace.');
    } finally {
      setIsSaving(false);
      setTimeout(() => setSuccessToast(null), 3000);
    }
  };

  const handleApproveSnapshot = async () => {
    if (requirements.length === 0 || !job) return;
    setIsApproving(true);
    try {
      const approvedVersion = await jobsApi.approveRequirements(job.id, requirements);
      if (approvedVersion && approvedVersion.requirements) {
        setRequirements(approvedVersion.requirements);
      }
      setSuccessToast('Snapshot v1.0 approved and frozen. Ready for candidate screening.');
      setTimeout(() => {
        setSuccessToast(null);
        navigate(`/jobs/${job.id}/resumes`);
      }, 1000);
    } catch (err: any) {
      console.warn('Backend approveRequirements failed, approving in mock store:', err);
      mockStore.saveRequirements(job.id, requirements);
      setSuccessToast('Snapshot approved and frozen locally.');
      setTimeout(() => {
        setSuccessToast(null);
        navigate(`/jobs/${job.id}/resumes`);
      }, 1000);
    } finally {
      setIsApproving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
        <span className="text-xs font-semibold">Loading requirements studio...</span>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-3">
        <p className="text-xs text-rose-600 font-semibold">{error || 'Workspace not found.'}</p>
        <button
          onClick={loadData}
          className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Success Feedback Banner */}
      {successToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link to="/jobs" className="hover:text-slate-800 transition-colors">Workspaces</Link>
            <span>/</span>
            <span className="font-mono text-brand-600 font-semibold">{job.job_code}</span>
            <span>/</span>
            <span>Requirements Studio</span>
            {isDemoMode && (
              <span className="font-sans text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded font-bold">
                Demo
              </span>
            )}
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>{job.title}</span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
              {job.job_code}
            </span>
          </h1>
        </div>

        {/* Studio Sub-Navigation */}
        <div className="flex items-center gap-2">
          <Link
            to={`/jobs/${job.id}/resumes`}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl shadow-xs transition-colors"
          >
            <UploadCloud className="w-4 h-4 text-brand-600" />
            <span>Candidate Resumes ({job.candidate_count || 0})</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-600 font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
            title="Delete this workspace"
          >
            <Trash2 className="w-4 h-4 text-slate-400 group-hover:text-rose-500" />
            <span className="hidden sm:inline">Delete Workspace</span>
          </button>
        </div>
      </div>

      {/* Main Studio Split Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Job Description Text Source */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FileText className="w-4 h-4 text-brand-600" />
              <span>Job Description Source</span>
            </div>
            <button
              onClick={handleSaveJD}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{isSaving ? 'Saving...' : 'Save JD'}</span>
            </button>
          </div>

          <textarea
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            rows={18}
            placeholder="Paste Job Description here..."
            className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:bg-white focus:ring-1 focus:ring-brand-500 leading-relaxed"
          />

          <p className="text-[11px] text-slate-500 leading-tight">
            Canonical source text is hashed using SHA-256 to ensure full traceability and reproducibility across screening runs.
          </p>
        </div>

        {/* Right Column: Requirements Review & Weight Normalization */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-brand-600" />
                <span>Extracted Requirements ({requirements.length} Criteria)</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tune importance weights, mandatory criteria, and acceptance definitions.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handleExtractFromJD}
                disabled={isExtracting || !jdText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold rounded-lg border border-brand-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isExtracting ? 'animate-spin' : 'text-brand-600'}`} />
                <span>{isExtracting ? 'Extracting...' : 'Auto-Extract from JD'}</span>
              </button>

              <button
                onClick={handleAddCriterion}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Criterion</span>
              </button>
            </div>
          </div>

          {/* Dynamic 100% Weight Normalization Meter */}
          <WeightNormalizationMeter totalWeight={totalWeight} />

          {/* Requirements List */}
          <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
            {requirements.map((req, idx) => (
              <div
                key={req.id || idx}
                className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 hover:border-slate-300 transition-colors space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {req.id}
                      </span>

                      <select
                        value={req.category}
                        onChange={(e) => handleCategoryChange(idx, e.target.value)}
                        className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                      >
                        <option value="REQUIRED">Core Required</option>
                        <option value="EXPERIENCE">Experience</option>
                        <option value="PREFERRED">Preferred</option>
                        <option value="EDUCATION_CERT">Education / Cert</option>
                        <option value="DOMAIN">Domain Knowledge</option>
                      </select>

                      {req.mandatory && (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          Mandatory
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      value={req.text}
                      onChange={(e) => handleTextChange(idx, e.target.value)}
                      className="w-full bg-transparent border-none text-xs font-bold text-slate-900 focus:outline-none p-0 focus:ring-0"
                    />
                  </div>

                  {/* Weight Controller */}
                  <div className="flex items-center gap-1.5 font-mono text-xs shrink-0">
                    <label className="text-[11px] text-slate-500 font-semibold">Weight:</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      value={req.weight}
                      onChange={(e) => handleWeightChange(idx, parseFloat(e.target.value) || 0)}
                      className="w-16 px-2 py-1 bg-white border border-slate-200 rounded-lg text-right font-bold text-brand-700 focus:ring-1 focus:ring-brand-500"
                    />
                    <span className="text-slate-400">%</span>
                  </div>
                </div>

                {/* Mandatory Checkbox & Delete */}
                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={req.mandatory}
                      onChange={() => handleMandatoryToggle(idx)}
                      className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                    />
                    <span>Enforce as mandatory criterion (Must be met)</span>
                  </label>

                  <button
                    onClick={() => handleDeleteRequirement(idx)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Delete criterion"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Approval Call to Action */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Approving freezes an immutable version snapshot.</span>
            </div>

            <button
              onClick={handleApproveSnapshot}
              disabled={isApproving || requirements.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isApproving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{isApproving ? 'Freezing Snapshot...' : 'Approve & Freeze Snapshot v1.0 →'}</span>
            </button>
          </div>
        </div>
      </div>

      <DeleteWorkspaceModal
        isOpen={isDeleteModalOpen}
        job={job}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirmDelete={handleDeleteWorkspace}
      />
    </div>
  );
};
