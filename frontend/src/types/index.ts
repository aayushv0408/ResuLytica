export interface User {
  id: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  email: string;
  role: string;
}

export interface RequirementItem {
  id: string;
  text: string;
  category: 'REQUIRED' | 'PREFERRED' | 'EXPERIENCE' | 'EDUCATION_CERT' | 'DOMAIN';
  weight: number;
  mandatory: boolean;
  acceptance_criteria?: string;
}

export interface JobRequirementVersion {
  id: string;
  job_id: string;
  version_number: number;
  source_jd_hash: string;
  requirements: RequirementItem[];
  weights: Record<string, number>;
  approved_at: string;
}

export interface Job {
  id: string;
  job_code: string;
  title: string;
  department?: string;
  jd_raw_text?: string;
  status: 'DRAFT' | 'REQUIREMENTS_APPROVED' | 'ACTIVE' | 'ARCHIVED';
  candidate_count: number;
  shortlisted_count: number;
  flagged_count: number;
  latest_run_status?: string;
  created_at: string;
  updated_at: string;
}

export type MatchStatus =
  | 'SUPPORTED'
  | 'PARTIALLY_SUPPORTED'
  | 'CONTRADICTED'
  | 'INSUFFICIENT_INFORMATION'
  | 'PARSING_PROBLEM';

export type ReliabilityLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export type ScreeningStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'NEEDS_REVIEW'
  | 'PROCESSING_FAILED';

export type RecruiterDecisionType =
  | 'NOT_REVIEWED'
  | 'SHORTLISTED'
  | 'NOT_SHORTLISTED'
  | 'FLAGGED_FOR_REVIEW';

export interface EvidenceItem {
  id: string;
  document_id: string;
  chunk_id?: string;
  page_number?: number;
  section_name?: string;
  char_start?: number;
  char_end?: number;
  quote_text: string;
  validation_status: 'VALIDATED' | 'FAILED_UNGROUNDED';
}

export interface RequirementAssessment {
  id: string;
  requirement_id: string;
  requirement_text?: string;
  requirement_weight?: number;
  mandatory?: boolean;
  match_score?: number | null; // 1.0, 0.5, 0.0, or null (unknown)
  match_status: MatchStatus;
  explanation: string;
  validation_status: 'VALIDATED' | 'FAILED_UNGROUNDED';
  uncertainty_json?: {
    level: ReliabilityLevel;
    reasons: string[];
  };
  evidence: EvidenceItem[];
  human_override?: {
    overridden_by: string;
    override_reason: string;
    original_status: MatchStatus;
    timestamp: string;
  };
}

export interface PotentialFitItem {
  id: string;
  requirement_id: string;
  requirement_text: string;
  adjacent_evidence: string;
  transfer_index: number; // 0 to 100
  relationship_rationale: string;
  unproven_gap: string;
  suggested_interview_probes: string[];
}

export interface DiagnosticsReport {
  text_extraction_fidelity: number; // e.g. 98.5%
  char_count: number;
  quote_validation_rate: string; // e.g. "4/4 (100%)"
  anomalies: string[];
  recommended_human_actions: string[];
}

export interface CandidateRunResult {
  id: string;
  screening_run_id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email?: string;
  candidate_phone?: string;
  candidate_links?: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
  rank?: number;
  overall_score?: number | null;
  direct_fit_score?: number | null;
  potential_fit_score?: number | null;
  evidence_coverage?: number | null;
  reliability_level: ReliabilityLevel;
  screening_status: ScreeningStatus;
  review_required: boolean;
  recruiter_decision: RecruiterDecisionType;
  recruiter_notes?: string;
  decision_updated_at?: string;
  decision_by?: string;
}

export interface CandidateDossier extends CandidateRunResult {
  headline?: string;
  location?: string;
  experience_years?: number;
  assessments: RequirementAssessment[];
  potential_fit_items: PotentialFitItem[];
  diagnostics: DiagnosticsReport;
  parsed_resume_text: string;
}

export interface ScreeningRun {
  id: string;
  job_id: string;
  job_code: string;
  role_title: string;
  requirement_version_id: string;
  run_number: number;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  scoring_config: {
    alpha: number; // weight of direct fit
    beta: number;  // weight of potential fit
  };
  model_provider: string;
  model_name: string;
  prompt_version: string;
  pipeline_version: string;
  started_at: string;
  completed_at?: string;
  total_candidates: number;
  shortlisted_count: number;
  flagged_count: number;
  results: CandidateRunResult[];
}

export interface IngestedDocument {
  id: string;
  job_id: string;
  file_name: string;
  size_bytes: number;
  content_hash: string;
  mime_type: string;
  parse_status: 'PARSED' | 'PARSING' | 'PARSE_ERROR';
  candidate_name_preview?: string;
  uploaded_at: string;
  error_message?: string;
}

export interface AuditEventItem {
  id: string;
  actor_email: string;
  event_type: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, any>;
  timestamp: string;
}

export interface ExportConfig {
  workbook_type: 'DETAILED' | 'CONTACT_LIST' | 'EXECUTIVE_SUMMARY' | 'UNPROVEN_GAPS' | string;
  scope: 'ALL' | 'SHORTLISTED' | 'FLAGGED' | 'FILTERED';
  include_contact_info: boolean;
  selected_candidate_ids?: string[];
}
