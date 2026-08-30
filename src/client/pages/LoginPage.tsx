import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { Lock, Mail, AlertCircle, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';

interface LoginPageProps {
  onNavigateRegister: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigateRegister }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const autofillCredentials = (userEmail: string, pass: string) => {
    setEmail(userEmail);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="min-h-screen ambient-bg flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Decorative ambient atmosphere */}
      <div className="absolute -top-24 -left-24 w-[28rem] h-[28rem] bg-indigo-500/14 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-28 w-[26rem] h-[26rem] bg-violet-500/12 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-[24rem] h-[24rem] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10"
      >
        <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-white shadow-lg shadow-indigo-500/10 border border-white/70 flex items-center justify-center">
          <img
            src="/main-logo.png"
            alt="Loyalty Program logo"
            className="w-11 h-11 object-contain"
          />
        </div>
        <h2 className="text-2xl sm:text-[32px] font-extrabold tracking-tight text-slate-900 font-display">
          Loyalty Program Portal
        </h2>
        <p className="mt-1.5 text-[13px] font-medium text-slate-500">
          Receipt rewards &amp; your verified voucher wallet
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.08, ease: 'easeOut' }}
        className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10"
      >
        <div className="glass-panel py-8 px-6 shadow-2xl rounded-3xl sm:px-10 space-y-6 border border-white/80 bg-white/85">
          {error && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </motion.div>
          )}

          {/* Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Email or Phone Number
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="text"
                  required
                  placeholder="name@example.com or +60123456789"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                />
                <button
                  id="toggle-password-visibility"
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <motion.button
              id="login-submit-button"
              type="submit"
              disabled={isLoading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="w-full py-3 rounded-xl glass-button-primary text-white text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
            >
              {isLoading ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span>Sign In</span>
              )}
            </motion.button>
          </form>

          {/* Seed Account Quick-Fill Reference for Assessment Verification */}
          <div className="p-4 glass-pill rounded-2xl space-y-2.5 text-xs border border-slate-200/80">
            <div className="flex items-center gap-1.5 text-slate-800 font-bold">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>Assessment Seed Test Accounts:</span>
            </div>
            <div className="flex items-center justify-between text-slate-600 text-[11px] pt-1 border-t border-slate-200/60">
              <span className="font-medium">Member (Khairulanuar)</span>
              <button
                type="button"
                onClick={() => autofillCredentials('khairul@loyaltypro.com', 'UserPassword123!')}
                className="text-indigo-600 hover:text-indigo-800 hover:underline font-bold px-2 py-0.5 rounded-md bg-indigo-50/80 border border-indigo-100"
              >
                Autofill Member
              </button>
            </div>
            <div className="flex items-center justify-between text-slate-600 text-[11px]">
              <span className="font-medium">Administrator</span>
              <button
                type="button"
                onClick={() => autofillCredentials('admin@loyaltypro.com', 'AdminPassword123!')}
                className="text-purple-600 hover:text-purple-800 hover:underline font-bold px-2 py-0.5 rounded-md bg-purple-50/80 border border-purple-100"
              >
                Autofill Admin
              </button>
            </div>
          </div>

          <div className="text-center pt-1">
            <button
              id="navigate-register-button"
              type="button"
              onClick={onNavigateRegister}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline transition-colors"
            >
              Don't have an account? Register as a new member
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
