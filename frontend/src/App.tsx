import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { JobsListPage } from './pages/JobsListPage';
import { RequirementsStudioPage } from './pages/RequirementsStudioPage';
import { ResumeUploadPage } from './pages/ResumeUploadPage';
import { ScreeningResultsPage } from './pages/ScreeningResultsPage';
import { CandidateProfilePage } from './pages/CandidateProfilePage';
import { RunComparePage } from './pages/RunComparePage';
import { SettingsPage } from './pages/SettingsPage';
import { AccessDenied403 } from './components/common/SystemStates';
import { authApi } from './services/authApi';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const currentUser = authApi.getCurrentUser();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Application Routes inside Obsidian & Pearl Layout */}
          <Route
            path="/dashboard"
            element={
              <ProtectedLayout>
                <DashboardPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs"
            element={
              <ProtectedLayout>
                <JobsListPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs/:jobId/requirements"
            element={
              <ProtectedLayout>
                <RequirementsStudioPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs/:jobId/resumes"
            element={
              <ProtectedLayout>
                <ResumeUploadPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs/:jobId/runs/:runId/results"
            element={
              <ProtectedLayout>
                <ScreeningResultsPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs/:jobId/runs/:runId/candidates/:candidateId"
            element={
              <ProtectedLayout>
                <CandidateProfilePage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/jobs/:jobId/runs/:runId/compare"
            element={
              <ProtectedLayout>
                <RunComparePage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedLayout>
                <SettingsPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/403"
            element={
              <ProtectedLayout>
                <AccessDenied403 />
              </ProtectedLayout>
            }
          />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};
