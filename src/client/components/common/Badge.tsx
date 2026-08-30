import React from 'react';
import { ReceiptStatus, VoucherStatus, UserRole } from '../../../shared/types.js';

interface BadgeProps {
  status: ReceiptStatus | VoucherStatus | UserRole | string;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs font-bold';

  let colorClasses = 'bg-slate-100/80 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';
  let label = status;

  switch (status) {
    case 'PENDING':
      colorClasses = 'bg-amber-500/10 text-amber-800 border-amber-300/60 backdrop-blur-xs';
      dotColor = 'bg-amber-500 animate-pulse';
      label = 'Pending Review';
      break;
    case 'APPROVED':
      colorClasses = 'bg-emerald-500/10 text-emerald-800 border-emerald-300/60 backdrop-blur-xs';
      dotColor = 'bg-emerald-500';
      label = 'Approved';
      break;
    case 'REJECTED':
      colorClasses = 'bg-rose-500/10 text-rose-800 border-rose-300/60 backdrop-blur-xs';
      dotColor = 'bg-rose-500';
      label = 'Rejected';
      break;
    case 'ACTIVE':
      colorClasses = 'bg-indigo-500/10 text-indigo-800 border-indigo-300/60 backdrop-blur-xs';
      dotColor = 'bg-indigo-500';
      label = 'Active';
      break;
    case 'REDEEMED':
      colorClasses = 'bg-slate-200/60 text-slate-600 border-slate-300/60';
      dotColor = 'bg-slate-400';
      label = 'Redeemed';
      break;
    case 'EXPIRED':
      colorClasses = 'bg-zinc-200/50 text-zinc-500 border-zinc-300/60';
      dotColor = 'bg-zinc-400';
      label = 'Expired';
      break;
    case 'ADMIN':
      colorClasses = 'bg-purple-500/10 text-purple-800 border-purple-300/60 backdrop-blur-xs';
      dotColor = 'bg-purple-600';
      label = 'Administrator';
      break;
    case 'USER':
      colorClasses = 'bg-blue-500/10 text-blue-800 border-blue-300/60 backdrop-blur-xs';
      dotColor = 'bg-blue-600';
      label = 'Member';
      break;
  }

  return (
    <span
      id={`badge-${status.toLowerCase()}`}
      className={`inline-flex items-center gap-1.5 rounded-full border ${colorClasses} ${sizeClasses} tracking-tight whitespace-nowrap shadow-2xs font-display`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
};

