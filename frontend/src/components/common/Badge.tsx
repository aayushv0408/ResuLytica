import React from 'react';
import { 
  CheckCircle2, AlertTriangle, XCircle, HelpCircle, 
  AlertOctagon, ShieldCheck, UserCheck, Clock, ShieldAlert 
} from 'lucide-react';
import { MatchStatus, ReliabilityLevel, ScreeningStatus, RecruiterDecisionType } from '../../types';

// 1. 5-State Explicit Requirement Match Badge
export const MatchStatusBadge: React.FC<{ status: MatchStatus; size?: 'sm' | 'md' }> = ({ 
  status, 
  size = 'md' 
}) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  switch (status) {
    case 'SUPPORTED':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 ${sizeClasses}`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Supported</span>
        </span>
      );
    case 'PARTIALLY_SUPPORTED':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 ${sizeClasses}`}>
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>Partially Supported</span>
        </span>
      );
    case 'CONTRADICTED':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 ${sizeClasses}`}>
          <XCircle className="w-3.5 h-3.5 text-rose-600" />
          <span>Contradicted</span>
        </span>
      );
    case 'INSUFFICIENT_INFORMATION':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-slate-100 text-slate-600 border border-slate-200 ${sizeClasses}`}>
          <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
          <span>No Evidence Found</span>
        </span>
      );
    case 'PARSING_PROBLEM':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 ${sizeClasses}`}>
          <AlertOctagon className="w-3.5 h-3.5 text-purple-600" />
          <span>Parsing Problem</span>
        </span>
      );
    default:
      return null;
  }
};

// 2. Assessment Reliability Badge
export const ReliabilityBadge: React.FC<{ level: ReliabilityLevel }> = ({ level }) => {
  switch (level) {
    case 'HIGH':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>High Reliability</span>
        </span>
      );
    case 'MEDIUM':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span>Moderate Ambiguity</span>
        </span>
      );
    case 'LOW':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          <span>Review Required</span>
        </span>
      );
  }
};

// 3. Technical Screening Status Badge
export const ScreeningStatusBadge: React.FC<{ status: ScreeningStatus }> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          <span>Screened</span>
        </span>
      );
    case 'NEEDS_REVIEW':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800">
          <AlertTriangle className="w-3 h-3 text-amber-600" />
          <span>Needs Review</span>
        </span>
      );
    case 'PROCESSING_FAILED':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800">
          <ShieldAlert className="w-3 h-3 text-rose-600" />
          <span>Parse Failed</span>
        </span>
      );
    case 'PROCESSING':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700">
          <Clock className="w-3 h-3 text-indigo-600 animate-spin" />
          <span>Processing</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500">
          <span>Pending</span>
        </span>
      );
  }
};

// 4. Human Recruiter Decision Badge (Tactile, High-Contrast)
export const DecisionBadge: React.FC<{ decision: RecruiterDecisionType }> = ({ decision }) => {
  switch (decision) {
    case 'SHORTLISTED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-600 text-white shadow-xs">
          <UserCheck className="w-3.5 h-3.5" />
          <span>SHORTLISTED</span>
        </span>
      );
    case 'FLAGGED_FOR_REVIEW':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-500 text-white shadow-xs">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>FLAGGED FOR REVIEW</span>
        </span>
      );
    case 'NOT_SHORTLISTED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-800 text-slate-200 shadow-xs">
          <XCircle className="w-3.5 h-3.5 text-slate-400" />
          <span>NOT SHORTLISTED</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
          <span>Not Reviewed</span>
        </span>
      );
  }
};
