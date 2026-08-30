import React from 'react';
import { motion } from 'motion/react';

interface StatCardProps {
  id?: string;
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: {
    text: string;
    positive?: boolean;
  };
}

export const StatCard: React.FC<StatCardProps> = ({
  id,
  title,
  value,
  subtitle,
  icon,
  trend
}) => {
  return (
    <motion.div
      id={id}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      className="glass-card rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden group"
    >
      {/* Glossy top sheen */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent" />

      <div className="flex items-center justify-between gap-3 relative z-10">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</span>
        <div className="w-10 h-10 rounded-xl glass-pill flex items-center justify-center text-indigo-600 group-hover:scale-105 transition-transform duration-200">
          {icon}
        </div>
      </div>

      <div className="mt-4 relative z-10">
        <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 font-mono-code">{value}</div>
        {subtitle && (
          <p className="text-xs font-medium text-slate-500 mt-1">{subtitle}</p>
        )}
        {trend && (
          <div className="flex items-center gap-1.5 mt-2.5 text-xs font-semibold">
            <span className={`px-2 py-0.5 rounded-full ${trend.positive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-slate-100 text-slate-600'}`}>
              {trend.text}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

