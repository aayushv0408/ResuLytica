import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  UploadCloud, Sliders, ArrowLeft, ArrowRight, 
  CheckCircle2, Play, Sparkles, ShieldCheck, RefreshCw, Loader2, AlertCircle 
} from 'lucide-react';
import { jobsApi } from '../services/jobsApi';
import { documentApi, DocumentUploadItem } from '../services/documentApi';
import { screeningApi } from '../services/screeningApi';
import { mockStore } from '../mock/mockStore';
import { MultiFileDropzone } from '../components/upload/MultiFileDropzone';
import { ScreeningConfigModal } from './ScreeningConfigModal';
import { IngestedDocument, Job } from '../types';
import { SYNTHETIC_DEMO_RESUMES } from '../mock/syntheticResumes';

export const ResumeUploadPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [documents, setDocuments] = useState<IngestedDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const activeJobId = jobId || 'job-001';

  const mapBackendDoc = (doc: DocumentUploadItem | any): IngestedDocument => ({
    id: doc.id,
    job_id: doc.job_id || activeJobId,
    file_name: doc.original_filename || doc.file_name || 'Resume.pdf',
    size_bytes: doc.size_bytes || 24000,
    content_hash: doc.content_hash || doc.id,
    mime_type: doc.mime_type || 'application/pdf',
    parse_status: (doc.parse_status as any) || 'PARSED',
    uploaded_at: doc.created_at || doc.uploaded_at || new Date().toISOString(),
    error_message: doc.error_message,
  });

  const loadData = async () => {
    setIsLoading(true);
    setUploadError(null);
    try {
      // 1. Fetch Job
      let currentJob: Job;
      try {
        currentJob = await jobsApi.getJob(activeJobId);
        setIsDemoMode(false);
      } catch (e) {
        const fallback = mockStore.getJob(activeJobId);
        if (!fallback) throw new Error('Workspace not found');
        currentJob = fallback;
        setIsDemoMode(true);
      }
      setJob(currentJob);

      // 2. Fetch Documents
      try {
        const docs = await documentApi.listDocuments(activeJobId);
        if (docs && docs.length > 0) {
          setDocuments(docs.map(mapBackendDoc));
        } else if (isDemoMode || activeJobId === 'job-001') {
          setDocuments(mockStore.getDocuments(activeJobId));
        } else {
          setDocuments([]);
        }
      } catch (e) {
        if (activeJobId === 'job-001') {
          setDocuments(mockStore.getDocuments(activeJobId));
        } else {
          setDocuments([]);
        }
      }
    } catch (err: any) {
      setUploadError(err.message || 'Failed to load workspace.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeJobId]);

  const handleUploadFiles = async (files: File[]) => {
    if (!job) return;
    setIsUploading(true);
    setUploadError(null);
    try {
      const response = await documentApi.uploadResumes(job.id, files);
      if (response && response.documents) {
        // Refresh documents from backend
        const updatedDocs = await documentApi.listDocuments(job.id);
        setDocuments(updatedDocs.map(mapBackendDoc));
      }
    } catch (err: any) {
      console.warn('Backend upload failed, staging in mock store:', err);
      files.forEach((file) => {
        mockStore.addDocument(job.id, file.name, file.size);
      });
      setDocuments(mockStore.getDocuments(job.id));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = (docId: string) => {
    mockStore.deleteDocument(docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleLoadSyntheticDemo = async () => {
    const demoFiles = SYNTHETIC_DEMO_RESUMES.map(
      (seed) => new File([seed.text], seed.fileName, { type: seed.mimeType })
    );
    await handleUploadFiles(demoFiles);
  };

  const handleLaunchScreening = async (alpha: number, beta: number, model: string) => {
    if (!job) return;
    try {
      const run = await screeningApi.triggerScreeningRun(job.id, {
        alpha,
        beta,
        model_name: model,
      });
      navigate(`/jobs/${job.id}/runs/${run.id}/results`);
    } catch (err: any) {
      console.warn('Backend screening launch failed, launching via mockStore:', err);
      const run = mockStore.createScreeningRun(job.id, alpha, beta, model);
      navigate(`/jobs/${job.id}/runs/${run.id}/results`);
    }
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
        <span className="text-xs font-semibold">Loading batch resume ingestion workspace...</span>
      </div>
    );
  }

  if (!job) {
    return <div className="p-12 text-center text-slate-500">Workspace not found.</div>;
  }

  const validCount = documents.filter((d) => d.parse_status === 'PARSED').length;

  return (
    <div className="space-y-6">
      {/* Upload error banner if any */}
      {uploadError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{uploadError}</span>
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
            <span>Candidate Resumes</span>
            {isDemoMode && (
              <span className="font-sans text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded font-bold">
                Demo
              </span>
            )}
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Batch Resume Ingestion</span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
              {documents.length} Files Uploaded
            </span>
          </h1>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={loadData}
            disabled={isLoading || isUploading}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs transition-colors shadow-xs"
            title="Refresh documents"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading || isUploading ? 'animate-spin text-brand-600' : ''}`} />
          </button>

          <Link
            to={`/jobs/${job.id}/requirements`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl shadow-xs transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-brand-600" />
            <span>Requirements Studio</span>
          </Link>

          <button
            disabled={validCount === 0 || isUploading}
            onClick={() => setIsConfigModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>Screen Candidates ({validCount}) →</span>
          </button>
        </div>
      </div>

      {/* Pre-Flight Checklist Card */}
      <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-brand-600 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-brand-950 block">Pre-Flight Screening Status: Ready</span>
            <span className="text-brand-800 text-[11px]">
              Frozen Snapshot: <strong className="font-mono">v1.0 (Approved)</strong> • Direct/Potential: 80/20 • Model: Gemini 2.5 Flash
            </span>
          </div>
        </div>

        <button
          onClick={() => setIsConfigModalOpen(true)}
          disabled={validCount === 0 || isUploading}
          className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold text-xs shadow-xs transition-colors self-start sm:self-auto cursor-pointer disabled:opacity-50"
        >
          Review & Launch Screening Run →
        </button>
      </div>

      {/* Multi-File Ingestion Dropzone & Ledger */}
      <MultiFileDropzone
        documents={documents}
        onUploadFiles={handleUploadFiles}
        onDeleteDocument={handleDeleteDocument}
        onLaunchScreening={() => setIsConfigModalOpen(true)}
        onLoadSyntheticDemo={handleLoadSyntheticDemo}
      />

      {/* Screening Configuration Modal */}
      <ScreeningConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        candidateCount={validCount}
        roleTitle={job.title}
        onLaunch={handleLaunchScreening}
      />
    </div>
  );
};
