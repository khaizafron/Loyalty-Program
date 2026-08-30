import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from './Badge.js';
import {
  Receipt,
  Ticket,
  ShieldAlert,
  LayoutDashboard,
  Settings,
  LogOut,
  Upload,
  ChevronDown,
  Menu,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenUploadModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onOpenUploadModal
}) => {
  const { user, logout } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const handleNavClick = (tab: string) => {
    onSelectTab(tab);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 glass-header bg-white/75 backdrop-blur-xl border-b border-white/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand / Logo */}
          <div className="flex items-center gap-6">
            <button
              onClick={() => handleNavClick(isAdmin ? 'admin-dashboard' : 'dashboard')}
              className="flex items-center gap-2.5 text-left focus:outline-none group"
            >
              <img
                src="/main-logo.png"
                alt="Loyalty Program logo"
                className="w-9 h-9 object-contain group-hover:scale-105 transition-transform duration-200"
              />
              <div>
                <span className="text-base font-extrabold tracking-tight text-slate-900 font-display flex items-center gap-1">
                  LOYALTY<span className="text-indigo-600">PRO</span>
                </span>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-slate-500">
                  Receipt Rewards
                </span>
              </div>
            </button>

            {/* Desktop Navigation Tabs */}
            <nav className="hidden md:flex items-center gap-1.5 ml-4 p-1 glass-pill rounded-xl" aria-label="Main Navigation">
              {!isAdmin ? (
                <>
                  <button
                    id="nav-dashboard"
                    type="button"
                    onClick={() => handleNavClick('dashboard')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'dashboard'
                        ? 'text-indigo-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'dashboard' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      Dashboard
                    </span>
                  </button>
                  <button
                    id="nav-receipts"
                    type="button"
                    onClick={() => handleNavClick('receipts')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'receipts'
                        ? 'text-indigo-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'receipts' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" />
                      My Receipts
                    </span>
                  </button>
                  <button
                    id="nav-vouchers"
                    type="button"
                    onClick={() => handleNavClick('vouchers')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'vouchers'
                        ? 'text-indigo-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'vouchers' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5" />
                      Voucher Wallet
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    id="nav-admin-dashboard"
                    type="button"
                    onClick={() => handleNavClick('admin-dashboard')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'admin-dashboard'
                        ? 'text-purple-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'admin-dashboard' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-purple-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      Admin Overview
                    </span>
                  </button>
                  <button
                    id="nav-admin-queue"
                    type="button"
                    onClick={() => handleNavClick('admin-receipts')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'admin-receipts'
                        ? 'text-purple-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'admin-receipts' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-purple-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
                      Review Queue
                    </span>
                  </button>
                  <button
                    id="nav-admin-vouchers"
                    type="button"
                    onClick={() => handleNavClick('admin-vouchers')}
                    className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentTab === 'admin-vouchers'
                        ? 'text-purple-700 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {currentTab === 'admin-vouchers' && (
                      <motion.div
                        layoutId="active-nav-pill"
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-purple-200/80"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5" />
                      Issued Vouchers
                    </span>
                  </button>

                </>
              )}
            </nav>
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center gap-3">
            {!isAdmin && (
              <motion.button
                id="submit-receipt-header-button"
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenUploadModal}
                className="hidden sm:inline-flex items-center gap-2 glass-button-primary text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md transition-all cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Submit Receipt
              </motion.button>
            )}

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                id="profile-menu-button"
                type="button"
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200/80 bg-white/80 hover:bg-slate-50 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold uppercase shadow-xs">
                  {user?.name ? user.name[0] : 'U'}
                </div>
                <div className="hidden lg:block text-left">
                  <div className="text-xs font-bold text-slate-800 leading-tight">{user?.name}</div>
                  <div className="text-[10px] text-slate-500 leading-tight">{user?.email}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div
                    id="profile-dropdown-menu"
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-gradient-to-br from-indigo-50 via-blue-50 to-white border border-slate-200 shadow-2xl py-2 z-50"
                    onClick={() => setIsProfileOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-[11px] text-slate-400 font-medium">Signed in as</p>
                      <p className="text-xs font-bold text-slate-900 truncate mt-0.5">{user?.email}</p>
                      <div className="mt-2">
                        <Badge status={user?.role || 'USER'} size="sm" />
                      </div>
                    </div>

                    <button
                      onClick={() => onSelectTab('settings')}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-white transition-colors text-left rounded-lg mx-1"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      Account &amp; Security Settings
                    </button>

                    <div className="border-t border-slate-100 my-1" />

                    <button
                      id="logout-button"
                      onClick={logout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-100 transition-colors text-left rounded-lg mx-1"
                    >
                      <LogOut className="w-4 h-4 text-rose-500" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 glass-pill"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-slate-200/70 bg-white/95 backdrop-blur-xl px-4 pt-3 pb-5 space-y-1.5 shadow-lg"
          >
            {!isAdmin ? (
              <>
                <button
                  onClick={() => handleNavClick('dashboard')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'dashboard' ? 'bg-indigo-50 text-indigo-700 font-extrabold border border-indigo-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </button>
                <button
                  onClick={() => handleNavClick('receipts')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'receipts' ? 'bg-indigo-50 text-indigo-700 font-extrabold border border-indigo-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Receipt className="w-4 h-4" />
                  My Receipts
                </button>
                <button
                  onClick={() => handleNavClick('vouchers')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'vouchers' ? 'bg-indigo-50 text-indigo-700 font-extrabold border border-indigo-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Ticket className="w-4 h-4" />
                  Voucher Wallet
                </button>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenUploadModal();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold glass-button-primary text-white shadow-md mt-2 min-h-[44px]"
                >
                  <Upload className="w-4 h-4" />
                  Submit Purchase Receipt
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => handleNavClick('admin-dashboard')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'admin-dashboard' ? 'bg-purple-50 text-purple-700 font-extrabold border border-purple-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Admin Overview
                </button>
                <button
                  onClick={() => handleNavClick('admin-receipts')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'admin-receipts' ? 'bg-purple-50 text-purple-700 font-extrabold border border-purple-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                  Review Queue
                </button>
                <button
                  onClick={() => handleNavClick('admin-vouchers')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                    currentTab === 'admin-vouchers' ? 'bg-purple-50 text-purple-700 font-extrabold border border-purple-100' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Ticket className="w-4 h-4" />
                  Issued Vouchers
                </button>

              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
