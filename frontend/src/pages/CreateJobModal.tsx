import React, { useState } from 'react';
import { Briefcase, ArrowRight, ArrowLeft, CheckCircle2, FileText, Sparkles, Loader2 } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { jobsApi } from '../services/jobsApi';
import { mockStore } from '../mock/mockStore';

interface CreateJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJobCreated: (newJobId: string) => void;
}

export const CreateJobModal: React.FC<CreateJobModalProps> = ({
  isOpen,
  onClose,
  onJobCreated,
}) => {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [jdText, setJdText] = useState('');
  const [seniority, setSeniority] = useState('Senior');
  const [workArrangement, setWorkArrangement] = useState('Hybrid');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      // Create job via backend API
      setIsSubmitting(true);
      setError(null);
      try {
        const job = await jobsApi.createJob({
          title,
          department,
          jd_raw_text: jdText,
        });
        onJobCreated(job.id);
        onClose();
      } catch (err: any) {
        console.warn('Backend job creation failed, falling back to local workspace:', err);
        const fallbackJob = mockStore.createJob(title, department, jdText);
        onJobCreated(fallbackJob.id);
        onClose();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleLoadSampleJD = () => {
    setTitle('Senior Distributed Systems Engineer');
    setDepartment('Platform Engineering');
    setJdText(`Role: Senior Distributed Systems Engineer
Department: Platform Engineering
Location: Remote / Hybrid

We are looking for an experienced engineer to architect resilient distributed storage and streaming microservices.
Requirements:
1. 5+ years of software development experience with Go, Python, or Rust.
2. Experience with distributed streaming and messaging platforms (Kafka, Pulsar, or RabbitMQ).
3. Experience orchestrating cloud infrastructure with Kubernetes and Terraform.
4. B.S. in Computer Science or equivalent software industry experience.`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Job Workspace"
      subtitle={`Step ${step} of 3 — Configure Role Requisition`}
      maxWidth="lg"
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        {/* Step Stepper Indicator */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
              step >= 1 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}>1</span>
            <span className="text-xs font-semibold text-slate-700">Role Basics</span>
          </div>
          <div className="h-0.5 w-8 bg-slate-200" />
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
              step >= 2 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}>2</span>
            <span className="text-xs font-semibold text-slate-700">Arrangements</span>
          </div>
          <div className="h-0.5 w-8 bg-slate-200" />
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
              step >= 3 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}>3</span>
            <span className="text-xs font-semibold text-slate-700">JD Source</span>
          </div>
        </div>

        {/* Step 1: Role Basics */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Role Requisition Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior Machine Learning Engineer"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:ring-1 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Department / Team
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. AI Platforms & Research"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:ring-1 focus:ring-brand-500"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleLoadSampleJD}
                className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-fill Sample Role Data</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Seniority & Arrangement */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">Seniority Level</label>
              <select
                value={seniority}
                onChange={(e) => setSeniority(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-medium focus:bg-white"
              >
                <option value="Junior / Associate">Junior / Associate (1-2 years)</option>
                <option value="Mid-Level">Mid-Level (3-4 years)</option>
                <option value="Senior">Senior (5-7 years)</option>
                <option value="Staff / Principal">Staff / Principal (8+ years)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">Work Arrangement</label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {['Remote', 'Hybrid', 'Onsite'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWorkArrangement(type)}
                    className={`py-2 px-3 rounded-xl border font-semibold transition-all ${
                      workArrangement === type
                        ? 'bg-brand-50 text-brand-800 border-brand-300 ring-1 ring-brand-400'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Job Description Source */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Job Description Text (Source for Requirement Extraction)
              </label>
              <textarea
                rows={6}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste Job Description here to extract requirement criteria and weights..."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:bg-white focus:ring-1 focus:ring-brand-500 leading-relaxed"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                You will be able to review, edit, and freeze the extracted criteria in the Requirements Studio.
              </p>
            </div>
          </div>
        )}

        {/* Modal Controls */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setStep(step - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={(step === 1 && !title.trim()) || isSubmitting}
              onClick={handleNext}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating Workspace...</span>
                </>
              ) : (
                <>
                  <span>{step === 3 ? 'Create & Open Studio' : 'Continue'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
