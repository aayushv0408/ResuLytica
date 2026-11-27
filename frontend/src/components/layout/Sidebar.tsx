import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Sparkles, Briefcase, Users, Sliders, Settings, 
  LogOut, ShieldCheck, ChevronDown, CheckCircle2 
} from 'lucide-react';
import { authApi } from '../../services/authApi';
import { jobsApi } from '../../services/jobsApi';
import { mockStore } from '../../mock/mockStore';
import { Job } from '../../types';

export const Sidebar: React.FC<{ isOpenMobile: boolean; onCloseMobile: () => void }> = ({
  isOpenMobile,
  onCloseMobile,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = authApi.getCurrentUser();
  const [jobs, setJobs] = React.useState<Job[]>(mockStore.getJobs());

  React.useEffect(() => {
    jobsApi.listJobs(true).then((data) => {
      if (data && data.length > 0) setJobs(data);
    }).catch(() => {
      // Keep initial fallback
    });
  }, []);

  const handleLogout = () => {
    authApi.logout();
    navigate('/login');
  };

  const navLinks = [
    { label: 'Dashboard', path: '/dashboard', icon: Briefcase },
    { label: 'Job Workspaces', path: '/jobs', icon: Sliders },
    { label: 'Audit & Settings', path: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div 
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Obsidian Dark Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-slate-950 border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-300 md:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="px-6 py-5 border-b border-slate-800/80 flex items-center justify-between">
            <Link to="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-brand-500/20 group-hover:scale-105 transition-all">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <span className="text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                  TalentLens
                  <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.2 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                    AI
                  </span>
                </span>
                <span className="text-[10px] text-slate-500 block -mt-0.5 font-medium">Explainable Screening</span>
              </div>
            </Link>
          </div>

          {/* Quick Workspace Switcher */}
          <div className="px-4 py-3 border-b border-slate-800/60">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 px-2">
              Current Requisition
            </div>
            <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs flex items-center justify-between cursor-pointer hover:border-slate-700 transition-colors">
              <div className="truncate pr-2">
                <span className="font-mono text-[10px] text-brand-400 font-semibold block">
                  {jobs[0]?.job_code || 'JOB-2026-0001'}
                </span>
                <span className="font-medium text-slate-200 truncate block text-[11px]">
                  {jobs[0]?.title || 'Staff AI Systems Eng'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path || (link.path !== '/dashboard' && location.pathname.startsWith(link.path));
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* AI Model Active Pulse */}
          <div className="px-5 py-3 mx-3 mt-4 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-2 text-slate-300 font-semibold text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Gemini 2.5 Flash Ready</span>
            </div>
            <p className="text-[10px] text-slate-500 leading-tight">
              Evidence validation & bounded potential fit active.
            </p>
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/80">
          <div className="flex items-center justify-between">
            <div className="truncate pr-2">
              <span className="text-xs font-semibold text-slate-200 truncate block">
                {currentUser?.email || 'recruiter@talentlens.ai'}
              </span>
              <span className="text-[10px] text-brand-400 font-mono uppercase tracking-wide">
                Role: {currentUser?.role || 'Recruiter'}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
