import React, { useState } from 'react';
import { 
  Settings, ShieldCheck, Key, Sliders, Database, 
  RotateCcw, CheckCircle2, Activity, User, Clock 
} from 'lucide-react';
import { mockStore } from '../mock/mockStore';
import { authApi } from '../services/authApi';
import { AuditEventItem } from '../types';

export const SettingsPage: React.FC = () => {
  const currentUser = authApi.getCurrentUser();
  const [auditEvents, setAuditEvents] = useState<AuditEventItem[]>(mockStore.getAuditEvents());
  const [geminiApiKey, setGeminiApiKey] = useState('••••••••••••••••••••••••••');
  const [defaultAlpha, setDefaultAlpha] = useState(80);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleResetData = () => {
    if (confirm('Are you sure you want to reset all mock data back to factory defaults?')) {
      mockStore.resetToDefaults();
      setAuditEvents(mockStore.getAuditEvents());
      setStatusMessage('Mock database reset to initial demonstration state.');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('Settings updated successfully.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {statusMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-brand-600" />
          <span>System Settings & Audit Log</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure model provider credentials, manage scoring policy defaults, and review compliance audit events.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Settings Configuration */}
        <div className="lg:col-span-6 space-y-6">
          {/* User Profile Card */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-brand-600" />
              <span>Recruiter Identity Profile</span>
            </h2>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-500 text-[11px] font-semibold block mb-1">Signed-in User</label>
                <div className="font-mono font-bold text-slate-900">{currentUser?.email || 'recruiter@talentlens.ai'}</div>
              </div>
              <div>
                <label className="text-slate-500 text-[11px] font-semibold block mb-1">Access Role</label>
                <div className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800 inline-block font-semibold">
                  {currentUser?.role || 'RECRUITER'}
                </div>
              </div>
            </div>
          </div>

          {/* AI Model Credentials */}
          <form onSubmit={handleSaveSettings} className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Key className="w-4 h-4 text-brand-600" />
              <span>AI Model Provider Integration</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default LLM Model Adapter
              </label>
              <select className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900">
                <option value="gemini">Google Gemini 2.5 Flash (Default — Native JSON Mode)</option>
                <option value="openai">OpenAI GPT-4o (Compatible Adapter)</option>
                <option value="ollama">Local Model (Ollama Fallback)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Gemini API Key
              </label>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
              />
              <span className="text-[10px] text-emerald-600 font-semibold mt-1 block">
                ✓ Provider credentials verified in environment
              </span>
            </div>

            {/* Default Scoring Weights */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 mb-1.5">
                <span>Default Scoring Weight Ratio (α / β)</span>
                <span className="font-mono text-brand-700">{defaultAlpha}% Direct / {100 - defaultAlpha}% Potential</span>
              </div>
              <input
                type="range"
                min="60"
                max="100"
                step="5"
                value={defaultAlpha}
                onChange={(e) => setDefaultAlpha(parseInt(e.target.value))}
                className="w-full accent-brand-600"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
              >
                Save Settings
              </button>
            </div>
          </form>

          {/* Database Reset */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Reset Mock Demonstration Data</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Revert all modified recruiter decisions, job requirements, and candidate records to initial state.
              </p>
            </div>

            <button
              onClick={handleResetData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-xs font-bold transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset State</span>
            </button>
          </div>
        </div>

        {/* Right Column: Immutable Audit Event Ledger */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-brand-600" />
                <span>Compliance Audit Trail</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Immutable event stream of all material mutations (zero candidate PII logged).
              </p>
            </div>
            <span className="font-mono text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
              {auditEvents.length} Events
            </span>
          </div>

          <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
            {auditEvents.map((evt) => (
              <div 
                key={evt.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[11px] text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                    {evt.event_type}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                <div className="text-[11px] text-slate-700">
                  Target: <strong className="font-mono text-slate-900">{evt.target_type}:{evt.target_id}</strong> by <span className="font-mono text-slate-500">{evt.actor_email}</span>
                </div>

                {evt.metadata && Object.keys(evt.metadata).length > 0 && (
                  <pre className="text-[10px] font-mono bg-white p-2 rounded-lg border border-slate-200 text-slate-600 overflow-x-auto">
                    {JSON.stringify(evt.metadata, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
