import React, { useState } from 'react';
import { AlertTriangle, Trash2, Loader2 } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { Job } from '../types';

interface DeleteWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: Job | null;
  onConfirmDelete: (jobId: string) => Promise<void>;
}

export const DeleteWorkspaceModal: React.FC<DeleteWorkspaceModalProps> = ({
  isOpen,
  onClose,
  job,
  onConfirmDelete,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!job) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await onConfirmDelete(job.id);
      onClose();
    } catch (err: any) {
      console.error('Failed to delete workspace:', err);
      setError(
        err?.response?.data?.detail ||
        err?.message ||
        'Failed to delete workspace. Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isDeleting ? () => {} : onClose}
      title="Delete Job Workspace"
      subtitle="Permanent irreversible action"
      maxWidth="md"
    >
      <div className="p-6 space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">
            {error}
          </div>
        )}

        <div className="flex items-start gap-3 p-4 bg-rose-50/70 border border-rose-200 rounded-2xl">
          <div className="p-2 bg-rose-100 rounded-xl text-rose-600 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-xs text-rose-900 space-y-1.5">
            <p className="font-semibold text-rose-950 text-sm">
              Are you sure you want to delete this workspace?
            </p>
            <p className="leading-relaxed">
              Workspace <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-rose-200 text-rose-950">{job.job_code}</span> (
              <span className="font-semibold">{job.title}</span>) and all associated screening records will be permanently deleted:
            </p>
            <ul className="list-disc pl-4 pt-1 space-y-0.5 text-rose-800 text-[11px]">
              <li>Job requirement criteria and version snapshots</li>
              <li>{job.candidate_count || 0} candidate resumes and text chunks</li>
              <li>All screening runs, AI assessments, and scorecards</li>
              <li>Recruiter decisions, review flags, and audit history</li>
            </ul>
          </div>
        </div>

        <p className="text-xs text-slate-500 italic">
          This operation cannot be undone. All physical and database records will be erased.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Deleting Workspace...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Permanently Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};
