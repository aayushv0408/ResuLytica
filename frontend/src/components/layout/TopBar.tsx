import React from 'react';
import { Menu, Search, Bell, ShieldCheck, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export const TopBar: React.FC<{ onOpenMobile: () => void }> = ({ onOpenMobile }) => {
  const location = useLocation();

  // Dynamic breadcrumb generation
  const pathParts = location.pathname.split('/').filter(Boolean);

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-6 flex items-center justify-between">
      {/* Mobile Menu & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobile}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 md:hidden"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Breadcrumb Trail */}
        <nav className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Link to="/dashboard" className="hover:text-slate-900 transition-colors">
            Workspace
          </Link>
          {pathParts.map((part, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="capitalize text-slate-800 font-semibold truncate max-w-[150px]">
                {part.replace(/-/g, ' ')}
              </span>
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Global Actions */}
      <div className="flex items-center gap-3">
        {/* Responsible AI Compliance Indicator */}
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Decision Support Mode</span>
        </div>

        {/* Global Command Palette Trigger */}
        <button 
          onClick={() => alert("Command Palette (Cmd+K): Instant search across candidates, jobs, and evidence criteria.")}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 text-xs text-slate-400 bg-slate-100 hover:bg-slate-200/70 rounded-xl border border-slate-200 transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search or Cmd + K</span>
        </button>
      </div>
    </header>
  );
};
