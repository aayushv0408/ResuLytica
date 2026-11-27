import { apiClient } from './apiClient';
import { 
  ScreeningRun, 
  CandidateDossier, 
  RecruiterDecisionType
} from '../types';

export interface ScreeningRunCreatePayload {
  alpha?: number;
  beta?: number;
  model_provider?: string;
  model_name?: string;
}

export interface RecruiterDecisionPayload {
  decision: RecruiterDecisionType;
  notes?: string;
  override_reason?: string;
}

export interface ExportConfigPayload {
  screening_run_id: string;
  workbook_type: 'DETAILED' | 'CONTACT_LIST' | 'EXECUTIVE_SUMMARY' | 'UNPROVEN_GAPS' | string;
  scope: 'ALL' | 'SHORTLISTED' | 'FLAGGED' | 'FILTERED' | string;
  include_contact_info?: boolean;
  candidate_ids?: string[];
}

export interface ExportPreviewResponse {
  workbook_type: string;
  scope: string;
  candidate_count: number;
  included_sheets: string[];
  total_columns: number;
}

export const screeningApi = {
  // Trigger screening run
  triggerScreeningRun: async (
    jobId: string, 
    payload: ScreeningRunCreatePayload = { alpha: 0.7, beta: 0.3 }
  ): Promise<ScreeningRun> => {
    const response = await apiClient.post<ScreeningRun>(`/jobs/${jobId}/runs`, payload);
    return response.data;
  },

  // List all runs for a job
  listScreeningRuns: async (jobId: string): Promise<ScreeningRun[]> => {
    const response = await apiClient.get<ScreeningRun[]>(`/jobs/${jobId}/runs`);
    return response.data;
  },

  // Get run details
  getScreeningRun: async (jobId: string, runId: string): Promise<ScreeningRun> => {
    const response = await apiClient.get<ScreeningRun>(`/jobs/${jobId}/runs/${runId}`);
    return response.data;
  },

  // Get candidate dossier with evidence and uncertainty
  getCandidateDossier: async (
    jobId: string, 
    runId: string, 
    candidateId: string
  ): Promise<CandidateDossier> => {
    const response = await apiClient.get<CandidateDossier>(
      `/jobs/${jobId}/runs/${runId}/candidates/${candidateId}`
    );
    return response.data;
  },

  // Record recruiter human decision
  recordDecision: async (
    jobId: string, 
    runId: string, 
    candidateId: string, 
    payload: RecruiterDecisionPayload
  ): Promise<{ message: string; decision: string }> => {
    const response = await apiClient.post<{ message: string; decision: string }>(
      `/jobs/${jobId}/runs/${runId}/candidates/${candidateId}/decision`,
      payload
    );
    return response.data;
  },

  // Preview Excel Export
  previewExport: async (
    jobId: string, 
    payload: ExportConfigPayload
  ): Promise<ExportPreviewResponse> => {
    const response = await apiClient.post<ExportPreviewResponse>(
      `/jobs/${jobId}/export/preview`, 
      payload
    );
    return response.data;
  },

  // Download Excel Export (as binary blob)
  downloadExport: async (
    jobId: string, 
    payload: ExportConfigPayload
  ): Promise<Blob> => {
    const response = await apiClient.post(
      `/jobs/${jobId}/export/download`, 
      payload, 
      { responseType: 'blob' }
    );
    return response.data;
  },
};
