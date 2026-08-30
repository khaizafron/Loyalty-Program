import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { Badge } from '../components/common/Badge.js';
import { User, Shield, CheckCircle2, Award, Save, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

export const UserSettingsPage: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await updateProfile({ name, phone });
      setSuccessMsg('Profile updated successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass-panel p-6 rounded-3xl bg-white/80 border border-white/80"
      >
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display">
          Account &amp; Security Settings
        </h1>
        <p className="text-xs font-medium text-slate-500 mt-1">
          Manage your profile attributes and review system security architecture.
        </p>
      </motion.div>

      {/* Edit Profile Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="glass-panel rounded-3xl border border-white/80 p-6 shadow-md bg-white/85 space-y-5"
      >
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2.5 font-display">
          <div className="p-1.5 rounded-xl glass-pill text-indigo-600">
            <User className="w-4 h-4" />
          </div>
          Personal Details
        </h3>

        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-300/60 text-emerald-950 text-xs font-bold flex items-center gap-2.5 backdrop-blur-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-300/60 text-rose-950 text-xs font-bold flex items-center gap-2.5 backdrop-blur-xs">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-extrabold uppercase tracking-wider text-[11px] mb-1.5">
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-extrabold uppercase tracking-wider text-[11px] mb-1.5">
                Email Address (Immutable)
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input bg-slate-100/80 text-slate-500 font-mono cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-extrabold uppercase tracking-wider text-[11px] mb-1.5">
                Phone Number
              </label>
              <input
                id="settings-phone"
                type="tel"
                placeholder="+60 12-345 6789"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-extrabold uppercase tracking-wider text-[11px] mb-1.5">
                Account Role
              </label>
              <div className="pt-1">
                <Badge status={user?.role || 'USER'} size="sm" />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <motion.button
              id="save-profile-button"
              type="submit"
              disabled={isSaving}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="glass-button-primary text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : 'Save Profile Changes'}</span>
            </motion.button>
          </div>
        </form>
      </motion.div>

      {/* Security Architecture Box */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="glass-panel rounded-3xl border border-white/80 p-6 shadow-md bg-white/85 space-y-4"
      >
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2.5 font-display">
          <div className="p-1.5 rounded-xl glass-button-emerald text-emerald-950">
            <Shield className="w-4 h-4" />
          </div>
          Security Architecture &amp; Invariants Enforced
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div className="p-3.5 rounded-2xl glass-panel bg-emerald-50/50 border border-emerald-200/60 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-emerald-950">PBKDF2 Password Hashing</div>
              <div className="text-[11px] text-emerald-800/90 mt-0.5 font-medium">
                Passwords hashed with 100,000 PBKDF2 iterations using unique cryptographic salts.
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl glass-panel bg-emerald-50/50 border border-emerald-200/60 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-emerald-950">Duplicate Approval Invariant Guard</div>
              <div className="text-[11px] text-emerald-800/90 mt-0.5 font-medium">
                Row-level locking guarantees 1 receipt yields exactly 1 voucher under concurrency.
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl glass-panel bg-emerald-50/50 border border-emerald-200/60 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-emerald-950">IDOR Access Protection</div>
              <div className="text-[11px] text-emerald-800/90 mt-0.5 font-medium">
                Receipts and vouchers are strictly isolated to their authenticated owner at API boundaries.
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl glass-panel bg-emerald-50/50 border border-emerald-200/60 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-emerald-950">Role-Based Access Control (RBAC)</div>
              <div className="text-[11px] text-emerald-800/90 mt-0.5 font-medium">
                Admin review endpoints enforce strict administrative privileges before execution.
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Project Ownership Badge */}
      <div className="p-5 rounded-3xl bg-slate-900/95 backdrop-blur-xl text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-xl border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-slate-100">Take-Home Engineering Assessment Submission</div>
            <div className="text-slate-400 text-[11px]">Author &amp; Project Owner: Khairulanuar Khaidir</div>
          </div>
        </div>
        <div className="text-right text-[11px] text-slate-400 font-mono font-semibold">
          Node.js • React 19 • TypeScript • PostgreSQL
        </div>
      </div>
    </div>
  );
};

