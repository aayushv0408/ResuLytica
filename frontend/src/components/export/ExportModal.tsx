import React, { useState, useEffect } from 'react';
import { Download, FileSpreadsheet, ShieldCheck, Users, Filter, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { ExportConfig } from '../../types';
import { screeningApi, ExportPreviewResponse } from '../../services/screeningApi';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalCandidates: number;
  shortlistedCount: number;
  flaggedCount: number;
  filteredCount?: number;
  selectedCandidateIds?: string[];
  jobId?: string;
  screeningRunId?: string;
  onConfirmExport: (config: ExportConfig) => Promise<void> | void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  totalCandidates,
  shortlistedCount,
  flaggedCount,
  filteredCount,
  selectedCandidateIds,
  jobId,
  screeningRunId,
  onConfirmExport,
}) => {
  const [workbookType, setWorkbookType] = useState<'DETAILED' | 'CONTACT_LIST'>('DETAILED');
  const [scope, setScope] = useState<'ALL' | 'SHORTLISTED' | 'FLAGGED' | 'FILTERED'>('SHORTLISTED');
  const [includeContactInfo, setIncludeContactInfo] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewData, setPreviewData] = useState<ExportPreviewResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch backend preview whenever scope or workbookType changes
  useEffect(() => {
    if (!isOpen || !jobId || !screeningRunId) return;

    let isMounted = true;
    const fetchPreview = async () => {
      setIsLoadingPreview(true);
      setErrorMessage(null);
      try {
        const preview = await screeningApi.previewExport(jobId, {
          screening_run_id: screeningRunId,
          workbook_type: workbookType,
          scope,
          candidate_ids: scope === 'FILTERED' ? selectedCandidateIds : undefined,
          include_contact_info: includeContactInfo,
        });
        if (isMounted) {
          setPreviewData(preview);
        }
      } catch (err) {
        // Fall back to client estimate if offline or error
        if (isMounted) {
          setPreviewData(null);
        }
      } finally {
        if (isMounted) {
          setIsLoadingPreview(false);
        }
      }
    };

    fetchPreview();
    return () => {
      isMounted = false;
    };
  }, [isOpen, jobId, screeningRunId, workbookType, scope, includeContactInfo, selectedCandidateIds]);

  const getExportCount = () => {
    if (previewData) return previewData.candidate_count;
    if (scope === 'SHORTLISTED') return shortlistedCount;
    if (scope === 'FLAGGED') return flaggedCount;
    if (scope === 'FILTERED' && filteredCount !== undefined) return filteredCount;
    return totalCandidates;
  };

  const handleExport = async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      await onConfirmExport({
        workbook_type: workbookType,
        scope,
        include_contact_info: includeContactInfo,
        selected_candidate_ids: scope === 'FILTERED' ? selectedCandidateIds : undefined,
      });
      setIsExporting(false);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to generate and download Excel workbook. Please try again.');
      setIsExporting(false);
    }
  };

  const activeSheets = previewData?.included_sheets || (
    workbookType === 'CONTACT_LIST'
      ? ['Candidate Contact & Status List']
      : [
          'Candidate Rankings',
          'Candidate Details',
          'Requirement Assessment',
          'Evidence & Explanations',
          'Uncertainty & Review',
          'Recruiter Decisions',
          'Run Metadata',
        ]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Screening Workbook"
      subtitle="Generate audit-ready Excel reports formatted with numeric scores, frozen headers, and formula sanitization."
      maxWidth="lg"
    >
      <div className="space-y-5">
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 1. Workbook Template Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
            1. Select Workbook Template *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={() => setWorkbookType('DETAILED')}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                workbookType === 'DETAILED'
                  ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-1 ring-brand-500'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs mb-1">
                <FileSpreadsheet className="w-4 h-4 text-brand-600" />
                <span>Detailed Screening Report</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                7 worksheets: Rankings, Details, Requirement Assessments, Evidence Ledger, Uncertainty, Decisions, and Run Metadata.
              </p>
            </div>

            <div
              onClick={() => setWorkbookType('CONTACT_LIST')}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                workbookType === 'CONTACT_LIST'
                  ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-1 ring-brand-500'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs mb-1">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Candidate Contact & Status List</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Compact single-sheet workbook with candidate names, emails, phones, scores, statuses, and recruiter review notes.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Candidate Scope Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
            2. Candidate Scope *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setScope('SHORTLISTED')}
              className={`py-2 px-3 rounded-xl border font-semibold transition-all cursor-pointer ${
                scope === 'SHORTLISTED'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 ring-1 ring-emerald-400'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Shortlisted ({shortlistedCount})
            </button>

            <button
              type="button"
              onClick={() => setScope('FLAGGED')}
              className={`py-2 px-3 rounded-xl border font-semibold transition-all cursor-pointer ${
                scope === 'FLAGGED'
                  ? 'bg-amber-50 text-amber-800 border-amber-300 ring-1 ring-amber-400'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Flagged ({flaggedCount})
            </button>

            {filteredCount !== undefined && (
              <button
                type="button"
                onClick={() => setScope('FILTERED')}
                className={`py-2 px-3 rounded-xl border font-semibold transition-all cursor-pointer ${
                  scope === 'FILTERED'
                    ? 'bg-cyan-50 text-cyan-800 border-cyan-300 ring-1 ring-cyan-400'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Filtered ({filteredCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => setScope('ALL')}
              className={`py-2 px-3 rounded-xl border font-semibold transition-all cursor-pointer ${
                scope === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Candidates ({totalCandidates})
            </button>
          </div>
        </div>

        {/* 3. Included Worksheets Preview */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
            <span>Worksheet Structure ({activeSheets.length} Sheets)</span>
            {isLoadingPreview && (
              <span className="inline-flex items-center gap-1 text-[11px] text-brand-600 font-normal">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Checking scope...</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeSheets.map((sheet) => (
              <span
                key={sheet}
                className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span>{sheet}</span>
              </span>
            ))}
          </div>
        </div>

        {/* 4. Compliance & Privacy Toggles */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={includeContactInfo}
              onChange={(e) => setIncludeContactInfo(e.target.checked)}
              className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4 cursor-pointer"
            />
            <span>Include candidate personal contact details (Email, Phone, Portfolio Links)</span>
          </label>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-200/60">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Anti-Spreadsheet-Injection active: cells beginning with =, +, -, @, \t are safely escaped.</span>
          </div>
        </div>

        {/* Preview Summary */}
        <div className="text-xs text-slate-600 flex items-center justify-between px-1">
          <span>
            Exporting <strong className="text-slate-900">{getExportCount()} candidates</strong> into audit-ready .xlsx format.
          </span>
          <span className="font-mono text-[11px] text-slate-400">openpyxl 3.1.5 engine</span>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExporting || getExportCount() === 0}
            onClick={handleExport}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{isExporting ? 'Generating Spreadsheet...' : 'Download Verified XLSX'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
