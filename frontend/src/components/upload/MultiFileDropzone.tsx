import React, { useState } from 'react';
import { UploadCloud, FileText, CheckCircle2, AlertOctagon, Trash2, ShieldCheck, RefreshCw, Sparkles } from 'lucide-react';
import { IngestedDocument } from '../../types';

interface MultiFileDropzoneProps {
  documents: IngestedDocument[];
  onUploadFiles: (files: File[]) => void;
  onDeleteDocument: (docId: string) => void;
  onLaunchScreening?: () => void;
  onLoadSyntheticDemo?: () => void;
}

export const MultiFileDropzone: React.FC<MultiFileDropzoneProps> = ({
  documents,
  onUploadFiles,
  onDeleteDocument,
  onLaunchScreening,
  onLoadSyntheticDemo,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(Array.from(e.target.files));
    }
  };

  const validCount = documents.filter((d) => d.parse_status === 'PARSED').length;
  const errorCount = documents.filter((d) => d.parse_status === 'PARSE_ERROR').length;

  return (
    <div className="space-y-6">
      {/* Drag & Drop Hero Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-3xl p-8 text-center transition-all ${
          isDragging
            ? 'border-brand-500 bg-brand-50/50 scale-[1.01]'
            : 'border-slate-300/80 bg-slate-50/50 hover:border-brand-400 hover:bg-slate-50'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto mb-3 shadow-xs">
          <UploadCloud className="w-6 h-6 text-brand-600" />
        </div>
        <h3 className="text-sm font-bold text-slate-900 tracking-tight mb-1">
          Batch Resume Ingestion
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
          Drag and drop multiple candidate resumes (PDF, DOCX, or TXT format). PyMuPDF and python-docx extract raw text and character offsets.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-colors">
            <span>Select Files from Computer</span>
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={handleFileInput}
              className="hidden"
            />
          </label>

          {onLoadSyntheticDemo && (
            <button
              type="button"
              onClick={onLoadSyntheticDemo}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              <span>Load 5 Synthetic Demo Resumes</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Metrics Bar */}
      <div className="flex items-center justify-between px-1 text-xs">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-slate-700">
            Total Uploaded: <strong className="text-slate-900 font-mono">{documents.length}</strong>
          </span>
          <span className="text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {validCount} Parsed Successfully
          </span>
          {errorCount > 0 && (
            <span className="text-rose-700 font-semibold flex items-center gap-1">
              <AlertOctagon className="w-3.5 h-3.5" />
              {errorCount} Flagged Errors
            </span>
          )}
        </div>

        {onLaunchScreening && validCount > 0 && (
          <button
            onClick={onLaunchScreening}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            Configure & Start Screening Run ({validCount} Resumes) →
          </button>
        )}
      </div>

      {/* Real-time Ingestion Ledger Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">File Name</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">SHA-256 Hash</th>
                <th className="py-3 px-4">Candidate Identity</th>
                <th className="py-3 px-4">Parser Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                    No documents uploaded in this workspace yet. Drag files into the box above.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const isParsed = doc.parse_status === 'PARSED';
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-slate-900 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="truncate max-w-xs">{doc.file_name}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        {(doc.size_bytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px]">
                        {doc.content_hash}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {doc.candidate_name_preview || (
                          <span className="text-slate-400 italic">Unidentified</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {isParsed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Text Extracted</span>
                          </span>
                        ) : (
                          <span 
                            title={doc.error_message || 'Corrupt file stream'}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            <AlertOctagon className="w-3 h-3 text-rose-600" />
                            <span>Parse Failed</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onDeleteDocument(doc.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
