import { apiClient } from './apiClient';

export interface DocumentUploadItem {
  id: string;
  job_id: string;
  document_type?: string;
  original_filename: string;
  content_hash?: string;
  mime_type?: string;
  size_bytes?: number;
  parse_status: string;
  created_at?: string;
  error_message?: string;
}

export interface DocumentUploadResponse {
  total_uploaded: number;
  successful_parses: number;
  failed_parses: number;
  documents: DocumentUploadItem[];
}

export const documentApi = {
  // Batch upload resume files
  uploadResumes: async (jobId: string, files: File[]): Promise<DocumentUploadResponse> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    const response = await apiClient.post<DocumentUploadResponse>(
      `/jobs/${jobId}/resumes/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  // List all uploaded documents for a job
  listDocuments: async (jobId: string): Promise<DocumentUploadItem[]> => {
    const response = await apiClient.get<DocumentUploadItem[]>(`/jobs/${jobId}/documents`);
    return response.data;
  },

  // Get status of a single document
  getDocumentStatus: async (jobId: string, documentId: string): Promise<DocumentUploadItem> => {
    const response = await apiClient.get<DocumentUploadItem>(`/jobs/${jobId}/documents/${documentId}/status`);
    return response.data;
  },

  // Retry document processing
  retryDocument: async (jobId: string, documentId: string): Promise<DocumentUploadItem> => {
    const response = await apiClient.post<DocumentUploadItem>(`/jobs/${jobId}/documents/${documentId}/retry`);
    return response.data;
  },

  // List candidate records
  listCandidates: async (jobId: string, skip: number = 0, limit: number = 100): Promise<any[]> => {
    const response = await apiClient.get<any[]>(`/jobs/${jobId}/candidates`, {
      params: { skip, limit },
    });
    return response.data;
  },
};

