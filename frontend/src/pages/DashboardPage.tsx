import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Briefcase, Plus, Users, Award, AlertCircle, ArrowUpRight, 
  Search, Sliders, ShieldCheck, CheckCircle2, Sparkles, Activity, RefreshCw, Trash2 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { mockStore } from '../mock/mockStore';
import { CreateJobModal } from './CreateJobModal';
import { DeleteWorkspaceModal } from './DeleteWorkspaceModal';
import { Job } from '../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [jobToDelete, setJobToDelete] = useState<Job | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchJobs = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await jobsApi.listJobs(true);
      if (data && data.length > 0) {
        setJobs(data);
        setIsDemoMode(false);
      } else {
        // Fall back to mock sample jobs for immediate presentation preview
        setJobs(mockStore.getJobs());
        setIsDemoMode(true);
      }
    } catch (err: any) {
      console.warn('Backend API unreachable, using preview mock store:', err);
      setJobs(mockStore.getJobs());
      setIsDemoMode(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const totalCandidates = jobs.reduce((sum, j) => sum + (j.candidate_count || 0), 0);
  const totalShortlisted = jobs.reduce((sum, j) => sum + (j.shortlisted_count || 0), 0);
  const totalFlagged = jobs.reduce((sum, j) => sum + (j.flagged_count || 0), 0);

  const filteredJobs = jobs.filter((j) =>
    j.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    j.job_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (j.department && j.department.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleJobCreated = (newJobId: string) => {
    fetchJobs();
    navigate(`/jobs/${newJobId}/requirements`);
  };

  const handleConfirmDelete = async (jobId: string) => {
    try {
      await jobsApi.deleteJob(jobId);
    } catch (err: any) {
      if (isDemoMode) {
        mockStore.deleteJob(jobId);
      } else {
        throw err;
      }
    }
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    setSuccessToast('Workspace deleted permanently.');
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const featuredJob = jobs[0];

  return (
    <div className="space-y-8">
      {/* Success Notification Banner */}
      {successToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-600 hover:text-emerald-800 text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              <span>Explainable AI Decision Support System</span>
            </div>
            {isDemoMode ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Demo Preview Mode
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                ● Live Backend API
              </span>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
            Recruiter Portfolio Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Monitor screening pipelines, audit source-linked evidence claims, and review candidates with decoupled direct fit and potential metrics.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={fetchJobs}
            disabled={isLoading}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs transition-colors shadow-xs"
            title="Refresh jobs"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-600' : ''}`} />
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Job Workspace</span>
          </button>
        </div>
      </div>

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Active Pipelines</span>
            <Briefcase className="w-4 h-4 text-brand-600" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900">
            {isLoading ? '--' : jobs.length}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Role workspaces active</span>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Evaluated Candidates</span>
            <Users className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900">
            {isLoading ? '--' : totalCandidates}
          </div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">100% Text Ingested</span>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Shortlisted by Recruiter</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-3xl font-bold text-emerald-600">
            {isLoading ? '--' : totalShortlisted}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Human decisions recorded</span>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Flagged for Human Review</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono text-3xl font-bold text-amber-600">
            {isLoading ? '--' : totalFlagged}
          </div>
          <span className="text-[11px] text-amber-700 font-semibold mt-1 block">Uncertainty / tenure alerts</span>
        </div>
      </div>

      {/* Featured Active Requisition Card */}
      {featuredJob && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="relative z-10 max-w-xl">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30">
                ACTIVE WORKSPACE
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {featuredJob.job_code} • {featuredJob.candidate_count} Resumes Ingested
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight">{featuredJob.title}</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Screened with grounded citations and bounded potential scoring (80% Direct / 20% Potential).
              {featuredJob.department ? ` Department: ${featuredJob.department}.` : ''}
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <Link
              to={`/jobs/${featuredJob.id}/requirements`}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
            >
              Requirements Studio
            </Link>
            <Link
              to={`/jobs/${featuredJob.id}/runs/run-001/results`}
              className="px-5 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs hover:bg-slate-100 transition-colors shadow-sm flex items-center gap-1.5"
            >
              <span>Open Results</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Requisitions Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Active Job Workspaces ({filteredJobs.length})
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search workspaces..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Job Code</th>
                  <th className="py-3.5 px-5">Role Title & Department</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Candidates Evaluated</th>
                  <th className="py-3.5 px-5">Shortlisted / Review</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <div className="inline-flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-brand-600" />
                        <span>Loading active job workspaces...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 italic">
                      No job workspaces found. Click "Create Job Workspace" to get started.
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/70 transition-colors group">
                      <td className="py-4 px-5">
                        <span className="font-mono text-brand-700 font-bold text-xs bg-brand-50 px-2 py-1 rounded border border-brand-200">
                          {job.job_code}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                          {job.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {job.department || 'General'}
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                          job.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : job.status === 'REQUIREMENTS_APPROVED'
                            ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}>
                          {job.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-700 font-semibold">
                        {job.candidate_count} candidates
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span className="text-emerald-700 font-bold">{job.shortlisted_count} short</span>
                          <span className="text-slate-300">/</span>
                          <span className="text-amber-700 font-bold">{job.flagged_count} review</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/jobs/${job.id}/requirements`}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                          >
                            Studio
                          </Link>
                          <Link
                            to={`/jobs/${job.id}/runs/run-001/results`}
                            className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition-colors inline-flex items-center gap-1"
                          >
                            <span>Results</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setJobToDelete(job)}
                            className="p-1.5 rounded-lg border border-transparent hover:border-rose-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title={`Delete ${job.job_code}`}
                            aria-label={`Delete workspace ${job.job_code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <CreateJobModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onJobCreated={handleJobCreated}
      />

      <DeleteWorkspaceModal
        isOpen={!!jobToDelete}
        job={jobToDelete}
        onClose={() => setJobToDelete(null)}
        onConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
};
