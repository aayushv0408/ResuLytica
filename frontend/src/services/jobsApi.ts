import { apiClient } from './apiClient';
import { Job, JobRequirementVersion, RequirementItem } from '../types';

export const jobsApi = {
  listJobs: async (includeArchived: boolean = false): Promise<Job[]> => {
    const response = await apiClient.get<Job[]>('/jobs', {
      params: { include_archived: includeArchived },
    });
    return response.data;
  },

  createJob: async (data: { title: string; department?: string; jd_raw_text?: string }): Promise<Job> => {
    const response = await apiClient.post<Job>('/jobs', data);
    return response.data;
  },

  getJob: async (jobId: string): Promise<Job> => {
    const response = await apiClient.get<Job>(`/jobs/${jobId}`);
    return response.data;
  },

  updateJob: async (jobId: string, data: Partial<Job>): Promise<Job> => {
    const response = await apiClient.patch<Job>(`/jobs/${jobId}`, data);
    return response.data;
  },

  updateJobDescription: async (jobId: string, jd_raw_text: string): Promise<Job> => {
    const response = await apiClient.post<Job>(`/jobs/${jobId}/jd`, { jd_raw_text });
    return response.data;
  },

  getRequirements: async (jobId: string): Promise<JobRequirementVersion | null> => {
    const response = await apiClient.get<JobRequirementVersion | null>(`/jobs/${jobId}/requirements`);
    return response.data;
  },

  extractRequirements: async (jobId: string, jd_raw_text?: string): Promise<RequirementItem[]> => {
    const response = await apiClient.post<RequirementItem[]>(`/jobs/${jobId}/extract-requirements`, {
      jd_raw_text,
    });
    return response.data;
  },

  approveRequirements: async (
    jobId: string,
    requirements: RequirementItem[]
  ): Promise<JobRequirementVersion> => {
    const response = await apiClient.post<JobRequirementVersion>(
      `/jobs/${jobId}/requirements/approve`,
      { requirements }
    );
    return response.data;
  },

  deleteJob: async (jobId: string): Promise<void> => {
    await apiClient.delete(`/jobs/${jobId}`);
  },
};
