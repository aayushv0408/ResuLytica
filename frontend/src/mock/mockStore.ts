import { 
  Job, 
  RequirementItem, 
  JobRequirementVersion, 
  CandidateDossier, 
  ScreeningRun, 
  IngestedDocument, 
  AuditEventItem,
  RecruiterDecisionType,
  MatchStatus
} from '../types';
import { 
  MOCK_JOBS, 
  MOCK_REQUIREMENTS, 
  MOCK_DOSSIERS, 
  MOCK_INGESTED_DOCUMENTS, 
  MOCK_SCREENING_RUNS, 
  MOCK_AUDIT_EVENTS 
} from './mockData';

class MockDataStore {
  private jobs: Job[];
  private requirements: Record<string, RequirementItem[]>;
  private dossiers: CandidateDossier[];
  private documents: IngestedDocument[];
  private runs: ScreeningRun[];
  private auditEvents: AuditEventItem[];

  constructor() {
    // Load from localStorage or initialize from mock data
    const savedJobs = localStorage.getItem('tl_mock_jobs');
    this.jobs = savedJobs ? JSON.parse(savedJobs) : [...MOCK_JOBS];

    const savedReqs = localStorage.getItem('tl_mock_reqs');
    this.requirements = savedReqs ? JSON.parse(savedReqs) : { 'job-001': [...MOCK_REQUIREMENTS] };

    const savedDossiers = localStorage.getItem('tl_mock_dossiers');
    this.dossiers = savedDossiers ? JSON.parse(savedDossiers) : [...MOCK_DOSSIERS];

    const savedDocs = localStorage.getItem('tl_mock_docs');
    this.documents = savedDocs ? JSON.parse(savedDocs) : [...MOCK_INGESTED_DOCUMENTS];

    const savedRuns = localStorage.getItem('tl_mock_runs');
    this.runs = savedRuns ? JSON.parse(savedRuns) : [...MOCK_SCREENING_RUNS];

    const savedAudit = localStorage.getItem('tl_mock_audit');
    this.auditEvents = savedAudit ? JSON.parse(savedAudit) : [...MOCK_AUDIT_EVENTS];
  }

  private save() {
    localStorage.setItem('tl_mock_jobs', JSON.stringify(this.jobs));
    localStorage.setItem('tl_mock_reqs', JSON.stringify(this.requirements));
    localStorage.setItem('tl_mock_dossiers', JSON.stringify(this.dossiers));
    localStorage.setItem('tl_mock_docs', JSON.stringify(this.documents));
    localStorage.setItem('tl_mock_runs', JSON.stringify(this.runs));
    localStorage.setItem('tl_mock_audit', JSON.stringify(this.auditEvents));
  }

  // Jobs
  public getJobs(): Job[] {
    return [...this.jobs];
  }

  public getJob(id: string): Job | undefined {
    return this.jobs.find((j) => j.id === id);
  }

  public createJob(title: string, department?: string, jd_raw_text?: string): Job {
    const nextCodeNum = this.jobs.length + 1;
    const newJob: Job = {
      id: `job-${Date.now()}`,
      job_code: `JOB-2026-000${nextCodeNum}`,
      title,
      department: department || 'General',
      jd_raw_text: jd_raw_text || '',
      status: 'DRAFT',
      candidate_count: 0,
      shortlisted_count: 0,
      flagged_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.jobs.unshift(newJob);
    this.addAudit('WORKSPACE_CREATED', 'JOB', newJob.id, { job_code: newJob.job_code, title });
    this.save();
    return newJob;
  }

  public updateJob(id: string, updates: Partial<Job>): Job {
    const index = this.jobs.findIndex((j) => j.id === id);
    if (index !== -1) {
      this.jobs[index] = { ...this.jobs[index], ...updates, updated_at: new Date().toISOString() };
      this.save();
      return this.jobs[index];
    }
    throw new Error('Job not found');
  }

  public deleteJob(id: string): void {
    this.jobs = this.jobs.filter((j) => j.id !== id);
    delete this.requirements[id];
    this.documents = this.documents.filter((d) => d.job_id !== id);
    this.runs = this.runs.filter((r) => r.job_id !== id);
    this.save();
    this.addAudit('WORKSPACE_DELETED', 'JOB', id, {});
  }

  // Requirements
  public getRequirements(jobId: string): RequirementItem[] {
    return this.requirements[jobId] || [...MOCK_REQUIREMENTS];
  }

  public saveRequirements(jobId: string, items: RequirementItem[]): void {
    // Normalize weights
    const total = items.reduce((acc, r) => acc + (r.weight || 0), 0);
    const normalized = items.map((r) => ({
      ...r,
      weight: total > 0 ? Math.round((r.weight / total) * 1000) / 10 : 0,
    }));
    this.requirements[jobId] = normalized;

    // Update job status
    const job = this.getJob(jobId);
    if (job) {
      job.status = 'REQUIREMENTS_APPROVED';
    }
    this.addAudit('REQUIREMENTS_APPROVED', 'JOB_REQUIREMENT_VERSION', jobId, { total_requirements: items.length });
    this.save();
  }

  // Documents
  public getDocuments(jobId: string): IngestedDocument[] {
    return this.documents.filter((d) => d.job_id === jobId);
  }

  public addDocument(jobId: string, fileName: string, sizeBytes: number): IngestedDocument {
    const isCorrupt = fileName.toLowerCase().includes('corrupt') || fileName.toLowerCase().includes('error');
    const newDoc: IngestedDocument = {
      id: `doc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      job_id: jobId,
      file_name: fileName,
      size_bytes: sizeBytes,
      content_hash: `${Math.random().toString(36).substring(2, 10)}...`,
      mime_type: fileName.endsWith('.docx') ? 'application/vnd.docx' : 'application/pdf',
      parse_status: isCorrupt ? 'PARSE_ERROR' : 'PARSED',
      error_message: isCorrupt ? 'Corrupt font table stream in file.' : undefined,
      candidate_name_preview: isCorrupt ? undefined : fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
      uploaded_at: new Date().toISOString(),
    };
    this.documents.push(newDoc);
    
    // Update candidate count on job
    const job = this.getJob(jobId);
    if (job) {
      job.candidate_count = this.documents.filter((d) => d.job_id === jobId && d.parse_status === 'PARSED').length;
    }
    this.save();
    return newDoc;
  }

  public deleteDocument(docId: string): void {
    this.documents = this.documents.filter((d) => d.id !== docId);
    this.save();
  }

  // Candidate Dossiers & Results
  public getCandidates(jobId: string): CandidateDossier[] {
    return [...this.dossiers];
  }

  public getCandidate(candidateId: string): CandidateDossier | undefined {
    return this.dossiers.find((d) => d.candidate_id === candidateId || d.id === candidateId);
  }

  public updateDecision(candidateId: string, decision: RecruiterDecisionType, notes?: string): void {
    const cand = this.dossiers.find((d) => d.candidate_id === candidateId || d.id === candidateId);
    if (cand) {
      cand.recruiter_decision = decision;
      if (notes !== undefined) cand.recruiter_notes = notes;
      cand.decision_updated_at = new Date().toISOString();
      cand.decision_by = 'recruiter@talentlens.ai';
      
      // Update job aggregates
      this.updateJobAggregates(cand.screening_run_id);
      this.addAudit('RECRUITER_DECISION_RECORDED', 'CANDIDATE', candidateId, { decision, candidate_name: cand.candidate_name });
      this.save();
    }
  }

  public overrideAssessment(
    candidateId: string, 
    assessmentId: string, 
    newStatus: MatchStatus, 
    reason: string
  ): void {
    const cand = this.getCandidate(candidateId);
    if (cand) {
      const assessment = cand.assessments.find((a) => a.id === assessmentId);
      if (assessment) {
        assessment.human_override = {
          overridden_by: 'recruiter@talentlens.ai',
          override_reason: reason,
          original_status: assessment.match_status,
          timestamp: new Date().toISOString(),
        };
        assessment.match_status = newStatus;
        if (newStatus === 'SUPPORTED') assessment.match_score = 1.0;
        else if (newStatus === 'PARTIALLY_SUPPORTED') assessment.match_score = 0.5;
        else if (newStatus === 'CONTRADICTED') assessment.match_score = 0.0;
        else assessment.match_score = null;
        
        this.addAudit('REQUIREMENT_OVERRIDE', 'ASSESSMENT', assessmentId, { newStatus, reason });
        this.save();
      }
    }
  }

  private updateJobAggregates(runId: string) {
    const run = this.runs.find((r) => r.id === runId);
    if (run) {
      const job = this.getJob(run.job_id);
      if (job) {
        job.shortlisted_count = this.dossiers.filter((d) => d.recruiter_decision === 'SHORTLISTED').length;
        job.flagged_count = this.dossiers.filter((d) => d.recruiter_decision === 'FLAGGED_FOR_REVIEW').length;
      }
    }
  }

  // Runs
  public getRuns(jobId: string): ScreeningRun[] {
    return this.runs.filter((r) => r.job_id === jobId || r.job_id === 'job-001');
  }

  public getRun(runId: string): ScreeningRun | undefined {
    return this.runs.find((r) => r.id === runId);
  }

  public createScreeningRun(jobId: string, alpha: number, beta: number, model: string): ScreeningRun {
    const job = this.getJob(jobId);
    const runNumber = this.runs.length + 1;
    const newRun: ScreeningRun = {
      id: `run-${Date.now()}`,
      job_id: jobId,
      job_code: job?.job_code || 'JOB-2026-0001',
      role_title: job?.title || 'Job Screening',
      requirement_version_id: `req-ver-${runNumber}`,
      run_number: runNumber,
      status: 'COMPLETED',
      scoring_config: { alpha, beta },
      model_provider: 'Google Gemini',
      model_name: model || 'gemini-2.5-flash',
      prompt_version: '1.0.0-grounded-audit',
      pipeline_version: '1.0.0',
      started_at: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
      completed_at: new Date().toISOString(),
      total_candidates: this.dossiers.length,
      shortlisted_count: this.dossiers.filter((d) => d.recruiter_decision === 'SHORTLISTED').length,
      flagged_count: this.dossiers.filter((d) => d.recruiter_decision === 'FLAGGED_FOR_REVIEW').length,
      results: this.dossiers.map((d) => ({
        id: d.id,
        screening_run_id: d.screening_run_id,
        candidate_id: d.candidate_id,
        candidate_name: d.candidate_name,
        candidate_email: d.candidate_email,
        rank: d.rank,
        overall_score: d.overall_score,
        direct_fit_score: d.direct_fit_score,
        potential_fit_score: d.potential_fit_score,
        evidence_coverage: d.evidence_coverage,
        reliability_level: d.reliability_level,
        screening_status: d.screening_status,
        review_required: d.review_required,
        recruiter_decision: d.recruiter_decision,
        recruiter_notes: d.recruiter_notes,
      })),
    };
    this.runs.unshift(newRun);
    if (job) {
      job.latest_run_status = 'COMPLETED';
      job.status = 'ACTIVE';
    }
    this.addAudit('SCREENING_RUN_EXECUTED', 'SCREENING_RUN', newRun.id, { alpha, beta, model });
    this.save();
    return newRun;
  }

  // Audit Events
  public getAuditEvents(): AuditEventItem[] {
    return [...this.auditEvents];
  }

  private addAudit(type: string, targetType: string, targetId: string, meta: Record<string, any>) {
    this.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      actor_email: 'recruiter@talentlens.ai',
      event_type: type,
      target_type: targetType,
      target_id: targetId,
      metadata: meta,
      timestamp: new Date().toISOString(),
    });
  }

  // Reset to initial mock state
  public resetToDefaults(): void {
    localStorage.removeItem('tl_mock_jobs');
    localStorage.removeItem('tl_mock_reqs');
    localStorage.removeItem('tl_mock_dossiers');
    localStorage.removeItem('tl_mock_docs');
    localStorage.removeItem('tl_mock_runs');
    localStorage.removeItem('tl_mock_audit');
    this.jobs = [...MOCK_JOBS];
    this.requirements = { 'job-001': [...MOCK_REQUIREMENTS] };
    this.dossiers = [...MOCK_DOSSIERS];
    this.documents = [...MOCK_INGESTED_DOCUMENTS];
    this.runs = [...MOCK_SCREENING_RUNS];
    this.auditEvents = [...MOCK_AUDIT_EVENTS];
  }
}

export const mockStore = new MockDataStore();
